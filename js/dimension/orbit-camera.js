import * as T from "../vendor/three.module.js";
import { clamp, terrainHeight } from "./sector-data.js";
import { createCameraMotion } from "./camera-motion.js";

// Orbita em torno do corpo, não ao redor da origem. O input não teleporta a
// câmera. Apenas o recolhimento de segurança é imediato; a saída é amortecida.
export function createOrbitCamera(
  camera,
  solids,
  floorAt = terrainHeight,
  view = {},
) {
  const motion = createCameraMotion(),
    target = new T.Vector3(),
    desired = new T.Vector3(),
    dir = new T.Vector3();
  const previous = new T.Vector3(),
    ray = new T.Raycaster(),
    hits = [],
    candidates = [],
    segment = new T.Box3();
  // The authored collision proxies are static; most orbit rays only touch one chunk.
  const boxes = solids.map((mesh) => new T.Box3().setFromObject(mesh));
  let yaw = view.yaw ?? 0.3,
    pitch = view.pitch ?? 0.38,
    goalYaw = yaw,
    goalPitch = pitch,
    zoom = view.zoom ?? 7.25,
    goalZoom = zoom,
    initialized = false,
    obstructed = false;
  function input(dt, lockYaw = null) {
    const a = 1 - Math.exp(-dt * 19),
      delta = (x) => Math.atan2(Math.sin(x), Math.cos(x));
    if (lockYaw !== null)
      goalYaw += delta(lockYaw - goalYaw) * (1 - Math.exp(-dt * 4));
    yaw += delta(goalYaw - yaw) * a;
    pitch += (goalPitch - pitch) * a;
    zoom += (goalZoom - zoom) * a;
  }
  function shorten(point) {
    dir.copy(point).sub(target);
    const len = dir.length();
    if (len < 0.001) return;
    ray.set(target, dir.multiplyScalar(1 / len));
    ray.far = len;
    hits.length = 0;
    candidates.length = 0;
    segment
      .makeEmpty()
      .expandByPoint(target)
      .expandByPoint(point)
      .expandByScalar(0.001);
    for (let i = 0; i < solids.length; i++) {
      const o = solids[i];
      if (
        (o.visible || o.userData.cameraOnly) &&
        o.parent?.visible !== false &&
        boxes[i].intersectsBox(segment)
      )
        candidates.push(o);
    }
    ray.intersectObjects(candidates, false, hits);
    const hit = hits.find((h) => h.distance > 0.015);
    if (hit) {
      point
        .copy(target)
        .addScaledVector(dir, Math.max(0.015, hit.distance - 0.38));
      obstructed = true;
    }
  }
  function resolve(
    c,
    dt,
    {
      reducedMotion = false,
      combat = false,
      aimZoom = combat,
      stature = 1,
      entry = 1,
    } = {},
  ) {
    const f = motion.update(c, dt, { reducedMotion, combat, aimZoom, stature });
    target.set(c.x + f.lookX, c.y + f.lookY, c.z + f.lookZ);
    const intro = reducedMotion ? 0 : 1 - entry,
      az = yaw + intro * 0.8,
      el = clamp(pitch + f.pitchBias + intro * 0.62, -1.43, 1.43);
    const d = Math.max(2.4, zoom + f.distance) + intro * 17;
    desired.set(
      target.x + Math.sin(az) * Math.cos(el) * d,
      target.y + Math.sin(el) * d,
      target.z + Math.cos(az) * Math.cos(el) * d,
    );
    // É a profundidade contínua, não o rótulo NADO/SUBMERSO, que leva a lente
    // através da lâmina. Não cortar a câmera atual até a face de baixo num tick.
    function clearance(p, guide = false) {
      if (guide && (c.mode === "SUBMERSO" || c.mode === "NADO")) {
        const sea = c.space?.sea ?? 0;
        const t = clamp((sea - c.y - 0.6) / 1.7, 0, 1);
        const top = Math.max(sea + 0.27, p.y);
        p.y = top + (Math.min(sea - 0.37, p.y) - top) * t * t * (3 - 2 * t);
      }
      p.y = Math.max(p.y, floorAt(p.x, p.z) + 0.34);
    }
    obstructed = false;
    clearance(desired, true);
    shorten(desired);
    if (!initialized) {
      camera.position.copy(desired);
      initialized = true;
    } else {
      // Carry translation with the operator; smoothing orientation/framing must
      // not leave the actor behind the lens during an orbital boost.
      camera.position.x += c.x - previous.x;
      camera.position.y += c.y - previous.y;
      camera.position.z += c.z - previous.z;
      camera.position.lerp(desired, 1 - Math.exp(-dt * (combat ? 17 : 12)));
    }
    previous.set(c.x, c.y, c.z);
    clearance(camera.position);
    shorten(camera.position);
    camera.lookAt(target);
    if (Math.abs(camera.fov - f.fov) > 0.01) {
      camera.fov = f.fov;
      camera.updateProjectionMatrix();
    }
  }
  return {
    input,
    resolve,
    target,
    framing: motion.value,
    get yaw() {
      return yaw;
    },
    get pitch() {
      return pitch;
    },
    get obstructed() {
      return obstructed;
    },
    drag(dx, dy) {
      goalYaw -= dx * 0.006;
      goalPitch = clamp(goalPitch + dy * 0.004, -1.32, 1.32);
    },
    wheel(delta) {
      goalZoom = clamp(goalZoom + delta * 0.01, 3.2, 19);
    },
  };
}
