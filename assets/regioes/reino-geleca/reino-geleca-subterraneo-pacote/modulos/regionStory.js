// Narrativa ambiental (cenas, relíquias) + Castelo Geleca + estruturas simples do subsolo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaceHeight as H, paint, xf, M, B, proxy, anchor, ramp, bx, cy, sp, cn, spinMesh, pt, faunaA, digits404, skeleton, car, FLOOR } from './builderKit.js';

export function storySurface({ R, all, parede, vis, vid, root }) {
  const glowS = [], P = (g, x, y, z, ry) => { const m = proxy(parede, g, x, y, z); if (ry) m.rotation.y = ry; return m; }, rel = (n, x, z, dy = 0) => anchor(root, 'ancora_coleta_reliquia_' + n, x, H(x, z) + dy, z, { radius: 1.8, type: 'coleta', species: 'reliquia' });
  // comboio de evacuação congelado: todos olham para fora do Setor, malas abertas e esqueletos
  for (let i = 0; i < 9; i++) { const x = -225 + i * 21, z = 20 + (x + 240) * .194 + (i % 2 ? 4.5 : -4.5), y = H(x, z), ry = -.186 + Math.PI + (i % 3) * .05;
    car(all, R, [0x6b3b24, 0x3a5a7a, 0x8a8a4a, 0x7a2a2a][i % 4], x, y, z, ry); bx(all, R, 0x5a4a3a, .9, .5, .6, x + 2.5, y + .3, z + (i % 2 ? 1.6 : -1.6), i); bx(all, R, 0x8a3a3a, .8, .4, .6, x - 2.6, y + .25, z + (i % 2 ? -1.2 : 1.2), i + 1);
    if (i % 3 === 0) skeleton(all, R, x - 1, y + .2, z + (i % 2 ? -3 : 3), 1.2); P(new THREE.BoxGeometry(4.6, 2, 2.2), x, y + 1, z, ry); }
  rel(5, -150, 33); rel(1, -246, 24);
  // mesa do operador de rádio e astrônomo
  bx(all, R, 0x6a5a48, 3, .9, 1.4, 52, H(52, -296) + .45, -296, .5); skeleton(all, R, 50, H(50, -296) + .1, -293, .5, 1); bx(glowS, R, 0x58ffe0, .8, .5, .05, 52, H(52, -296) + 1.1, -296.6); rel(2, 54, -293);
  skeleton(all, R, -333, 14.1, 148, 1.6, 1); rel(6, -336, 152, 14 - H(-336, 152));
  // parquinho abandonado (carrossel gira com o vento)
  { const x = -250, z = -232, y = H(x, z);
    for (const dx of [-3, 3]) { all.push(paint(xf(new THREE.CylinderGeometry(.1, .1, 4.4, 5).rotateZ(.35), x + dx - 1, y + 2, z), 0x8a3a3a, .1, R)); all.push(paint(xf(new THREE.CylinderGeometry(.1, .1, 4.4, 5).rotateZ(-.35), x + dx + 1, y + 2, z), 0x8a3a3a, .1, R)); }
    bx(all, R, 0x8a3a3a, 7.5, .2, .2, x, y + 4, z); for (const dx of [-1.5, 1.5]) { cy(all, R, 0x555555, .03, .03, 3.5, x + dx, y + 2.2, z, 3); bx(all, R, 0xd9a441, .8, .1, .4, x + dx, y + .4, z + (dx > 0 ? .8 : 0)); }
    spinMesh(vis, 'carrossel', [paint(new THREE.CylinderGeometry(2.2, 2.2, .2, 12), 0x3a7aa0, .1, R), ...[0, 1, 2, 3].map(k => paint(xf(new THREE.CylinderGeometry(.06, .06, 1.2, 4), Math.cos(k * 1.57) * 1.8, .6, Math.sin(k * 1.57) * 1.8), 0xd9d9d9, .05, R))], M(), x + 9, y + .7, z + 3, 'y', .8, true);
    sp(all, R, 0x8a5a3a, .35, x + 2, y + .35, z + 6, 1, .8, 1); rel(3, x + 2, z + 6); }
  // ônibus escolar e barricadas no bairro
  bx(all, R, 0xd9b030, 10, 2.6, 2.6, -240, H(-240, -215) + 1.6, -215, .4); bx(all, R, 0x2a2a30, 10.2, .5, 2.7, -240, H(-240, -215) + 1.9, -215, .4); P(new THREE.BoxGeometry(10, 2.8, 2.7), -240, H(-240, -215) + 1.6, -215, .4);
  // memorial / cemitério (um marco "404")
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { const x = -212 + i * 3.2, z = -124 + j * 3, y = H(x, z), ry = (i * 3 + j) * .3; bx(all, R, 0x9a9486, .15, 1.1, .15, x, y + .55, z, ry); bx(all, R, 0x9a9486, .7, .15, .15, x, y + .85, z, ry); }
  { const x = -205, z = -134, y = H(x, z); bx(all, R, 0x0a0a10, 1.8, 1.8, .3, x, y + .9, z); digits404(glowS, R, 0x58ffe0, 'z', x - .65, y + .5, z + .2, .12); rel(4, -203, -118); }
  // contenção da cratera: cerca quebrada, placas, cabine, barris vazando, tubulações, luzes de alerta
  for (let i = 0; i < 30; i++) { const a = i / 30 * 6.2832, x = Math.cos(a) * 34, z = Math.sin(a) * 34, y = H(x, z); if (R() < .35) continue; cy(all, R, 0x6a6a6a, .15, .18, 3, x, y + 1.5, z, 5); if (i % 4 === 0) bx(all, R, 0xd9c23a, 1.2, .9, .1, x, y + 2.2, z, -a + 1.57); if (i % 5 === 0) sp(glowS, R, 0xff4030, .2, x, y + 3.1, z); if (R() < .5) bx(all, R, 0x555555, 3.4, .08, .08, x + Math.cos(a + 1.57) * 1.7, y + 2.2, z + Math.sin(a + 1.57) * 1.7, -a); }
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + .8, x = Math.cos(a) * 32, z = Math.sin(a) * 32; all.push(paint(xf(new THREE.CylinderGeometry(1.2, 1.2, 16, 8).rotateZ(Math.PI / 2), x, H(x, z) + 1.4, z, [1, 1, 1], -a), 0x5a6a60, .1, R)); P(new THREE.CylinderGeometry(1.4, 1.4, 16, 8).rotateZ(Math.PI / 2), x, H(x, z) + 1.4, z, -a); }
  { const x = 0, z = 42, y = H(x, z); bx(all, R, 0x7a7a70, 3, 2.6, 3, x + 8, y + 1.3, z); P(new THREE.BoxGeometry(3, 2.6, 3), x + 8, y + 1.3, z); bx(all, R, 0xc03030, 8, .25, .25, x, y + 1.2, z); bx(all, R, 0xeeeeee, 2, .26, .26, x - 2, y + 1.2, z);
    for (let i = 0; i < 8; i++) { const bxx = x - 12 + i * 1.3, bzz = z + 6 + (i % 3); cy(all, R, [0x7a4a2a, 0x3a5a3a][i % 2], .5, .5, 1.1, bxx, H(bxx, bzz) + .55, bzz); } glowS.push(paint(new THREE.CircleGeometry(1.6, 10).rotateX(-Math.PI / 2).translate(x - 8, H(x - 8, z + 7) + .15, z + 7), 0xa6ff2f, .2, R)); }
  // quadro de missões (superfície)
  { const x = 25, z = 80, y = H(x, z); for (const dx of [-2, 2]) cy(all, R, 0x5a3a22, .15, .18, 3, x + dx, y + 1.5, z, 5); bx(all, R, 0x6a4a2a, 5, 2.4, .2, x, y + 2.2, z); for (let i = 0; i < 3; i++) bx(glowS, R, 0xffe9a0, .8, 1, .05, x - 1.6 + i * 1.6, y + 2.2, z + .15);
    anchor(root, 'ancora_evento_quadro_s', x, y, z + 3, { radius: 5, type: 'evento', eventId: 'quadro' }); }
  // torre d'água, contêineres, torre de vigia nômade
  { const x = 330, z = -250, y = H(x, z); for (const [dx, dz, l] of [[-2, -2, 9], [2, -2, 8], [-2, 2, 9], [2, 2, 6]]) cy(all, R, 0x6a5a4a, .2, .25, l, x + dx, y + l / 2, z + dz, 5); sp(all, R, 0x7a6a5a, 3, x, y + 10, z, 1, .9, 1); P(new THREE.CylinderGeometry(3, 3, 12, 8), x, y + 6, z); }
  [[60, 290, 0], [74, 292, .1], [60, 303, 0], [86, 296, -.2], [68, 310, .3], [92, 312, 0]].forEach((q, i) => { const y = H(q[0], q[1]); bx(all, R, [0x2a6a8a, 0xa04030, 0x6a8a3a, 0xc08a30][i % 4], 12, 2.6, 2.5, q[0], y + 1.3 + (i === 2 ? 2.6 : 0), q[1], q[2]); P(new THREE.BoxGeometry(12, 2.6, 2.5), q[0], y + 1.3, q[1], q[2]); });
  { const x = -85, z = -118, y = H(x, z); for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) cy(all, R, 0x5a3a22, .15, .2, 8, x + dx, y + 4, z + dz, 5); bx(all, R, 0x6a4a2a, 4.4, .3, 4.4, x, y + 8, z); cn(all, R, 0xa04030, 3.2, 2, x, y + 9.5, z, 4); sp(glowS, R, 0xffb030, .3, x, y + 8.8, z + 2); }
  if (glowS.length) { const m = new THREE.Mesh(mergeGeometries(glowS), B({ opacity: .95, side: THREE.DoubleSide })); m.name = 'brilhos_historia'; vid.add(m); }
  [[-110, 10], [140, 40], [-40, 200]].forEach((q, i) => faunaA(root, 'coiote_mutante', i + 1, q[0], H(q[0], q[1]), q[1], 25));
  [[-130, 200], [160, -180], [220, 120], [-220, 150]].forEach((q, i) => faunaA(root, 'cobra_de_areia', i + 1, q[0], H(q[0], q[1]), q[1], 15));
  [[305, -270], [-235, 15], [-250, -250]].forEach((q, i) => faunaA(root, 'tartaruga_blindada', i + 1, q[0], H(q[0], q[1]), q[1], 15));
}

export function castleUnder({ R, all, gnd, glass, glow, parede, vis, vid, root }) {
  const F = FLOOR, CY = -40, Y0 = F + 6, g1 = .5, g2 = .24, PI = Math.PI, P = (g, x, y, z, side) => proxy(parede, g, x, y, z, side);
  // muralha (3 arcos com portões: frente e pontes leste/oeste), torres do portão e tochas
  [[g1 / 2, PI / 2 - g2 / 2], [PI / 2 + g2 / 2, 3 * PI / 2 - g2 / 2], [3 * PI / 2 + g2 / 2, 2 * PI - g1 / 2]].forEach((a, i) => {
    const geo = paint(new THREE.CylinderGeometry(96, 96, 8, 28, 1, true, a[0], a[1] - a[0]).translate(0, F + 10, CY), 0x8a8a70, .12, R), m = new THREE.Mesh(geo, M({ side: THREE.DoubleSide })); m.name = 'muralha_' + i; vis.add(m);
    P(new THREE.CylinderGeometry(96, 96, 8, 28, 1, true, a[0], a[1] - a[0]), 0, F + 10, CY, THREE.DoubleSide);
  });
  const tw = (th, r, h, col) => { const x = 96 * Math.sin(th), z = CY + 96 * Math.cos(th); cy(all, R, col, r, r + .6, h, x, Y0 + h / 2, z, 12); cn(all, R, 0x7a5aaa, r + 1, 5, x, Y0 + h + 2.5, z, 12); sp(glow, R, 0xffe9a0, .5, x, Y0 + h - 2, z); P(new THREE.CylinderGeometry(r + .6, r + .6, h, 12), x, Y0 + h / 2, z); return [x, z]; };
  const gt1 = tw(g1 / 2 + .1, 5, 22, 0x9a9a80), gt2 = tw(-(g1 / 2 + .1), 5, 22, 0x9a9a80); for (const base of [PI / 2, 3 * PI / 2]) for (const k of [-1, 1]) tw(base + k * (g2 / 2 + .06), 2.5, 14, 0x9a9a80);
  for (let i = 0; i < 24; i++) { const th = .35 + i / 24 * (2 * PI - .7); if (Math.abs(th - PI / 2) < .2 || Math.abs(th - 3 * PI / 2) < .2) continue; sp(glow, R, 0xffd070, .35, 94 * Math.sin(th), F + 14, CY + 94 * Math.cos(th)); }
  [gt1, gt2].forEach((q, i) => { anchor(root, 'ancora_ponto_guarda_' + (20 + i), q[0], Y0 + 1, q[1] - 4, { radius: 2, type: 'ponto' }); });
  // salas: local +z aponta para fora do castelo; a porta fica no lado de dentro
  const room = (n, a, rr, w, d, h, wallCol, floorCol, roof, build) => {
    const x = Math.cos(a) * rr, z = CY + Math.sin(a) * rr, ry = PI / 2 - a, c = Math.cos(ry), s = Math.sin(ry), W = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const wl = (lx, lz, lw, ld, lh, col = wallCol) => { const [wx, wz] = W(lx, lz); bx(all, R, col, lw, lh, ld, wx, Y0 + lh / 2, wz, ry); proxy(parede, new THREE.BoxGeometry(lw, lh, ld), wx, Y0 + lh / 2, wz).rotation.y = ry; };
    wl(0, d / 2, w, .8, h); wl(-w / 2, 0, .8, d, h); wl(w / 2, 0, .8, d, h); const seg = (w - 5) / 2; wl(-(2.5 + seg / 2), -d / 2, seg, .8, h); wl(2.5 + seg / 2, -d / 2, seg, .8, h);
    const [fx, fz] = W(0, 0); bx(all, R, floorCol, w - .8, .25, d - .8, fx, Y0 + .12, fz, ry);
    if (roof) (roof === 'glass' ? glass : all).push(paint(xf(new THREE.BoxGeometry(w, .6, d), fx, Y0 + h + .3, fz, [1, 1, 1], ry), roof === 'glass' ? 0xb8ffd8 : wallCol, .1, R));
    anchor(root, 'ancora_abrigo_' + (20 + n), fx, Y0 + .3, fz, { radius: Math.min(w, d) * .55, type: 'abrigo' });
    const [dx, dz] = W(0, -d / 2 - 2); pt(root, 'guarda', 30 + n, dx, Y0, dz, 2);
    const o = { W, ry, x: (lx, lz, y, fn) => { const [wx, wz] = W(lx, lz); fn(wx, y + Y0, wz); }, guard: (k, lx, lz) => { const [wx, wz] = W(lx, lz); faunaA(root, 'geleca_guarda', 20 + n * 4 + k, wx, Y0, wz, 4); }, npc: (sp2, k, lx, lz) => { const [wx, wz] = W(lx, lz); faunaA(root, sp2, 20 + n * 4 + k, wx, Y0, wz, 6); }, pt: (kind, k, lx, lz) => { const [wx, wz] = W(lx, lz); pt(root, kind, n * 10 + k, wx, Y0, wz, 2); } };
    build(o); return o;
  };
  const banner = (n, x, y, z, ry, col) => { const m = new THREE.Mesh(paint(new THREE.PlaneGeometry(2, 6).translate(0, -3, 0), col, .15, R), M({ side: THREE.DoubleSide })); m.name = 'sway_estandarte_c' + n; m.position.set(x, y, z); m.rotation.y = ry; m.userData.swayAxis = 'z'; vis.add(m); };
  const mural = (x, z, ry, kind) => { // 5 cenas da história em painéis luminosos
    const px = (lx, ly, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), Y0 + ly, z - lx * Math.sin(ry) + lz * Math.cos(ry)];
    bx(all, R, 0x2a2a30, .3, 3, 2.6, x, Y0 + 2.2, z, ry);
    if (kind === 0) { for (let i = 0; i < 3; i++) { const [a, b, c] = px(.3, 1.6 + i * .5, -.7 + i * .7); bx(glow, R, 0x58ffe0, .1, .3, .5, a, b, c, ry); } }
    else if (kind === 1) { for (let i = 0; i < 4; i++) { const [a, b, c] = px(.3, 1.4 + i * .4, -.8 + i * .5); cn(glow, R, 0xff6a30, .2, .5, a, b, c, 3); } }
    else if (kind === 2) { const [a, b, c] = px(.3, 2.2, 0); sp(glow, R, 0xa6ff2f, .7, a, b, c); const [a2, b2, c2] = px(.5, 2.4, .25); sp(glow, R, 0xffffff, .12, a2, b2, c2); const [a3, b3, c3] = px(.5, 2.4, -.25); sp(glow, R, 0xffffff, .12, a3, b3, c3); }
    else if (kind === 3) { const [a, b, c] = px(.3, 2.2, 0); glow.push(paint(xf(new THREE.TorusGeometry(.6, .1, 6, 12), a, b, c, [1, 1, 1], ry + PI / 2), 0xffd54a, .1, R)); for (let i = 0; i < 3; i++) { const [a2, b2, c2] = px(.3, 2.8, -.5 + i * .5); cn(glow, R, 0xffd54a, .12, .4, a2, b2, c2, 4); } }
    else { for (let i = 0; i < 3; i++) { const [a, b, c] = px(.3, 1.6, -.9 + i * .9); bx(glow, R, 0x9acd50, .1, .35, .7, a, b, c, ry); } }
  };
  // 1. Salão de Audiências (norte)
  room(1, 4.71, 78, 30, 18, 12, 0x8a7aa0, 0x5a3a8a, 'solid', o => {
    o.x(0, 6.5, 0, (x, y, z) => { cy(all, R, 0x7a5aaa, 5, 5.4, 1, x, y + .5, z, 12); bx(all, R, 0xffd54a, 3, 3.4, 1, x, y + 2.5, z + (z > -40 ? 0 : 0)); }); o.x(0, -1, 0, (x, y, z) => bx(glow, R, 0x8a4aff, 3, .1, 14, x, y + .3, z, o.ry));
    for (const lx of [-8, 8]) for (const lz of [-5, 0, 5]) o.x(lx, lz, 0, (x, y, z) => { cy(all, R, 0xb8a8d0, .7, .8, 12, x, y + 6, z, 8); proxy(parede, new THREE.CylinderGeometry(.9, .9, 12, 8), x, y + 6, z); });
    for (let i = 0; i < 4; i++) o.x(-11 + i * 7.3, 8.6, 0, (x, y, z) => banner(i, x, y + 11, z, o.ry, i % 2 ? 0xffd54a : 0x8a4aff));
    o.x(0, -5, 0, (x, y, z) => anchor(root, 'ancora_evento_audiencia', x, y, z, { radius: 6, type: 'evento', eventId: 'audiencia' })); o.npc('geleca_anciao', 0, -6, 3); o.npc('geleca_anciao', 1, 6, 3); for (let i = 0; i < 4; i++) o.guard(i, i < 2 ? -4 : 4, i % 2 ? -6 : 5);
  });
  // 2. Armaria
  room(2, 5.4, 78, 22, 14, 9, 0x8a8a80, 0x4a4a40, 'solid', o => {
    for (let i = 0; i < 5; i++) o.x(-8 + i * 4, 5.2, 0, (x, y, z) => { cy(all, R, 0x6a4a2a, .06, .06, 4, x, y + 2, z, 5); cn(all, R, 0xcfcfd4, .14, .5, x, y + 4.2, z, 4); sp(all, R, 0x8a8a90, .8, x + 1.4, y + 1.2, z, 1, 1, .15); });
    for (let i = 0; i < 4; i++) o.x(-9 + i * 1.3, -4, 0, (x, y, z) => cy(all, R, 0x5a3a22, .5, .5, 1.1, x, y + .55, z, 8)); o.guard(0, -3, 0); o.guard(1, 3, 0);
  });
  // 3. Quartel dos guardas
  room(3, 4.0, 78, 24, 16, 9, 0x7a8a7a, 0x3a4a3a, 'solid', o => {
    for (let i = 0; i < 6; i++) o.x(i < 3 ? -8 : 8, -5 + (i % 3) * 5, 0, (x, y, z) => { bx(all, R, 0x6a5a4a, 2.4, .5, 1, x, y + .45, z, o.ry); sp(all, R, 0xe0d8c0, .35, x, y + .8, z, 1.4, .6, 1); });
    o.guard(0, 0, 0); o.guard(1, -2, 4); o.guard(2, 2, -4); o.pt('banquete', 1, 0, 0);
  });
  // 4. Cozinha e refeitório
  room(4, .5, 78, 22, 16, 9, 0x9a8a6a, 0x6a4a2a, 'solid', o => {
    for (const lz of [-2, 3]) { o.x(0, lz, 0, (x, y, z) => bx(all, R, 0x7a5a3a, 10, .9, 1.6, x, y + .45, z, o.ry)); for (let i = -2; i <= 2; i++) o.x(i * 2, lz + 1.5, 0, (x, y, z) => cy(all, R, 0x5a3a22, .35, .35, .6, x, y + .3, z, 6)); }
    o.x(-8, 6, 0, (x, y, z) => { cy(all, R, 0x3a3a40, 1.6, 1.2, 1.6, x, y + .8, z, 10); sp(glow, R, 0xa6ff2f, 1.3, x, y + 1.6, z, 1, .3, 1); });
    for (let i = 0; i < 4; i++) o.pt('banquete', 2 + i, -4 + i * 2.7, 0.5); o.npc('geleca_mercadora', 0, 6, 5); o.npc('geleca_mercadora', 1, -2, 6);
  });
  // 5. Biblioteca / Arquivo (com o mural da história)
  room(5, 2.64, 78, 24, 16, 9, 0x6a6a90, 0x3a3a60, 'glass', o => {
    for (let i = 0; i < 12; i++) o.x(-10 + i * 1.8, 7.4, 0, (x, y, z) => bx(all, R, [0xc04a4a, 0x4a8ac0, 0xc0b04a, 0x6ac04a][i % 4], .6, 2 + (i % 3) * .3, .5, x, y + 1.3, z, o.ry));
    for (let i = 0; i < 6; i++) o.x(-8 + i * 3.2, -2 + (i % 2) * 3, 0, (x, y, z) => sp(glow, R, [0x58ffe0, 0xffe14d, 0xff8ad8][i % 3], .35, x, y + 3 + (i % 3) * .5, z));
    o.x(2, 0, 0, (x, y, z) => bx(all, R, 0x6a4a2a, 4, .8, 1.6, x, y + .4, z, o.ry));
    for (let i = 0; i < 5; i++) { const [wx, wz] = o.W(-11.2, -6 + i * 3); mural(wx, wz, o.ry + 0, i); }
    o.x(8, -6, 0, (x, y, z) => anchor(root, 'ancora_coleta_reliquia_8', x, y + .5, z, { radius: 1.8, type: 'coleta', species: 'reliquia' })); o.npc('geleca_anciao', 0, 0, 3); o.guard(0, 0, -5);
  });
  // 6. Calabouço de lodo
  room(6, 1.0, 78, 20, 14, 8, 0x5a5a5a, 0x2a2a2a, 'solid', o => {
    for (let c = 0; c < 3; c++) for (let b = 0; b < 5; b++) o.x(-6 + c * 6, 2 + b * 1.1 - 2.2, 0, (x, y, z) => cy(all, R, 0x8a8a90, .07, .07, 3.4, x, y + 1.7, z + 0, 4));
    o.x(0, 5, 0, (x, y, z) => { bx(all, R, 0x4a4a4a, 14, 3.4, .4, x, y + 1.7, z, o.ry); sp(glow, R, 0xa6ff2f, .4, x, y + .5, z); }); o.guard(0, 0, -3); o.guard(1, 5, -3);
  });
  // 7. Tesouro real
  room(7, 2.14, 78, 16, 12, 8, 0x9a8a50, 0x6a5a20, 'solid', o => {
    for (let i = 0; i < 4; i++) o.x(-5 + i * 3.3, 3, 0, (x, y, z) => { glass.push(paint(xf(new THREE.BoxGeometry(2, 1.4, 1.4), x, y + .9, z, [1, 1, 1], o.ry), 0xb8ffd8, .1, R)); bx(all, R, 0x4a3a2a, 2.1, .4, 1.5, x, y + .2, z, o.ry); sp(glow, R, [0xffd54a, 0xeaffff, 0xff8ad8, 0x58ffe0][i], .4, x, y + 1, z); });
    for (let i = 0; i < 12; i++) o.x(-4 + (i % 4) * 1.2, -3 + (i >> 2) * 1.2, 0, (x, y, z) => sp(glow, R, 0xc8ff60, .45, x, y + .5 + (i % 3) * .3, z));
    o.x(5, -3, 0, (x, y, z) => { bx(all, R, 0xb08a20, 2, 1.2, 1.2, x, y + .6, z, o.ry); anchor(root, 'ancora_coleta_reliquia_12', x, y + 1.5, z, { radius: 1.8, type: 'coleta', species: 'reliquia' }); }); o.guard(0, -4, 0); o.guard(1, 4, 0);
  });
  // 8. Jardim de esporos com a estátua da Primeira Geleca
  room(8, 3.4, 78, 24, 16, 1.6, 0x6a8a5a, 0x3a5a3a, null, o => {
    o.x(0, 2, 0, (x, y, z) => { cy(all, R, 0x8a8a80, 2, 2.4, 1.2, x, y + .6, z, 10); sp(all, R, 0xffd54a, 1.1, x, y + 2.2, z, 1, 1.35, 1); });
    for (let i = 0; i < 16; i++) o.x(-9 + (i % 8) * 2.4, -4 + (i >> 3) * 8, 0, (x, y, z) => { cn(all, R, 0x3a7a3a, .25, 1.4, x, y + .7, z, 5); sp(glow, R, [0xff8ad8, 0x58ffe0, 0xffe14d][i % 3], .28, x, y + 1.5, z); });
    o.npc('geleca_cidada', 0, -4, -3); o.npc('geleca_cidada', 1, 5, 3); o.npc('geleca_crianca', 2, 0, -4);
  });
  // portões e pátio: quadro de missões, guardas de patrulha, treino
  anchor(root, 'ancora_evento_quadro_u', -16, F, 82, { radius: 5, type: 'evento', eventId: 'quadro' }); bx(all, R, 0x6a4a2a, 5, 2.4, .2, -16, F + 2.2, 82); for (const dx of [-2, 2]) cy(all, R, 0x5a3a22, .15, .18, 3, -16 + dx, F + 1.5, 82, 5);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; pt(root, 'guarda', 40 + i, Math.cos(a) * 55, Y0, CY + Math.sin(a) * 55, 2); }
  for (let i = 0; i < 6; i++) pt(root, 'treino', i + 1, -12 + i * 5, Y0, CY + 52 + (i % 2) * 6, 2);
  for (let i = 0; i < 4; i++) faunaA(root, 'geleca_guarda', 70 + i, [-12, 12, -30, 30][i], Y0, CY + [60, 60, 45, 45][i], 4);
  // estruturas simples do subsolo
  const hut = (x, z, r, col, kind, n) => { glass.push(paint(new THREE.SphereGeometry(r, 12, 8, 0, 6.2832, 0, 1.5708).translate(x, F, z), col, .12, R)); cy(all, R, 0x5a6a4a, r * .9, r, .5, x, F + .25, z, 12); glow.push(paint(new THREE.CircleGeometry(r * .8, 12).rotateX(-PI / 2).translate(x, F + .5, z), 0xeaffa0, .15, R)); for (let i = 0; i < 3; i++) pt(root, kind, n + i, x + (i - 1) * 2, F, z + 1, 2); anchor(root, 'ancora_abrigo_' + (60 + n), x, F + 1, z, { radius: r * .8, type: 'abrigo' }); };
  hut(90, 150, 8, 0xc8ff80, 'escola', 1); hut(-60, 60, 7, 0xd8a8ff, 'templo', 1); hut(-100, 10, 6, 0x9affd0, 'cura', 1); hut(110, -10, 7, 0xffe9a0, 'estufa', 1); hut(-130, 20, 5, 0x9ae8ff, 'lavanderia', 1);
  sp(glow, R, 0xd8a8ff, 1.2, -60, F + 1.6, 60, 1, 1.3, 1); bx(all, R, 0x6a6a70, 1.4, 1.2, 1.4, -60, F + .6, 60);
  anchor(root, 'ancora_coleta_reliquia_11', 92, F + .8, 150, { radius: 1.8, type: 'coleta', species: 'reliquia' });
  // cápsulas criogênicas engolidas pelo lodo (bunker) e relíquias do bunker/hangar
  for (let i = 0; i < 4; i++) { const x = -232, z = -126 + i * 4; glass.push(paint(xf(new THREE.CylinderGeometry(1.1, 1.1, 3.2, 10), x, F + 1.6, z), 0xa0ffd0, .1, R)); bx(all, R, 0x3a3a40, 2.4, .4, 2.4, x, F + .2, z); if (i !== 2) skeleton(all, R, x, F + 1.2, z + .6, 1.57, .8); sp(glow, R, 0xa6ff2f, .9, x, F + .6, z, 1, .4, 1); }
  anchor(root, 'ancora_coleta_reliquia_7', -250, F + .8, -112, { radius: 1.8, type: 'coleta', species: 'reliquia' }); anchor(root, 'ancora_coleta_reliquia_9', -231, F + .8, -110, { radius: 1.8, type: 'coleta', species: 'reliquia' }); anchor(root, 'ancora_coleta_reliquia_10', 170, F + .8, -238, { radius: 1.8, type: 'coleta', species: 'reliquia' });
  [[-120, 60], [-135, 70], [-110, 75], [-140, 55]].forEach((q, i) => faunaA(root, 'axolote_lodo', i + 1, q[0] + 0, F, q[1] + 50, 8)); [[-100, 150], [-80, 185], [-105, 190], [-70, 160]].forEach((q, i) => faunaA(root, 'cervo_cogumelo', i + 1, q[0], F, q[1], 20)); [[0, -210], [8, -205]].forEach((q, i) => faunaA(root, 'enguia_luminosa', i + 1, q[0], F, q[1], 20));
}
