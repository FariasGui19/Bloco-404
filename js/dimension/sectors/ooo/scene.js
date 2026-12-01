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
import { model } from "./space.js";
import { scenery } from "./scenery.js";
import { createLife } from "./life.js";
import { createDoors } from "./doors.js";
import { criarFauna } from "./anim.js";
import { loadTreefortGLB } from "./treefort-glb.js";
export function createOooScene() {
  const scene = new T.Scene(),
    skyColor = new T.Color("#c6e3da"),
    under = new T.Color("#579b9b");
  scene.background = skyColor;
  // Mundo 1,5× maior: a névoa recua junto, e o clima do bioma a ajusta.
  scene.fog = new T.Fog(skyColor, 150, 520);
  const sky = new T.Mesh(
    new T.SphereGeometry(800, 32, 17),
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
  // Fumaça leve da chaminé do fort: um sprite recortado que balança devagar,
  // ancorado no BOCAL real da chaminé do GLB (fort-tex22/25/26: topo medido
  // em −36.0, 45.0, −9.8) — nunca solto no meio da copa.
  const smokeMat = new T.SpriteMaterial({ transparent: true, opacity: 0.9 });
  smokeMat.map = new T.TextureLoader().load(
    new URL(
      "../../../../assets/sprites/terra-de-ooo/fumaca-da-chamine.png",
      import.meta.url,
    ).href,
    undefined,
    undefined,
    () => smokeMat.map && (smokeMat.map = null),
  );
  smokeMat.map.colorSpace = T.SRGBColorSpace;
  smokeMat.map.magFilter = T.NearestFilter;
  const smoke = new T.Sprite(smokeMat);
  smoke.scale.set(3.4, 3.4, 1);
  smoke.position.set(-36.0, 46.6, -9.8);
  smoke.renderOrder = 5;
  scene.add(smoke);
  const smokeBaseY = smoke.position.y;
  const art = scenery(scene, chunks, model);
  const life = createLife(scene);
  const doors = createDoors(scene, model.entrances);
  // Fauna animada das Terras Gramadas: 10 folhas instanciadas (um draw por
  // folha, quadros no shader — nada por frame na CPU).
  const fauna = criarFauna(scene, water.uniforms);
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
      water.uniforms.uTime.value = reduced ? 0 : time;
      brooks.uniforms.uTime.value = reduced ? 0 : time;
      magma.uniforms.uTime.value = reduced ? 0 : time;
      life.update(time, reduced, c);
      // Nuvens do horizonte derivam devagar em volta do continente.
      if (!reduced) art.horizon.rotation.y = time * 0.0035;
      // A fumaça da chaminé sobe e balança; com movimento reduzido, parada.
      smoke.position.y =
        smokeBaseY + (reduced ? 0 : Math.sin(time * 0.8) * 0.45);
      smokeMat.opacity = reduced ? 0.55 : 0.75 + 0.15 * Math.sin(time * 0.5);
    },
    environment: {
      setCamera(camera, below, _y, renderer) {
        if (submerged !== below) {
          submerged = below;
          sky.visible = !below;
          camera.far = below ? 48 : 900;
          camera.updateProjectionMatrix();
          water.uniforms.sub.value = below ? 1 : 0;
        }
        // Clima por bioma: cor e alcance da névoa, horizonte do céu e do mar.
        const air = life.frame(camera, below, renderer);
        scene.background = below ? under : skyColor;
        skyColor.copy(life.fogColor);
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
        scene.fog.near = air.near;
        scene.fog.far = air.far;
        water.uniforms.mist.value.copy(life.fogColor);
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
        if (treefort) {
          scene.remove(treefort.group);
          treefort.dispose();
          treefort = null;
        }
      },
    },
  };
}
