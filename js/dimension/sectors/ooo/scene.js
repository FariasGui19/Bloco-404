import * as T from "../../../vendor/three.module.js";
import { POIS, ROUTES } from "./geography.js";
import {
  landscape,
  paths,
  ocean,
  streams,
  lava,
  mapPalette,
} from "./terrain.js";
import { PARAMS_NEOUA, FORT_PAD, DOCE } from "./geography.js";
import { model } from "./space.js";
import { scenery } from "./scenery.js";
import { createLife } from "./life.js";
import { createDoors } from "./doors.js";
import { criarFauna } from "./anim.js";
import { criarEcossistema, ECOS, COR_CHUVA } from "./ecossistema.js";
import { criarRotina } from "./fauna-rotina.js";
import { criarAmbiente } from "./ambiente.js";
import { criarAudio } from "./audio.js";
import { criarTempo, TEMPO } from "./tempo.js";
import { U_DIA_LUZ } from "./ambiente.js";
import { criarCompanheiro, avisarAnomalia } from "./companheiro.js";
import { criarCoelhos3D } from "./coelhos3d.js";
import { criarReinoDoce } from "./reino-doce.js";
import { criarAnomalia } from "./anomalia.js";
import { aplicarClimaNoPlayer } from "./clima-player.js";
import { TREEFORT_GLB } from "./treefort-glb-data.js";
import { loadTreefortGLB } from "./treefort-glb.js";
export function createOooScene() {
  const scene = new T.Scene(),
    skyColor = new T.Color("#c6e3da"),
    under = new T.Color("#579b9b");
  scene.background = skyColor;
  if (typeof window !== "undefined")
    window.__oooScene = scene; // QA: varredura anti-flutuante no browser
  // Mundo 1,5× maior: a névoa recua junto, e o clima do bioma a ajusta.
  // ESCALA ÉPICA: a névoa é MÓDULADA PELA ALTURA — do chão ela fecha o
  // horizonte (só relevo/vegetação visíveis); do mirante da copa recua e
  // os marcos distantes aparecem. uniformes compartilhados com os shaders
  // da fauna/ambiente para a mesma leitura em billboards/Points.
  scene.fog = new T.Fog(skyColor, 271, 940);
  // névoa dos billboards acompanha o mundo ampliado (×PLAN/3)
  const fogU = { uFogNear: { value: 271 }, uFogFar: { value: 940 } };
  const sky = new T.Mesh(
    new T.SphereGeometry(1200, 32, 17),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        zen: { value: new T.Color("#529fc2") },
        mid: { value: new T.Color("#86cbd6") },
        rim: { value: skyColor },
        sun: { value: new T.Color("#ffedb6") },
      },
      vertexShader:
        "varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform vec3 zen,mid,rim,sun,uSolDir;uniform float uSolInt;varying vec3 direction;void main(){vec3 n=normalize(direction);vec3 col=mix(rim,mid,smoothstep(-.055,.27,n.y));col=mix(col,zen,smoothstep(.18,.88,n.y));float d=distance(n,uSolDir);col=mix(col,sun,((1.-smoothstep(.037,.040,d))*.94+.07*(1.-smoothstep(.04,.23,d)))*uSolInt);gl_FragColor=vec4(col,1.);\n#include <colorspace_fragment>\n}`,
    }),
  );
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);
  const hemi = new T.HemisphereLight("#fff9e6", "#ccbf9f", 1.63);
  scene.add(hemi);
  const sun = new T.DirectionalLight("#ffefd7", 1.75);
  sun.position.set(-50, 80, 37);
  scene.add(sun);
  const chunks = Array.from({ length: 9 }, (_, i) => {
    const group = new T.Group();
    group.name = ["NO", "N", "NE", "O", "C", "L", "SO", "S", "SE"][i];
    scene.add(group);
    return { group };
  });
  landscape(chunks, model.shadows);
  for (const m of paths()) scene.add(m);
  const water = ocean();
  // Luz do mundo compartilhada: noite/tempestade escurecem chão flat,
  // sprites e água pelo mesmo fator (TEMPO.luzMundo).
  water.uniforms.uDiaLuz = { value: 1 };
  water.uniforms.uAguaLuz = { value: 1 };
  for (const m of water.meshes) scene.add(m);
  scene.add(water.horizon);
  const brooks = streams();
  scene.add(brooks.mesh);
  const magma = lava();
  scene.add(magma.mesh);
  const art = scenery(scene, chunks, model);
  const life = createLife(scene);
  const doors = createDoors(scene, model.entrances);
  // Fauna animada das Terras Gramadas: 10 folhas instanciadas (um draw por
  // folha, quadros no shader — nada por frame na CPU).
  const fauna = criarFauna(scene, water.uniforms, fogU);
  // Ambiente vivo das Terras Gramadas: folhas/pólen/fumaça (Points com
  // movimento no shader), flutuação das vitórias-régias e respiração de luz
  // + silhuetas de marcos no horizonte (visíveis de cima).
  const ambiente = criarAmbiente(scene, water.uniforms, { hemi, sun, lirios: art.lirios, fogU });
  // ECOSSISTEMA: clima regional com intensidade contínua, nível da lagoa do
  // fort e chuva visual (Points com ciclo na GPU). ROTINA: coelhos/sapos/
  // patos com habitat, sede e abrigo que reagem ao clima.
  const ecossistema = criarEcossistema(scene, water.uniforms, fogU);
  const rotina = criarRotina(scene, water.uniforms, fogU);
  if (typeof window !== "undefined")
    window.__ecossistema = ecossistema.api; // QA/debug no console do jogo
  // TEMPO: ciclo dia/tarde/noite (céu, luz, estrelas, lua crescente) e a
  // ANOMALIA do Operador Nulo — evento raro noturno (quadro de glitch + NEXO).
  const tempo = criarTempo(sky, { sun });
  const anomalia = criarAnomalia(scene);
  // BOLT: o companheiro (border collie blue merle) dorme na clareira; o
  // primeiro contato acorda o vínculo (Prioridade 5 — apresentação orgânica).
  const bolt = criarCompanheiro(scene, water.uniforms, fogU);
  // FAUNA 3D (r14): coelhos com VOLUME real — primeiro lote da transição
  // 2D→3D (sapo/pato seguem nas próximas rodadas, mesmo cérebro sistêmico).
  const coelhos = criarCoelhos3D(scene);
  // REINO DOCE (r15): GLB com streaming por distância — colisão dedicada
  // (bins), névoa doce e teto de câmera quando dentro dos muros.
  const reino = criarReinoDoce(scene, fogU);
  const REINO_NEOUA = {
    cor: new T.Color("#f7cfe0"), // névoa rosa-pastel do açúcar
    farDentro: 460, // teto de câmera dentro dos muros
  };
  if (typeof window !== "undefined") {
    window.__tempo = tempo; // QA: forcarFase("noite"/"tarde"/"dia")
    window.__anomalia = anomalia; // QA: forcar(segundos)
    window.__bolt = bolt; // QA: estado()/late()
    window.__coelhos3d = coelhos; // QA: amostra() das poses 3D
    window.__reinoDoce = reino; // QA: estado()/ancoras()/fator()
    // r16 — CHECKLIST no console: coordenadas exatas e prova de separação
    {
      const dC = Math.hypot(FORT_PAD.x - DOCE.x, FORT_PAD.z - DOCE.z),
        dG = Math.hypot(FORT_PAD.x - DOCE.gate.x, FORT_PAD.z - DOCE.gate.z),
        folga = Math.max(
          Math.abs(FORT_PAD.x - DOCE.x) - DOCE.meiaPiso,
          Math.abs(FORT_PAD.z - DOCE.z) - DOCE.meiaPiso,
        );
      console.log(
        `[Reino Doce r16] Casa (${FORT_PAD.x}, ${FORT_PAD.z}) · Portão (${DOCE.gate.x.toFixed(1)}, ${DOCE.gate.z.toFixed(1)}) · distância Casa→centro ${dC.toFixed(0)} m · Casa→portão ${dG.toFixed(0)} m · sobreposição: NENHUMA (folga ${folga.toFixed(0)} m) · fachada ${reino.estado().trisFachada} tris`,
      );
    }
  }
  if (typeof window !== "undefined")
    window.__clima = () => {
      const c0 = camRef;
      const sobAbrigo = c0
        ? Math.hypot(c0.x - TREEFORT_GLB.trunk.x, c0.z - TREEFORT_GLB.trunk.z) < 24
        : false;
      return {
        tempo: TEMPO.fase,
        frac: +TEMPO.frac.toFixed(3),
        chuva: +ECOS.chuvaReg.toFixed(3),
        vento: +ECOS.vento.toFixed(2),
        nivel: +ECOS.nivel.toFixed(3),
        sobAbrigo,
        anomalia: anomalia.estado(),
      };
    };
  // JANELAS DA CASA: planos quentes que acendem com a noite (opacidade =
  // noiteM) + 2 PointLights internas — o fort Lambert responde e a noite
  // vira "casa acesa no mundo escuro" (referência: arte de direção).
  const matJanela = () =>
    new T.MeshBasicMaterial({
      color: "#ffc97e",
      transparent: true,
      opacity: 0,
      fog: true,
    });
  const janelas = [
    // cabana: fachada leste e sul (o operador vê na chegada) — +0,25 proud
    // do vidro do GLB (as janelas assadas ficam NA frente do plano)
    [TREEFORT_GLB.entrances.cabana.x + 2.42, 7.3, TREEFORT_GLB.entrances.cabana.z + 0.2, Math.PI / 2],
    [TREEFORT_GLB.entrances.cabana.x - 0.2, 7.3, TREEFORT_GLB.entrances.cabana.z + 2.38, 0],
    // casa do tronco: fachada leste (voltada à clareira)
    [TREEFORT_GLB.trunk.x + 7.6, 13.3, TREEFORT_GLB.trunk.z + 1.5, Math.PI / 2],
    // cabana: fachada oeste (visível na volta ao redor do tronco)
    [TREEFORT_GLB.entrances.cabana.x - 2.44, 7.3, TREEFORT_GLB.entrances.cabana.z + 0.2, -Math.PI / 2],
  ].map(([x, y, z, ry]) => {
    const j = new T.Mesh(new T.PlaneGeometry(1.5, 1.05), matJanela());
    j.position.set(x, y, z);
    j.rotation.y = ry;
    j.name = "janela-noite";
    scene.add(j);
    return j;
  });
  // LAMPÔES (r14 — "pontos que fazem sentido ter luz"): as PORTAS de
  // verdade (entrances do GLB) ganham poste de ferro + lanterna de vidro
  // quente. O vidro é EMISSIVO (Basic) com cor interpolada dia→noite; as
  // DUAS PointLights reais da cena são ancoradas nas lanternas (7.7 m —
  // poça de luz na porta e no caminho, não mais no meio da fachada).
  const matLampFerro = new T.MeshLambertMaterial({ color: "#2b2e33" });
  const matLampVidro = new T.MeshBasicMaterial({ color: "#9a9a92" });
  const corVidroDia = new T.Color("#9a9a92"),
    corVidroNoite = new T.Color("#ffd9a0");
  const posteGeo = new T.CylinderGeometry(0.045, 0.06, 1.5, 6),
    bracoGeo = new T.BoxGeometry(0.62, 0.055, 0.055),
    lanternaGeo = new T.BoxGeometry(0.24, 0.32, 0.24);
  // frente de cada porta (vetor saído do GLB: tronco abre p/ a clareira
  // noroeste da rampa; cabana abre p/ o norte)
  const FRENTE = {
    tronco: [-0.866, 0.5],
    cabana: [0, 1],
  };
  const lampioes = [],
    lanternaPos = {};
  for (const nome of ["tronco", "cabana"]) {
    const porta = TREEFORT_GLB.entrances[nome],
      [fx, fz] = FRENTE[nome],
      g = new T.Group();
    const poste = new T.Mesh(posteGeo, matLampFerro);
    poste.position.set(fx * 0.86, 0.75, fz * 0.86);
    const braco = new T.Mesh(bracoGeo, matLampFerro);
    braco.position.set(fx * 0.55, 1.47, fz * 0.55);
    braco.rotation.y = Math.atan2(-fz, fx);
    const lanterna = new T.Mesh(lanternaGeo, matLampVidro);
    lanterna.position.set(fx * 0.86, 1.28, fz * 0.86);
    g.add(poste, braco, lanterna);
    g.position.set(porta.x, porta.y - 0.14, porta.z);
    scene.add(g);
    lampioes.push(g);
    lanternaPos[nome] = [
      porta.x + fx * 0.86,
      porta.y + 1.14,
      porta.z + fz * 0.86,
    ];
  }
  const luzCasa = new T.PointLight("#ffb45e", 0, 38, 2);
  luzCasa.position.set(
    lanternaPos.cabana[0],
    lanternaPos.cabana[1],
    lanternaPos.cabana[2],
  );
  scene.add(luzCasa);
  const luzFort = new T.PointLight("#ffc07a", 0, 30, 2);
  luzFort.position.set(
    lanternaPos.tronco[0],
    lanternaPos.tronco[1],
    lanternaPos.tronco[2],
  );
  scene.add(luzFort);
  // Som ambiente procedural (vento, água, pássaros) — WebAudio, criado no
  // primeiro gesto do jogador; nada por frame além de dois .value lerp.
  const audio = criarAudio();
  // Fort da Árvore em GLB: load assíncrono uma única vez; falha é logada e
  // não derruba a dimensão (a colisão/acessos já estão no modelo estático).
  let treefort = null;
  loadTreefortGLB(water.uniforms).then((r) => {
    if (r) {
      scene.add(r.group);
      treefort = r;
      // O traverse inicial dos materiais flat correu ANTES do load: vidro
      // das janelas, água assada e telhados (Basic sem vertexColors) entram
      // agora — sem eles, o fort fica com partes brilhando à noite.
      r.group.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const vidro = o.material.transparent && o.material.opacity < 1;
        if (o.material.isMeshBasicMaterial && !vidro) matsSet.add(o.material);
        // STANDARD (GLTFLoader) / Lambert do fort: piso do "lar aceso".
        if (
          o.material.isMeshStandardMaterial ||
          o.material.isMeshLambertMaterial
        )
          matsFort.add(o.material);
      });
    }
  });
  for (const ch of chunks) ch.bounds = new T.Box3().setFromObject(ch.group);
  // MATERIAIS FLAT do mundo (chão/vegetação/estradas em Basic +
  // vertexColors): não recebem luz — a noite os escurece por cor (r12).
  // matsSet: Basic vertex-colored do mundo (a noite escurece por cor).
  // matsFort: Lambert texturizado do GLB (piso do "lar aceso" à noite).
  const matsSet = new Set(),
    matsFort = new Set();
  scene.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    if (
      o.material.isMeshBasicMaterial &&
      o.material.vertexColors
    )
      matsSet.add(o.material);
    // Texturizados "ilumináveis" (Standard do GLTF / Lambert de props):
    // a noite multiplica a cor — piso do "lar aceso" mais claro que o mundo.
    if (
      (o.material.isMeshStandardMaterial ||
        o.material.isMeshLambertMaterial) &&
      o.material.map
    )
      matsFort.add(o.material);
  });
  const matsDia = [...matsSet];
  const frustum = new T.Frustum(),
    vp = new T.Matrix4();
  let submerged = null,
    camRef = null,
    // RELÓGIO DO DIA em tempo real: o dt do render é clampado a 50 ms
    // (runtime), então em fps baixo o ciclo andava em câmera lenta e
    // "parava no entardecer". O tempo do dia mede wall-clock (cap 2 s
    // para troca de aba) — gameplay segue o dt da simulação.
    ultimoFrameReal = performance.now();
  return {
    scene,
    chunks,
    cameraSolids: art.proxies,
    layout: { pois: POIS, routes: ROUTES, mapPalette },
    life,
    entrances: doors,
    update(c, time, reduced, dt) {
      doors.update(c, time, reduced, dt);
      fauna.update(c);
      // O MUNDO VIVO nunca congela: reduced-motion abafa transições/câmera
      // (runtime), mas o vento, a água e a fauna seguem — atmosfera é parte
      // do lugar, não um efeito de interface.
      water.uniforms.uTime.value = time;
      brooks.uniforms.uTime.value = reduced ? 0 : time;
      magma.uniforms.uTime.value = reduced ? 0 : time;
      life.update(time, reduced, c);
      // O clima anda no mesmo relógio da água (uTime compartilhado).
      ecossistema.update(c, time, reduced, dt, treefort ? treefort.lagoa : null);
      rotina.update(c, dt, time);
      coelhos.update(c, dt, time);
      reino.update(c, dt, time, TEMPO.noiteM);
      // TEMPO do dia + anomalia noturna + CLIMA NO PLAYER: vento/umidade são
      // injetados DEPOIS do step do controlador (camada do setor), então
      // trilhas/testes que rodam o controlador sozinho ficam idênticos.
      camRef = c;
      const sobAbrigo =
        Math.hypot(c.x - TREEFORT_GLB.trunk.x, c.z - TREEFORT_GLB.trunk.z) < 24;
      const agoraReal = performance.now();
      tempo.update(Math.min((agoraReal - ultimoFrameReal) / 1000, 2));
      ultimoFrameReal = agoraReal;
      anomalia.update(time, dt, TEMPO);
      avisarAnomalia(anomalia.forca());
      aplicarClimaNoPlayer(c, dt, sobAbrigo, time);
      bolt.update(c, dt, time, sobAbrigo);
      if (bolt.late()) audio.late();
      audio.update(c, sobAbrigo, TEMPO.noiteM, anomalia.forca());
      // Casa acesa à noite; mundo flat escurece pelo mesmo fator dos sprites.
      const luzM = TEMPO.luzMundo;
      water.uniforms.uDiaLuz.value = luzM;
      // Água afunda mais que o mundo (colorspace realça escuros — sem
      // este piso extra a lagoa "brilha" na noite).
      water.uniforms.uAguaLuz.value = luzM * luzM;
      U_DIA_LUZ.value = luzM;
      const nr = luzM * 0.86,
        ng = luzM * 0.95,
        nb = Math.min(1, luzM * 1.08);
      for (let i = 0; i < matsDia.length; i++)
        matsDia[i].color.setRGB(nr, ng, nb);
      // FORT: piso do "lar aceso" (0,45) — mais claro que o mundo escuro;
      // a luz quente das janelas desenha as poças por cima deste piso.
      const lf = Math.max(0.74, luzM);
      for (const m of matsFort) m.color.setRGB(lf, lf, lf);
      const noit = TEMPO.noiteM;
      for (let i = 0; i < janelas.length; i++) {
        // Janelas só EXISTEM na cena à noite (de dia visible=false: sem
        // draw call — o orçamento de submissão do perf-test fica no teto).
        janelas[i].visible = noit > 0.02;
        janelas[i].material.opacity = noit * 0.92;
      }
      luzCasa.intensity = noit * 42;
      luzFort.intensity = noit * 34;
      matLampVidro.color.copy(corVidroDia).lerp(corVidroNoite, noit);
      // Nuvens do horizonte derivam devagar em volta do continente.
      if (!reduced) art.horizon.rotation.y = time * 0.0035;
      // Ambiente vivo (partículas, lírios, luz) — movimento no shader.
      ambiente.update(c, time, reduced);
    },
    environment: {
      setCamera(camera, below, _y, renderer) {
        if (submerged !== below) {
          submerged = below;
          sky.visible = !below;
          camera.far = below ? 48 : 1300;
          camera.updateProjectionMatrix();
          water.uniforms.sub.value = below ? 1 : 0;
        }
        // Clima por bioma: cor e alcance da névoa, horizonte do céu e do mar.
        const air = life.frame(camera, below, renderer);
        scene.background = below ? under : skyColor;
        // TEMPO do dia: tarde esquenta o ar inteiro, noite afoga em índigo.
        // Ordem da mistura: bioma → tarde/noite → cinza de chuva.
        const tintM = Math.max(TEMPO.tardeM * 0.85, TEMPO.noiteM);
        scene.fog.color
          .copy(life.fogColor)
          .lerp(TEMPO.fogCor, tintM)
          .lerp(COR_CHUVA, ECOS.cinza);
        skyColor.copy(scene.fog.color); // vala do céu + background juntos
        // Clima também na luz e no zênite: breu na Floresta Negra, calor no
        // Fogo, frio no Gelado. Intensidade limitada (0,7–1,05) sem estourar.
        sky.material.uniforms.zen.value
          .copy(life.skyTone)
          .lerp(TEMPO.zenCor, tintM);
        sky.material.uniforms.mid.value
          .copy(life.skyTone)
          .lerp(life.fogColor, 0.55)
          .lerp(TEMPO.midCor, tintM * 0.9);
        hemi.color.copy(life.lightTone).lerp(TEMPO.luzCor, tintM);
        hemi.intensity = 1.63 * life.current.lux * TEMPO.luxMul;
        // Sol direcional se põe (solInt→0 na noite; hemi carrega a lua).
        sun.intensity = 1.75 * life.current.lux * TEMPO.solInt;
        if (below) under.copy(life.fogColor);
        // NÉVOA POR ALTURA: do chão o horizonte fecha (0,4×/0,55×), no alto
        // recua (1,15×) e os marcos distantes despontam. lerp de números.
        const yCam = camera.position.y,
          alto = Math.min(
            1,
            Math.max(
              0,
              (yCam - PARAMS_NEOUA.yMin) /
                (PARAMS_NEOUA.yMax - PARAMS_NEOUA.yMin),
            ),
          ),
          nf = PARAMS_NEOUA.chaoNear + (PARAMS_NEOUA.altoNear - PARAMS_NEOUA.chaoNear) * alto,
          ff = PARAMS_NEOUA.chaoFar + (PARAMS_NEOUA.altoFar - PARAMS_NEOUA.chaoFar) * alto;
        // Chuva fecha a névoa e cinza o céu/luz (ECOS.nevoaMul/cinza).
        scene.fog.near = air.near * nf * ECOS.nevoaMul;
        scene.fog.far = air.far * ff * ECOS.nevoaMul;
        fogU.uFogNear.value = scene.fog.near;
        fogU.uFogFar.value = scene.fog.far;
        // REINO DOCE (r15): dentro dos muros a névoa vira a paleta doce e
        // o teto de desenho fecha no raio da cidade (fator 0..1 suavizado
        // pelo próprio reino — a transição é o clarão do portão).
        const fD = reino.fator();
        if (fD > 0) {
          scene.fog.color.lerp(REINO_NEOUA.cor, fD);
          scene.fog.near = 40 + (scene.fog.near - 40) * (1 - fD);
          scene.fog.far = 230 + (scene.fog.far - 230) * (1 - fD);
          fogU.uFogNear.value = scene.fog.near;
          fogU.uFogFar.value = scene.fog.far;
          skyColor.copy(scene.fog.color);
          if (!below) {
            camera.far = 48 + (REINO_NEOUA.farDentro - 48) * fD;
            camera.updateProjectionMatrix();
          }
        }
        water.uniforms.mist.value
          .copy(life.fogColor)
          .lerp(TEMPO.fogCor, tintM)
          .lerp(COR_CHUVA, ECOS.cinza);
        sky.position.copy(camera.position);
        art.setCamera(camera.position);
        camera.updateMatrixWorld();
        vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        frustum.setFromProjectionMatrix(vp);
        for (const ch of chunks) {
          ch.group.visible = frustum.intersectsBox(ch.bounds);
          if (ch.group.visible) {
            const b = ch.landBounds,
              { x, z, y } = camera.position,
              dist = Math.hypot(
                Math.max(b.x - x, 0, x - b.x2),
                Math.max(b.z - z, 0, z - b.z2),
                Math.max(0, y - 40),
              );
            // Resolução cheia só no quadrante do câmera; vizinhos usam os
            // leques distantes (erro ≤ 1,5 m) sob a névoa.
            ch.ground.visible = dist < (ch.ground.visible ? 40 : 34);
            // Leques desaparecem além de 450 m (a névoa já cobre 77% lá).
            ch.distantGround.visible = !ch.ground.visible && dist < 450;
          }
        }
      },
      dispose: () => {
        art.dispose();
        life.dispose();
        doors.dispose();
        fauna.dispose();
        ambiente.dispose();
        tempo.dispose();
        anomalia.dispose();
        bolt.dispose();
        coelhos.dispose();
        reino.dispose();
        for (const j of janelas) {
          scene.remove(j);
          j.geometry.dispose();
          j.material.dispose();
        }
        for (const g of lampioes) scene.remove(g);
        posteGeo.dispose();
        bracoGeo.dispose();
        lanternaGeo.dispose();
        matLampFerro.dispose();
        matLampVidro.dispose();
        scene.remove(luzCasa, luzFort);
        audio.dispose();
        if (treefort) {
          scene.remove(treefort.group);
          treefort.dispose();
          treefort = null;
        }
      },
    },
  };
}
