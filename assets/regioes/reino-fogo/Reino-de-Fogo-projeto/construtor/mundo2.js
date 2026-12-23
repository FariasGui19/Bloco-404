// Mundo externo (parte 2): mirante, altar do vulcão, gruta dos cristais, superfícies de lava, vegetação mineral, fauna e fronteiras.
import { Bag, box, cyl, cone, prism, ngon, rect, mul, mix, hex, floorTiles, quadO, blob, lerp, smooth, clamp, hash2, fbm, nearestOnSeg, pane } from './geo.js';
import { PAL, casa, torre, muro, merlons } from './estruturas.js';
import { guardiao } from './mundo1.js';
import { PLATFORMS, LAKES, RIVERS, HALF, VOLC, TRAILS } from './terreno.js';

function digito(bag, d, x, y, z, w, h, th, col) {
  const seg = { a: [0, 1], b: [1, .5], c: [1, -.5], d: [0, -1], e: [-1, -.5], f: [-1, .5], g: [0, 0] };
  const map = { 4: 'bcfg', 0: 'abcdef' };
  for (const k of map[d]) {
    const horiz = 'adg'.includes(k), [u, v] = seg[k];
    const sx = horiz ? w * 0.78 : th, sy = horiz ? th : h * 0.5;
    box(bag, x + u * w / 2, y + h / 2 + v * h / 2 - sy / 2 + (horiz ? 0 : v * 0 - (v > 0 ? -0 : 0)) * 0, z, sx, sy, 0.25, col, { ao: 1, jit: 0 });
  }
}

export function construirMundo2(ctx) {
  const H = ctx.H, r = ctx.R, L = ctx.L, rnd = ctx.rnd;

  // =============== MIRANTE (270,-14, y72) ===============
  {
    const y = PLATFORMS.mirante.y, cx = 270, cz = -14, Y = y + 0.05;
    floorTiles(ctx.chao.at(cx, cz), 255, -29, 285, 1, Y, 3, PAL.pisoA, PAL.pisoB, { skirt: 2.0, seed: 55 });
    // parapeitos (deixando entrada a leste)
    const par = (x0, z0, x1, z1) => { ctx.solid((x0 + x1) / 2, Y, (z0 + z1) / 2, Math.abs(x1 - x0) || 1, 1.5, Math.abs(z1 - z0) || 1, PAL.basaltoC, { colH: 1.5 }); merlons(ctx, x0, z0, x1, z1, Y + 1.5, 4, 0.9, 1.6); };
    par(255, -29, 285, -29); par(255, 1, 285, 1); par(255, -29, 255, 1); par(285, -29, 285, -9); par(285, -4, 285, 1);
    // pavilhão
    for (const [dx, dz] of [[-2.8, -2.8], [2.8, -2.8], [-2.8, 2.8], [2.8, 2.8]]) ctx.pillar(274 + dx, Y, -20 + dz, 0.5, 6, PAL.trim, { seg: 4 });
    prism(ctx.deco.at(274, -20), { x: 274, y: Y + 6, z: -20, h: 3.6, poly: rect(8.4, 8.4), s1: 0, col: PAL.telhaC, ao: 0.8 });
    ctx.col(274, Y + 5.7, -20, 7.5, 0.4, 7.5);
    ctx.blade(274, Y + 9.5, -20, 0.5, 3.2, [0, 0], [0, 0]);
    ctx.A('ancora_abrigo_13', 274, Y, -20, { type: 'abrigo', radius: 5, shape: 'box', hx: 4.2, hz: 4.2, nome: 'Pavilhão do Mirante', roof: true });
    // telescópio
    const tx = 262, tz = -22;
    for (const [dx, dz] of [[-0.8, 0.5], [0.8, 0.5], [0, -0.9]]) prism(ctx.deco.at(tx, tz), { x: tx + dx, y: Y, z: tz + dz, h: 1.9, poly: ngon(4, 0.09), l1: [-dx * 0.9, -dz * 0.9], col: PAL.madeira });
    prism(ctx.deco.at(tx, tz), { x: tx, y: Y + 1.8, z: tz, h: 3.6, poly: ngon(6, 0.28), l1: [-3.4, -1.1], col: hex(0x7a4a2a), top: hex(0xd0a040), ao: 0.8 });
    prism(ctx.vidro, { x: tx - 3.4, y: Y + 5.35, z: tz - 1.1, h: 0.08, poly: ngon(6, 0.26), col: hex(0xffc060), ao: 1, jit: 0 });
    ctx.A('ancora_evento_telescopio_mirante', tx, Y, tz + 1.8, { type: 'evento', eventId: 'telescopio_mirante', radius: 3.5, nome: 'Telescópio do Mirante' });
    // fogueira com troncos
    const fx = 264, fz = -5;
    for (let i = 0; i < 5; i++) { const a = i * 1.26; prism(ctx.deco.at(fx, fz), { x: fx + Math.cos(a) * 0.9, y: Y, z: fz + Math.sin(a) * 0.9, h: 0.5, poly: ngon(5, 0.3), l1: [-Math.cos(a) * 0.7, -Math.sin(a) * 0.7], col: hex(0x2a1a14) }); }
    ctx.blade(fx, Y + 0.3, fz, 0.9, 2.6, [0.1, 0], [0.2, 0.1], { seed: 3 }); ctx.blade(fx + 0.4, Y + 0.3, fz - 0.3, 0.6, 1.8, [0, 0.1], [0, 0.2], { seed: 4 });
    for (const [bx, bz] of [[fx - 3, fz + 1], [fx + 1, fz + 3.2], [fx + 3, fz - 1]]) { ctx.solid(bx, Y, bz, 1.6, 0.6, 3.2, PAL.madeira, { colH: 0.6, rot: Math.atan2(fx - bx, fz - bz) }); }
    ctx.A('ancora_evento_fogueira_marshmallow', fx, Y, fz + 2, { type: 'evento', eventId: 'fogueira_marshmallow', radius: 4, nome: 'Fogueira do Mirante' });
    ctx.A('ancora_mirante', 258.5, Y, -14, { type: 'mirante', radius: 6, nome: 'Mirante do Castelo' });
    ctx.lodBox(cx, y - 14, cz, 34, 16, 34, PAL.basaltoC);
    // rota
    r('m1', 190, 215); r('m2', 260, 190); r('m3', 305, 130); r('m4', 318, 60); r('m5', 300, 6); r('mirante', 280, -9, Y); r('mirante_fogueira', 266, -2, Y);
    L('forja_leste', 'm1', 'm2', 'm3', 'm4', 'm5', 'mirante', 'mirante_fogueira');
  }

  // =============== ALTAR DO VULCÃO (0,-182, y47) ===============
  {
    const y = PLATFORMS.altar.y, cx = 0, cz = -182, Y = y + 0.05;
    floorTiles(ctx.chao.at(cx, cz), -20, -195, 20, -169, Y, 4, hex(0x3a2f36), hex(0x2c242a), { skirt: 3, seed: 61 });
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + 0.39, px = cx + Math.cos(a) * 15.5, pz = cz - Math.sin(a) * 9.5;
      ctx.pillar(px, Y, pz, 1.6, 14 + (i % 2) * 4, PAL.obsid, { seg: 6, s1: 0.7 });
      ctx.blade(px, Y + 14 + (i % 2) * 4, pz, 1.0, 8, [0, 0], [0, 0], { seed: i, tip: hex(0xff6a1a), mid: hex(0x5a1a14) });
      ctx.slit(px + Math.cos(a) * 1.55, Y + 5, pz - Math.sin(a) * 1.55, 0.6, 5, Math.atan2(Math.cos(a), -Math.sin(a)));
    }
    for (let k = 0; k < 3; k++) prism(ctx.deco.at(cx, cz), { x: cx, y: Y + k * 0.7, z: cz, h: 0.7, poly: ngon(8, 7 - k * 1.7), col: PAL.obsid, top: hex(0x2a1a2a), ao: 0.7 });
    prism(ctx.deco.at(cx, cz), { x: cx, y: Y + 2.1, z: cz, h: 1.5, poly: ngon(8, 2.2), s0: 1, s1: 1.25, col: PAL.obsid, top: PAL.basaltoC });
    prism(ctx.brasa.at(cx, cz), { x: cx, y: Y + 3.5, z: cz, h: 0.12, poly: ngon(8, 2.2), col: hex(0xff6a1a), top: hex(0xffd060), ao: 1, jit: 0 });
    ctx.blade(cx, Y + 3.6, cz, 1.2, 6, [0, 0], [0.5, 0.2], { seed: 12 }); ctx.blade(cx + 1, Y + 3.6, cz - 0.6, 0.7, 4, [0.2, 0], [0, 0.4], { seed: 13 });
    ctx.colCyl(cx, Y, cz, 7, 2.1, 8);
    // runas luminosas no piso
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, rr = 10.5; const px = cx + Math.cos(a) * rr, pz = cz - Math.sin(a) * rr * 0.62; box(ctx.brasa.at(cx, cz), px, Y + 0.02, pz, 1.1, 0.04, 0.3, hex(0xff7a1a), { rot: a, ao: 1, jit: 0 }); }
    ctx.A('ancora_evento_altar_vulcao', cx, Y, cz + 9, { type: 'evento', eventId: 'altar_vulcao', radius: 7, nome: 'Altar do Vulcão' });
    // rota (trilha do vulcão)
    r('portao_norte', 0, -126, 34); r('norte_1', 0, -132); r('altar_1', -22, -150); r('altar_2', 20, -168); r('altar_3', -24, -176); r('altar', 0, -176, Y);
    L('norte_1', 'altar_1', 'altar_2', 'altar_3', 'altar');
    // passagem secreta (alas -> bolsão -> atrás do salão -> portão norte)
    for (const [sx, tag] of [[-1, 'o'], [1, 'l']]) {
      r('ala_' + tag + '_leste', sx * 63.5, -85, 34.05); r('bolsao_' + tag, sx * 53, -85, 34.05); r('bolsao_' + tag + '_n', sx * 53, -114, 34.05);
      L('ala_' + tag + '_dentro', 'ala_' + tag + '_leste', 'bolsao_' + tag, 'bolsao_' + tag + '_n');
    }
    r('atras_salao', 0, -114, 34.05); r('portao_norte_in', 0, -120, 34.05);
    L('bolsao_o_n', 'atras_salao', 'bolsao_l_n'); L('atras_salao', 'portao_norte_in', 'portao_norte', 'norte_1');
    r('trono_fundo', -12, -103, 48.05); L('trono', 'trono_fundo');
    ctx.lodBox(cx, y - 8, cz, 40, 8, 26, PAL.obsid);
  }

  // =============== GRUTA DOS CRISTAIS (-300, 40) ===============
  {
    const y = PLATFORMS.gruta.y, cx = -300, Y = y + 0.05, zA = 62, zB = 20, H_ = 9;
    floorTiles(ctx.chao.at(cx, 40), cx - 7, zB, cx + 7, zA, Y, 3.5, hex(0x40343c), hex(0x33292f), { skirt: 1, seed: 71 });
    // paredes laterais e fundo e teto
    ctx.solid(cx - 7.5, y, 41, 2, H_, zA - zB, hex(0x2c2530), { jit: 0.1 });
    ctx.solid(cx + 7.5, y, 41, 2, H_, zA - zB, hex(0x2c2530), { jit: 0.1 });
    ctx.solid(cx, y, zB - 1, 17, H_, 2, hex(0x2a2330));
    ctx.solid(cx, y + H_, 41, 18, 2.2, zA - zB + 2, hex(0x2c2530), { colH: 2.2 });
    // lintel de entrada com presas
    ctx.solid(cx, y + H_ - 2.6, zA, 17, 2.8, 2.4, hex(0x3a2f36), { colH: 2.8 });
    for (let i = -3; i <= 3; i++) prism(ctx.deco.at(cx, zA), { x: cx + i * 2.2, y: y + H_ - 5.4, z: zA + 0.4, h: 2.8 - Math.abs(i) * 0.2, poly: ngon(4, 0.55), rot: Math.PI / 4, s0: 0, s1: 1, col: hex(0x3a2f36), ao: 0.7 });
    // montanha de rochas sobre o teto
    for (let i = 0; i < 16; i++) { const bx = cx + (rnd() - 0.5) * 24, bz = 24 + rnd() * 40, rr = 4 + rnd() * 6; blob(ctx.deco.at(bx, bz), { x: bx, y: y + H_ + 0.5 + rnd() * 2, z: bz, r: rr, sy: 0.9, col: PAL.basalto, top: mul(PAL.basaltoC, 1.1), seed: i + 70 }); }
    for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) { const bx = cx + sx * (11 + rnd() * 6), bz = 24 + i * 9; blob(ctx.deco.at(bx, bz), { x: bx, y: y - 1, z: bz, r: 5 + rnd() * 3, col: PAL.basalto, top: PAL.basaltoC, seed: i + 90 }); ctx.colCyl(bx, y - 1, bz, 4.5, 8, 6); }
    // cristais
    const palC = [[hex(0xff7a1a), hex(0xffc060)], [hex(0xd8281a), hex(0xff7a50)], [hex(0xffa030), hex(0xfff0a0)], [hex(0xff4a8a), hex(0xffa0c0)]];
    for (let i = 0; i < 46; i++) {
      const sx = rnd() < 0.5 ? -1 : 1, px = cx + sx * (3 + rnd() * 4), pz = zB + 1 + rnd() * 30, hh = 1.4 + rnd() * 3.4, [a, b] = palC[i % 4];
      const lean = [(rnd() - 0.5) * 1.2, (rnd() - 0.5) * 1.2];
      prism(ctx.vidro, { x: px, y: Y, z: pz, h: hh, poly: ngon(5, 0.5 + rnd() * 0.4), s1: 0, l1: lean, col: mul(a, 0.8), top: b, ao: 1, jit: 0.1 });
      if (hh > 3) ctx.colCyl(px, Y, pz, 0.5, hh, 4);
    }
    // teto: estalactites cristalinas (apontando para baixo)
    for (let i = 0; i < 14; i++) { const px = cx + (rnd() - 0.5) * 12, pz = zB + 2 + rnd() * 36, hh = 1.2 + rnd() * 2.2; prism(ctx.vidro, { x: px, y: y + H_ - 0.05, z: pz, h: hh, poly: ngon(5, 0.45), s0: 0, s1: 1, col: palC[2][1], top: palC[2][0], ao: 1, jit: 0.05 }); }
    // 404 na parede do fundo
    const gx = cx - 5.0, gy = Y + 3.4, gz = zB + 0.12;
    digito(ctx.brasa.at(cx, zB), 4, gx, gy, gz, 3.4, 5.4, 0.55, hex(0xff9a2a)); digito(ctx.brasa.at(cx, zB), 0, cx, gy, gz, 3.4, 5.4, 0.55, hex(0xff9a2a)); digito(ctx.brasa.at(cx, zB), 4, cx + 5.0, gy, gz, 3.4, 5.4, 0.55, hex(0xff9a2a));
    ctx.slit(cx, gy + 2.7, gz + 0.02, 16, 7.4, 0, hex(0x3a0a06), hex(0x9a2a10));
    // pedestal
    prism(ctx.deco.at(cx, 30), { x: cx, y: Y, z: 31, h: 1.1, poly: ngon(6, 1.8), s1: 0.85, col: PAL.pedra, top: PAL.pedraC }); prism(ctx.vidro, { x: cx, y: Y + 1.2, z: 31, h: 1.6, poly: ngon(4, 0.55), s0: 1, s1: 0.2, col: hex(0xffd060), top: hex(0xffffff), ao: 1 });
    ctx.colCyl(cx, Y, 31, 1.8, 1.1, 6);
    ctx.A('ancora_abrigo_14', cx, y, 41, { type: 'abrigo', radius: 22, shape: 'box', hx: 7.5, hz: 21, nome: 'Gruta dos Cristais', roof: true });
    ctx.A('ancora_evento_sala_cristais_404', cx, Y, 34, { type: 'evento', eventId: 'sala_cristais_404', radius: 5, nome: 'Sala dos Cristais' });
    r('gruta_fora', -300, 74); r('gruta_boca', -300, 58, Y); r('gruta_dentro', -300, 40, Y); r('gruta_fundo', -300, 28, Y);
    r('g1', -190, 205); r('g2', -232, 172); r('g3', -262, 118); r('g4', -285, 80);
    L('v_o', 'g1', 'g2', 'g3', 'g4', 'gruta_fora', 'gruta_boca', 'gruta_dentro', 'gruta_fundo');
    ctx.lodBox(cx, y, 40, 22, 12, 44, PAL.basalto);
  }

  // =============== VULCÃO: coroa de espinhos + fumaça ===============
  {
    const cx = VOLC.x, cz = VOLC.z;
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2 + hash2(i, 3) * 0.3, rr = 40 + hash2(i, 9) * 8, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr, y = H(x, z) - 2, hh = 16 + hash2(i, 5) * 20;
      ctx.blade(x, y, z, 3 + hash2(i, 7) * 2, hh, [-Math.cos(a) * 3, -Math.sin(a) * 3], [Math.sin(a), -Math.cos(a)], { seg: 5, seed: i, base: PAL.obsid, mid: hex(0x5a1a14), tip: hex(0xff6a1a) });
    }
    prism(ctx.lodGlow, { x: cx, y: 160, z: cz, h: 18, poly: ngon(6, 34), s0: 1, s1: 0.6, col: hex(0xff5a14), top: hex(0xffa030), ao: 1, jit: 0 });
  }

  // =============== SUPERFÍCIES DE LAVA ===============
  const lavaCol = (t, x, z) => {
    const n = fbm(x * 0.09, z * 0.09, 3, 31);
    const core = mix(hex(0xff9a22), hex(0xffd860), clamp(1 - t * 1.2 + n * 0.4, 0, 1));
    const edge = mix(hex(0xd8341a), hex(0x8a1f12), clamp(t * 1.1, 0, 1));
    return mul(mix(core, edge, smooth(0.25, 0.95, t + (n - 0.5) * 0.5)), 0.92 + n * 0.25);
  };
  let aguaN = 0;
  for (const Lk of LAKES) {
    const bag = new Bag(), R = Lk.r * 1.12, rings = 6, segs = 28, y = Lk.y - 1.0;
    const P = (i, j) => { const a = (j / segs) * Math.PI * 2, rr = (i / rings) * R; return [Lk.x + Math.cos(a) * rr, y, Lk.z + Math.sin(a) * rr]; };
    for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
      const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j), t0 = i / rings, t1 = (i + 1) / rings;
      const ca = lavaCol(t0, a[0], a[2]), cb = lavaCol(t0, b[0], b[2]), cc = lavaCol(t1, c[0], c[2]), cd = lavaCol(t1, d[0], d[2]);
      if (i === 0) quadO(bag, a, b, c, d, [0, 1, 0], ca, cb, cc, cd); else quadO(bag, a, b, c, d, [0, 1, 0], ca, cb, cc, cd);
    }
    ctx.lavaMeshes.push({ id: Lk.id, bag, baseY: y });
    ctx.A('ancora_agua_' + (++aguaN), Lk.x, y, Lk.z, { type: 'lava', radius: Lk.r, lavaId: Lk.id, nivelBase: y, nome: Lk.id === 'L0' ? 'Cratera do Vulcão' : 'Lago de Lava ' + Lk.id });
    ctx.lodGlow.tri([Lk.x, y + 0.3, Lk.z], [Lk.x + 1, y + 0.3, Lk.z + Lk.r], [Lk.x - Lk.r, y + 0.3, Lk.z + 1], hex(0xff7a1f));
    prism(ctx.lodGlow, { x: Lk.x, y: y + 0.2, z: Lk.z, h: 0.1, poly: ngon(8, Lk.r), col: hex(0xff7a1f), top: hex(0xffa030), ao: 1, jit: 0 });
  }
  for (const Rv of RIVERS) {
    const bag = new Bag(), pts = [];
    for (let i = 0; i < Rv.pts.length - 1; i++) {
      const a = Rv.pts[i], b = Rv.pts[i + 1], n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8));
      for (let k = 0; k < n; k++) { const t = k / n; pts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]); }
    }
    pts.push(Rv.pts[Rv.pts.length - 1]);
    const cols = 6, hw = Rv.w * 0.78;
    const left = [], right = [];
    const frame = (i) => { const p = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)]; let dx = q[0] - o[0], dz = q[1] - o[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; return [-dz, dx]; };
    for (let i = 0; i < pts.length - 1; i++) {
      const n0 = frame(i), n1 = frame(i + 1), p = pts[i], q = pts[i + 1], y0 = p[2] - 1.55, y1 = q[2] - 1.55;
      for (let c = 0; c < cols; c++) {
        const u0 = -1 + 2 * c / cols, u1 = -1 + 2 * (c + 1) / cols;
        const A = [p[0] + n0[0] * hw * u0, y0, p[1] + n0[1] * hw * u0], B = [p[0] + n0[0] * hw * u1, y0, p[1] + n0[1] * hw * u1];
        const C = [q[0] + n1[0] * hw * u1, y1, q[1] + n1[1] * hw * u1], D = [q[0] + n1[0] * hw * u0, y1, q[1] + n1[1] * hw * u0];
        const cl = (u, P_) => lavaCol(Math.abs(u), P_[0], P_[2]);
        quadO(bag, A, B, C, D, [0, 1, 0], cl(u0, A), cl(u1, B), cl(u1, C), cl(u0, D));
      }
    }
    ctx.lavaMeshes.push({ id: Rv.id, bag, baseY: pts[0][2] - 1.55 });
    const mid = pts[Math.floor(pts.length / 2)];
    ctx.A('ancora_agua_' + (++aguaN), mid[0], mid[2] - 1.55, mid[1], { type: 'lava', radius: Rv.w, lavaId: Rv.id, nome: 'Rio de Lava ' + Rv.id, linha: Rv.pts.map((p) => [Math.round(p[0]), Math.round(p[1])]) });
    for (let i = 0; i < Rv.pts.length - 1; i++) { const a = Rv.pts[i], b = Rv.pts[i + 1]; ctx.lodGlow.quad([a[0] - 3, a[2] - 0.8, a[1]], [a[0] + 3, a[2] - 0.8, a[1]], [b[0] + 3, b[2] - 0.8, b[1]], [b[0] - 3, b[2] - 0.8, b[1]], hex(0xff7a1f)); }
  }

  // =============== VEGETAÇÃO MINERAL E ROCHAS ===============
  const excl = (x, z) => (Math.abs(x) < 135 && z > -150 && z < 72) || (Math.abs(x) < 70 && z > 345);
  const spot = (tries, okf) => { for (let i = 0; i < tries; i++) { const x = (rnd() - 0.5) * 820, z = (rnd() - 0.5) * 820; if (excl(x, z)) continue; const y = H(x, z); const S = ctx.terr.S; if (S.trail > 0.05 || S.plat > 0.02 || S.lava < 5) continue; if (okf(x, z, y, S)) return [x, z, y]; } return null; };
  const rockCols = [[PAL.basalto, PAL.basaltoC], [hex(0x34292e), hex(0x4a3c42)], [hex(0x3a2a2a), hex(0x5a4040)], [hex(0x24202a), hex(0x3a3440)]];
  let nRocks = 0;
  for (let i = 0; i < 520 && nRocks < 190; i++) {
    const s = spot(8, () => true); if (!s) continue; const [x, z, y] = s, rr = 1 + Math.pow(rnd(), 2.4) * 5.5, [c, t] = rockCols[(rnd() * 4) | 0];
    blob(ctx.deco.at(x, z), { x, y: y - rr * 0.25, z, r: rr, sy: 0.7 + rnd() * 0.5, col: c, top: t, seed: i, rot: rnd() * 6, sx: 1 + rnd() * 0.4 });
    if (rr > 2.4) ctx.colCyl(x, y - 0.8, z, rr * 0.78, rr * 1.2, 6);
    nRocks++;
  }
  // colunas de basalto (estilo calçada dos gigantes) perto da lava
  for (let i = 0, n = 0; i < 400 && n < 34; i++) {
    const s = spot(10, (x, z, y, S) => S.lava < 34 && S.lava > 8); if (!s) continue; const [x, z, y] = s; n++;
    const k = 5 + ((rnd() * 5) | 0);
    for (let j = 0; j < k; j++) {
      const a = rnd() * 6.28, d = rnd() * 4.2, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, hh = 3 + rnd() * 9 * (1 - d / 6);
      prism(ctx.deco.at(px, pz), { x: px, y: H(px, pz) - 1.5, z: pz, h: hh + 1.5, poly: ngon(6, 0.9 + rnd() * 0.5, rnd()), s1: 0.98, col: mul(PAL.basalto, 0.9 + rnd() * 0.3), top: mul(PAL.basaltoC, 1.2), ao: 0.55, jit: 0.07 });
    }
    ctx.colCyl(x, y - 1, z, 3.8, 9, 6);
  }
  // aglomerados de cristais incandescentes
  for (let i = 0, n = 0; i < 400 && n < 30; i++) {
    const s = spot(10, (x, z, y, S) => S.lava < 30 && S.lava > 6); if (!s) continue; const [x, z, y] = s; n++;
    const k = 4 + ((rnd() * 4) | 0), pal = [[hex(0xff7a1a), hex(0xffc060)], [hex(0xd8281a), hex(0xff7a50)], [hex(0xffa030), hex(0xfff0a0)]][n % 3];
    for (let j = 0; j < k; j++) { const a = rnd() * 6.28, d = rnd() * 2.2, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, hh = 1.2 + rnd() * 3.6; prism(ctx.vidro, { x: px, y: H(px, pz) - 0.3, z: pz, h: hh, poly: ngon(5, 0.35 + rnd() * 0.35), s1: 0, l1: [(rnd() - 0.5) * 1.1, (rnd() - 0.5) * 1.1], col: mul(pal[0], 0.85), top: pal[1], ao: 1, jit: 0.1 }); }
    blob(ctx.deco.at(x, z), { x, y: y - 0.4, z, r: 1.6, sy: 0.5, col: PAL.basalto, top: PAL.basaltoC, seed: i });
  }
  // árvores calcinadas
  for (let i = 0, n = 0; i < 500 && n < 70; i++) {
    const s = spot(8, (x, z, y, S) => y < 55 && S.lava > 14 && Math.abs(x) > 40); if (!s) continue; const [x, z, y] = s; n++;
    const hh = 5 + rnd() * 5, D = ctx.deco.at(x, z), lean = [(rnd() - 0.5) * 1.6, (rnd() - 0.5) * 1.6];
    prism(D, { x, y: y - 0.6, z, h: hh, poly: ngon(5, 0.5), s0: 1.3, s1: 0.45, l1: lean, col: hex(0x1d1618), top: hex(0x2c2226), ao: 0.7, jit: 0.1 });
    for (let b = 0; b < 3; b++) { const a = rnd() * 6.28, by = y + hh * (0.45 + rnd() * 0.4); prism(D, { x: x + lean[0] * 0.7, y: by, z: z + lean[1] * 0.7, h: 2 + rnd() * 2.2, poly: ngon(4, 0.2), s1: 0.1, l1: [Math.cos(a) * 1.8, Math.sin(a) * 1.8], col: hex(0x1d1618), top: hex(0x3a2a2a), ao: 0.8, jit: 0.05 }); }
    ctx.colCyl(x, y - 0.6, z, 0.55, hh, 5);
  }
  // flores de brasa (cones brilhantes)
  for (let i = 0, n = 0; i < 700 && n < 130; i++) {
    const s = spot(6, (x, z, y, S) => S.lava < 45); if (!s) continue; const [x, z, y] = s; n++;
    const k = 2 + ((rnd() * 3) | 0);
    for (let j = 0; j < k; j++) { const px = x + (rnd() - 0.5) * 1.8, pz = z + (rnd() - 0.5) * 1.8; prism(ctx.brasa.at(px, pz), { x: px, y: H(px, pz) - 0.1, z: pz, h: 0.5 + rnd() * 0.7, poly: ngon(4, 0.14 + rnd() * 0.1), s1: 0.2, col: hex(0xff6a1a), top: hex(0xffd060), ao: 0.9, jit: 0.1 }); }
  }
  // espinhos monumentais nas bordas (silhueta no horizonte)
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1, z = -380 + (i >> 1) * 105 + hash2(i, 1) * 30, x = side * (360 + hash2(i, 2) * 40), y = H(x, z), hh = 50 + hash2(i, 3) * 60;
    prism(ctx.deco.at(x, z), { x, y: y - 6, z, h: hh, poly: ngon(5, 12 + hash2(i, 4) * 8), s0: 1, s1: 0.0, l1: [-side * 6, 0], col: PAL.basalto, top: PAL.basaltoC, ao: 0.5, jit: 0.1, seed: i });
    ctx.colCyl(x, y - 6, z, 11, 40, 5);
    ctx.lodTower(x, y - 6, z, 14, hh, PAL.basalto, 5, 0);
  }
  // fronteiras invisíveis (proxies altos)
  const E = HALF - 1;
  ctx.col(0, -20, -E - 1, 2 * HALF + 4, 300, 2); ctx.col(0, -20, E + 1, 2 * HALF + 4, 300, 2); ctx.col(-E - 1, -20, 0, 2, 300, 2 * HALF + 4); ctx.col(E + 1, -20, 0, 2, 300, 2 * HALF + 4);

  // =============== EASTER EGG: PATO DOURADO ===============
  {
    const px = -196, pz = 338, y = H(px, pz);
    blob(ctx.deco.at(px, pz), { x: px, y: y - 0.6, z: pz, r: 2.6, sy: 0.9, col: PAL.basalto, top: PAL.pedraC, seed: 77 });
    ctx.colCyl(px, y - 0.8, pz, 2.0, 3.4, 6);
    const gy = y + 2.6, G = ctx.brasa.at(px, pz), ouro = hex(0xffc830), ouroE = hex(0xe69a10);
    blob(G, { x: px, y: gy, z: pz, r: 0.75, sy: 0.7, sx: 1.25, col: ouroE, top: ouro, seed: 5, rough: 0.05 });
    blob(G, { x: px + 0.75, y: gy + 0.7, z: pz, r: 0.42, sy: 1, col: ouroE, top: ouro, seed: 6, rough: 0.05 });
    prism(G, { x: px + 1.12, y: gy + 0.95, z: pz, h: 0.14, poly: rect(0.3, 0.34), s1: 0.7, l1: [0.3, 0], col: hex(0xff7a1a), top: hex(0xffa040), ao: 1, jit: 0 });
    ctx.A('ancora_evento_pato_dourado', px, gy, pz, { type: 'evento', eventId: 'pato_dourado', radius: 4, nome: 'Pato Dourado' });
  }

  // =============== ÂNCORAS DE FAUNA / COMIDA ===============
  const shore = (Lk, deg, k = 1.55) => { const a = deg * Math.PI / 180, x = Lk.x + Math.cos(a) * Lk.r * k, z = Lk.z + Math.sin(a) * Lk.r * k; return [x, H(x, z), z]; };
  const L_ = Object.fromEntries(LAKES.map((l) => [l.id, l]));
  const lag = [shore(L_.L1, 20), shore(L_.L1, 200), shore(L_.L2, 160), shore(L_.L2, 330), shore(L_.L4, 90), shore(L_.L3, 100)];
  lag.forEach((p, i) => ctx.A('ancora_fauna_lagarto_brasa_' + (i + 1), p[0], p[1], p[2], { type: 'fauna', species: 'lagarto_brasa', radius: 14 }));
  [[100, 50], [-100, -120]].forEach(([x, z], i) => ctx.A('ancora_fauna_ave_cinza_' + (i + 1), x + 3, 34 + 54.9, z + 3, { type: 'fauna', species: 'ave_cinza', radius: 60 }));
  ctx.A('ancora_fauna_ave_cinza_3', 142, 10 + 37.6, 196, { type: 'fauna', species: 'ave_cinza', radius: 60 });
  ctx.A('ancora_fauna_ave_cinza_4', 0, 66.1, -60, { type: 'fauna', species: 'ave_cinza', radius: 70 });
  ctx.A('ancora_fauna_ave_cinza_5', 0, 47 + 19, -182, { type: 'fauna', species: 'ave_cinza', radius: 60 });
  const bes = [[120, 214], [96, 242], [-110, 214], [-140, 246], [10, 150], [-60, 136], [150, 244]];
  bes.forEach(([x, z], i) => ctx.A('ancora_fauna_escaravelho_forja_' + (i + 1), x, H(x, z), z, { type: 'fauna', species: 'escaravelho_forja', radius: 16 }));
  const fs = [shore(L_.L3, 280, 1.7), shore(L_.L4, 240, 1.7), shore(L_.L5, 10, 1.9), shore(L_.L1, 90, 1.8), shore(L_.L2, 80, 1.8), [-330, H(-330, 120), 120], [180, H(180, -150), -150]];
  fs.forEach((p, i) => ctx.A('ancora_fauna_faisca_noturna_' + (i + 1), p[0], p[1] + 2, p[2], { type: 'fauna', species: 'faisca_noturna', radius: 30 }));
  const comida = [[110, 212], [-100, 250], [lag[0][0], lag[0][2]], [lag[2][0], lag[2][2]], [lag[4][0], lag[4][2]], [-60, 130]];
  comida.forEach(([x, z], i) => {
    const y = H(x, z); ctx.A('ancora_fauna_comida_' + (i + 1), x, y, z, { type: 'comida', radius: 5, food: i % 2 ? 'carvao' : 'brasa' });
    for (let k = 0; k < 5; k++) { const px = x + (rnd() - 0.5) * 3, pz = z + (rnd() - 0.5) * 3; blob(ctx.brasa.at(px, pz), { x: px, y: H(px, pz) - 0.1, z: pz, r: 0.35 + rnd() * 0.3, sy: 0.7, col: hex(0xd8481a), top: hex(0xffb040), seed: k + i * 7 }); }
  });
}
