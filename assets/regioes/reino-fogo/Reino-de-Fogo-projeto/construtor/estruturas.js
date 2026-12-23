// Estruturas genéricas reutilizáveis: casa (paredes com portas, telhado, piso, proxies), torre, muralha, merlões.
import { box, cyl, cone, prism, ngon, rect, mul, hex, gable, floorTiles, quadO, pane, clamp, lerp } from './geo.js';

export const PAL = {
  basalto: hex(0x2b2530), basaltoC: hex(0x3a313c), tijolo: hex(0x4a2e30), tijoloEsc: hex(0x2f1c24), obsid: hex(0x17101c),
  trim: hex(0x6a4a44), pedra: hex(0x5b4e55), pedraC: hex(0x70625f), brasa: hex(0xff6a1a), ambar: hex(0xffa43a), ouro: hex(0xffd060),
  lavaE: hex(0xc8321a), telha: hex(0x3c1f24), telhaC: hex(0x5a2a26), madeira: hex(0x4a3226), carvao: hex(0x1d171b),
  pisoA: hex(0x4a3f46), pisoB: hex(0x3b323a), vermelho: hex(0x9a2a16), ferro: hex(0x3a3a44),
};

const SIDES = { n: { ax: 'x', sgn: -1 }, s: { ax: 'x', sgn: 1 }, e: { ax: 'z', sgn: 1 }, w: { ax: 'z', sgn: -1 } };
export const rotOf = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 };

// casa: caixa oca com portas, janelas incandescentes, piso de pedra e telhado.
export function casa(ctx, o) {
  const { x, z, w, d, h, y = ctx.H(x, z), t = 1.2, doors = [{ side: 's', pos: 0, w: 3.2, h: 4.4 }], col = PAL.tijolo, roof = 'gable', roofCol = PAL.telha,
    roofH = Math.min(w, d) * 0.42, over = 0.9, win = 2, floor = true, base = 0.9, chimney = false, nome = null, abrigo = null, cavetto = true } = o;
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
  const D = (side) => doors.filter((q) => q.side === side).sort((a, b) => a.pos - b.pos);
  const wallCol = (k) => mul(col, 0.92 + 0.16 * ctx.rnd());
  // fundação (soco) alargado
  if (base > 0) ctx.solid(x, y - 1.4, z, w + 0.8, base + 1.4, d + 0.8, PAL.basaltoC, { colH: 0.01, noCol: true, ao: 0.6 });
  const seg = (side, a0, a1, yy, hh) => {
    if (a1 - a0 < 0.05 || hh < 0.05) return;
    const m = (a0 + a1) / 2, L = a1 - a0;
    if (side === 's') ctx.solid(m, yy, z1 - t / 2, L, hh, t, wallCol());
    else if (side === 'n') ctx.solid(m, yy, z0 + t / 2, L, hh, t, wallCol());
    else if (side === 'e') ctx.solid(x1 - t / 2, yy, m, t, hh, L, wallCol());
    else ctx.solid(x0 + t / 2, yy, m, t, hh, L, wallCol());
  };
  for (const side of ['n', 's', 'e', 'w']) {
    const horiz = SIDES[side].ax === 'x';
    let a0 = horiz ? x0 : z0 + t, a1 = horiz ? x1 : z1 - t, c = horiz ? x : z;
    const ds = D(side); let cur = a0;
    for (const q of ds) {
      const qa = c + q.pos - q.w / 2, qb = c + q.pos + q.w / 2;
      seg(side, cur, qa, y, h);
      seg(side, qa, qb, y + q.h, h - q.h);             // verga
      cur = qb;
    }
    seg(side, cur, a1, y, h);
    // janelas incandescentes nas faces sem porta (parte externa)
    if (win > 0 && !ds.length) {
      const L = a1 - a0;
      for (let i = 0; i < win; i++) {
        const u = a0 + L * (i + 1) / (win + 1);
        const out = 0.06, wy = y + h * 0.5 - 0.5;
        if (side === 's') ctx.slit(u, wy, z1 + out, 1.1, 1.6, 0); else if (side === 'n') ctx.slit(u, wy, z0 - out, 1.1, 1.6, Math.PI);
        else if (side === 'e') ctx.slit(x1 + out, wy, u, 1.1, 1.6, Math.PI / 2); else ctx.slit(x0 - out, wy, u, 1.1, 1.6, -Math.PI / 2);
      }
    }
    // moldura brilhante de porta
    for (const q of ds) {
      const u = c + q.pos, oy = y + q.h * 0.55;
      const e = 0.05; const rot = rotOf[side];
      const px = side === 'e' ? x1 + e : side === 'w' ? x0 - e : u, pz = side === 's' ? z1 + e : side === 'n' ? z0 - e : u;
      ctx.slit(px, y + q.h + 0.1, pz, q.w * 0.9, 0.35, rot, hex(0xff7a1a), hex(0xffc04a));
    }
  }
  if (floor) floorTiles(ctx.chao.at(x, z), x0 + t, z0 + t, x1 - t, z1 - t, y + 0.05, 2.5, PAL.pisoA, PAL.pisoB, { skirt: 0.2, seed: Math.round(x + z) });
  // teto: proxy plano + visual
  const roofBag = ctx.deco.at(x, z);
  ctx.col(x, y + h - 0.3, z, w + 0.6, 0.6, d + 0.6);
  if (roof === 'gable') gable(roofBag, x, y + h, z, w, d, roofH, over, roofCol);
  else if (roof === 'pyramid') prism(roofBag, { x, y: y + h - 0.3, z, h: roofH, poly: rect(w + over * 2, d + over * 2), s1: 0, col: roofCol, ao: 0.75 });
  else ctx.solid(x, y + h, z, w + 0.8, 0.6, d + 0.8, PAL.basaltoC, { noCol: true });
  if (chimney) {
    const cx = x + w * 0.28, cz = z - d * 0.2;
    prism(roofBag, { x: cx, y: y + h, z: cz, h: roofH + 2.4, poly: ngon(4, 0.9, 0.78), s1: 0.9, col: PAL.basaltoC, ao: 0.7 });
    prism(ctx.brasa.at(cx, cz), { x: cx, y: y + h + roofH + 2.4, z: cz, h: 0.3, poly: ngon(4, 0.6, 0.78), col: hex(0xff7a1a), top: hex(0xffc050), ao: 1, jit: 0 });
  }
  if (abrigo) ctx.A(abrigo, x, y, z, { type: 'abrigo', radius: Math.max(w, d) * 0.5, shape: 'box', hx: w / 2, hz: d / 2, nome: nome || abrigo, roof: true });
  ctx.lodBox(x, y, z, w, h + roofH * 0.6, d, col);
  return { x, z, y, w, d, h, doors: doors.map((q) => ({ ...q, wx: q.side === 'e' ? x1 : q.side === 'w' ? x0 : x + q.pos, wz: q.side === 's' ? z1 : q.side === 'n' ? z0 : z + q.pos })) };
}

// torre poligonal com cintas, fendas luminosas, bojo superior e coroa de lâminas flamejantes.
export function torre(ctx, o) {
  const { x, z, y = ctx.H(x, z), r, h, seg = 6, col = PAL.tijolo, slits = [[0.35, seg], [0.7, seg]], crown = { n: 6, hMin: 10, hMax: 18, center: 22 }, taper = 0.9, colCyl = true, rot0 = 0 } = o;
  const D = ctx.deco.at(x, z);
  const poly = ngon(seg, r, rot0);
  prism(D, { x, y: y - 1.5, z, h: h + 1.5, poly, s0: 1.06, s1: taper, col, top: mul(col, 1.18), ao: 0.55, jit: 0.07, seed: Math.round(x) });
  // cintas de pedra
  for (const f of [0.28, 0.62]) {
    const s = lerp(1.06, taper, f) * 1.07;
    prism(D, { x, y: y + h * f, z, h: 1.1, poly, s0: s, s1: s * 0.97, col: PAL.trim, top: mul(PAL.trim, 1.2), ao: 0.7, jit: 0.04 });
  }
  // bojo
  const sB = taper * 1.02;
  prism(D, { x, y: y + h - 3.4, z, h: 3.4, poly, s0: sB, s1: sB * 1.3, col: PAL.trim, top: PAL.pedraC, ao: 0.6, jit: 0.04 });
  prism(D, { x, y: y + h, z, h: 0.8, poly, s0: sB * 1.3, s1: sB * 1.3, col: PAL.basaltoC, top: PAL.pedra, ao: 0.8, jit: 0.03 });
  // fendas
  for (const [f, n] of slits) {
    for (let i = 0; i < n; i++) {
      if (n === seg && (i % 2)) continue;
      const tm = ((i + 0.5) / seg) * Math.PI * 2 + rot0, dx = Math.cos(tm), dz = -Math.sin(tm);
      const rr = r * lerp(1.06, taper, f) * Math.cos(Math.PI / seg) + 0.07;
      ctx.slit(x + dx * rr, y + h * f, z + dz * rr, r * 0.22, Math.max(2.2, h * 0.14), Math.atan2(dx, dz));
    }
  }
  // coroa
  const top = y + h + 0.8, rr = r * sB * 1.15;
  for (let i = 0; i < crown.n; i++) {
    const a = (i / crown.n) * Math.PI * 2 + rot0 + 0.3, hh = crown.hMin + (crown.hMax - crown.hMin) * (0.5 + 0.5 * Math.sin(i * 2.7 + x));
    const lx = Math.cos(a) * 0.35, lz = -Math.sin(a) * 0.35;
    ctx.blade(x + Math.cos(a) * rr, top, z - Math.sin(a) * rr, Math.max(0.9, r * 0.2), hh, [lx * hh * 0.25, lz * hh * 0.25], [-lz * 1.2, lx * 1.2], { seed: i });
  }
  if (crown.center) ctx.blade(x, top, z, Math.max(1.2, r * 0.28), crown.center, [0.4, -0.3], [0.6, 0.5], { seed: 9 });
  if (colCyl) ctx.colCyl(x, y - 1.5, z, r * 1.04, h + 1.5, seg);
  ctx.lodTower(x, y, z, r, h, col, 5, crown.center ? crown.center + 6 : 8);
  return { top };
}

export function merlons(ctx, x0, z0, x1, z1, y, spacing = 5, r = 1.7, h = 3.2, col = PAL.basaltoC) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.floor(L / spacing));
  for (let i = 0; i <= n; i++) {
    const t = i / n, px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
    prism(ctx.deco.at(px, pz), { x: px, y, z: pz, h, poly: ngon(4, r), rot: Math.PI / 4, s1: 0.0, col, ao: 0.6, jit: 0.1, seed: i });
  }
}

// parede reta com fendas e merlões. out=[nx,nz] aponta para o lado externo (onde ficam as fendas).
export function muro(ctx, x0, z0, x1, z1, y, h, t, col, out, o = {}) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = Math.abs(x1 - x0) || t, d = Math.abs(z1 - z0) || t;
  ctx.solid(cx, y, cz, w, h, d, col, { jit: 0.09, ao: 0.55 });
  const L = Math.max(w, d), alongX = w >= d;
  if (o.slits !== false) {
    const rot = Math.atan2(out[0], out[1]), sp = o.slitSp || 11;
    for (let u = sp / 2; u < L; u += sp) {
      const px = alongX ? x0 + u : x0 + out[0] * (t / 2 + 0.06) * 0 + (out[0] * (t / 2 + 0.06)) + (x0 + x1) / 2 * (out[0] ? 0 : 1) * 0;
      const wx = alongX ? Math.min(x0, x1) + u : cx + out[0] * (t / 2 + 0.06);
      const wz = alongX ? cz + out[1] * (t / 2 + 0.06) : Math.min(z0, z1) + u;
      ctx.slit(wx, y + h * 0.45, wz, 0.8, h * 0.32, rot);
    }
  }
  if (o.merlons !== false) merlons(ctx, Math.min(x0, x1) + (alongX ? 1 : 0) * 2, Math.min(z0, z1) + (alongX ? 0 : 1) * 2, Math.max(x0, x1) - (alongX ? 2 : 0), Math.max(z0, z1) - (alongX ? 0 : 2), y + h, o.merlonSp || 5);
}

// portal de pedra com lintel + chamas (usado em portões menores)
export function arco(ctx, x, y, z, w, h, esp, col, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot), L = (u) => [x + u * c, z - u * s];
  const p1 = L(-w / 2 - esp / 2), p2 = L(w / 2 + esp / 2), pm = L(0);
  ctx.pillar(p1[0], y, p1[1], esp * 0.75, h, col, { seg: 6 });
  ctx.pillar(p2[0], y, p2[1], esp * 0.75, h, col, { seg: 6 });
  ctx.solid(pm[0], y + h, pm[1], w + esp * 2, esp * 1.1, esp * 1.6, col, { rot, noCol: true });
  ctx.col(pm[0], y + h, pm[1], w + esp * 2, esp * 1.1, esp * 1.6, { rot });
}
