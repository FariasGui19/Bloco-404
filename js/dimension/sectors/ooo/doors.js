import * as T from "../../../vendor/three.module.js";
import { groundAt } from "./space.js";
import { terrainHeight } from "./geography.js";
// Acessos externos sinalizados: folhas de porta que se abrem para FORA do
// vão quando o operador chega perto e faróis luminosos esféricos (nada de
// losangos soltos) que pairam baixos sobre cada entrada.
// Tudo em duas malhas instanciadas (2 draw calls para o mundo inteiro).
const NEAR = 2.8,
  OPEN = 5,
  SEEN = 34;
export function createDoors(scene, entrances) {
  const doors = entrances.filter((e) => e.door);
  const leafMat = new T.MeshLambertMaterial({ color: "#ffffff" });
  const leaves = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    leafMat,
    Math.max(1, doors.length),
  );
  leaves.count = doors.length;
  leaves.frustumCulled = false;
  leaves.name = "ooo-portas";
  const color = new T.Color();
  doors.forEach((e, i) => leaves.setColorAt(i, color.set(e.door.color)));
  const beacons = new T.InstancedMesh(
    new T.SphereGeometry(0.42, 10, 8),
    new T.MeshBasicMaterial({ color: "#ffffff", fog: true }),
    Math.max(1, entrances.length),
  );
  beacons.count = entrances.length;
  beacons.frustumCulled = false;
  beacons.name = "ooo-farois";
  entrances.forEach((e, i) => beacons.setColorAt(i, color.set(e.color)));
  scene.add(leaves, beacons);
  const open = new Float32Array(doors.length),
    held = new Uint8Array(doors.length),
    m = new T.Matrix4(),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    v = new T.Vector3(),
    s = new T.Vector3();
  const top = (e) => (e.door ? e.door.y + e.door.h + 1.0 : e.y + 2.8);
  function place(reduced, time, c) {
    doors.forEach((e, i) => {
      const d = e.door,
        a = -(open[i] * Math.PI) / 2.1,
        tx = Math.cos(d.yaw),
        tz = -Math.sin(d.yaw),
        hx = d.x - (tx * d.w) / 2,
        hz = d.z - (tz * d.w) / 2,
        yaw = d.yaw + a;
      // Dobradiça na quina esquerda: a folha gira para DENTRO do vão.
      q.setFromAxisAngle(up, yaw);
      v.set(
        hx + (Math.cos(yaw) * d.w) / 2,
        d.y + d.h / 2,
        hz - (Math.sin(yaw) * d.w) / 2,
      );
      s.set(d.w, d.h, 0.16);
      leaves.setMatrixAt(i, m.compose(v, q, s));
    });
    leaves.instanceMatrix.needsUpdate = true;
    entrances.forEach((e, i) => {
      const dist = c ? Math.hypot(c.x - e.x, c.z - e.z) : Infinity,
        near = dist < SEEN,
        bob = reduced ? 0 : Math.sin(time * 1.6 + i) * 0.16,
        k = near ? 1 + 0.5 * (1 - Math.min(1, dist / SEEN)) : 0.75;
      q.setFromAxisAngle(up, reduced ? 0 : time * 0.9 + i);
      v.set(e.x, top(e) + bob, e.z);
      s.set(k, k * 1.25, k);
      beacons.setMatrixAt(i, m.compose(v, q, s));
    });
    beacons.instanceMatrix.needsUpdate = true;
  }
  place(true, 0, null);
  function near(c) {
    let best = null,
      bestD = NEAR;
    for (const e of entrances) {
      const d = Math.hypot(c.x - e.x, c.z - e.z);
      if (d < bestD && Math.abs(c.y - e.y) < 2.6) {
        best = e;
        bestD = d;
      }
    }
    return best;
  }
  return {
    list: entrances,
    near,
    isOpen: (id) => {
      const i = doors.findIndex((e) => e.id === id);
      return i >= 0 && open[i] > 0.5;
    },
    prompt(e) {
      return e.lift ? `E · ${e.name}` : `E · ${e.name} · ${e.kind}`;
    },
    // Retorna a mensagem do acesso; escadas levam o operador ao outro patamar.
    use(e, c) {
      const i = doors.indexOf(e);
      if (i >= 0) held[i] = 1;
      if (e.lift && c) {
        const l = e.lift,
          floor = l.ground ? terrainHeight(l.x, l.z) + 0.5 : l.y + 0.3;
        c.x = l.x;
        c.z = l.z;
        c.y = groundAt(l.x, l.z, floor);
        c.vy = 0;
        c.grounded = true;
        return `${e.name} · ${e.note}`;
      }
      return `${e.name.toUpperCase()} · ${e.note}`;
    },
    update(c, time, reduced, dt = 1 / 60) {
      doors.forEach((e, i) => {
        const d = Math.hypot(c.x - e.x, c.z - e.z),
          want = held[i] || (d < OPEN && Math.abs(c.y - e.y) < 3) ? 1 : 0;
        if (held[i] && d > OPEN * 2) held[i] = 0;
        open[i] = reduced
          ? want
          : open[i] + (want - open[i]) * (1 - Math.exp(-dt * 6));
      });
      place(reduced, time, c);
    },
    dispose() {
      leaves.geometry.dispose();
      leafMat.dispose();
      beacons.geometry.dispose();
      beacons.material.dispose();
    },
  };
}
