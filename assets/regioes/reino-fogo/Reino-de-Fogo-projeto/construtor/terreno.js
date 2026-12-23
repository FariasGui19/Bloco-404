// Campo de altura do Reino de Fogo (analítico => o mesmo heightAt serve para posicionar objetos e colorir a malha).
import { smooth, lerp, mix, mul, hex, fbm, hash2, clamp, nearestOnSeg, Bag } from './geo.js';

export const HALF = 425;
export const Y0 = 34;                       // nível do pátio do castelo
export const VOLC = { x: 0, z: -330 };       // centro do vulcão

export const PLATFORMS = {
  entrada: { x: 0, z: 385, hx: 58, hz: 34, y: 0, blend: 24, slab: true },
  vila_oeste: { x: -120, z: 230, hx: 62, hz: 50, y: 12, blend: 26 },
  forja_leste: { x: 125, z: 225, hx: 58, hz: 48, y: 10, blend: 26 },
  patio: { x: 0, z: 120, hx: 70, hz: 38, y: 28, blend: 26 },
  castelo: { x: 0, z: -40, hx: 118, hz: 98, y: Y0, blend: 24, slab: true },
  altar: { x: 0, z: -182, hx: 20, hz: 13, y: 47, blend: 12, slab: true },
  mirante: { x: 270, z: -14, hx: 15, hz: 15, y: 72, blend: 14, slab: true },
  gruta: { x: -300, z: 40, hx: 30, hz: 22, y: 36, blend: 18 },
};

export const TRAILS = [
  { name: 'principal', w: 9, blend: 7, pts: [[0, 385, 0], [0, 340, 0], [0, 300, 0.2], [0, 270, 2], [0, 255, 4], [0, 200, 14], [0, 150, 24], [0, 120, 28], [0, 80, 31], [0, 58, 34]] },
  { name: 'vila', w: 7, blend: 6, pts: [[0, 255, 4], [-50, 242, 9], [-90, 232, 12]] },
  { name: 'forja', w: 7, blend: 6, pts: [[0, 255, 4], [50, 242, 8], [90, 230, 10]] },
  { name: 'vulcao', w: 6, blend: 6, pts: [[0, -125, 34], [-22, -150, 35], [20, -168, 38], [-24, -176, 42], [0, -182, 47]] },
  { name: 'mirante', w: 6, blend: 6, pts: [[125, 225, 10], [190, 215, 16], [260, 190, 26], [305, 130, 44], [318, 60, 60], [300, 6, 68], [275, -10, 72]] },
  { name: 'gruta', w: 6, blend: 6, pts: [[-120, 230, 12], [-190, 205, 16], [-232, 172, 20], [-262, 118, 26], [-285, 80, 32], [-300, 55, 36]] },
];

export const LAKES = [
  { id: 'L0', x: 0, z: -330, r: 28, y: 172 },
  { id: 'L1', x: -200, z: -20, r: 28, y: 31 },
  { id: 'L2', x: 200, z: -20, r: 28, y: 31 },
  { id: 'L3', x: -232, z: 303, r: 22, y: -1.5 },
  { id: 'L4', x: 232, z: 300, r: 22, y: -1.5 },
  { id: 'L5', x: -262, z: 188, r: 16, y: 20 },
];

export const RIVERS = [
  { id: 'R1', w: 9, pts: [[-38, -236, 64], [-92, -212, 54], [-150, -180, 44], [-192, -128, 38], [-206, -70, 34], [-200, -20, 31]] },
  { id: 'R2', w: 9, pts: [[38, -236, 64], [96, -214, 55], [152, -182, 45], [194, -126, 38], [208, -70, 34], [200, -20, 31]] },
  { id: 'C3', w: 11, pts: [[-232, 303, -1.5], [-120, 306, -1.5], [0, 301, -1.5], [120, 303, -1.5], [232, 300, -1.5]] },
  { id: 'C6', w: 8, pts: [[-203, 8, 30], [-222, 52, 27], [-243, 100, 24], [-262, 140, 21.5], [-262, 168, 20.5], [-262, 188, 20]] },
];

const C = {
  basalto: hex(0x2c262b), basaltoEsc: hex(0x1b171c), cinza: hex(0x463d44), tijolo: hex(0x4d2b26), obsidiana: hex(0x1a1022),
  trilha: hex(0x6f5d55), pavimento: hex(0x51454b), chamuscado: hex(0x43180f), brasa: hex(0xd2431c), laranja: hex(0xff7a1f),
  fundacao: hex(0x120e12),
};

export function makeTerrain() {
  const S = { trail: 0, plat: 0, lava: 1e9, core: 0 };
  const plats = Object.values(PLATFORMS);

  function raw(x, z) {
    const ax = Math.abs(x);
    let h = 34 * smooth(320, 60, z);
    h += smooth(230, 380, ax) * (26 + 34 * fbm(x * 0.006 + 11, z * 0.006 + 3, 3, 1));
    h += smooth(330, 424, ax) * 18;
    const d = Math.hypot(x - VOLC.x, z - VOLC.z);
    let v = 166 * Math.pow(1 - smooth(16, 190, d), 1.35);
    v -= 36 * (1 - smooth(8, 54, d));
    h += v;
    const rough = (fbm(x * 0.014, z * 0.014, 4, 5) - 0.5) * 2;
    h += rough * (4 + 14 * smooth(200, 330, ax) + 0.1 * Math.max(0, v));
    return h;
  }

  function height(x, z) {
    let h = raw(x, z);
    let lava = 1e9, core = 0;
    for (const L of LAKES) {
      const d = Math.hypot(x - L.x, z - L.z);
      if (d > L.r * 2.3) continue;
      const prof = (L.y - 7) + 9.5 * smooth(L.r * 0.6, L.r * 1.1, d);
      h = lerp(h, prof, smooth(L.r * 2.2, L.r * 1.15, d));
      lava = Math.min(lava, d - L.r); core = Math.max(core, smooth(L.r * 1.5, L.r * 1.1, d));
    }
    for (const R of RIVERS) {
      let best = null;
      for (let i = 0; i < R.pts.length - 1; i++) {
        const a = R.pts[i], b = R.pts[i + 1], n = nearestOnSeg(x, z, a[0], a[1], b[0], b[1]);
        if (!best || n.d < best.d) best = { d: n.d, y: lerp(a[2], b[2], n.t) };
      }
      if (best.d > R.w * 3.2) continue;
      const prof = (best.y - 5.5) + 7.7 * smooth(R.w * 0.35, R.w * 0.75, best.d);
      h = lerp(h, prof, smooth(R.w * 3.0, R.w * 1.0, best.d));
      lava = Math.min(lava, best.d - R.w * 0.62); core = Math.max(core, smooth(R.w * 1.7, R.w * 1.2, best.d));
    }
    let plat = 0;
    for (const p of plats) {
      const dx = Math.max(Math.abs(x - p.x) - p.hx, 0), dz = Math.max(Math.abs(z - p.z) - p.hz, 0);
      const d = Math.hypot(dx, dz);
      if (d > p.blend) continue;
      const m = smooth(p.blend, 0, d);
      h = lerp(h, p.y, m); plat = Math.max(plat, m);
    }
    let trail = 0;
    for (const T of TRAILS) {
      let best = null;
      for (let i = 0; i < T.pts.length - 1; i++) {
        const a = T.pts[i], b = T.pts[i + 1], n = nearestOnSeg(x, z, a[0], a[1], b[0], b[1]);
        if (!best || n.d < best.d) best = { d: n.d, y: lerp(a[2], b[2], n.t) };
      }
      if (best.d > T.w / 2 + T.blend) continue;
      const m = smooth(T.w / 2 + T.blend, T.w / 2, best.d) * (1 - core);
      h = lerp(h, best.y, m); trail = Math.max(trail, m);
    }
    for (const p of plats) {
      if (!p.slab) continue;
      const dx = Math.max(Math.abs(x - p.x) - p.hx, 0), dz = Math.max(Math.abs(z - p.z) - p.hz, 0);
      const d = Math.hypot(dx, dz);
      if (d > 3) continue;
      h = lerp(h, p.y - 0.6, smooth(3, 0, d));
    }
    S.trail = trail; S.plat = plat; S.lava = lava; S.core = core;
    return h;
  }
  return { height, S, raw };
}

export function terrainColor(x, z, h, slope, S) {
  const n1 = fbm(x * 0.05, z * 0.05, 3, 3), n2 = hash2(Math.floor(x * 0.2), Math.floor(z * 0.2), 4);
  let c = mix(mul(C.basalto, 0.82), C.cinza, n1 * 0.9);
  c = mix(c, mix(C.basaltoEsc, C.tijolo, n1), smooth(0.45, 1.25, slope));
  c = mix(c, C.obsidiana, smooth(90, 190, h) * 0.55);
  // veias incandescentes (rachaduras) – mais fortes perto da lava e nas encostas do vulcão
  const v1 = 1 - Math.abs(fbm(x * 0.03 + 7, z * 0.03 - 3, 3, 9) - 0.5) * 2;
  const vein = smooth(0.9, 0.975, v1) * (0.25 + 0.75 * Math.max(smooth(120, 20, S.lava), smooth(40, 150, h)));
  c = mix(c, C.chamuscado, smooth(0.8, 0.95, v1) * smooth(20, 150, h) * 0.7);
  c = mix(c, C.brasa, vein * 0.9 * (1 - S.plat) * (1 - S.trail));
  c = mix(c, mix(C.trilha, mul(C.trilha, 0.78), n2), S.trail * 0.9);
  c = mix(c, C.pavimento, S.plat * 0.75);
  c = mix(c, C.chamuscado, smooth(15, 0, S.lava) * 0.8);
  c = mix(c, mul(C.brasa, 0.9), smooth(3.6, 0.2, S.lava) * 0.85);
  c = mix(c, C.laranja, smooth(1.6, 0, S.lava) * 0.5);
  return mul(c, 0.92 + 0.16 * n2);
}

// Gera o grid de alturas, retorna { N, step, H(i,j) } e lista de tiles (Bag) prontos.
export function buildTerrain(terr, N = 160, tilesPerSide = 4) {
  const step = (HALF * 2) / N;
  const H = new Float32Array((N + 1) * (N + 1));
  const X = (i) => -HALF + i * step, Z = (j) => -HALF + j * step;
  const ID = (i, j) => j * (N + 1) + i;
  const col = new Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[ID(i, j)] = terr.height(X(i), Z(j));
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = X(i), z = Z(j);
    const hx = (H[ID(Math.min(N, i + 1), j)] - H[ID(Math.max(0, i - 1), j)]) / (2 * step);
    const hz = (H[ID(i, Math.min(N, j + 1))] - H[ID(i, Math.max(0, j - 1))]) / (2 * step);
    terr.height(x, z); // preenche S (trail/plat/lava) para este vértice
    col[ID(i, j)] = terrainColor(x, z, H[ID(i, j)], Math.hypot(hx, hz), terr.S);
  }
  const per = N / tilesPerSide, tiles = [];
  for (let tj = 0; tj < tilesPerSide; tj++) for (let ti = 0; ti < tilesPerSide; ti++) {
    const bag = new Bag();
    for (let j = tj * per; j < (tj + 1) * per; j++) for (let i = ti * per; i < (ti + 1) * per; i++) {
      const p00 = [X(i), H[ID(i, j)], Z(j)], p10 = [X(i + 1), H[ID(i + 1, j)], Z(j)];
      const p01 = [X(i), H[ID(i, j + 1)], Z(j + 1)], p11 = [X(i + 1), H[ID(i + 1, j + 1)], Z(j + 1)];
      const c00 = col[ID(i, j)], c10 = col[ID(i + 1, j)], c01 = col[ID(i, j + 1)], c11 = col[ID(i + 1, j + 1)];
      // diagonal alternada p/ evitar padrão direcional; ambas com normal +Y
      if (((i + j) & 1) === 0) { bag.tri(p00, p01, p10, c00, c01, c10); bag.tri(p10, p01, p11, c10, c01, c11); }
      else { bag.tri(p00, p01, p11, c00, c01, c11); bag.tri(p00, p11, p10, c00, c11, c10); }
    }
    tiles.push({ ti, tj, bag });
  }
  return { N, step, H, tiles, X, Z, ID };
}

// Fundação fechada: saia em volta + placa inferior (y=-20)
export function buildFoundation(bag, grid, yBottom = -20) {
  const { N, X, Z, H, ID } = grid, cs = C.fundacao, ct = mul(C.basaltoEsc, 1.2);
  for (let i = 0; i < N; i++) {
    const a = [X(i), H[ID(i, N)], HALF], b = [X(i + 1), H[ID(i + 1, N)], HALF];
    bag.quad(a, [a[0], yBottom, a[2]], [b[0], yBottom, b[2]], b, ct, cs, cs, ct);           // sul  (+z)
    const a2 = [X(i), H[ID(i, 0)], -HALF], b2 = [X(i + 1), H[ID(i + 1, 0)], -HALF];
    bag.quad(b2, [b2[0], yBottom, b2[2]], [a2[0], yBottom, a2[2]], a2, ct, cs, cs, ct);      // norte (-z)
    const c = [HALF, H[ID(N, i)], Z(i)], d = [HALF, H[ID(N, i + 1)], Z(i + 1)];
    bag.quad(c, d, [d[0], yBottom, d[2]], [c[0], yBottom, c[2]], ct, ct, cs, cs);            // leste (+x)
    const c2 = [-HALF, H[ID(0, i)], Z(i)], d2 = [-HALF, H[ID(0, i + 1)], Z(i + 1)];
    bag.quad(d2, c2, [c2[0], yBottom, c2[2]], [d2[0], yBottom, d2[2]], ct, ct, cs, cs);      // oeste (-x)
  }
  bag.quad([-HALF, yBottom, -HALF], [HALF, yBottom, -HALF], [HALF, yBottom, HALF], [-HALF, yBottom, HALF], cs);
}
