// Mundo externo (parte 1): entrada, ponte incandescente, praça do portal, vila de cinzas, forja ancestral.
import { box, prism, ngon, rect, mul, hex, floorTiles, quadO, blob, slab, lerp, smooth, hash2 } from './geo.js';
import { PAL, casa, torre, muro, merlons } from './estruturas.js';
import { PLATFORMS } from './terreno.js';

export function guardiao(ctx, gx, gy, gz, esc = 1) {
  const B = PAL.basalto;
  ctx.pillar(gx, gy, gz, 2.2 * esc, 2.6 * esc, PAL.pedra, { seg: 8 });
  prism(ctx.deco.at(gx, gz), { x: gx, y: gy + 2.6 * esc, z: gz, h: 8 * esc, poly: ngon(6, 1.8 * esc), s0: 1, s1: 0.78, col: B, top: PAL.basaltoC });
  prism(ctx.deco.at(gx, gz), { x: gx, y: gy + 10.6 * esc, z: gz, h: 2.6 * esc, poly: ngon(6, 1.5 * esc), s0: 0.9, s1: 1.2, col: PAL.trim, top: PAL.pedraC });
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; ctx.blade(gx + Math.cos(a) * 1.5 * esc, gy + 13.2 * esc, gz - Math.sin(a) * 1.5 * esc, 0.55 * esc, 4.2 * esc, [Math.cos(a) * 0.5, -Math.sin(a) * 0.5], [0, 0], { seed: i }); }
  ctx.slit(gx, gy + 8 * esc, gz + 1.5 * esc, 0.9 * esc, 1.1 * esc, 0, hex(0xff4a10), hex(0xffd060));
}

export function tenda(ctx, x, z, y, rot, col) {
  const c = Math.cos(rot), s = Math.sin(rot), P = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  const D = ctx.deco.at(x, z);
  for (const [u, v] of [[-2.2, -1.6], [2.2, -1.6], [-2.2, 1.6], [2.2, 1.6]]) { const p = P(u, v); prism(D, { x: p[0], y, z: p[1], h: 3.1, poly: ngon(4, 0.14), col: PAL.madeira, ao: 0.8 }); }
  prism(D, { x, y: y + 3.0, z, h: 1.6, poly: rect(5.6, 4.4), rot, s1: 0.0, col, ao: 0.8, jit: 0.04 });
  prism(D, { x, y: y + 3.0, z, h: 0.35, poly: rect(5.8, 4.6), rot, s1: 1.0, col: mul(col, 0.6), ao: 0.7, jit: 0.02 });
  ctx.solid(x + (-s) * -1.3 * 0 + P(0, 1.2)[0] - x, y, P(0, 1.2)[1], 4.4, 1.1, 1.0, PAL.madeira, { rot, colH: 1.1 });
  // mercadorias brilhantes
  const g = P(-1, 1.2); box(ctx.brasa.at(x, z), g[0], y + 1.1, g[1], 0.8, 0.4, 0.5, hex(0xffb040));
  const g2 = P(1, 1.2); box(ctx.brasa.at(x, z), g2[0], y + 1.1, g2[1], 0.6, 0.5, 0.6, hex(0xff6a1a));
}

// casa virada para (fx,fz): escolhe a face da porta
export function casaVirada(ctx, o, fx, fz, extra = {}) {
  const dx = fx - o.x, dz = fz - o.z;
  const side = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'e' : 'w') : (dz > 0 ? 's' : 'n');
  const doors = [{ side, pos: 0, w: 3, h: 4.2 }];
  const info = casa(ctx, { ...o, doors, ...extra });
  const d = info.doors[0], k = 4.5;
  const out = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] }[side];
  return { ...info, porta: [d.wx + out[0] * k, d.wz + out[1] * k], side };
}

export function construirMundo1(ctx) {
  const H = ctx.H, r = ctx.R, L = ctx.L;
  const rnd = ctx.rnd;
  // =============== ENTRADA ===============
  floorTiles(ctx.chao.at(0, 385), -56, 352, 56, 418, 0.05, 6, PAL.pisoA, PAL.pisoB, { skirt: 1.2, seed: 41 });
  {
    const z = 372;
    for (const sx of [-1, 1]) {
      torre(ctx, { x: sx * 15, z, y: 0, r: 4.2, h: 28, seg: 6, col: PAL.tijolo, taper: 0.85, crown: { n: 5, hMin: 8, hMax: 14, center: 18 }, slits: [[0.4, 6], [0.75, 6]] });
      ctx.braseiro(sx * 21, 0.05, z + 3, 1.6); guardiao(ctx, sx * 27, 0, z + 14, 1);
      ctx.bandeira('bandeira_portal_' + (sx < 0 ? 'o' : 'l'), sx * 15, 24, z + 4.4, 3.4, 14, 0, PAL.vermelho);
    }
    ctx.solid(0, 22, z, 30, 5, 5, PAL.tijoloEsc, { colH: 5 });
    ctx.slit(0, 20.2, z + 2.55, 24, 0.9, 0, hex(0xff4a10), hex(0xffc040)); ctx.slit(0, 20.2, z - 2.55, 24, 0.9, Math.PI, hex(0xff4a10), hex(0xffc040));
    merlons(ctx, -14, z, 14, z, 27, 3, 1.3, 2.4);
    for (const [dx, hh] of [[-10, 8], [-5, 13], [0, 22], [5, 13], [10, 8]]) ctx.blade(dx, 27, z, 1.2 + (hh > 18 ? 0.8 : 0), hh, [0, 0.5], [0.4, 0], { seed: dx });
    ctx.lanterna('lanterna_portal_1', -8, 21.8, z, 3); ctx.lanterna('lanterna_portal_2', 8, 21.8, z, 3);
    muro(ctx, 19, z - 1.5, 52, z + 1.5, 0, 9, 3, PAL.tijolo, [0, 1], { merlonSp: 4 }); muro(ctx, -52, z - 1.5, -19, z + 1.5, 0, 9, 3, PAL.tijolo, [0, 1], { merlonSp: 4 });
    ctx.lodBox(0, 0, z, 36, 28, 6, PAL.tijolo);
  }
  // guarita da entrada
  casa(ctx, { x: -40, z: 395, w: 11, d: 9, h: 6, y: 0, doors: [{ side: 'e', pos: 0, w: 3, h: 4.2 }], col: PAL.tijolo, roofCol: PAL.telha, abrigo: 'ancora_abrigo_5', nome: 'Guarita do Portal', chimney: true });
  ctx.A('ancora_spawn', 0, 0.05, 398, { type: 'spawn', radius: 3, nome: 'Entrada do Reino de Fogo' });
  ctx.A('ancora_evento_portal_boas_vindas', 0, 0.05, 382, { type: 'evento', eventId: 'portal_boas_vindas', radius: 9, nome: 'Portal do Reino' });
  r('portal', 0, 380, 0.05); r('guarita', -33, 395, 0.05); L('portal', 'guarita');
  r('ponte_sul', 0, 320); r('ponte_norte', 0, 280); L('portal', 'ponte_sul');
  // braseiros ao longo da estrada principal
  for (let z = 360; z > 70; z -= 22) for (const sx of [-1, 1]) { const x = sx * 6.2 + (sx * 0); ctx.braseiro(x, H(x, z), z, 1.0, { noCol: true }); }

  // =============== PONTE INCANDESCENTE ===============
  {
    const yb = 0.35, z0 = 286, z1 = 314, zc = 300;
    floorTiles(ctx.chao.at(0, zc), -5.5, z0, 5.5, z1, yb, 2.8, PAL.pisoA, PAL.pisoB, { skirt: 1.4, seed: 7, inset: 0.04 });
    ctx.solid(0, -2.6, zc, 11, 3.0, 28, PAL.tijoloEsc, { noCol: true });
    for (const z of [292, 300, 308]) for (const sx of [-1, 1]) prism(ctx.deco.at(sx * 3.5, z), { x: sx * 3.5, y: -8, z, h: 6, poly: ngon(6, 1.4), col: PAL.basaltoC, ao: 0.5 });
    for (const sx of [-1, 1]) {
      ctx.solid(sx * 5.4, yb, zc, 1.2, 1.5, 28, PAL.basaltoC, { colH: 1.5 });
      for (const z of [z0 + 1, 293, 300, 307, z1 - 1]) { ctx.pillar(sx * 5.4, yb, z, 0.75, 3.2, PAL.trim, { seg: 4, colH: 0.1, noCol: true }); ctx.blade(sx * 5.4, yb + 3.2, z, 0.5, 2.8, [0, 0], [0, 0], { seed: z }); }
    }
    for (const z of [z0 - 1, z1 + 1]) for (const sx of [-1, 1]) { ctx.pillar(sx * 6.4, yb, z, 1.6, 10, PAL.tijolo, { seg: 6, s1: 0.8 }); for (let k = 0; k < 3; k++) ctx.blade(sx * 6.4 + (k - 1) * 0.7, yb + 10, z, 0.5, 4 + k * 1.4, [0, 0], [0, 0], { seed: k }); }
    ctx.lanterna('lanterna_ponte_1', -4, 9, 293, 2.2); ctx.lanterna('lanterna_ponte_2', 4, 9, 307, 2.2);
    ctx.A('ancora_evento_ponte_incandescente', 0, yb, zc, { type: 'evento', eventId: 'ponte_incandescente', radius: 6, nome: 'Ponte Incandescente' });
    ctx.lodBox(0, -1, zc, 12, 1.5, 28, PAL.tijoloEsc);
    L('ponte_sul', 'ponte_norte');
  }
  r('cruz', 0, 255); L('ponte_norte', 'cruz');
  r('patio_sul', 0, 200); L('cruz', 'patio_sul');

  // =============== PRAÇA DO PORTAL (0,120) ===============
  {
    const py = PLATFORMS.patio.y;                          // 28
    floorTiles(ctx.chao.at(0, 120), -68, 84, 68, 156, py + 0.05, 6, PAL.pisoA, PAL.pisoB, { skirt: 1.5, seed: 17 });
    const cx = 0, cz = 120, y = py + 0.05;
    prism(ctx.deco.at(cx, cz), { x: cx, y, z: cz, h: 0.8, poly: ngon(8, 10.5), s1: 0.97, col: PAL.pedra, top: PAL.pedraC });
    prism(ctx.deco.at(cx, cz), { x: cx, y: y + 0.8, z: cz, h: 0.8, poly: ngon(8, 8), s1: 0.96, col: PAL.pedra, top: PAL.pedraC });
    prism(ctx.deco.at(cx, cz), { x: cx, y: y + 1.6, z: cz, h: 26, poly: ngon(6, 2.5), s1: 0.55, col: PAL.basalto, top: PAL.basaltoC, jit: 0.05 });
    for (const f of [0.2, 0.45]) ctx.slit(cx + 0, y + 1.6 + 26 * f, cz + 2.4 * (1 - f * 0.45), 1.0, 5, 0, hex(0xff4a10), hex(0xffc040));
    ctx.blade(cx, y + 27.6, cz, 1.4, 12, [0.3, 0.2], [0.4, 0], { seed: 5 });
    ctx.colCyl(cx, y, cz, 8.5, 3, 8); ctx.colCyl(cx, y + 2, cz, 2.5, 26, 6);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2, bx = cx + Math.cos(a) * 15, bz = cz - Math.sin(a) * 15; ctx.braseiro(bx, y, bz, 1.2); }
    // postes de lanternas (festival)
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.6, bx = cx + Math.cos(a) * 24, bz = cz - Math.sin(a) * 24; ctx.pillar(bx, y, bz, 0.35, 8, PAL.madeira, { seg: 4, noCol: true }); ctx.lanterna('lanterna_praca_' + i, bx, y + 7.8, bz, 1.2); }
    // barracas
    const cores = [hex(0x9a2a16), hex(0xc0661a), hex(0x7a2a3a), hex(0xb8801a)];
    [[-34, 102], [34, 102], [-34, 138], [34, 138], [-48, 120], [48, 120]].forEach(([x, z], i) => tenda(ctx, x, z, y, Math.atan2(cx - x, cz - z), cores[i % 4]));
    // guaritas e taverna
    for (const sx of [-1, 1]) casaVirada(ctx, { x: sx * 58, z: 92, w: 10, d: 8, h: 5.5, y, col: PAL.tijolo, abrigo: null, chimney: sx > 0, base: 0.5 }, sx * 58, 120);
    const tav = casaVirada(ctx, { x: -52, z: 148, w: 20, d: 12, h: 8, y, col: hex(0x5a3030), roofCol: PAL.telhaC, roofH: 6, chimney: true, abrigo: 'ancora_abrigo_6', nome: 'Taverna Salamandra Dourada', base: 0.5 }, -52, 120);
    ctx.A('ancora_evento_taverna_brinde', tav.porta[0], y, tav.porta[1], { type: 'evento', eventId: 'taverna_brinde', radius: 5, nome: 'Taverna Salamandra Dourada' });
    ctx.A('ancora_evento_obelisco_chama', cx, y, cz + 12, { type: 'evento', eventId: 'obelisco_chama', radius: 7, nome: 'Obelisco da Chama' });
    ctx.bandeira('bandeira_taverna', -52, y + 9.5, 154.2, 3, 7, 0, hex(0xc0661a));
    // rota
    r('praca_n', 0, 98, y); r('praca_s', 0, 146, y); r('praca_o', -40, 120, y); r('praca_l', 40, 120, y);
    r('merc_o', -34, 112, y); r('merc_l', 34, 112, y); r('taverna_porta', tav.porta[0], tav.porta[1], y); r('taverna_dentro', -52, 148, y);
    r('guarda_o', -58, 99, y); r('guarda_l', 58, 99, y);
    L('patio_sul', 'praca_s'); L('praca_s', 'praca_o', 'praca_n', 'praca_l', 'praca_s'); L('praca_o', 'merc_o'); L('praca_l', 'merc_l');
    L('praca_o', 'taverna_porta', 'taverna_dentro'); L('praca_o', 'guarda_o'); L('praca_l', 'guarda_l');
    r('praca_acesso', 0, 82); L('praca_n', 'praca_acesso', 'portao_fora');
    ctx.lodBox(0, y, 120, 20, 28, 20, PAL.basaltoC);
  }

  // =============== VILA DE CINZAS (-120,230) ===============
  {
    const cx = -120, cz = 230, y = PLATFORMS.vila_oeste.y;
    const poços = ctx.deco.at(cx, cz);
    prism(poços, { x: cx, y: y - 0.4, z: cz, h: 2.0, poly: ngon(8, 2.6), s1: 0.95, col: PAL.pedra, top: PAL.pedraC });
    prism(ctx.brasa.at(cx, cz), { x: cx, y: y + 1.5, z: cz, h: 0.1, poly: ngon(8, 1.8), col: hex(0xff5a14), top: hex(0xffb040), ao: 1, jit: 0 });
    for (const sx of [-1, 1]) prism(poços, { x: cx + sx * 2.1, y: y + 1.6, z: cz, h: 3.6, poly: ngon(4, 0.18), col: PAL.madeira, ao: 0.8 });
    prism(poços, { x: cx, y: y + 5.2, z: cz, h: 1.7, poly: rect(5.2, 3.4), s1: 0.0, col: PAL.telhaC, ao: 0.8 });
    ctx.colCyl(cx, y - 0.4, cz, 2.6, 2.4, 8);
    ctx.A('ancora_evento_poco_desejos', cx, y, cz + 4, { type: 'evento', eventId: 'poco_desejos', radius: 5, nome: 'Poço dos Desejos' });
    const defs = [[0, 36, 11, 9, 5.8], [45, 38, 13, 10, 6.5], [90, 33, 10, 9, 5.5], [135, 36, 14, 11, 7], [180, 35, 11, 9, 6], [225, 38, 12, 10, 6.2], [270, 34, 10, 9, 5.6], [315, 37, 13, 10, 6.4]];
    const cols = [PAL.tijolo, hex(0x4e3030), hex(0x3a2a2a), PAL.tijolo, hex(0x553030), hex(0x3f2a30), PAL.tijolo, hex(0x4a3434)];
    r('vila_a', -52, 242); r('v_n', cx, cz - 14); r('v_s', cx, cz + 14); r('v_o', cx - 16, cz); r('v_l', cx + 16, cz);
    L('cruz', 'vila_a', 'v_l'); L('v_l', 'v_s', 'v_o', 'v_n', 'v_l');
    defs.forEach(([deg, rad, w, d, h], i) => {
      const a = deg * Math.PI / 180, x = cx + Math.cos(a) * rad * 1.15, z = cz + Math.sin(a) * rad * 0.9;
      const info = casaVirada(ctx, { x, z, w, d, h, y: H(x, z), col: cols[i], chimney: i % 2 === 0, abrigo: i < 4 ? 'ancora_abrigo_' + (7 + i) : null, nome: 'Casa de Cinzas ' + (i + 1), roofCol: i % 3 === 0 ? PAL.telhaC : PAL.telha, base: 0.7 }, cx, cz);
      r('casa_v' + i + '_porta', info.porta[0], info.porta[1]); r('casa_v' + i, x, z, info.y + 0.05); L('casa_v' + i + '_porta', 'casa_v' + i);
      const ring = ['v_n', 'v_l', 'v_s', 'v_o'].map((id) => ctx.rotas.get(id)).sort((p, q) => Math.hypot(p.x - info.porta[0], p.z - info.porta[1]) - Math.hypot(q.x - info.porta[0], q.z - info.porta[1]))[0];
      L('casa_v' + i + '_porta', ring.id);
      if (i === 1) ctx.bandeira('bandeira_vila', x + 0, info.y + h + 4.5, z + 0, 2.6, 6, 0, hex(0xc0661a));
    });
    ctx.lodBox(cx, y, cz, 70, 8, 60, PAL.tijolo);
  }

  // =============== FORJA ANCESTRAL (125,225) ===============
  {
    const cx = 122, cz = 232, y = PLATFORMS.forja_leste.y;
    const hall = casa(ctx, { x: 124, z: 200, w: 30, d: 20, h: 12, y, col: hex(0x3a2828), roofCol: PAL.telha, roofH: 7, over: 1.6, t: 1.6, win: 0, base: 0.6,
      doors: [{ side: 's', pos: -4, w: 8, h: 8 }, { side: 's', pos: 8, w: 4, h: 5 }], abrigo: 'ancora_abrigo_11', nome: 'Grande Forja' });
    // chaminé monumental
    prism(ctx.deco.at(138, 194), { x: 138, y, z: 194, h: 34, poly: ngon(6, 3.6), s0: 1.15, s1: 0.8, col: PAL.basaltoC, top: PAL.pedra, jit: 0.05 });
    prism(ctx.deco.at(138, 194), { x: 138, y: y + 34, z: 194, h: 2.4, poly: ngon(6, 3.4), s0: 1, s1: 1.4, col: PAL.trim, top: PAL.pedraC });
    prism(ctx.brasa.at(138, 194), { x: 138, y: y + 36.3, z: 194, h: 0.3, poly: ngon(6, 3.3), col: hex(0xff6a1a), top: hex(0xffc050), ao: 1, jit: 0 });
    ctx.blade(138, y + 36.5, 194, 1.8, 9, [0.5, 0], [0.5, 0.4], { seed: 7 });
    ctx.colCyl(138, y, 194, 4, 36, 6);
    ctx.A('ancora_fumaca_forja', 138, y + 38, 194, { type: 'fumaca' });
    // salão: bigornas, calha, fornalha
    box(ctx.brasa.at(120, 204), 116, y + 0.18, 204, 14, 0.12, 1.8, hex(0xff7a1a)); box(ctx.deco.at(120, 204), 116, y + 0.06, 204, 15, 0.7, 2.8, PAL.carvao, { cap: false });
    for (const [x, z] of [[130, 203], [134, 206], [112, 195]]) { box(ctx.deco.at(x, z), x, y + 0.05, z, 1.6, 1.1, 1.6, PAL.madeira); box(ctx.deco.at(x, z), x, y + 1.15, z, 2.8, 0.8, 1.1, PAL.ferro); ctx.colCyl(x, y, z, 1.2, 2, 4); }
    // praça da forja: grande bigorna ancestral
    const ax = 110, az = 236, Y = y + 0.05;
    prism(ctx.deco.at(ax, az), { x: ax, y, z: az, h: 0.9, poly: ngon(8, 9), s1: 0.95, col: PAL.pedra, top: PAL.pedraC });
    prism(ctx.deco.at(ax, az), { x: ax, y: y + 0.9, z: az, h: 0.9, poly: ngon(8, 6.5), s1: 0.95, col: PAL.pedra, top: PAL.pedraC });
    box(ctx.deco.at(ax, az), ax, y + 1.8, az, 3.4, 2.2, 3.4, PAL.basaltoC); box(ctx.deco.at(ax, az), ax, y + 4.0, az, 8.2, 1.9, 3.0, PAL.ferro, { top: hex(0x5a5a68) });
    prism(ctx.deco.at(ax, az), { x: ax + 4.1, y: y + 4.0, z: az, h: 1.9, poly: rect(2.6, 2.2), s0: 1, s1: 0.5, l1: [1.4, 0], col: PAL.ferro });
    box(ctx.brasa.at(ax, az), ax, y + 5.9, az, 6, 0.12, 1.4, hex(0xff8a2a));              // metal incandescente
    prism(ctx.deco.at(ax, az), { x: ax - 1.5, y: y + 5.9, z: az + 3.2, h: 6, poly: ngon(4, 0.35), l1: [2.5, -1.6], col: PAL.madeira });    // cabo do martelo
    box(ctx.deco.at(ax, az), ax + 1.4, y + 11.3, az + 1.4, 3.4, 2.2, 2.0, PAL.ferro);
    ctx.colCyl(ax, y, az, 7.5, 2, 8); ctx.colCyl(ax, y + 1.8, az, 4.2, 4, 4);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; ctx.braseiro(ax + Math.cos(a) * 11, y, az + Math.sin(a) * 11, 1.5); }
    ctx.A('ancora_evento_forja_ancestral', ax, Y, az + 10, { type: 'evento', eventId: 'forja_ancestral', radius: 8, nome: 'Bigorna Ancestral' });
    // lingotes
    for (let i = 0; i < 5; i++) box(ctx.brasa.at(146, 238), 146 + (i % 3) * 1.5, y + 0.05 + Math.floor(i / 3) * 0.5, 238, 1.4, 0.45, 0.7, hex(0xffc040));
    ctx.solid(146, y, 238, 5.2, 0.05, 1.8, PAL.madeira, { colH: 1.1 });
    // oficinas
    const w1 = casaVirada(ctx, { x: 88, z: 258, w: 12, d: 10, h: 6.5, y, col: hex(0x3a2a2a), chimney: true, abrigo: 'ancora_abrigo_12', nome: 'Oficina do Ferreiro' }, cx, cz);
    const w2 = casaVirada(ctx, { x: 156, z: 256, w: 13, d: 10, h: 6.5, y, col: PAL.tijolo, chimney: true }, cx, cz);
    const w3 = casaVirada(ctx, { x: 168, z: 226, w: 10, d: 10, h: 6, y, col: hex(0x4a2e30) }, cx, cz);
    // rota
    r('forja_a', 52, 242); r('forja_praca', 100, 234, y); r('forja_bigorna', ax, az + 8, y); r('forja_salao_porta', 120, 211, y); r('forja_salao', 118, 203, y); r('forja_fornalha', 128, 205, y);
    r('oficina1_porta', w1.porta[0], w1.porta[1], y); r('oficina1', 88, 258, y + 0.05); r('oficina2_porta', w2.porta[0], w2.porta[1], y); r('oficina2', 156, 256, y + 0.05);
    r('forja_leste', 142, 232, y);
    L('cruz', 'forja_a', 'forja_praca', 'forja_bigorna'); L('forja_praca', 'forja_salao_porta', 'forja_salao', 'forja_fornalha'); L('forja_bigorna', 'forja_leste');
    L('forja_praca', 'oficina1_porta', 'oficina1'); L('forja_leste', 'oficina2_porta', 'oficina2');
    ctx.lodBox(124, y, 200, 30, 14, 20, hex(0x3a2828)); ctx.lodTower(138, y, 194, 3.6, 36, PAL.basaltoC, 6, 8);
  }
}
