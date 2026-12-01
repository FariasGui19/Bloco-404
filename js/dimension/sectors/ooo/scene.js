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
import { PARAMS_NEOUA } from "./geography.js";
import { model } from "./space.js";
import { scenery } from "./scenery.js";
import { createLife } from "./life.js";
import { createDoors } from "./doors.js";
import { criarFauna } from "./anim.js";
import { criarEcossistema, ECOS, COR_CHUVA } from "./ecossistema.js";
import { criarRotina } from "./fauna-rotina.js";
import { criarAmbiente } from "./ambiente.js";
import { criarAudio } from "./audio.js";
import { loadTreefortGLB } from "./treefort-glb.js";
export function createOooScene() {
  const scene = new T.Scene(),
    skyColor = new T.Color("#c6e3da"),
    under = new T.Color("#579b9b");
  scene.background = skyColor;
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
      fragmentShader: `uniform vec3 zen,mid,rim,sun;varying vec3 direction;void main(){vec3 n=normalize(direction);vec3 col=mix(rim,mid,smoothstep(-.055,.27,n.y));col=mix(col,zen,smoothstep(.18,.88,n.y));float d=distance(n,normalize(vec3(-.52,.52,-.79)));col=mix(col,sun,(1.-smoothstep(.037,.040,d))*.94+.07*(1.-smoothstep(.04,.23,d)));gl_FragColor=vec4(col,1.);\n#include <colorspace_fragment>\n}`,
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
    }
  });
  for (const ch of chunks) ch.bounds = new T.Box3().setFromObject(ch.group);
  const frustum = new T.Frustum(),
    vp = new T.Matrix4();
  let submerged = null;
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
      // Nuvens do horizonte derivam devagar em volta do continente.
      if (!reduced) art.horizon.rotation.y = time * 0.0035;
      // Ambiente vivo (partículas, lírios, luz) — movimento no shader.
      ambiente.update(c, time, reduced);
      audio.update(c);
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
        skyColor.copy(life.fogColor).lerp(COR_CHUVA, ECOS.cinza);
        // Clima também na luz e no zênite: breu na Floresta Negra, calor no
        // Fogo, frio no Gelado. Intensidade limitada (0,7–1,05) sem estourar.
        sky.material.uniforms.zen.value.copy(life.skyTone);
        sky.material.uniforms.mid.value
          .copy(life.skyTone)
          .lerp(life.fogColor, 0.55);
        hemi.color.copy(life.lightTone);
        hemi.intensity = 1.63 * life.current.lux;
        sun.intensity = 1.75 * life.current.lux;
        if (below) under.copy(life.fogColor);
        scene.fog.color.copy(life.fogColor);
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
        water.uniforms.mist.value.copy(life.fogColor).lerp(COR_CHUVA, ECOS.cinza);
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
