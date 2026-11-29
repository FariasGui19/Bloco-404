// Enquadramento em metros; o braço orbital aplica estas propostas ANTES da colisão.
import { clamp } from "./sector-data.js";
export function createCameraMotion() {
  const value = {
    mode: "land",
    lookX: 0,
    lookY: 1.15,
    lookZ: 0,
    distance: 0,
    fov: 58,
    pitchBias: 0,
  };
  return {
    value,
    update(
      c,
      dt,
      {
        reducedMotion = false,
        stature = 1,
        combat = false,
        aimZoom = combat,
      } = {},
    ) {
      const water = c.mode === "NADO" || c.mode === "SUBMERSO",
        space = c.mode === "ÓRBITA";
      const mode = space
        ? "space"
        : c.flying
          ? "air"
          : water
            ? "water"
            : c.boating
              ? "boat"
              : combat
                ? "combat"
                : "land";
      const v = c.speed || 0,
        a = 1 - Math.exp(-clamp(dt, 0, 0.1) * (combat ? 8 : 5));
      const lead = reducedMotion
        ? 0
        : space
          ? 0.115
          : c.flying
            ? 0.1
            : water
              ? 0.083
              : combat
                ? 0.025
                : 0.045;
      const baseHeight = water ? 0.54 : aimZoom ? 1.03 : space ? 1.16 : 1.15;
      const framing = space
        ? 2.3
        : c.flying
          ? 0.5
          : water
            ? -1.25
            : aimZoom
              ? -1.35
              : c.boating
                ? 1
                : 0;
      const pull = reducedMotion
        ? 0
        : space
          ? Math.min(1, v * 0.025)
          : c.flying
            ? Math.min(1.1, v * 0.05)
            : water
              ? Math.min(0.55, v * 0.05)
              : 0;
      const fov = reducedMotion
        ? 58
        : 58 +
          Math.min(
            space ? 6 : c.flying ? 5 : water ? 3 : 2,
            v * (c.flying ? 0.18 : 0.12),
          );
      value.mode = mode;
      value.lookX +=
        (clamp((c.travelX ?? c.vx ?? 0) * lead, -2, 2) - value.lookX) * a;
      value.lookZ +=
        (clamp((c.travelZ ?? c.vz ?? 0) * lead, -2, 2) - value.lookZ) * a;
      value.lookY +=
        (baseHeight +
          (stature - 1) * 0.65 +
          (reducedMotion ? 0 : clamp((c.vy || 0) * 0.045, -0.48, 0.5)) -
          value.lookY) *
        a;
      value.distance +=
        (framing + pull + (stature - 1) * 1.25 - value.distance) * a;
      value.pitchBias +=
        ((water ? -0.16 : space ? -0.09 : 0) - value.pitchBias) * a;
      value.fov += (fov - value.fov) * a;
      return value;
    },
  };
}
