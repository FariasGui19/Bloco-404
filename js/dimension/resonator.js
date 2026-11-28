// Bancada de calibração local, não um inimigo 2D. Não concede XP, não mexe
// em quests/loot. Distância e linha de contato são avaliadas no beat de impacto.
import * as T from "../vendor/three.module.js";
import { blocked, groundAt } from "./sector-data.js";
import { rollBasicAttack } from "../game/rpg.js";

export const RESONATOR = Object.freeze({ x: 3.4, z: 21.5 });
export function strikeReaches(c, action, target, solid = blocked) {
  const y = c.y + (c.mode === "NADO" || c.mode === "SUBMERSO" ? 0.38 : 1.05);
  const dx = target.x - c.x,
    dy = target.y - y,
    dz = target.z - c.z;
  const planar = Math.hypot(dx, dz),
    d = Math.hypot(planar, dy);
  if (
    d > action.stats.range + 0.32 ||
    Math.abs(dy) > 1.15 ||
    (planar > 0.15 &&
      (dx * Math.sin(action.yaw) + dz * Math.cos(action.yaw)) / planar < 0.55)
  )
    return false;
  const steps = Math.ceil(d / 0.22);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (solid(c.x + t * dx, y + t * dy, c.z + t * dz, 0.06, 0.12)) return false;
  }
  return true;
}

export function createResonator(
  scene,
  position = RESONATOR,
  floorAt = groundAt,
  solid = blocked,
) {
  const { x, z } = position,
    floor = floorAt(x, z),
    target = { x, z, y: floor + 1.05 };
  const root = new T.Group();
  root.name = "ressonador-de-treino";
  root.position.set(x, floor, z);
  scene.add(root);
  const frame = new T.MeshStandardMaterial({
    color: 0x324a58,
    roughness: 0.76,
  });
  const signal = new T.MeshBasicMaterial({
    color: 0xffcf81,
    toneMapped: false,
  });
  const foot = new T.Mesh(new T.CylinderGeometry(0.13, 0.4, 0.75, 6), frame);
  foot.position.y = 0.375;
  const ring = new T.Mesh(new T.TorusGeometry(0.37, 0.042, 6, 28), signal);
  ring.position.y = 1.05;
  ring.rotation.y = -0.65;
  // Só o cristal emite luz no contato; a base fica como referência de volume.
  const crystal = new T.MeshStandardMaterial({
    color: 0x59919a,
    emissive: 0x69ccff,
    emissiveIntensity: 0,
    roughness: 0.48,
  });
  const core = new T.Mesh(new T.OctahedronGeometry(0.21), crystal);
  core.position.y = 1.05;
  root.add(foot, ring, core);
  const capacity = 36;
  let charge = capacity,
    rearm = 0,
    pulse = 0,
    lastHit = null;
  return {
    target,
    capacity,
    get lastHit() {
      return lastHit;
    },
    strike(c, action, rng) {
      if (
        rearm > 0 ||
        lastHit?.serial === action.serial ||
        !strikeReaches(c, action, target, solid)
      )
        return null;
      const roll = rollBasicAttack(action.stats, rng);
      charge = Math.max(0, charge - roll.total);
      if (charge === 0) rearm = 1.4;
      lastHit = {
        ...roll,
        charge,
        serial: action.serial,
      };
      pulse = 1;
      return lastHit;
    },
    update(dt, time, reduced) {
      pulse = Math.max(0, pulse - dt * 2.8);
      if (rearm > 0) {
        rearm = Math.max(0, rearm - dt);
        if (rearm === 0) charge = capacity;
      }
      core.scale.setScalar(0.53 + (0.47 * charge) / capacity);
      signal.color.setHex(
        rearm > 0 ? 0x526579 : pulse > 0.05 ? 0xcaefff : 0xffcf81,
      );
      ring.scale.setScalar(1 + (reduced ? 0 : pulse * 0.38));
      core.rotation.y = reduced ? 0 : time * 0.55 + pulse * 0.6;
      crystal.emissiveIntensity = pulse * (reduced ? 0.4 : 0.85);
    },
  }; // materiais e geometrias pertencem à árvore do mundo
}
