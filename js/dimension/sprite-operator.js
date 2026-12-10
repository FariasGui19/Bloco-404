import { ABILITY_ART, SPRITE_CATALOG, operatorSkin } from "./sprite-catalog.js";
import { ownsEffect } from "../data/operator-context.js";
import { OPERATOR_LIBRARY } from "./pose-library.js";
import { createSpriteEntity } from "./sprite-entity.js";
import { createSpriteEffects } from "./sprite-effects.js";
import { NUCLEO_FORMS } from "../data/nucleo-forms.js";
import { TRANSFORM_SHEETS } from "../data/transform-animation.js";
import { groundAt, profileFor, clamp } from "./sector-data.js";

// Somente leitura. A duração da entrada, da volta automática e das habilidades
// pertence a operator-actions; só repouso/locomoção têm relógio de loop próprio.
export function operatorPlayback(
  progress,
  player,
  c,
  action,
  library = OPERATOR_LIBRARY,
  transitionClip = null,
) {
  const { base, motion = {}, painted = {} } = library;
  const appearance = operatorSkin(progress, player),
    swimming = !c.boating && !c.flying && ["NADO", "SUBMERSO"].includes(c.mode);
  const medium = c.boating
    ? "boat"
    : c.flying && c.mode === "ÓRBITA"
      ? "space"
      : c.flying
        ? "air"
        : swimming
          ? "water"
          : "land";
  // Na malha inclinada há pequenos trechos balísticos entre triângulos. Não
  // alternar marcha/queda a cada batida; não mudar a colisão, o salto ou o cais.
  const onFoot =
    c.grounded ||
    (medium === "land" &&
      c.speed > 0.25 &&
      c.vy <= 0 &&
      c.vy > -3.5 &&
      c.space &&
      c.y - c.space.groundAt(c.x, c.z, c.y + 0.25) < 0.32);
  const state = c.boating
    ? "boat"
    : c.flying
      ? medium === "space"
        ? "space"
        : "flight"
      : swimming
        ? "swim"
        : !onFoot
          ? c.vy > 0
            ? "rise"
            : "fall"
          : c.mode === "ESCALADA"
            ? "climb"
            : c.speed > 0.25
              ? "walk"
              : "idle";
  const boosted = c.running || c.dash > 0 || c.actionBoost > 0 || c.boosting;
  const moving = c.speed > 0.4;
  let skin = appearance,
    clip = "idle",
    phase = null,
    effect = null;
  if (swimming)
    clip =
      boosted && moving
        ? "surge"
        : !moving
          ? "tread"
          : Math.abs(c.vy) >
                Math.max(
                  1.1,
                  1.45 * Math.hypot(c.travelX ?? c.vx, c.travelZ ?? c.vz),
                ) && painted[skin]?.swimDown
            ? c.vy < 0
              ? "swimDown"
              : "swimRise"
            : c.mode === "SUBMERSO"
              ? "dive"
              : "swim";
  else if (c.flying)
    clip =
      boosted && moving
        ? "boostFlight"
        : !moving
          ? "hover"
          : Math.abs(c.vy) > 1 &&
              Math.abs(c.vy) >
                1.35 * Math.hypot(c.travelX ?? c.vx, c.travelZ ?? c.vz)
            ? c.vy > 0
              ? "ascent"
              : "descent"
            : "flight";
  else if (state === "rise" || state === "fall") clip = state;
  else if (state !== "boat" && state !== "idle")
    clip = boosted ? "boost" : "walk";
  if (
    transitionClip &&
    (painted[skin]?.[transitionClip] ||
      motion[skin]?.[transitionClip] ||
      base[skin]?.clips[transitionClip])
  )
    clip = transitionClip;
  if (
    !painted[skin]?.[clip] &&
    !motion[skin]?.[clip] &&
    !base[skin]?.clips[clip]
  )
    clip = swimming ? "swim" : c.flying ? "flight" : "idle";
  const active =
    action?.remaining > 0 &&
    (!ABILITY_ART[action.id] || ownsEffect(progress.archetype, action)) &&
    (action.id !== "select" || progress.archetype === "nucleo_dez_forma") &&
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
    } else if (action.id === "basic") {
      clip = "basic";
      effect = "strike";
      // O instante de contato da marreta chega mais tarde que o da garra.
      const beat = action.contactAt;
      phase =
        u < beat ? (0.4 * u) / beat : 0.4 + (0.6 * (u - beat)) / (1 - beat);
    } else if (ABILITY_ART[action.id]) {
      const art = ABILITY_ART[action.id];
      // O uso rápido sem traje tem a execução momentânea do kit, não equipa o traje.
      if (skin === "civil")
        skin = TRANSFORM_SHEETS[progress.archetype]?.suit || "civil";
      clip = art[action.variant ?? 0];
      effect = art[3];
      if (
        !painted[skin]?.[clip] &&
        !motion[skin]?.[clip] &&
        !base[skin]?.clips[clip]
      )
        clip = "pulse";
    } else if (action.id === "interact") {
      // Recolher um selo/abrir uma caixa não é atacar, escanear nem montar traje.
      if (state === "idle" && painted[skin]?.interact) clip = "interact";
      else phase = null; // em água/ar, continuar a braçada/voo corrente
    } else if (action.id === "select") clip = effect = "select";
  }
  const alternate =
    clip === "swimRise" ? "tread" : clip === "swimDown" ? "dive" : clip;
  const motionPage = motion[skin]?.[alternate];
  const backupClip = base[skin]?.clips[alternate]
    ? alternate
    : swimming
      ? "swim"
      : c.flying
        ? "flight"
        : "idle";
  return {
    appearance,
    skin,
    clip,
    phase,
    effect,
    u,
    medium,
    state,
    moving,
    motionPage,
    motionClip: alternate,
    painted: painted[skin]?.[clip],
    backupClip,
  };
}
export function createSpriteOperator({
  scene,
  state,
  store,
  sound,
  library = OPERATOR_LIBRARY,
  floor = groundAt,
}) {
  const entity = createSpriteEntity({
    catalog: library.base,
    store,
    groundAt: floor,
  });
  const effects = createSpriteEffects(scene);
  scene.add(entity.root);
  entity.root.name = "operator";
  const identity = (entity.root.userData.identity = {});
  const pose = { state: "idle", bob: 0, lean: 0, stretch: 1 };
  let seconds = 0,
    paintPhase = 0,
    cadence = 1,
    previousKey = null,
    previousGaitRate = 0,
    grounded = true,
    impact = 0,
    lastVy = 0,
    lastVx = 0,
    lastVz = 0,
    serial = null,
    warmedGround,
    lastKit,
    fluidYaw,
    previousMedium,
    changeAge = 1,
    fromMedium,
    chestLevel,
    floatClock = 0;

  function animate(c, camera, dt, { reducedMotion, action, visualDt = dt }) {
    const { progress, player } = state,
      kit = progress.archetype;
    const water =
      !c.boating && !c.flying && (c.mode === "NADO" || c.mode === "SUBMERSO");
    const medium = c.boating
      ? "boat"
      : c.flying
        ? "air"
        : water
          ? "water"
          : "land";
    if (lastKit !== kit) {
      previousMedium = undefined;
      chestLevel = undefined;
      fluidYaw = undefined;
    }
    if (medium !== previousMedium) {
      fromMedium = previousMedium;
      previousMedium = medium;
      changeAge = fromMedium ? 0 : 1;
    }
    changeAge += dt;
    // Primeiro apoiar as mãos ao entrar na água, abrir os joelhos ao decolar,
    // frear antes da queda ao desligar F. Um golpe/T nunca espera por esta frase.
    const bridge =
      changeAge < 0.2 && !c.boating
        ? water
          ? "tread"
          : c.flying
            ? "ascent"
            : fromMedium === "water"
              ? "tread"
              : fromMedium === "air" && !c.grounded
                ? "descent"
                : null
        : null;
    const p = operatorPlayback(progress, player, c, action, library, bridge);
    if (c.flying || water) visualDt = Math.min(visualDt, 0.1);
    if (lastKit !== kit) {
      for (const id of [
        "civil",
        ...(kit === "nucleo_dez_forma"
          ? Object.keys(NUCLEO_FORMS)
          : [TRANSFORM_SHEETS[kit]?.suit]),
      ])
        store.get(library.base[id]?.url);
      lastKit = kit;
    }
    if (p.medium === "land" && warmedGround !== p.appearance) {
      warmedGround = p.appearance;
      // O primeiro X não espera todo o download de uma folha durante o golpe.
      const hit = library.painted?.[p.appearance]?.basic?.pages.right;
      if (hit) store.get(hit.url, true);
    }
    Object.assign(identity, {
      archetype: kit,
      form: Object.hasOwn(NUCLEO_FORMS, p.appearance) ? p.appearance : null,
      clothing: p.appearance === "civil" ? "civilian" : p.appearance,
      skin: p.appearance,
    });
    const suspended = c.flying || water || bridge === p.clip;
    const free = suspended && !p.effect;
    // Cadência visual independente da simulação, mas um redraw parado não
    // move as solas e um draw muito lento não salta de contato a contato.
    const travelClock =
      p.medium === "land" && (p.clip === "walk" || p.clip === "boost");
    // A arrancada terrestre dura só 220 ms. Entrar pelo pé que já estava
    // apoiado, em vez de reiniciar sempre nos mesmos três primeiros desenhos.
    const gaitRate = travelClock && p.painted?.views.front?.fps;
    const key = p.skin + ":" + (gaitRate ? "stride" : free ? p.medium : p.clip);
    if (key !== previousKey) seconds = 0;
    else {
      if (gaitRate && previousGaitRate && gaitRate !== previousGaitRate)
        seconds *= previousGaitRate / gaitRate;
      // A passada segue distância resolvida (após colisão). Nem a espera de
      // decode nem o tempo de parede de um frame lento faz o sapato escorregar.
      const groundSpeed =
        c.travelX != null && c.travelZ != null
          ? Math.hypot(c.travelX, c.travelZ)
          : c.speed;
      seconds += travelClock
        ? dt * Math.min(2, groundSpeed / (p.clip === "boost" ? 11 : 6))
        : visualDt * (free ? 0.85 + Math.min(0.4, c.speed * 0.025) : 1);
    }
    previousGaitRate = gaitRate;
    if (free) {
      const desired = p.moving ? 0.77 + Math.min(0.87, c.speed * 0.042) : 0.61;
      cadence += (desired - cadence) * (1 - Math.exp(-dt * 6));
      paintPhase = (paintPhase + visualDt * cadence) % 1;
    } else paintPhase = 0;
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
    const planar = Math.hypot(vx, vz);
    const heading = free && planar > 0.28 ? Math.atan2(vx, vz) : c.yaw;
    fluidYaw ??= c.yaw;
    fluidYaw = free
      ? fluidYaw +
        Math.atan2(Math.sin(heading - fluidYaw), Math.cos(heading - fluidYaw)) *
          a
      : c.yaw;
    const flank = Math.sin(fluidYaw - yaw);
    // Projeção do curso no plano da câmera final: mergulhar para a esquerda
    // inclina para o lado oposto ao mesmo mergulho visto da outra margem.
    const elevation = Math.atan2(
      camera.position.y - c.y,
      Math.hypot(camera.position.x - c.x, camera.position.z - c.z),
    );
    const up =
      c.vy * Math.cos(elevation) -
      (vx * Math.sin(yaw) + vz * Math.cos(yaw)) * Math.sin(elevation);
    const climbing =
      free && p.moving
        ? flank * clamp(Math.atan2(up, Math.max(2, planar)), -0.52, 0.52)
        : 0;
    pose.lean = reducedMotion
      ? 0
      : pose.lean +
        (clamp(-0.007 * lateral - 0.0018 * accel + climbing, -0.4, 0.4) -
          pose.lean) *
          a;
    const breath =
      p.state === "idle" && !p.effect ? 0.009 * Math.sin(seconds * 2.6) : 0;
    pose.stretch =
      reducedMotion || suspended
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
      : p.state === "walk" && !p.painted
        ? Math.abs(stride) * 0.037
        : 0;
    let lift = c.boating ? 0.58 : c.flying ? 0.3 : 0;
    // O tirante da forma ereta cruza a água no peito; não "caminhar" sobre ela.
    if (p.medium === "water") lift = p.effect ? -0.74 : 0;
    if ((p.motionPage || p.painted) && free) lift = 0; // centro físico já calibrado na faixa
    // Mesmo esterno na entrada/saída: levar a figura até a linha d'água sem
    // misturar dois recortes transparentes. Não desloca cápsula/colisão.
    const natural = water ? 0.44 : 1.23;
    chestLevel ??= natural;
    chestLevel += (natural - chestLevel) * (1 - Math.exp(-dt * 12));
    if (!p.effect) lift += chestLevel - (p.clip === "tread" ? 0.44 : natural);
    pose.transfer = bridge;
    // Pairar vivo: no voo a figura balança num leve vaivém no plano da tela
    // (mais amplo parada, discreto em cruzeiro). O esterno continua ancorado
    // no centro físico; só a inclinação do desenho respira.
    floatClock = (floatClock + visualDt) % 1000;
    const hover =
      c.flying && !reducedMotion && !p.effect
        ? (p.moving ? 0.022 : 0.05) * Math.sin(floatClock * 1.9) +
          0.012 * Math.sin(floatClock * 4.7 + 1)
        : 0;
    const strike = p.effect === "strike";
    // O azimute escolhe uma pintura já projetada. Inclinar só em Z, no
    // plano da tela: uma segunda projeção de Y achataria inclusive os óculos.
    entity.update(c, camera, {
      ...p,
      seconds,
      // Só ar/água usam fase de curso. No chão, zero fixava todas as novas
      // passadas no primeiro quadro em vez de amostrar seus segundos visuais.
      paintPhase: free ? paintPhase : undefined,
      phase: reducedMotion && p.clip === "idle" ? 0 : p.phase,
      visualYaw: strike ? action.yaw : fluidYaw,
      lean:
        pose.lean +
        hover +
        (!p.painted && !reducedMotion && strike
          ? -0.11 * Math.sin(action.yaw - yaw) * Math.sin(Math.PI * p.u)
          : 0),
      bob: pose.bob + lift,
      stretch: p.painted && p.medium === "land" ? 1 : pose.stretch,
      radius: p.appearance === "forma_bruta" ? 0.72 : 0.47,
    });
    if (p.effect && action.serial !== serial) {
      serial = action.serial;
      if (p.effect === "transform")
        sound(action.returning ? "revert" : "transform");
      else if (strike) sound("swing");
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
      strike: strike ? action : null,
      accent: strike
        ? Number.parseInt(action.stats.color.slice(1), 16)
        : p.appearance === "forma_bruta"
          ? 0xffba4d
          : profileFor(progress).accent,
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
export function createNexoSurveyor(
  scene,
  store,
  {
    spawn = { x: -4.2, z: 19.8, yaw: 0.6 },
    floor = groundAt,
    catalog = SPRITE_CATALOG,
  } = {},
) {
  const actor = createSpriteEntity({
    catalog,
    store,
    groundAt: floor,
  });
  const body = { ...spawn, y: floor(spawn.x, spawn.z) };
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
      const target = near ? Math.atan2(c.x - body.x, c.z - body.z) : spawn.yaw;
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
