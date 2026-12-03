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
import { registrarSolidos } from "./space.js";

export const PARAMS_REINO_DOCE = {
  carregaEm: 640, // distância que dispara o download lazy (m)
  // silhueta a 40 m da pegada: o spawn da clareira fica a 45 m dela — com 70
  // a zona de revelação engolia o fort e acendia o GLB desde o nascimento.
  revelaEm: 40, // fora da pegada: silhueta/muros aparecem (a muralha de 46 m
  // é a própria oclusão do pop-in nesta distância)
  escondeEm: 30, // histerese de saída da silhueta (m além da pegada)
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

// Sólidos registrados 1× por sessão (reentrada na dimensão não duplica
// caixas nos bins — o dispose do reino não desfaz a colisão estática).
let solidosRegistrados = false;

export function criarReinoDoce(scene, fogU) {
  const P = PARAMS_REINO_DOCE,
    S = REINO_DOCE_SITE.escala;

  // ---- grupo raiz (o GLB inteiro pendura daqui) ----
  const raiz = new T.Group();
  raiz.name = "reino-doce";
  raiz.position.set(DOCE.x, DOCE.raiz, DOCE.z);
  raiz.scale.setScalar(S);
  raiz.visible = false; // LONGE: nada na cena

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
    visivel = false, // silhueta revelada (pegada + revelaEm), independente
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

  // ---- transição: clarão doce (overlay DOM, 0,4 s, sem alocação por frame) ----
  function clarao() {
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
      // LONGE → PERTO: download lazy 1×
      distUlt = Math.hypot(c.x - DOCE.x, c.z - DOCE.z);
      if (!glb && !carregando && distUlt < P.carregaEm) carregar();
      if (!glb) return;
      // DUAS camadas (r15 QA): a SILHUETA (muros/castelo) revela a 70 m da
      // pegada — oclusão do pop-in ao sobrevoar — mas o estado DENTRO (fator
      // de névoa/cor/teto + clarão) só liga na BORDA REAL da pegada. Sem
      // isso o spawn da clareira (a 46 m da zona de revelação) acenderia
      // a paleta doce sem ninguém ter entrado no reino.
      const deveVer = dentro || dentroDoReino(c.x, c.z, P.revelaEm);
      if (deveVer !== visivel) {
        visivel = deveVer;
        raiz.visible = visivel;
      }
      const agora = dentroDoReino(c.x, c.z, dentro ? -P.escondeEm : 0);
      if (agora !== dentro) {
        dentro = agora;
        if (dentro) clarao(); // clarão doce só ao cruzar a linha dos muros
      }
      // fator suaviza névoa/cor/teto (scene.js consome via fator())
      const alvoF = dentro ? 1 : 0;
      if (fator !== alvoF) {
        fator += Math.sign(alvoF - fator) * Math.min(
          Math.abs(alvoF - fator),
          dt * 2.6, // ≈ 0,4 s de transição
        );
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
        visivel,
        dentro,
        fator: +fator.toFixed(2),
        dist: +distUlt.toFixed(0),
      };
    },
    dispose() {
      if (flash) flash.remove();
      scene.remove(raiz);
      raiz.traverse((o) => {
        if (o.isMesh) o.geometry.dispose();
      });
      matDoce.dispose();
      matVidro.dispose();
      matBrilho.dispose();
      glb = null;
      dentro = false;
    },
  };
}
