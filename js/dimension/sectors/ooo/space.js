import { HALF, SPAWN, terrainHeight } from "./geography.js";
import { makeModel } from "./landmarks.js";
import { populate } from "./nature.js";
export const model = makeModel();
const landmarks = model.pieces.length;
populate(model);
for (const p of model.pieces.slice(landmarks)) {
  p.detail = !p.tree && p.kind !== "clump" && Math.max(p.w, p.h, p.d) < 3.6;
}
// Broad phase estático. As quinas de muros oblíquos não tapam as portas;
// a cota máxima distingue o solo sob a nuvem do terraço por cima dela.
const bins = new Map(),
  cell = 12,
  empty = [];
const key = (x, z) => Math.floor(x / cell) + 64 * Math.floor(z / cell);
function binca(b) {
  b.cos = Math.cos(b.yaw);
  b.sin = Math.sin(b.yaw);
  const r = 0.5 * Math.hypot(b.w, b.d) + 1;
  for (
    let i = Math.floor((b.x - r) / cell);
    i <= Math.floor((b.x + r) / cell);
    i++
  )
    for (
      let j = Math.floor((b.z - r) / cell);
      j <= Math.floor((b.z + r) / cell);
      j++
    ) {
      const id = i + 64 * j;
      if (!bins.has(id)) bins.set(id, []);
      bins.get(id).push(b);
    }
}
for (const b of model.solids) binca(b);
// REINO DOCE (r15): sólidos do GLB (muros + monumentos) registrados quando
// o módulo reino-doce.js carrega o modelo — colisão dedicada sem tocar a
// geografia procedural. groundAt não muda: o chão do reino É o terreno.
const doceAtivos = [];
export function registrarSolidos(lista) {
  for (const b of lista) {
    binca(b);
    doceAtivos.push(b);
  }
}
// r16: descarregamento do reino — as caixas do GLB SAEM dos bins quando o
// jogador volta para longe (custo zero de colisão na Casa na Árvore).
export function limparSolidosDoce() {
  for (const b of doceAtivos) {
    const r = 0.5 * Math.hypot(b.w, b.d) + 1;
    for (
      let i = Math.floor((b.x - r) / cell);
      i <= Math.floor((b.x + r) / cell);
      i++
    )
      for (
        let j = Math.floor((b.z - r) / cell);
        j <= Math.floor((b.z + r) / cell);
        j++
      ) {
        const arr = bins.get(i + 64 * j);
        if (!arr) continue;
        const k = arr.indexOf(b);
        if (k >= 0) arr.splice(k, 1);
      }
  }
  doceAtivos.length = 0;
}
function inside(b, x, z, r) {
  const dx = x - b.x,
    dz = z - b.z,
    u = (dx * b.cos - dz * b.sin) / (b.w * 0.5 + r),
    v = (dx * b.sin + dz * b.cos) / (b.d * 0.5 + r);
  return b.type === "ellipse"
    ? u * u + v * v <= 1
    : Math.abs(u) <= 1 && Math.abs(v) <= 1;
}
export function groundAt(x, z, feet = Infinity) {
  let h = terrainHeight(x, z);
  for (const b of bins.get(key(x, z)) ?? empty)
    if (b.top > h && b.top <= feet + 0.025 && inside(b, x, z, 0.06)) h = b.top;
  return h;
}
export function blocked(x, y, z, r = 0.38, height = 1.8) {
  for (const b of bins.get(key(x, z)) ?? empty)
    if (y < b.top - 0.04 && y + height > b.bottom + 0.04 && inside(b, x, z, r))
      return true;
  return false;
}
export const OOO_SPACE = Object.freeze({
  spawn: SPAWN,
  mapHalf: HALF,
  extent: HALF - 3,
  minY: -22,
  ceiling: 115,
  sea: 0,
  terrainHeight,
  groundAt,
  blocked,
  // Ferramentas de travessia emprestadas por este destino; não alteram o perfil, o traje ou o save.
  traversal: Object.freeze({ fly: true, dive: true, run: 1.52 }),
});
