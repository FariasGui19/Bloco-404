// Cidadela Basáltica — o castelo principal do Reino de Fogo (design original):
// muralhas negras, torres hexagonais com coroas de lâminas flamejantes, salão do trono e uma flecha central de 100 m.
import { box, cyl, cone, prism, ngon, rect, mul, hex, floorTiles, stairs, quadO, slab, blob, lerp, hash2 } from './geo.js';
import { PAL, casa, torre, muro, merlons, arco, rotOf } from './estruturas.js';
import { Y0 } from './terreno.js';

const Y1 = 46, Y2 = 66;        // terraço / deck do telhado
export const CASTELO = { Y0, Y1, Y2 };

export function construirCastelo(ctx) {
  const T = PAL.tijolo, TE = PAL.tijoloEsc, B = PAL.basalto;
  const wallH = 18;

  // ---------- pátio pavimentado ----------
  floorTiles(ctx.chao.at(0, 0), -97, -117, 97, 45, Y0 + 0.05, 5, PAL.pisoA, PAL.pisoB, { skirt: 0.4, seed: 3 });
  floorTiles(ctx.chao.at(0, 60), -14, 45, 14, 66, Y0 + 0.05, 3.5, PAL.pisoA, PAL.pisoB, { skirt: 0.8, seed: 5 });   // passagem do portão + rampa de acesso

  // ---------- muralha sul (com portão largo de 22 m) ----------
  muro(ctx, -100, 47, -11, 53, Y0, wallH, 6, T, [0, 1]);
  muro(ctx, 11, 47, 100, 53, Y0, wallH, 6, T, [0, 1]);
  // portaria (gatehouse) sobre o portão: forma o túnel coberto
  ctx.solid(0, Y0 + 13, 50, 30, 18, 10, TE, { colH: 18, ao: 0.5 });
  for (let x = -12; x <= 12; x += 3) prism(ctx.deco.at(x, 50), { x, y: Y0 + 8.6, z: 56, h: 4.4, poly: ngon(4, 0.55), rot: Math.PI / 4, s0: 0, s1: 1, col: PAL.ferro, ao: 0.8, jit: 0.04 });   // grade erguida (dentes)
  for (const gx of [-10.5, -7, -3.5, 0, 3.5, 7, 10.5]) ctx.slit(gx, Y0 + 20.5, 55.08, 0.9, 6.5, 0, hex(0xff4a10), hex(0xffc040));
  ctx.slit(0, Y0 + 15.2, 55.08, 21, 0.5, 0, hex(0xff7a1a), hex(0xffc040));
  merlons(ctx, -14, 55, 14, 55, Y0 + 31, 3, 1.5, 2.8);
  // lanças de chama sobre a portaria
  for (const [dx, hh] of [[-11, 14], [-5, 20], [0, 30], [5, 20], [11, 14]]) ctx.blade(dx, Y0 + 31, 50, 1.6 + (hh > 25 ? 1 : 0), hh, [0, 1.2], [0.5, 0], { seed: dx });
  // torres do portão
  for (const sx of [-1, 1]) {
    torre(ctx, { x: sx * 26, z: 50, y: Y0, r: 9.5, h: 44, seg: 6, col: T, crown: { n: 6, hMin: 12, hMax: 20, center: 28 }, slits: [[0.3, 6], [0.6, 6], [0.82, 6]] });
    ctx.bandeira('bandeira_portao_' + (sx < 0 ? 'o' : 'l'), sx * 26, Y0 + 38, 60.1, 5.2, 17, 0, PAL.vermelho);
  }
  // braseiros do portão
  for (const sx of [-1, 1]) { ctx.braseiro(sx * 9.5, Y0, 62, 1.5); ctx.braseiro(sx * 9.5, Y0, 44, 1.3); }
  ctx.lanterna('lanterna_portao_1', -5, Y0 + 12.6, 54, 1.4); ctx.lanterna('lanterna_portao_2', 5, Y0 + 12.6, 54, 1.4);

  // ---------- muralhas leste/oeste/norte ----------
  muro(ctx, -103, -120, -97, 50, Y0, wallH, 6, T, [-1, 0]);
  muro(ctx, 97, -120, 103, 50, Y0, wallH, 6, T, [1, 0]);
  muro(ctx, -100, -123, -9, -117, Y0, wallH, 6, T, [0, -1]);
  muro(ctx, 9, -123, 100, -117, Y0, wallH, 6, T, [0, -1]);
  ctx.solid(0, Y0 + 13, -120, 22, 5, 6, TE, { colH: 5 });                       // verga do portão norte
  for (const sx of [-1, 1]) { ctx.braseiro(sx * 11.5, Y0, -126, 1.3); torre(ctx, { x: sx * 13, z: -120, y: Y0, r: 5, h: 30, seg: 6, col: T, crown: { n: 5, hMin: 7, hMax: 11, center: 14 }, slits: [[0.5, 6]] }); }
  // cantos e torres intermediárias
  for (const [cx, cz] of [[-100, 50], [100, 50], [-100, -120], [100, -120]])
    torre(ctx, { x: cx, z: cz, y: Y0, r: 12, h: 54, seg: 6, col: T, crown: { n: 8, hMin: 14, hMax: 26, center: 36 }, slits: [[0.25, 6], [0.5, 6], [0.75, 6]] });
  for (const sx of [-1, 1]) {
    torre(ctx, { x: sx * 100, z: -35, y: Y0, r: 9, h: 38, seg: 6, col: T, crown: { n: 6, hMin: 9, hMax: 15, center: 22 } });
    torre(ctx, { x: sx * 62, z: 50, y: Y0, r: 8, h: 34, seg: 6, col: T, crown: { n: 5, hMin: 8, hMax: 13, center: 18 } });
    torre(ctx, { x: sx * 55, z: -120, y: Y0, r: 8, h: 34, seg: 6, col: T, crown: { n: 5, hMin: 8, hMax: 13, center: 18 } });
  }
  ctx.lodBox(0, Y0, 50, 200, 18, 6, T); ctx.lodBox(0, Y0, -120, 200, 18, 6, T); ctx.lodBox(-100, Y0, -35, 6, 18, 170, T); ctx.lodBox(100, Y0, -35, 6, 18, 170, T);

  // ---------- terraço do salão (Y1) + escadaria monumental + rampas largas ----------
  const tb = ctx.deco.at(0, -45);
  ctx.solid(0, Y0, -45, 124, 12, 22, TE, { colH: 11.9, ao: 0.5 });                   // bloco do terraço (proxy encosta nas escadas)
  floorTiles(ctx.chao.at(0, -45), -62, -56, 62, -34, Y1 + 0.05, 4, PAL.pisoA, PAL.pisoB, { skirt: 0.0, seed: 9 });
  // escadaria central: 24 degraus (0,5 m de altura) -> acesso livre sem quinas
  stairs(ctx.chao.at(0, -22), { axis: 'z', c0: -14, c1: 14, a0: -10, a1: -34, y0: Y0 + 0.05, y1: Y1 + 0.05, steps: 24, col: PAL.pisoA, colSide: mul(TE, 0.9), yBase: Y0 - 0.3 });
  // balaústres/murinhos laterais da escadaria
  for (const sx of [-1, 1]) {
    ctx.solid(sx * 15.2, Y0, -22, 2.4, 6, 24.4, TE, { colH: 6, noCol: false });
    for (let z = -12; z >= -33; z -= 7) ctx.blade(sx * 15.2, Y0 + 6, z, 1.1, 5, [0, 0.2], [0, 0], { seed: z });
  }
  // rampas largas (9 m) dos dois lados: terraço (Y1) acessível sem escada
  for (const sx of [-1, 1]) {
    slab(ctx.chao.at(sx * 52, -10), [sx * 52, Y0 + 0.05, 12], [sx * 52, Y1 + 0.05, -34], 9, 2.4, PAL.pisoB, PAL.pisoA);
    // mureta externa
  }
  // braseiros ao longo do eixo
  for (const z of [38, 24, 10, -2]) for (const sx of [-1, 1]) ctx.braseiro(sx * 12, Y0 + 0.05, z, 1.2);
  ctx.braseiro(-58, Y1 + 0.05, -40, 1.6); ctx.braseiro(58, Y1 + 0.05, -40, 1.6);

  // ---------- fonte de lava no pátio ----------
  {
    const fx = 0, fz = 28, Dd = ctx.deco.at(fx, fz), Gg = ctx.brasa.at(fx, fz);
    prism(Dd, { x: fx, y: Y0, z: fz, h: 1.6, poly: ngon(10, 7.4), s0: 1, s1: 0.96, col: PAL.pedra, top: PAL.pedraC, ao: 0.7 });
    prism(Gg, { x: fx, y: Y0 + 1.5, z: fz, h: 0.1, poly: ngon(10, 6.2), col: hex(0xff5a14), top: hex(0xffb040), ao: 1, jit: 0 });
    prism(Dd, { x: fx, y: Y0 + 1.5, z: fz, h: 5.5, poly: ngon(6, 1.6), s1: 0.6, col: B, top: PAL.basaltoC });
    ctx.blade(fx, Y0 + 7, fz, 1.0, 6, [0, 0], [0.3, 0], { seed: 2 });
    ctx.colCyl(fx, Y0, fz, 7.4, 2.0, 10);
    ctx.A('ancora_agua_fonte', fx, Y0 + 1.5, fz, { type: 'lava', radius: 6.5, nome: 'Fonte do Pátio', pequena: true });
  }
  // guardiões de basalto ladeando a escadaria
  for (const sx of [-1, 1]) {
    const gx = sx * 26, gz = -14;
    ctx.pillar(gx, Y0, gz, 2.4, 3, PAL.pedra, { seg: 8 });
    prism(ctx.deco.at(gx, gz), { x: gx, y: Y0 + 3, z: gz, h: 9, poly: ngon(6, 1.9), s0: 1, s1: 0.8, col: B, top: PAL.basaltoC });
    prism(ctx.deco.at(gx, gz), { x: gx, y: Y0 + 12, z: gz, h: 3, poly: ngon(6, 1.6), s0: 0.9, s1: 1.2, col: PAL.trim, top: PAL.pedraC });
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; ctx.blade(gx + Math.cos(a) * 1.7, Y0 + 15, gz - Math.sin(a) * 1.7, 0.6, 4.5, [Math.cos(a) * 0.5, -Math.sin(a) * 0.5], [0, 0], { seed: i }); }
    ctx.slit(gx, Y0 + 9.5, gz + 1.65, 0.9, 1.2, 0, hex(0xff4a10), hex(0xffd060));
  }

  // ---------- salão do trono (keep) ----------
  const kx0 = -44, kx1 = 44, kz0 = -112, kz1 = -56, wt = 3;
  ctx.solid(0, Y0, -84, 88, 12, 56, TE, { colH: 11.9, ao: 0.45 });           // fundação
  // paredes (Y1 -> Y1+18) com porta de 18 m x 14 m
  const KH = 18;
  muro(ctx, -44, kz1 - wt, -9, kz1, Y1, KH, wt, T, [0, 1], { merlons: false, slits: false });
  muro(ctx, 9, kz1 - wt, 44, kz1, Y1, KH, wt, T, [0, 1], { merlons: false, slits: false });
  ctx.solid(0, Y1 + 14, kz1 - wt / 2, 18, 4, wt, TE, { colH: 4 });
  muro(ctx, kx0, kz0, kx0 + wt, kz1 - wt, Y1, KH, wt, T, [-1, 0], { merlons: false, slits: false });
  muro(ctx, kx1 - wt, kz0, kx1, kz1 - wt, Y1, KH, wt, T, [1, 0], { merlons: false, slits: false });
  muro(ctx, kx0 + wt, kz0, kx1 - wt, kz0 + wt, Y1, KH, wt, T, [0, -1], { merlons: false, slits: false });
  // teto / deck do telhado (colisao_chao no topo, parede/proxy também para raycast de abrigo)
  ctx.solid(0, Y1 + KH, -84, 90, 2, 58, B, { colH: 2, ao: 0.5 });
  floorTiles(ctx.chao.at(0, -84), -44, -112, 44, -56, Y2 + 0.05, 4, PAL.pisoA, PAL.pisoB, { skirt: 0, seed: 12 });
  // piso interno
  floorTiles(ctx.chao.at(0, -84), -41, -109, 41, -56, Y1 + 0.05, 3.4, hex(0x3d2f38), hex(0x2f242c), { skirt: 0, seed: 21, inset: 0.05 });
  // tapete de brasas
  for (let i = 0; i < 18; i++) {
    const z0 = -58 - i * 2.8, z1 = z0 - 2.6, k = 0.75 + 0.25 * Math.sin(i * 1.3);
    ctx.brasa.at(0, -84);
    const c = mul(hex(0xff6a1a), k), c2 = mul(hex(0xffb040), k);
    const b = ctx.brasa.at(0, -84);
    quadO(b, [-4.2, Y1 + 0.12, z0], [4.2, Y1 + 0.12, z0], [4.2, Y1 + 0.12, z1], [-4.2, Y1 + 0.12, z1], [0, 1, 0], c, c, c2, c2);
  }
  // portal ornamental: pilares com chamas
  for (const sx of [-1, 1]) {
    ctx.pillar(sx * 11.4, Y1, -52.2, 2.2, 17, PAL.trim, { seg: 6, s1: 0.85 });
    for (let k = 0; k < 3; k++) ctx.blade(sx * 11.4 + (k - 1) * 1.1, Y1 + 17, -52.2, 0.8, 6 + k * 2, [0, 0.3], [0, 0], { seed: k });
    ctx.braseiro(sx * 15, Y1 + 0.05, -52, 1.4);
  }
  // colunas internas (2x4)
  for (const sx of [-1, 1]) for (const z of [-66, -78, -90, -102]) {
    ctx.pillar(sx * 20, Y1, z, 2.4, KH, PAL.basaltoC, { seg: 6, s0: 1.1, s1: 0.9 });
    prism(ctx.deco.at(0, -84), { x: sx * 20, y: Y1 + KH - 2.6, z, h: 2.6, poly: ngon(6, 2.4), s0: 0.9, s1: 1.5, col: PAL.trim, top: PAL.pedraC });
    ctx.slit(sx * 20 + (sx > 0 ? -2.15 : 2.15), Y1 + 6, z, 0.5, 6, sx > 0 ? -Math.PI / 2 : Math.PI / 2, hex(0xff3a0c), hex(0xffa030));
  }
  // vitrais/frestas altas nas paredes laterais
  for (const sx of [-1, 1]) for (const z of [-66, -78, -90, -102]) {
    const wx = sx * (44 - wt) - sx * 0.05;
    ctx.slit(wx, Y1 + 6, z, 3.2, 10, sx > 0 ? -Math.PI / 2 : Math.PI / 2, hex(0xff4a10), hex(0xffd060));
    ctx.slit(sx * 44.06, Y1 + 6, z, 3.2, 10, sx > 0 ? Math.PI / 2 : -Math.PI / 2, hex(0xff4a10), hex(0xffd060));
  }
  // estrado do trono (3 degraus) + trono de lâminas
  stairs(ctx.chao.at(0, -92), { axis: 'z', c0: -16, c1: 16, a0: -90, a1: -97, y0: Y1 + 0.05, y1: Y1 + 2.05, steps: 4, col: hex(0x4a3036), colSide: hex(0x2a1a20), yBase: Y1 - 0.2 });
  ctx.solid(0, Y1, -104, 32, 2, 14, hex(0x3a2630), { colH: 2 });
  floorTiles(ctx.chao.at(0, -104), -16, -111, 16, -97, Y1 + 2.05, 4, hex(0x5a3a3a), hex(0x4a3036), { skirt: 0, seed: 4 });
  {
    const tx = 0, tz = -106, D = ctx.deco.at(0, -104), G = ctx.brasa.at(0, -104), Y = Y1 + 2.05;
    box(D, tx, Y, tz, 6, 1.6, 5, PAL.obsid); box(D, tx, Y + 1.6, tz, 4.6, 1.0, 3.8, hex(0x2a1a22));
    box(D, tx - 3.1, Y + 1.6, tz, 0.9, 2.2, 3.8, PAL.obsid); box(D, tx + 3.1, Y + 1.6, tz, 0.9, 2.2, 3.8, PAL.obsid);
    box(D, tx, Y + 2.6, tz - 2.1, 4.6, 7, 1.0, PAL.obsid);
    for (let i = -4; i <= 4; i++) {
      const hh = 8 + (4 - Math.abs(i)) * 2.4, lx = i * 0.12;
      ctx.blade(tx + i * 1.0, Y + 9, tz - 2.1, 0.55, hh, [lx * hh * 0.18, -0.6], [lx * 0.4, 0], { seed: i, mid: hex(0x8a2a14), tip: hex(0xffc040) });
    }
    box(G, tx, Y + 1.1, tz + 2.55, 3.4, 0.3, 0.12, hex(0xffb040)); // friso dourado
    ctx.colCyl(tx, Y, tz, 3.6, 4, 6);
    ctx.A('ancora_evento_trono_fogo', tx, Y, tz + 5, { type: 'evento', eventId: 'trono_fogo', radius: 5, nome: 'Trono de Fogo' });
  }
  // braseiros do salão
  for (const sx of [-1, 1]) { ctx.braseiro(sx * 30, Y1 + 0.05, -72, 1.4); ctx.braseiro(sx * 30, Y1 + 0.05, -96, 1.4); ctx.braseiro(sx * 12, Y1 + 2.05, -97, 1.2); }
  for (const z of [-64, -84]) ctx.lanterna('lanterna_salao_' + z, 0, Y1 + 17.5, z, 3.5, { amp: 0.06, axis: 'x', freq: 1.1 });

  // ---------- rampa de acesso ao telhado + contraforte ----------
  {
    const ax = 49, a = [ax, Y1 + 0.05, -40], b = [ax, Y2 + 0.05, -94];
    slab(ctx.chao.at(ax, -70), a, b, 9, 2.4, PAL.pisoB, PAL.pisoA);
    for (const z of [-62, -72, -82]) {
      const t = (z - a[2]) / (b[2] - a[2]), yy = lerp(a[1], b[1], t) - 2.4;
      ctx.solid(ax, Y0, z, 8.4, yy - Y0, 2.4, TE, { colH: yy - Y0 });
    }
    ctx.solid(49, Y1, -100, 10, Y2 - Y1, 12, TE, { colH: Y2 - Y1 - 0.1, ao: 0.5 });       // contraforte/landing
    floorTiles(ctx.chao.at(49, -100), 44, -106, 54, -94, Y2 + 0.05, 3, PAL.pisoA, PAL.pisoB, { skirt: 0 });
    // trilho decorativo ao longo da rampa
    for (let i = 0; i <= 8; i++) { const t = i / 8, z = lerp(a[2], b[2], t), y = lerp(a[1], b[1], t); ctx.blade(ax + 4.7, y, z, 0.35, 2.2, [0, 0], [0, 0], { seed: i }); }
  }
  // parapeito do deck do telhado (proxies baixos + merlões)
  {
    const m = (x0, z0, x1, z1) => { ctx.col((x0 + x1) / 2, Y2, (z0 + z1) / 2, Math.abs(x1 - x0) || 1, 1.6, Math.abs(z1 - z0) || 1); merlons(ctx, x0, z0, x1, z1, Y2 + 0.05, 4.5, 1.2, 2.2); };
    m(-43.5, -112, 43.5, -112); m(-43.5, -56, 43.5, -56);   // sul/norte
    m(-43.5, -112, -43.5, -56); m(43.5, -94, 43.5, -56);    // oeste / leste (abertura p/ landing)
    m(44, -112, 54, -112); m(54, -106, 54, -94);
  }
  // torreões nos cantos do salão
  for (const sx of [-1, 1]) for (const z of [-60, -108]) torre(ctx, { x: sx * 40, z, y: Y1, r: 6, h: 32, seg: 6, col: T, crown: { n: 5, hMin: 8, hMax: 13, center: 20 }, slits: [[0.45, 6], [0.75, 6]] });
  // ---------- flecha central (100 m) ----------
  {
    const cx = 0, cz = -84, Dd = ctx.deco.at(cx, cz);
    torre(ctx, { x: cx, z: cz, y: Y2, r: 15, h: 30, seg: 6, col: T, taper: 0.82, crown: { n: 6, hMin: 16, hMax: 26, center: 0 }, slits: [[0.3, 6], [0.62, 6]] });
    torre(ctx, { x: cx, z: cz, y: Y2 + 30.8, r: 9.4, h: 22, seg: 6, col: TE, taper: 0.8, crown: { n: 6, hMin: 18, hMax: 30, center: 0 }, slits: [[0.5, 6]], colCyl: false, rot0: 0.5 });
    ctx.blade(cx, Y2 + 55, cz, 5.2, 58, [1.2, -1.0], [2.2, 1.4], { seg: 6, seed: 33, mid: hex(0x9a3016), tip: hex(0xffb040) });
    // anel de lâminas no deck do telhado
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.5, bx = Math.cos(a) * 25, bz = cz - Math.sin(a) * 18; ctx.blade(bx, Y2 + 0.05, bz, 2.4, 20 + (i % 3) * 5, [Math.cos(a) * 2, -Math.sin(a) * 2], [0.5, -0.5], { seed: i }); ctx.colCyl(bx, Y2, bz, 2.4, 6, 4); }
    ctx.lodTower(cx, Y2, cz, 15, 30, T, 6, 0); ctx.lodTower(cx, Y2 + 30, cz, 9.4, 22, TE, 6, 0);
    prism(ctx.lodGlow, { x: cx, y: Y2 + 52, z: cz, h: 60, poly: ngon(4, 4.5), s1: 0, l1: [4, -3], col: hex(0xff7a1f), top: hex(0xffd070), ao: 1, jit: 0 });
    prism(ctx.lodSolid, { x: cx, y: Y2 + 40, z: cz, h: 14, poly: ngon(5, 5), s1: 0.5, col: TE, ao: 0.8, jit: 0 });
  }
  ctx.lodBox(0, Y0, -84, 88, 32, 56, T);

  // ---------- alas laterais ----------
  for (const sx of [-1, 1]) {
    const wx = sx * 77, nm = sx < 0 ? 'ala_ferreiros' : 'ala_brasas';
    casa(ctx, { x: wx, z: -85, w: 30, d: 46, h: 14, y: Y0, t: 1.8, col: T, roofCol: PAL.telha, roofH: 9, over: 1.4, win: 0,
      doors: [{ side: 's', pos: -sx * 6, w: 7, h: 8 }, { side: sx < 0 ? 'e' : 'w', pos: 0, w: 6, h: 7 }], abrigo: sx < 0 ? 'ancora_abrigo_3' : 'ancora_abrigo_4', nome: nm, base: 0, floor: false });
    // janelas altas
    for (const z of [-100, -88, -76, -66]) ctx.slit(wx + (sx < 0 ? -15.06 : 15.06), Y0 + 8, z, 2, 3.5, sx < 0 ? -Math.PI / 2 : Math.PI / 2);
    ctx.braseiro(wx, Y0 + 0.05, -85, 1.6);
  }
  // mobília: salão dos ferreiros (bigornas + calha de lava) e salão das brasas (mesa de banquete)
  {
    for (let i = 0; i < 3; i++) {
      const ax = -86 + i * 3, az = -100;
      box(ctx.deco.at(ax, az), ax, Y0 + 0.05, az, 1.4, 1.1, 1.4, PAL.madeira); box(ctx.deco.at(ax, az), ax, Y0 + 1.15, az, 2.4, 0.7, 1.0, PAL.ferro);
      ctx.colCyl(ax, Y0, az, 1.1, 1.8, 4);
    }
    box(ctx.brasa.at(-77, -72), -83, Y0 + 0.15, -72, 10, 0.12, 1.4, hex(0xff7a1a)); box(ctx.deco.at(-77, -72), -83, Y0 + 0.05, -72, 11, 0.6, 2.2, PAL.carvao, { cap: false });
    ctx.solid(77, Y0 + 0.05, -85, 3, 1.2, 28, PAL.madeira, { colH: 1.2 });
    for (let z = -97; z <= -73; z += 6) for (const dx of [-2.3, 2.3]) box(ctx.deco.at(77, z), 77 + dx, Y0 + 0.05, z, 1.2, 0.8, 1.6, hex(0x3a2a24));
  }

  // ---------- jardim de cinzas (bolsão entre ala e salão) ----------
  for (const sx of [-1, 1]) {
    const gx = sx * 53, gz = -85;
    ctx.braseiro(gx, Y0 + 0.05, gz, 1.5);
    for (let i = 0; i < 4; i++) { const a = i * 1.7, bx = gx + Math.cos(a) * 4, bz = gz + Math.sin(a) * 4; blob(ctx.deco.at(bx, bz), { x: bx, y: Y0, z: bz, r: 1.3, col: PAL.basaltoC, top: PAL.pedraC, seed: i + sx }); }
  }

  // ---------- âncoras do castelo ----------
  ctx.A('ancora_abrigo_1', 0, Y0, 50, { type: 'abrigo', radius: 10, shape: 'box', hx: 15, hz: 5.5, nome: 'Passagem do Portão', roof: true });
  ctx.A('ancora_abrigo_2', 0, Y1, -84, { type: 'abrigo', radius: 34, shape: 'box', hx: 41, hz: 26, nome: 'Salão do Trono', roof: true });
  ctx.A('ancora_mirante_telhado', 0, Y2 + 0.05, -60, { type: 'mirante', radius: 6, nome: 'Terraço do Telhado' });

  // ---------- nós de rota (habitantes) ----------
  const r = ctx.R;
  r('portao_fora', 0, 66, Y0); r('portao', 0, 50, Y0); r('patio_c', 0, 18, Y0); r('patio_o', -78, 14, Y0); r('patio_l', 78, 14, Y0);
  r('patio_no', -78, -28, Y0); r('patio_nl', 78, -28, Y0); r('escada_pe', 0, -7, Y0); r('terraco', 0, -45, Y1 + 0.05);
  r('porta_trono', 0, -60, Y1 + 0.05); r('salao_c', 0, -82, Y1 + 0.05); r('trono', 0, -100, Y1 + 2.05);
  r('ala_o_porta', -71, -58, Y0 + 0.05); r('ala_o_dentro', -80, -85, Y0 + 0.05); r('ala_l_porta', 71, -58, Y0 + 0.05); r('ala_l_dentro', 80, -85, Y0 + 0.05);
  r('fonte', 0, 38, Y0);
  ctx.L('portao_fora', 'portao', 'fonte', 'patio_c', 'escada_pe', 'terraco', 'porta_trono', 'salao_c', 'trono');
  ctx.L('patio_c', 'patio_o', 'patio_no', 'ala_o_porta', 'ala_o_dentro'); ctx.L('patio_c', 'patio_l', 'patio_nl', 'ala_l_porta', 'ala_l_dentro');
  ctx.L('patio_o', 'patio_no'); ctx.L('patio_l', 'patio_nl'); ctx.L('escada_pe', 'patio_o'); ctx.L('escada_pe', 'patio_l');
}
