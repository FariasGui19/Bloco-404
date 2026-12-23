// Biblioteca mínima de geometria procedural com cores por vértice (sem texturas).
// Tudo é triângulo "solto" (não indexado) com normais planas => visual facetado/cartunesco.
import * as THREE from 'three';

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const s2l = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
export const hex = (h) => [s2l((h >> 16) & 255), s2l((h >> 8) & 255), s2l(h & 255)];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

export function hash2(x, z, seed = 0) {
  const n = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}
export function noise2(x, z, seed = 0) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed), c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
}
export function fbm(x, z, oct = 4, seed = 0) {
  let s = 0, amp = 0.5, f = 1, tot = 0;
  for (let i = 0; i < oct; i++) { s += amp * noise2(x * f, z * f, seed + i * 17); tot += amp; amp *= 0.5; f *= 2; }
  return s / tot;
}

// ---------------------------------------------------------------------------------------------
export class Bag {
  constructor() { this.p = []; this.c = []; this.n = 0; }
  tri(a, b, c, ca, cb, cc) {
    cb = cb || ca; cc = cc || ca;
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.c.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
    this.n++;
  }
  quad(a, b, c, d, ca, cb, cc, cd) {
    this.tri(a, b, c, ca, cb, cc);
    this.tri(a, c, d, ca, cc, cd || cc);
  }
  get empty() { return this.n === 0; }
  // Geometria sem normais (o GLTFLoader aplica flatShading quando não há NORMAL) e com vértices soldados (menor GLB).
  geometry({ colors = true, weld = true } = {}) {
    const P = this.p, Cc = this.c, nv = P.length / 3;
    let pos, col, index = null;
    if (weld) {
      const map = new Map(), ip = [], ic = [], idx = new Array(nv);
      for (let i = 0; i < nv; i++) {
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
        const key = colors
          ? Math.round(x * 500) + ',' + Math.round(y * 500) + ',' + Math.round(z * 500) + ',' + Math.round(Cc[i * 3] * 400) + ',' + Math.round(Cc[i * 3 + 1] * 400) + ',' + Math.round(Cc[i * 3 + 2] * 400)
          : Math.round(x * 500) + ',' + Math.round(y * 500) + ',' + Math.round(z * 500);
        let k = map.get(key);
        if (k === undefined) { k = ip.length / 3; map.set(key, k); ip.push(x, y, z); if (colors) ic.push(Cc[i * 3], Cc[i * 3 + 1], Cc[i * 3 + 2]); }
        idx[i] = k;
      }
      pos = new Float32Array(ip); col = colors ? new Float32Array(ic) : null;
      // descarta triângulos degenerados
      const out = [];
      for (let i = 0; i < nv; i += 3) { const a = idx[i], b = idx[i + 1], c = idx[i + 2]; if (a !== b && b !== c && a !== c) out.push(a, b, c); }
      index = pos.length / 3 > 65535 ? new Uint32Array(out) : new Uint16Array(out);
    } else { pos = new Float32Array(P); col = colors ? new Float32Array(Cc) : null; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (index) g.setIndex(new THREE.BufferAttribute(index, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

// Agrupa triângulos por célula espacial (para colisão rápida: cada célula vira 1 Mesh com bounding sphere própria).
export class Chunked {
  constructor(cell = 142) { this.cell = cell; this.map = new Map(); }
  at(x, z) {
    const k = Math.floor((x + 425) / this.cell) + ',' + Math.floor((z + 425) / this.cell);
    let b = this.map.get(k);
    if (!b) { b = new Bag(); b.key = k; this.map.set(k, b); }
    return b;
  }
  get tris() { let n = 0; for (const b of this.map.values()) n += b.n; return n; }
}

// ---------------------------------------------------------------------------------------------
// Polígonos locais (x,z) com orientação tal que a tampa superior aponta para +Y.
export const rect = (w, d) => [[-w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2]];
export const ngon = (n, r, a0 = 0) => Array.from({ length: n }, (_, i) => { const t = a0 + (i / n) * Math.PI * 2; return [Math.cos(t) * r, -Math.sin(t) * r]; });

// Prisma/tronco genérico: serve para caixas, cilindros, cones, espetos inclinados, telhados, colunas hexagonais...
export function prism(bag, o) {
  const { x = 0, y = 0, z = 0, h = 1, poly, rot = 0, s0 = 1, s1 = 1, l0 = [0, 0], l1 = [0, 0], col, top = col,
    ao = 0.72, jit = 0.07, cap = true, bottom = false, seed = 0 } = o;
  const n = poly.length, cr = Math.cos(rot), sr = Math.sin(rot);
  const ring = (s, l, yy) => poly.map((p) => { const px = p[0] * s, pz = p[1] * s; return [x + l[0] + px * cr + pz * sr, yy, z + l[1] - px * sr + pz * cr]; });
  const b = ring(s0, l0, y), t = ring(s1, l1, y + h);
  const cb = mul(col, ao);
  const apex = s1 < 1e-4;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const k = 1 + (hash2(i * 3.1 + seed, x * 0.37 + z * 0.11 + y * 0.05, seed) - 0.5) * 2 * jit;
    const A = mul(cb, k), B = mul(top, k);
    if (apex) bag.tri(b[i], b[j], t[i], A, A, B);
    else bag.quad(b[i], b[j], t[j], t[i], A, A, B, B);
  }
  if (cap && !apex) {
    const c1 = mul(o.capCol || top, 1.1);
    for (let i = 1; i < n - 1; i++) bag.tri(t[0], t[i], t[i + 1], c1);
  }
  if (bottom) {
    const c0 = mul(col, 0.5);
    for (let i = 1; i < n - 1; i++) bag.tri(b[0], b[i + 1], b[i], c0);
  }
}
export const box = (bag, x, y, z, w, h, d, col, o = {}) => prism(bag, { x, y, z, h, poly: rect(w, d), col, ...o });
export const cyl = (bag, x, y, z, r, h, col, o = {}) => prism(bag, { x, y, z, h, poly: ngon(o.seg || 8, r), col, ...o });
export const cone = (bag, x, y, z, r, h, col, o = {}) => prism(bag, { x, y, z, h, poly: ngon(o.seg || 6, r), s1: 0, col, ...o });

// Espeto/língua de chama: 3 segmentos afilados, o último (ponta) vai para o saco "glow".
export function flameBlade(solid, glow, x, y, z, r, h, lean, curl, colBase, colMid, colTip, o = {}) {
  const seg = o.seg || 4, ao = o.ao ?? 0.8;
  const h0 = h * 0.5, h1 = h * 0.3, h2 = h * 0.2;
  const l1 = [lean[0], lean[1]], l2 = [lean[0] * 1.6 + curl[0], lean[1] * 1.6 + curl[1]], l3 = [lean[0] * 1.9 + curl[0] * 2.4, lean[1] * 1.9 + curl[1] * 2.4];
  prism(solid, { x, y, z, h: h0, poly: ngon(seg, r, 0.78), s0: 1, s1: 0.66, l1, col: colBase, top: colMid, ao, jit: 0.05, seed: o.seed || 0 });
  prism(solid, { x, y: y + h0, z, h: h1, poly: ngon(seg, r, 0.78), s0: 0.66, s1: 0.38, l0: l1, l1: l2, col: colMid, top: colMid, ao: 0.95, cap: false, jit: 0.04 });
  prism(glow, { x, y: y + h0 + h1, z, h: h2, poly: ngon(seg, r, 0.78), s0: 0.38, s1: 0, l0: l2, l1: l3, col: colTip, top: mul(colTip, 1.25), ao: 1, jit: 0.02 });
}

// Octaedro subdividido (32 faces) para pedras/blocos orgânicos.
const OCT = (() => {
  const faces = [];
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
  const mid = (a, b) => norm([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
  for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) {
    const X = [sx, 0, 0], Y = [0, sy, 0], Z = [0, 0, sz];
    const t = sx * sy * sz > 0 ? [X, Y, Z] : [X, Z, Y];
    const [A, B, C] = t, ab = mid(A, B), bc = mid(B, C), ca = mid(C, A);
    faces.push([A, ab, ca], [ab, B, bc], [ca, bc, C], [ab, bc, ca]);
  }
  return faces;
})();

export function blob(bag, o) {
  const { x, y, z, r, sy = 0.75, seed = 0, col, top = col, rough = 0.28, rot = 0, sx = 1, sz = 1 } = o;
  const cy = y + r * sy * 0.45, cr = Math.cos(rot), sr = Math.sin(rot);
  const vtx = (u) => {
    const k = 1 - rough * 0.5 + rough * hash2(u[0] * 91.7 + u[2] * 13.1, u[1] * 57.3 + seed, seed);
    const px = u[0] * r * k * sx, pz = u[2] * r * k * sz;
    return [x + px * cr + pz * sr, cy + u[1] * r * k * sy, z - px * sr + pz * cr];
  };
  for (const f of OCT) {
    const a = vtx(f[0]), b = vtx(f[1]), c = vtx(f[2]);
    const ny = (f[0][1] + f[1][1] + f[2][1]) / 3;
    const t = clamp(ny * 0.5 + 0.55, 0, 1);
    const k = 0.85 + hash2(f[0][0] * 7 + f[1][2] * 3 + seed, f[2][1] * 5 + seed, seed) * 0.3;
    const cc = mul(mix(mul(col, 0.8), top, t), k);
    bag.tri(a, b, c, cc);
  }
}

// Laje inclinada entre dois pontos (centro da face superior). Usada em rampas, pontes e escadas-proxy.
export function slab(bag, a, b, w, th, col, top = col, o = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
  const dn = [dx / L, dy / L, dz / L];
  let sx = dn[2], sz = -dn[0]; const sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl;
  const up = [dn[1] * sz, dn[2] * sx - dn[0] * sz, -dn[1] * sx]; // dn x side
  const ul = Math.hypot(up[0], up[1], up[2]) || 1;
  const U = [up[0] / ul, up[1] / ul, up[2] / ul];
  const hw = w / 2;
  const P = (p, s, dep) => [p[0] + sx * hw * s - U[0] * dep, p[1] - U[1] * dep, p[2] + sz * hw * s - U[2] * dep];
  const aL = P(a, -1, 0), aR = P(a, 1, 0), bL = P(b, -1, 0), bR = P(b, 1, 0);
  const aLd = P(a, -1, th), aRd = P(a, 1, th), bLd = P(b, -1, th), bRd = P(b, 1, th);
  const cs = mul(col, o.ao ?? 0.7), ct = top;
  bag.quad(aL, bL, bR, aR, ct);
  bag.quad(aLd, aRd, bRd, bLd, cs);
  bag.quad(aR, bR, bRd, aRd, cs);
  bag.quad(aL, aLd, bLd, bL, cs);
  bag.quad(bR, bL, bLd, bRd, cs);
  bag.quad(aL, aR, aRd, aLd, cs);
}

// Piso quadriculado (apenas face superior + meia-saia) com variação de cor -> "pedra de pavimento".
export function floorTiles(bag, x0, z0, x1, z1, y, size, colA, colB, o = {}) {
  const nx = Math.max(1, Math.round((x1 - x0) / size)), nz = Math.max(1, Math.round((z1 - z0) / size));
  const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz, seed = o.seed || 0;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const ax = x0 + i * dx, az = z0 + j * dz;
    const k = hash2(i, j, seed);
    const c = mul(((i + j) & 1) ? colA : colB, 0.9 + k * 0.2);
    const g = o.inset ?? 0.06;
    bag.quad([ax + g, y, az + g], [ax + g, y, az + dz - g], [ax + dx - g, y, az + dz - g], [ax + dx - g, y, az + g], c);
  }
  const skirt = o.skirt ?? 0.6;
  if (skirt > 0) {
    const cs = mul(colA, 0.55);
    bag.quad([x0, y, z0], [x1, y, z0], [x1, y - skirt, z0], [x0, y - skirt, z0], cs);
    bag.quad([x1, y, z1], [x0, y, z1], [x0, y - skirt, z1], [x1, y - skirt, z1], cs);
    bag.quad([x0, y, z1], [x0, y, z0], [x0, y - skirt, z0], [x0, y - skirt, z1], cs);
    bag.quad([x1, y, z0], [x1, y, z1], [x1, y - skirt, z1], [x1, y - skirt, z0], cs);
  }
}

// Quadro vertical (janela/fresta/vitral) voltado para (rot) -> normal = (sin rot, 0, cos rot). Material duplo-face.
export function pane(bag, x, y, z, w, h, rot, col, colTop = col) {
  const rx = Math.cos(rot) * w / 2, rz = -Math.sin(rot) * w / 2;
  bag.quad([x - rx, y, z - rz], [x + rx, y, z + rz], [x + rx, y + h, z + rz], [x - rx, y + h, z - rz], col, col, colTop, colTop);
}

export function nearestOnSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1);
  const qx = ax + dx * t, qz = az + dz * t;
  return { t, d: Math.hypot(px - qx, pz - qz), qx, qz };
}

// ---------------------------------------------------------------------------------------------
// Quad/tri com winding corrigido automaticamente para que a normal aponte para `hint`.
export function quadO(bag, a, b, c, d, hint, col, cb, cc, cd) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (nx * hint[0] + ny * hint[1] + nz * hint[2] >= 0) bag.quad(a, b, c, d, col, cb, cc, cd);
  else bag.quad(a, d, c, b, col, cd, cc, cb);
}
export function triO(bag, a, b, c, hint, col) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (nx * hint[0] + ny * hint[1] + nz * hint[2] >= 0) bag.tri(a, b, c, col); else bag.tri(a, c, b, col);
}

// Escada maciça ao longo de z (dir = sinal) ou x. Gera degraus (piso + espelho) + laterais fechadas até yBase.
export function stairs(bag, o) {
  const { axis = 'z', c0, c1, a0, a1, y0, y1, steps, col, colRiser = mul(col, 0.7), colSide = mul(col, 0.55), yBase = y0 - 1.5 } = o;
  // axis z: sobe de a0 -> a1 em z, largura x em [c0,c1]. axis x: sobe de a0 -> a1 em x, largura z em [c0,c1].
  const P = (a, y, c) => (axis === 'z' ? [c, y, a] : [a, y, c]);
  const dn = (a0 < a1) ? 1 : -1, n = steps;
  for (let k = 0; k < n; k++) {
    const aa = a0 + (a1 - a0) * (k / n), ab = a0 + (a1 - a0) * ((k + 1) / n);
    const yk = y0 + (y1 - y0) * ((k + 1) / n), yp = y0 + (y1 - y0) * (k / n);
    const shade = 0.94 + 0.08 * ((k & 1) ? 1 : 0);
    quadO(bag, P(aa, yk, c0), P(aa, yk, c1), P(ab, yk, c1), P(ab, yk, c0), [0, 1, 0], mul(col, shade));
    const hn = axis === 'z' ? [0, 0, -dn] : [-dn, 0, 0];
    quadO(bag, P(aa, yp, c0), P(aa, yp, c1), P(aa, yk, c1), P(aa, yk, c0), hn, colRiser);
    const sn0 = axis === 'z' ? [-1, 0, 0] : [0, 0, -1], sn1 = axis === 'z' ? [1, 0, 0] : [0, 0, 1];
    quadO(bag, P(aa, yBase, c0), P(ab, yBase, c0), P(ab, yk, c0), P(aa, yk, c0), sn0, colSide);
    quadO(bag, P(aa, yBase, c1), P(ab, yBase, c1), P(ab, yk, c1), P(aa, yk, c1), sn1, colSide);
  }
}

// Telhado de duas águas: cumeeira ao longo de z (ridge='z') ou x.
export function gable(bag, x, y, z, w, d, h, over, col, colEdge = mul(col, 0.7), ridge = null) {
  ridge = ridge || (d >= w ? 'z' : 'x');
  const hw = w / 2 + over, hd = d / 2 + over, yb = y - 0.4;
  const R = (px, py, pz) => [x + px, py, z + pz];
  if (ridge === 'z') {
    const a = R(-hw, yb, -hd), b = R(-hw, yb, hd), c = R(hw, yb, hd), e = R(hw, yb, -hd), r0 = R(0, y + h, -hd), r1 = R(0, y + h, hd);
    quadO(bag, a, b, r1, r0, [-h, hw, 0], col, colEdge, colEdge, col);
    quadO(bag, e, c, r1, r0, [h, hw, 0], mul(col, 0.9), colEdge, colEdge, mul(col, 0.9));
    triO(bag, a, e, r0, [0, 0, -1], colEdge); triO(bag, b, c, r1, [0, 0, 1], colEdge);
    quadO(bag, a, b, c, e, [0, -1, 0], mul(col, 0.4));
  } else {
    const a = R(-hw, yb, -hd), b = R(-hw, yb, hd), c = R(hw, yb, hd), e = R(hw, yb, -hd), r0 = R(-hw, y + h, 0), r1 = R(hw, y + h, 0);
    quadO(bag, a, e, r1, r0, [0, hd, -h], col, colEdge, colEdge, col);
    quadO(bag, b, c, r1, r0, [0, hd, h], mul(col, 0.9), colEdge, colEdge, mul(col, 0.9));
    triO(bag, a, b, r0, [-1, 0, 0], colEdge); triO(bag, e, c, r1, [1, 0, 0], colEdge);
    quadO(bag, a, b, c, e, [0, -1, 0], mul(col, 0.4));
  }
}
