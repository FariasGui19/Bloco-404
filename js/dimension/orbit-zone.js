// Volume navegável local, não um novo mapa/save nem estrelas coladas à câmera.
export const ORBIT = Object.freeze({
  enter: 96,
  exit: 82,
  ceiling: 320,
  extent: 380,
});
export const STAR_FIELDS = Object.freeze([
  {
    name: "Espiral de Âmbar",
    x: -94,
    y: 158,
    z: -128,
    radius: 31,
    tilt: 0.48,
    color: 0xffb58c,
  },
  {
    name: "Olho da Maré",
    x: 148,
    y: 222,
    z: 86,
    radius: 43,
    tilt: -0.65,
    color: 0x72e7ee,
  },
]);
export function orbitBlend(y) {
  const t = Math.max(0, Math.min(1, (y - 73) / 48));
  return t * t * (3 - 2 * t);
}
export function nearestField(c, fields = STAR_FIELDS) {
  let best = null;
  for (const field of fields) {
    const distance = Math.hypot(c.x - field.x, c.y - field.y, c.z - field.z);
    if (!best || distance < best.distance) best = { field, distance };
  }
  return best;
}
