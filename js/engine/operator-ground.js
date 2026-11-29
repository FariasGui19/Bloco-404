import { activeForm, wornSuit } from "../data/operator-context.js";
import { groundTrack } from "../data/operator-ground.js";

const reducedMotion = globalThis.matchMedia?.(
  "(prefers-reduced-motion: reduce)",
);
const directions = { up: "back", down: "front", left: "right", right: "right" };
export function flatGroundFrame(progress, player, seconds, effect) {
  const kit = progress?.archetype;
  if (
    effect ||
    activeForm(kit, player) ||
    player.ability?.dash ||
    player.ability?.scanning > 0 ||
    player.nado?.ativo ||
    player.vooLivre ||
    player.ultimate?.charge > 0
  )
    return null;
  const attack = player.combat,
    strike =
      attack?.style === kit && attack.timeLeft > 0 && attack.duration > 0;
  const clip = strike
    ? "basic"
    : !player.moving
      ? "idle"
      : player.groundRunning
        ? "boost"
        : "walk";
  const skin = wornSuit(kit, player) ?? "civil";
  const track = groundTrack(skin, clip, directions[player.facing] ?? "front");
  if (!track) return null; // conserva a folha direcional especializada anterior
  const beat = strike
    ? Math.min(
        7,
        Math.max(0, Math.floor(8 * (1 - attack.timeLeft / attack.duration))),
      )
    : !player.moving && reducedMotion?.matches
      ? 0
      : player.moving && Number.isFinite(player.groundTravel)
        ? Math.floor(player.groundTravel * 2.25) % 8
        : Math.floor(seconds * track.fps) % 8;
  return {
    ...track,
    skin,
    beat,
    flip: player.facing === "left",
  };
}
// Nunca aguardar a rede no loop do jogo e nunca repetir uma falha por frame.
// Só estas poucas folhas de chão que o 2D realmente desenhar são decodificadas.
const sheets = new Map();
let currentSkin;
function load(url) {
  let im = sheets.get(url);
  if (!im) {
    im = new Image();
    sheets.set(url, im);
    im.src = url;
  }
  return im;
}
export function drawFlatGround(ctx, progress, player, x, y, seconds, effect) {
  const f = flatGroundFrame(progress, player, seconds, effect);
  if (!f) return false;
  if (currentSkin !== f.skin) {
    currentSkin = f.skin;
    sheets.clear(); // não reter dez bitmaps 2K depois de trocar o módulo
    for (const clip of ["idle", "basic", "walk"])
      load(groundTrack(f.skin, clip, "right").url);
  }
  const im = load(f.url);
  if (
    !im.complete ||
    im.naturalWidth !== 2048 ||
    im.naturalHeight !== 256 * f.rows
  )
    return false;
  const k = 0.81 * f.fit;
  ctx.save();
  ctx.translate(x, y);
  ctx.imageSmoothingEnabled = false;
  if (f.flip) ctx.scale(-1, 1);
  ctx.drawImage(
    im,
    f.beat * 256,
    f.row * 256,
    256,
    256,
    -128 * k,
    -228 * k,
    256 * k,
    256 * k,
  );
  ctx.restore();
  player._topo = 142;
  return true;
}
