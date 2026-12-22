import * as T from "../../../vendor/three.module.js";
import { POIS, ROUTES } from "./geography.js";
import { landscape, paths, ocean, mapPalette } from "./terrain.js";
import { model } from "./space.js";
import { scenery } from "./scenery.js";
export function createOooScene() {
  const scene = new T.Scene(),
    skyColor = new T.Color("#c6e3da"),
    under = new T.Color("#579b9b");
  scene.background = skyColor;
  scene.fog = new T.Fog(skyColor, 104, 360);
  const sky = new T.Mesh(
    new T.SphereGeometry(530, 32, 17),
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
  scene.add(new T.HemisphereLight("#fff9e6", "#ccbf9f", 1.63));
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
  scene.add(paths());
  const water = ocean();
  scene.add(water.mesh);
  const art = scenery(scene, chunks, model);
  for (const ch of chunks) ch.bounds = new T.Box3().setFromObject(ch.group);
  const frustum = new T.Frustum(),
    vp = new T.Matrix4();
  let submerged = null;
  return {
    scene,
    chunks,
    cameraSolids: art.proxies,
    layout: { pois: POIS, routes: ROUTES, mapPalette },
    update(c, time, reduced) {
      water.uniforms.uTime.value = reduced ? 0 : time;
    },
    environment: {
      setCamera(camera, below) {
        if (submerged !== below) {
          submerged = below;
          sky.visible = !below;
          camera.far = below ? 48 : 720;
          camera.updateProjectionMatrix();
          scene.background = below ? under : skyColor;
          scene.fog.color.copy(scene.background);
          scene.fog.near = below ? 3 : 104;
          scene.fog.far = below ? 42 : 360;
          water.uniforms.sub.value = below ? 1 : 0;
        }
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
            ch.ground.visible = dist < (ch.ground.visible ? 70 : 63);
            ch.distantGround.visible = !ch.ground.visible;
          }
        }
      },
      dispose: () => art.dispose(),
    },
  };
}
