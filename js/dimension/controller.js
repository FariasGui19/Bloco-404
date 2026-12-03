import { NUCLEO_FORMS, getFormSpeedMultiplier } from "../data/nucleo-forms.js";
import { LIMIAR_SPACE, clamp, profileFor } from "./sector-data.js";
export class SpatialController {
  constructor(state, space = LIMIAR_SPACE, spawn = space.spawn) {
    this.space = space;
    this.state = state;
    this.x = spawn.x;
    this.z = spawn.z;
    this.y = spawn.y ?? space.groundAt(this.x, this.z);
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.yaw = spawn.yaw ?? 0;
    this.grounded = true;
    this.flying = false;
    this.orbital = false;
    this.boosting = false;
    this.running = false;
    this.turboEmpty = false;
    this.surfaceFloat = false;
    this.boating = false;
    this.speed = 0;
    this.mode = "TERRA";
    this.dash = 0;
    this.dashCooldown = 0;
    this.actionBoost = 0;
    this.time = 0;
  }
  get canFly() {
    return !!(this.space.traversal?.fly || profileFor(this.state.progress).fly);
  }
  get canDive() {
    return !!(
      this.space.traversal?.dive || profileFor(this.state.progress).dive
    );
  }
  step(dt, input, yaw = 0, pitch = 0) {
    if (!this.canFly) this.flying = false;
    dt = clamp(dt, 0, 0.05);
    const n = Math.ceil(dt / 0.008) || 1;
    if (input.pressed.has("KeyF") && this.canFly && !this.boating) {
      this.flying = !this.flying;
      if (this.flying) {
        // Impulso integrado pela colisão (sem teleporte, nem ficar a 30 cm do chão).
        this.vy = Math.max(3.8, Math.min(this.vy, 8));
        this.grounded = false;
      }
    }
    if (
      input.pressed.has("ShiftLeft") &&
      this.grounded &&
      !this.flying &&
      this.dashCooldown <= 0 &&
      !this.boating
    ) {
      this.dash = 0.22;
      this.dashCooldown = 0.8;
    }
    if (
      input.pressed.has("Space") &&
      this.grounded &&
      !this.flying &&
      !this.boating
    ) {
      this.vy = 9;
      this.grounded = false;
    }
    for (let i = 0; i < n; i++) this.integrate(dt / n, input.keys, yaw, pitch);
  }
  integrate(dt, keys, yaw, pitch) {
    const {
      groundAt,
      terrainHeight,
      blocked,
      orbit: zone,
      extent: edge,
      sea,
      ceiling,
      minY,
    } = this.space;
    this.time += dt;
    this.actionBoost = Math.max(0, this.actionBoost - dt);
    this.dash = Math.max(0, this.dash - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    const profile = profileFor(this.state.progress),
      dive = this.space.traversal?.dive || profile.dive,
      water =
        sea != null &&
        this.y < sea - 0.15 &&
        terrainHeight(this.x, this.z) < sea - 0.7;
    const swimming = water && !this.flying && !this.boating;
    let forward = (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0),
      side = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
    const len = Math.hypot(forward, side) || 1;
    forward /= len;
    side /= len;
    const turbo = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const energy = this.state.player.energy ?? 100;
    if (!turbo || energy >= 12) this.turboEmpty = false;
    else if (energy <= 0) this.turboEmpty = true;
    const boosting =
      turbo &&
      (forward ||
        side ||
        this.actionBoost > 0 ||
        ((this.flying || (swimming && dive)) &&
          (keys.has("Space") ||
            keys.has("ControlLeft") ||
            keys.has("ControlRight")))) &&
      !this.turboEmpty &&
      energy > 0 &&
      (this.flying || swimming || this.boating);
    this.orbital = Boolean(
      zone && this.flying && this.y >= (this.orbital ? zone.exit : zone.enter),
    );
    this.boosting = Boolean(boosting);
    const orbit = this.flying && zone ? this.space.orbitBlend(this.y) : 0;
    // JORNADA ÉPICA: travessias exigem tempo — voo/nado mais lentos e o
    // turbo consome energia mais rápido (a clareira→templo é uma VIAGEM,
    // não um teletransporte voando).
    let speed = this.boating
      ? boosting
        ? 13
        : 8
      : this.flying
        ? boosting
          ? 17 + orbit * 20
          : 7.5 + orbit * 9
        : swimming
          ? (dive ? 5.5 : 3) * (boosting ? 1.6 : 1)
          : this.dash > 0
            ? 17
            : profile.heavy
              ? 5.8
              : 7.5;
    if (boosting)
      this.state.player.energy = Math.max(
        0,
        energy - dt * (this.flying || this.boating ? 17 : 11),
      );
    else
      this.state.player.energy = Math.min(
        this.state.player.maxEnergy ?? 100,
        energy + dt * 7,
      );
    if (
      !this.flying &&
      !swimming &&
      !this.boating &&
      this.state.progress.archetype === "nucleo_dez_forma"
    )
      speed *= getFormSpeedMultiplier(
        NUCLEO_FORMS[this.state.player.nucleoForm],
      );
    this.running = Boolean(
      turbo &&
        (forward || side) &&
        (this.space.traversal?.run ?? 1) > 1 &&
        !this.flying &&
        !this.boating &&
        !swimming &&
        this.dash <= 0,
    );
    if (this.running && this.grounded) speed *= this.space.traversal.run;
    if (this.actionBoost > 0) speed *= 1.55;
    // W/S seguem o olhar nos meios livres. A zona neutra preserva o cruzeiro
    // horizontal; espaço/ctrl continuam eixos independentes, inclusive parado.
    const free = this.flying || (swimming && dive);
    const tilt = free
      ? Math.sign(pitch) * Math.max(0, Math.abs(pitch) - 0.35)
      : 0;
    const verticalKey =
      Number(keys.has("Space")) -
      Number(keys.has("ControlLeft") || keys.has("ControlRight"));
    const vzLook = -Math.sin(tilt) * forward;
    forward *= Math.cos(tilt);
    let dx = -Math.sin(yaw) * forward + Math.cos(yaw) * side,
      dz = -Math.cos(yaw) * forward - Math.sin(yaw) * side;
    if (this.actionBoost > 0 && !forward && !side) {
      dx = Math.sin(this.yaw);
      dz = Math.cos(this.yaw);
    }
    let verticalInput = free ? verticalKey + vzLook : Math.max(0, verticalKey);
    const magnitude = Math.max(1, Math.hypot(dx, dz, free ? verticalInput : 0));
    dx /= magnitude;
    dz /= magnitude;
    verticalInput /= magnitude;
    const blend =
      1 - Math.exp(-dt * (this.flying ? 5 - orbit * 1.6 : swimming ? 6.5 : 12));
    this.vx += (dx * speed - this.vx) * blend;
    this.vz += (dz * speed - this.vz) * blend;
    // Na passagem a pé para a água, dissipar a queda no primeiro apoio das
    // mãos. Maré só conserva profundidade ao mergulhar de propósito: entrar
    // andando não deve prendê-la 1,3 m abaixo da lâmina sem uma braçada visível.
    if (!swimming || verticalInput < -0.09 || this.y < sea - 1.45)
      this.surfaceFloat = false;
    else if (
      (!["NADO", "SUBMERSO"].includes(this.mode) && this.y > sea - 0.85) ||
      this.y >= sea - 0.3
    ) {
      this.surfaceFloat = true;
      this.vy = Math.max(-1.6, this.vy);
    }
    this.mode = this.boating
      ? "EMBARCAÇÃO"
      : this.flying
        ? this.orbital
          ? "ÓRBITA"
          : "VOO LIVRE"
        : swimming
          ? this.y < sea - 1.5
            ? "SUBMERSO"
            : "NADO"
          : "TERRA";
    if (this.boating) {
      this.y = sea + 0.65;
      this.vy = 0;
    } else if (this.flying || swimming) {
      // Neutral buoyancy at depth; surface swimmers gently recover their waterline.
      const target =
        verticalInput * (this.flying ? speed * 0.72 : 6) +
        (swimming && (!dive || this.surfaceFloat)
          ? clamp((sea - 0.42 - this.y) * 3, -1.5, 2)
          : 0);
      this.vy += (target - this.vy) * (1 - Math.exp(-dt * 5));
      this.grounded = false;
    } else this.vy -= 24 * dt;
    // Axis-separated capsule approximation, small substeps, slopes and solid walls.
    // A órbita abre o horizonte. Descer fora da ilha nunca teleporta o ator:
    // a água exterior é navegável no retorno, dentro do plano marítimo existente.
    const extent =
      zone &&
      (this.orbital || Math.max(Math.abs(this.x), Math.abs(this.z)) > edge)
        ? zone.extent
        : edge;
    const startX = this.x,
      startZ = this.z;
    for (const axis of ["x", "z"]) {
      const old = this[axis],
        next = clamp(
          old + (axis === "x" ? this.vx : this.vz) * dt,
          -extent,
          extent,
        );
      const x = axis === "x" ? next : this.x,
        z = axis === "z" ? next : this.z,
        h = groundAt(x, z, this.y + 0.65);
      const climb =
        keys.has("KeyE") && !this.flying && !swimming && !this.boating;
      const step = h - this.y;
      if (this.boating) {
        if (
          sea != null &&
          terrainHeight(x, z) < sea - 0.8 &&
          !blocked(x, sea + 0.65, z)
        )
          this[axis] = next;
        continue;
      }
      const maxStep = Math.max(0.025, Math.abs(next - old) * 1.15);
      const canStep = this.grounded && step > 0 && step <= maxStep;
      const y = canStep ? h : this.y;
      if (!blocked(x, y, z) && (!this.grounded || step <= maxStep)) {
        this[axis] = next;
        if (canStep) this.y = y;
      } else if (climb && step > 0 && step < 2) {
        const fraction = Math.min(1, (dt * 5) / step),
          value = old + (next - old) * fraction;
        const cx = axis === "x" ? value : this.x,
          cz = axis === "z" ? value : this.z,
          cy = groundAt(cx, cz, this.y + dt * 5);
        if (cy - this.y <= dt * 5 + 0.02 && !blocked(cx, cy, cz)) {
          this.y = cy;
          this.mode = "ESCALADA";
          this[axis] = value;
        }
      }
    }
    // Framing, inclination and footsteps read resolved displacement, not thrust into a wall.
    if (dt > 0) {
      this.travelX = (this.x - startX) / dt;
      this.travelZ = (this.z - startZ) / dt;
    }
    const oldY = this.y;
    this.y = clamp(this.y + this.vy * dt, minY, ceiling);
    if (
      swimming &&
      this.y > sea - 0.27 &&
      terrainHeight(this.x, this.z) < sea - 0.7
    ) {
      this.y = sea - 0.27;
      this.vy = Math.min(0, this.vy);
    }
    if (blocked(this.x, this.y, this.z) && this.y > oldY) {
      this.y = oldY;
      this.vy = 0;
    }
    const ground = groundAt(this.x, this.z, Math.max(oldY, this.y) + 0.26);
    if (!this.boating && this.y <= ground) {
      this.y = ground;
      this.vy = 0;
      this.grounded = !swimming;
      if (this.flying) {
        this.flying = this.orbital = this.boosting = false;
        this.mode = "TERRA";
      }
    } else if (!this.boating && this.y > ground + 0.08) this.grounded = false;
    if (
      !this.flying &&
      !this.boating &&
      sea != null &&
      terrainHeight(this.x, this.z) < sea - 0.7 &&
      !dive &&
      this.y < sea - 0.65
    ) {
      this.y = sea - 0.65;
      this.vy = Math.max(0, this.vy);
    }
    if (this.y >= ceiling) this.vy = Math.min(0, this.vy);
    this.speed = Math.hypot(this.travelX ?? 0, this.travelZ ?? 0, this.vy);
    if (Math.hypot(this.vx, this.vz) > 0.2) {
      const target = Math.atan2(this.vx, this.vz);
      this.yaw +=
        Math.atan2(Math.sin(target - this.yaw), Math.cos(target - this.yaw)) *
        (1 - Math.exp(-dt * 12));
    }
  }
}
