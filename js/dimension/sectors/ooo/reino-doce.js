// REINO DOCE (r15 — substituição completa do reino procedural por GLB):
// carrega `assets/models/reino_doce.glb` (vertex colors, 1 u = 1 m no GLB,
// escala uniforme de sítio 0,42 — ver reino-doce-data.js), configura os 4
// grupos internos, faz STREAMING por distância (o reino não fica ativo
// enquanto o operador está longe: ~106 mil tris escondidos = 0 draw) e
// dispara a TRANSIÇÃO estilizada no portão / na travessia aérea dos muros.
//
//   colisao_chao          → invisible, sem sombra; o CHÃO do reino é o
//                           TERRENO conformado (geography importa a grade
//                           de alturas do GLB — mesma fonte, zero raycast).
//   colisao_parede        → invisible, sem sombra; rasterizada em caixas
//                           no sistema de bins (space.registrarSolidos) com
//                           o vão do portão livre.
//   decoracao_visual      → Lambert vertexColors compartilhado (cores
//                           vibrantes sob hemisférica + sol); frustum
//                           culling ligado; matrices congeladas.
//   decoracao_visual_vidro→ translúcido leve (0,45, depthWrite off).
//   lampadas/janelas/orbes→ MeshBasic (auto-iluminadas: a VILA acorda à
//                           noite junto com o fort — história da r12).
//
// Streaming (sem alocação por frame): LONGE → grupo fora da cena; ao se
// aproximar (carregaEm) o GLB baixa 1× e os sólidos entram nos bins; o
// grupo FICA VISÍVEL ao cruzar a linha dos muros (por terra no portão ou
// por ar acima do topo) e se esconde ao afastar — os muros altos + a
// floresta de algodão ocluem o pop-in. DENTRO: névoa doce (FogExp2 pastel),
// camera.far dinâmico (~460 m) e clarão cromático de 0,4 s no portão.
//
// Ancoras exportadas para população futura (habitantes/fauna/trem/tortas
// ficaram de fora do GLB estático — InstancedMesh depois).
import * as T from "../../../vendor/three.module.js";
import { GLTFLoader } from "../../../vendor/GLTFLoader.js";
import {
  REINO_DOCE_SITE,
  REINO_DOCE_META,
  REINO_DOCE_GATE,
  REINO_DOCE_SOLIDS,
} from "./reino-doce-data.js";
import { DOCE, dentroDoReino } from "./geography.js";
import { criarFachadaDoce } from "./reino-doce-fachada.js";
import { registrarSolidos, limparSolidosDoce } from "./space.js";

export const PARAMS_REINO_DOCE = {
  carregaEm: 640, // distância ao centro que dispara o download lazy (m)
  descarregaEm: 880, // longe de novo: GLB sai da memória e dos bins
  // (a Casa na Árvore fica a 974 m do centro — zero custo lá)
  vooAlcance: 80, // voando: troca antecipada a 80 m da pegada (a muralha
  // alta e as copas do istmo escondem o pop-in antes do topo)
  bordaFolga: 8, // histerese da linha dos muros por terra (m)
  farDentro: 460, // camera.far dentro dos muros (m)
  flashSeg: 0.4, // duração do clarão do portão (s)
  nevoaDentro: { cor: "#f7cfe0", densidade: 0.0034 },
};

// sólidos do GLB (unidades de modelo) → caixas de mundo (1× no carregamento)
function solidosMundo() {
  const S = REINO_DOCE_SITE.escala;
  return REINO_DOCE_SOLIDS.map(([x, z, w, d, b, t]) => ({
    x: DOCE.x + x * S,
    z: DOCE.z + z * S,
    w: w * S,
    d: d * S,
    bottom: DOCE.raiz + b * S - 0.15, // assenta no terreno conformado
    top: DOCE.raiz + t * S,
    yaw: 0,
  }));
}

// Sólidos registrados enquanto o GLB está carregado; o descarregamento
// (r16) os tira dos bins e reabre o registro no próximo carregamento.
let solidosRegistrados = false;

export function criarReinoDoce(scene, fogU) {
  const P = PARAMS_REINO_DOCE,
    S = REINO_DOCE_SITE.escala;

  // ---- grupo raiz (o GLB inteiro pendura daqui) ----
  const raiz = new T.Group();
  raiz.name = "reino-doce";
  raiz.position.set(DOCE.x, DOCE.raiz, DOCE.z);
  raiz.scale.setScalar(S);
  raiz.visible = false; // LONGE: o GLB inteiro fora da cena

  // ---- FACHADA EXTERNA (r16): a cidadela que se vê do mundo aberto ----
  const fachada = criarFachadaDoce();
  scene.add(fachada.group);

  // ---- materiais compartilhados (criados 1×, dispostos no dispose) ----
  const matDoce = new T.MeshLambertMaterial({ vertexColors: true });
  const matVidro = new T.MeshLambertMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const matBrilho = new T.MeshBasicMaterial({ vertexColors: true });

  // ---- estado ----
  let glb = null,
    carregando = false,
    dentro = false,
    visivel = false, // GLB visível (dentro OU voando perto) — fachada mostra
    voandoPerto = false, // pre-swap aéreo antes do topo dos muros
    fator = 0, // 0 fora → 1 dentro (suavizado por dt, lê via fator())
    flash = null,
    flashT = 0,
    noiteM = -1,
    distUlt = 1e9;

  function nomeDoGrupo(o) {
    let n = o;
    while (n) {
      if (n.name === "colisao_chao") return "colisao_chao";
      if (n.name === "colisao_parede") return "colisao_parede";
      if (n.name === "decoracao_visual") return "decoracao_visual";
      if (n.name === "decoracao_visual_vidro")
        return "decoracao_visual_vidro";
      n = n.parent;
    }
    return null;
  }

  function configurarGrupos(gltf) {
    const achados = {
      colisao_chao: 0,
      colisao_parede: 0,
      decoracao_visual: 0,
      decoracao_visual_vidro: 0,
    };
    const tris = { ...achados };
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const grupo = nomeDoGrupo(o);
      if (!grupo) return;
      achados[grupo]++;
      const g = o.geometry;
      tris[grupo] +=
        (g.index ? g.index.count : g.attributes.position.count) / 3;
      // sombras desligadas no GLB inteiro (orçamento de submissão)
      o.castShadow = false;
      o.receiveShadow = false;
      o.frustumCulled = true; // as 36 malhas de decoração se recortam sozinhas
      if (grupo === "colisao_chao" || grupo === "colisao_parede") {
        o.visible = false; // existe só como DADOS (chão=terreno, parede=caixas)
        return;
      }
      o.material = grupo === "decoracao_visual_vidro" ? matVidro : matDoce;
      // estático: matrices congeladas (ganho de CPU por frame)
      o.updateMatrix();
      o.updateMatrixWorld(true);
      o.matrixAutoUpdate = false;
      o.matrixWorldAutoUpdate = false;
    });
    // EMISSIVOS por nome (lampadas/janelas/orbes — acendem à noite)
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      if (/lampadas_emissivas|janelas_castelo|orbes_ficha/.test(o.name)) {
        o.material = matBrilho;
        o.visible = false; // a luz do update() acende junto com a noite
      }
    });
    console.log(
      `[Reino Doce] 4 grupos vinculados: colisao_chao (${achados.colisao_chao} malha, ${tris.colisao_chao | 0} tris) · colisao_parede (${achados.colisao_parede}, ${tris.colisao_parede | 0}) · decoracao_visual (${achados.decoracao_visual} malhas, ${tris.decoracao_visual | 0} tris) · decoracao_visual_vidro (${achados.decoracao_visual_vidro}, ${tris.decoracao_visual_vidro | 0})`,
    );
  }

  function carregar() {
    if (carregando || glb) return;
    carregando = true;
    const glbUrl = new URL(
      "../../../../assets/models/reino_doce.glb",
      import.meta.url,
    ).href;
    new GLTFLoader().load(
      glbUrl,
      (gltf) => {
        carregando = false;
        if (glb) return; // __injetarGLB (QA node) já ocupa o slot
        glb = gltf.scene;
        glb.name = "reino-doce-modelo";
        configurarGrupos(gltf);
        raiz.add(glb);
        raiz.updateMatrix();
        raiz.updateMatrixWorld(true);
        raiz.matrixAutoUpdate = false; // encaixado: estático para sempre
        raiz.matrixWorldAutoUpdate = false;
        scene.add(raiz);
        // sólidos do anel de muros + monumentos (vão do portão fica livre)
        if (!solidosRegistrados) {
          registrarSolidos(solidosMundo());
          solidosRegistrados = true;
        }
      },
      undefined,
      (e) => {
        carregando = false;
        console.warn("[Reino Doce] falha ao carregar GLB:", e);
      },
    );
  }

  // r16: descartar GLB + colisores quando o jogador está longe de novo —
  // a fachada (leve) permanece e representa o reino no mundo aberto.
  function descarregar() {
    if (!glb) return;
    scene.remove(raiz);
    raiz.traverse((o) => {
      if (o.isMesh) o.geometry.dispose();
    });
    raiz.clear();
    glb = null;
    if (solidosRegistrados) {
      limparSolidosDoce();
      solidosRegistrados = false;
    }
    visivel = false;
    voandoPerto = false;
    raiz.visible = false;
    fachada.group.visible = true;
  }

  // ---- transição: clarão doce (overlay DOM, 0,4 s, sem alocação por frame) ----
  function clarao() {
    if (typeof document === "undefined") return; // testes node: sem DOM
    if (!flash) {
      flash = document.createElement("div");
      flash.style.cssText =
        "position:absolute;inset:0;pointer-events:none;z-index:30;opacity:0;transition:opacity 0.18s;background:radial-gradient(circle at 50% 55%, rgba(255,231,241,0.94) 0%, rgba(255,175,204,0.82) 38%, rgba(122,211,240,0.35) 72%, transparent 100%);";
      const alvo =
        document.querySelector(".dimension-viewport") || document.body;
      alvo.appendChild(flash);
    }
    flashT = P.flashSeg;
    flash.style.opacity = "1";
  }

  // NÉVOA/TETO: o reino NÃO troca objetos de fog/background (a camada de
  // ambiente é a dona deles e reescreve por frame). Expõe fator() 0..1
  // suavizado (≈0,4 s, igual ao flash) e scene.js aplica o override depois
  // da mistura padrão: cor pastel, near/far fechados no raio da cidade e
  // camera.far ~460 m — a GPU não desenha o outro lado do mapa.

  return {
    update(c, dt, _time, noiteMundo) {
      // flash do portão decai por dt
      if (flashT > 0) {
        flashT -= dt;
        if (flash && flashT <= 0) flash.style.opacity = "0";
      }
      // LONGE → PERTO: download lazy 1× (e descarte quando longe de novo)
      distUlt = Math.hypot(c.x - DOCE.x, c.z - DOCE.z);
      if (!glb && !carregando && distUlt < P.carregaEm) carregar();
      if (glb && !visivel && !dentro && distUlt > P.descarregaEm) descarregar();
      // fator suaviza névoa/cor/teto (scene.js consome via fator()) — DEVE
      // rodar mesmo sem GLB: após o descarte a paleta do mundo tem que
      // terminar de voltar (bug r16: o return abortava o decaimento)
      const alvoF = dentro ? 1 : 0;
      if (fator !== alvoF) {
        fator += Math.sign(alvoF - fator) * Math.min(
          Math.abs(alvoF - fator),
          dt * 2.6, // ≈ 0,4 s de transição
        );
      }
      if (!glb) return;
      // r16 — TROCA FACHADA ⇄ GLB por oclusão natural:
      // · por terra: a fachada (leve) representa o reino; o GLB aparece
      //   quando o jogador CRUZA a linha dos muros (o vão do portão é o
      //   único acesso — o clarão dispara nessa travessia);
      // · voando: pre-swap a 80 m da pegada, ANTES do topo da muralha —
      //   o muro alto e as copas do istmo ocultam o pop-in.
      const agoraVoo = !!(c.flying && dentroDoReino(c.x, c.z, P.vooAlcance));
      if (agoraVoo !== voandoPerto) voandoPerto = agoraVoo;
      const deveVer = dentro || voandoPerto;
      if (deveVer !== visivel) {
        visivel = deveVer;
        raiz.visible = visivel;
        fachada.group.visible = !visivel;
      }
      const agora = dentroDoReino(c.x, c.z, dentro ? -P.bordaFolga : 0);
      if (agora !== dentro) {
        dentro = agora;
        if (dentro && !voandoPerto) clarao(); // clarão doce só pela portão
      }
      // noite: lampadas/janelas/orbes acendem com o mundo (a VILA acesa)
      if (noiteMundo !== noiteM) {
        noiteM = noiteMundo;
        raiz.traverse((o) => {
          if (o.isMesh && o.material === matBrilho)
            o.visible = noiteMundo > 0.08;
        });
      }
    },
    // fator 0..1 da transição (0 = mundo aberto, 1 = dentro dos muros)
    fator() {
      return fator;
    },
    dentro() {
      return dentro;
    },
    // QA/população futura: pontos de ancoragem do reino (mundo)
    ancoras() {
      return {
        portao: { x: DOCE.gate.x, z: DOCE.gate.z, yaw: DOCE.gate.yaw },
        praca: { x: DOCE.x, z: DOCE.z },
        castelo: { x: DOCE.castelo.x, z: DOCE.castelo.z, y: DOCE.castelo.y },
        nota: "habitantes/fauna/trem ficaram fora do GLB estático — povoar aqui com InstancedMesh",
      };
    },
    estado() {
      return {
        carregado: !!glb,
        visivel, // GLB na cena (interior ativo)
        fachada: fachada.group.visible, // LOD externo no lugar do GLB
        dentro,
        voandoPerto,
        fator: +fator.toFixed(2),
        dist: +distUlt.toFixed(0),
        trisFachada: fachada.tris,
      };
    },
    // QA/testes node (sem fetch): injeta um grupo fingindo ser o GLB para
    // exercitar o fluxo fachada⇄interior/colisores descarregar⇄carregar.
    __injetarGLB(grupo) {
      if (glb) return;
      carregando = false; // cancela o fetch pendente (node não tem rede)
      glb = grupo;
      configurarGrupos({ scene: grupo });
      raiz.add(grupo);
      raiz.updateMatrix();
      raiz.updateMatrixWorld(true);
      scene.add(raiz);
      if (!solidosRegistrados) {
        registrarSolidos(solidosMundo());
        solidosRegistrados = true;
      }
    },
    dispose() {
      if (flash) flash.remove();
      scene.remove(raiz);
      raiz.traverse((o) => {
        if (o.isMesh) o.geometry.dispose();
      });
      scene.remove(fachada.group);
      fachada.dispose();
      if (solidosRegistrados) {
        limparSolidosDoce();
        solidosRegistrados = false;
      }
      matDoce.dispose();
      matVidro.dispose();
      matBrilho.dispose();
      glb = null;
      dentro = false;
      visivel = false;
    },
  };
}
