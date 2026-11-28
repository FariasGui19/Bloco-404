import { ABILITY_ART, SPRITE_CATALOG, operatorSkin } from "./sprite-catalog.js";
import { createSpriteEntity } from "./sprite-entity.js";
import { createSpriteEffects } from "./sprite-effects.js";
import { NUCLEO_FORMS } from "../data/nucleo-forms.js";
import { TRANSFORM_SHEETS } from "../data/transform-animation.js";
import { groundAt, profileFor, clamp } from "./sector-data.js";

// Somente leitura. A duração da entrada, da volta automática e das habilidades
// pertence a operator-actions; só repouso/locomoção têm relógio de loop próprio.
export function operatorPlayback(progress, player, c, action) {
  const appearance = operatorSkin(progress, player),
    swimming = ["NADO", "SUBMERSO"].includes(c.mode);
  const medium = c.boating
    ? "boat"
    : c.mode === "ÓRBITA"
      ? "space"
      : c.flying
        ? "air"
        : swimming
          ? "water"
          : "land";
  const state = c.boating
    ? "boat"
    : c.flying
      ? medium === "space"
        ? "space"
        : "flight"
      : swimming
        ? "swim"
        : !c.grounded
          ? c.vy > 0
            ? "rise"
            : "fall"
          : c.mode === "ESCALADA"
            ? "climb"
            : c.speed > 0.25
              ? "walk"
              : "idle";
  const boosted = c.dash > 0 || c.actionBoost > 0 || c.boosting;
  const moving = c.speed > 0.4;
  let skin = appearance,
    clip = "idle",
    phase = null,
    effect = null;
  if (swimming)
    clip = boosted
      ? "surge"
      : !moving
        ? "tread"
        : c.mode === "SUBMERSO"
          ? "dive"
          : "swim";
  else if (c.flying)
    clip = boosted ? "boostFlight" : moving ? "flight" : "hover";
  else if (state === "rise" || state === "fall") clip = state;
  else if (state !== "boat" && state !== "idle")
    clip = boosted ? "boost" : "walk";
  if (!SPRITE_CATALOG[skin]?.clips[clip])
    clip = swimming ? "swim" : c.flying ? "flight" : "idle";
  const active =
    action?.remaining > 0 &&
    (!action.archetype || action.archetype === progress.archetype);
  const u = active ? clamp(1 - action.remaining / action.duration, 0, 1) : 0;
  if (active) {
    phase = u;
    if (action.id === "transform") {
      const t = action.returning ? 1 - u : u;
      skin = (action.returning ? action.from : action.to) || appearance;
      clip = effect = "transform";
      phase = t;
      if (progress.archetype === "nucleo_dez_forma") {
        if (t < 0.56) {
          skin = "civil";
          clip = "bracelet";
          phase = t / 0.56;
        } else phase = (t - 0.56) / 0.44;
      }
    } else if (ABILITY_ART[action.id]) {
      const art = ABILITY_ART[action.id];
      // O uso rápido sem traje tem a execução momentânea do kit, não equipa o traje.
      if (skin === "civil")
        skin = TRANSFORM_SHEETS[progress.archetype]?.suit || "civil";
      clip = art[action.variant ?? 0];
      effect = art[3];
      if (!SPRITE_CATALOG[skin]?.clips[clip]) clip = "pulse";
    } else if (action.id === "select" || action.id === "interact")
      clip = effect = action.id;
  }
  return { appearance, skin, clip, phase, effect, u, medium, state, moving };
}
export function createSpriteOperator({ scene, state, store, sound }) {
  const entity = createSpriteEntity({
    catalog: SPRITE_CATALOG,
    store,
    groundAt,
  });
  const effects = createSpriteEffects(scene);
  scene.add(entity.root);
  entity.root.name = "operator";
  const identity = (entity.root.userData.identity = {});
  const pose = { state: "idle", bob: 0, lean: 0, stretch: 1 };
  let seconds = 0,
    previousKey = null,
    grounded = true,
    impact = 0,
    lastVy = 0,
    lastVx = 0,
    lastVz = 0,
    serial = null,
    lastKit;
  function animate(c, camera, dt, { reducedMotion, action, visualDt = dt }) {
    const { progress, player } = state,
      p = operatorPlayback(progress, player, c, action);
    const kit = progress.archetype;
    if (lastKit !== kit) {
      for (const id of [
        "civil",
        ...(kit === "nucleo_dez_forma"
          ? Object.keys(NUCLEO_FORMS)
          : [TRANSFORM_SHEETS[kit]?.suit]),
      ])
        store.get(SPRITE_CATALOG[id]?.url);
      lastKit = kit;
    }
    Object.assign(identity, {
      archetype: kit,
      form: Object.hasOwn(NUCLEO_FORMS, p.appearance) ? p.appearance : null,
      clothing: p.appearance === "civil" ? "civilian" : p.appearance,
      skin: p.appearance,
    });
    const key = p.skin + ":" + p.clip;
    if (key !== previousKey) seconds = 0;
    else
      seconds +=
        visualDt * (p.clip === "walk" ? clamp(c.speed / 6, 0.65, 1.65) : 1);
    previousKey = key;
    const a = 1 - Math.exp(-dt * 12);
    if (!grounded && c.grounded)
      impact = Math.min(0.18, Math.abs(lastVy) * 0.018);
    impact *= Math.exp(-dt * 11);
    grounded = c.grounded;
    lastVy = c.vy;
    const yaw = Math.atan2(camera.position.x - c.x, camera.position.z - c.z);
    const vx = c.travelX ?? c.vx,
      vz = c.travelZ ?? c.vz;
    const lateral = vx * Math.cos(yaw) - vz * Math.sin(yaw);
    const accel =
      ((vx - lastVx) * Math.cos(yaw) - (vz - lastVz) * Math.sin(yaw)) /
      Math.max(dt, 0.001);
    lastVx = vx;
    lastVz = vz;
    pose.state = p.state;
    const climbing =
      c.flying || p.medium === "water"
        ? Math.sign(lateral) * clamp(c.vy * 0.037, -0.35, 0.35)
        : 0;
    pose.lean = reducedMotion
      ? 0
      : pose.lean +
        (clamp(-0.007 * lateral - 0.0018 * accel + climbing, -0.4, 0.4) -
          pose.lean) *
          a;
    const breath =
      p.state === "idle" && !p.effect ? 0.009 * Math.sin(seconds * 2.6) : 0;
    pose.stretch = reducedMotion
      ? 1
      : pose.stretch +
        (1 +
          breath +
          Math.min(0.1, Math.abs(c.vy) * 0.012) -
          impact -
          pose.stretch) *
          a;
    const stride = Math.sin(seconds * Math.PI * 6);
    pose.bob = reducedMotion
      ? 0
      : p.state === "walk"
        ? Math.abs(stride) * 0.037
        : p.medium === "water" || c.flying
          ? Math.sin(seconds * 3.8) * 0.04
          : 0;
    let lift = c.boating ? 0.58 : c.flying ? 0.3 : 0;
    // O tirante da forma ereta cruza a água no peito; não "caminhar" sobre ela.
    if (p.medium === "water") lift = p.effect ? -0.74 : 0;
    entity.update(c, camera, {
      ...p,
      seconds,
      lean: pose.lean,
      bob: pose.bob + lift,
      stretch: pose.stretch,
      foreshorten:
        (c.flying || p.medium === "water") && !p.effect
          ? 1 - Math.min(0.16, c.speed * 0.006)
          : 1,
      radius: p.appearance === "forma_bruta" ? 0.72 : 0.47,
    });
    if (p.effect && action.serial !== serial) {
      serial = action.serial;
      if (p.effect === "transform")
        sound(action.returning ? "revert" : "transform");
      else if (ABILITY_ART[action.id])
        sound(
          ["scan", "ward", "link", "tide", "echo"].includes(p.effect)
            ? "scan"
            : "skill",
        );
    }
    effects.update(c, dt, {
      ...p,
      serial: action.serial,
      accent:
        p.appearance === "forma_bruta" ? 0xffba4d : profileFor(progress).accent,
      reduced: reducedMotion,
    });
  }
  return {
    ...entity,
    pose,
    effects,
    animate,
    dispose() {
      effects.dispose();
      entity.dispose();
    },
  };
}

// Um segundo ator de verdade usa o mesmo renderizador, sem controller nem player/save.
export function createNexoSurveyor(scene, store) {
  const actor = createSpriteEntity({
    catalog: SPRITE_CATALOG,
    store,
    groundAt,
  });
  const body = { x: -4.2, z: 19.8, y: groundAt(-4.2, 19.8), yaw: 0.6 };
  scene.add(actor.root);
  actor.root.name = "nexo-surveyor";
  let near = false,
    greeting = 0;
  return {
    ...actor,
    animate(c, camera, dt) {
      const d = Math.hypot(c.x - body.x, c.z - body.z, c.y - body.y);
      actor.root.visible = d < 55;
      if (!actor.root.visible) {
        near = false;
        return;
      }
      if (d < 5 && !near) {
        near = true;
        greeting = 1.1;
      }
      if (d > 7) near = false;
      greeting = Math.max(0, greeting - dt);
      const target = near ? Math.atan2(c.x - body.x, c.z - body.z) : 0.6;
      body.yaw +=
        Math.atan2(Math.sin(target - body.yaw), Math.cos(target - body.yaw)) *
        (1 - Math.exp(-dt * 5));
      actor.update(body, camera, {
        skin: "nexo",
        clip: greeting > 0 ? "wave" : near ? "idle" : "tablet",
        seconds: 0,
        radius: 0.38,
      });
    },
  };
}
