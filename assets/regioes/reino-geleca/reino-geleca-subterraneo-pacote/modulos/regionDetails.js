// Estruturas extras (superfície e subterrâneo). Tudo por vertexColors; entra nos mesmos meshes mesclados.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaceHeight as H, paint, xf, M, B, proxy, anchor, ramp, bx, cy, sp, cn, spinMesh, pt, loreA, faunaA, digits404, FLOOR } from './builderKit.js';

export function detailSurface({ R, all, gnd, parede, vis, vid, root, chao }) {
  const glowS = [], P = (g, x, y, z, ry) => { const m = proxy(parede, g, x, y, z); if (ry) m.rotation.y = ry; return m; };
  const Y = (x, z) => H(x, z);
  // 1. posto de combustível 404-A + estrada até a cratera
  { const x = -250, z = 20, y = Y(x, z);
    for (const dx of [-7, 7]) for (const dz of [-3.5, 3.5]) { cy(all, R, 0x9a9486, .35, .35, 5, x + dx, y + 2.5, z + dz); P(new THREE.CylinderGeometry(.5, .5, 5, 6), x + dx, y + 2.5, z + dz); }
    all.push(paint(xf(new THREE.BoxGeometry(17, .4, 9).rotateZ(.04), x, y + 5.2, z), 0xb04a2a, .15, R));
    for (let i = -1; i <= 1; i++) bx(all, R, 0x8a8a90, 1, 1.8, .8, x + i * 4, y + .9, z);
    bx(all, R, 0x9a9486, 10, 3.5, .5, x, y + 1.75, z - 12); bx(all, R, 0x9a9486, .5, 3.5, 7, x - 5, y + 1.75, z - 8.5); bx(all, R, 0x9a9486, .5, 3.5, 7, x + 5, y + 1.75, z - 8.5);
    P(new THREE.BoxGeometry(10, 3.5, .5), x, y + 1.75, z - 12); P(new THREE.BoxGeometry(.5, 3.5, 7), x - 5, y + 1.75, z - 8.5); P(new THREE.BoxGeometry(.5, 3.5, 7), x + 5, y + 1.75, z - 8.5);
    anchor(root, 'ancora_abrigo_7', x, y, z, { radius: 9, type: 'abrigo' }); loreA(root, 's1', x, y, z - 9);
    for (let i = 0; i < 12; i++) { const rx = -240 + i * 16, rz = 20 + i * 3.1; bx(all, R, 0x2a2a2e, 19, .15, 7, rx, Y(rx, rz) + .2, rz, -.186); if (i % 2) bx(all, R, 0xc9b25a, 3, .16, .35, rx, Y(rx, rz) + .3, rz, -.186); } }
  // 2. bairro fantasma
  { const shell = (x, z, w, d, hh, ry) => { const c = Math.cos(ry), s = Math.sin(ry), wl = (lx, lz, lw, ld, lh) => { const wx = x + lx * c + lz * s, wz = z - lx * s + lz * c, y = Y(wx, wz); bx(all, R, 0x8f8878, lw, lh, ld, wx, y + lh / 2, wz, ry); P(new THREE.BoxGeometry(lw, lh, ld), wx, y + lh / 2, wz, ry); };
      wl(0, -d / 2, w, .5, hh); wl(-w / 2, 0, .5, d, hh * .8); wl(w / 2, 0, .5, d, hh * .6); wl(-w / 2 + 1.2, d / 2, 2.4, .5, hh * .5); wl(w / 2 - 1.2, d / 2, 2.4, .5, hh * .35); };
    [[-300, -290, 14, 12, 9, 0], [-270, -300, 12, 12, 12, .3], [-240, -285, 16, 10, 7, -.2], [-295, -250, 12, 14, 10, 1.2], [-262, -262, 10, 10, 8, 2.8], [-232, -250, 14, 12, 9, 3.4]].forEach(q => shell(...q));
    for (let i = 0; i < 6; i++) { const x = -310 + i * 18, z = -270, y = Y(x, z); cy(all, R, 0x555555, .12, .15, 5, x, y + 2.5, z, 5); bx(all, R, 0x555555, 1.6, .12, .12, x + .7, y + 5, z); }
    anchor(root, 'ancora_abrigo_8', -300, Y(-300, -290), -290, { radius: 7, type: 'abrigo' }); loreA(root, 's2', -268, Y(-268, -268), -268);
    [[-290, -275], [-250, -290], [-270, -255]].forEach((q, i) => faunaA(root, 'aranha_poeira', i + 1, q[0], Y(q[0], q[1]), q[1], 14));
    [[-280, -262], [-240, -270], [-100, 380]].forEach((q, i) => faunaA(root, 'drone_quebrado', i + 1, q[0], Y(q[0], q[1]) + 9, q[1], 12)); }
  // 3. torre de rádio caída
  { const x = 60, z = -300, ry = .5, y = Y(x, z);
    for (const oy of [0, 1.2]) for (const oz of [-.6, .6]) bx(all, R, 0x9a5a3a, 36, .25, .25, x + oz * Math.sin(ry), y + .8 + oy, z + oz * Math.cos(ry), ry);
    for (let i = 0; i < 5; i++) bx(all, R, 0x9a5a3a, .2, 1.4, 1.4, x + (i - 2) * 7 * Math.cos(ry), y + 1.4, z - (i - 2) * 7 * Math.sin(ry), ry);
    for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cy(all, R, 0x9a5a3a, .2, .3, 3, x - 22 + ox, y + 1.5, z + 10 + oz, 5);
    P(new THREE.BoxGeometry(36, 2, 1.8), x, y + 1.4, z, ry);
    anchor(root, 'ancora_evento_torre_radio', x - 18, y, z + 8, { radius: 8, type: 'evento', eventId: 'sinal_radio' }); loreA(root, 's3', x - 16, y, z + 11); }
  // 4. observatório na mesa
  { const x = -330, z = 150, y = Y(x, z);
    cy(gnd, R, 0x9a7a52, 16, 19, 16, x, 6, z, 16); ramp(gnd, 0x8a6a42, x, z - 52, Y(x, z - 52) - .3, z - 17, 14, 8);
    all.push(paint(new THREE.SphereGeometry(8, 16, 10, 0, 6.2832, 0, 1.5708).translate(x, 14, z), 0xd8d4c8, .08, R)); cy(all, R, 0xb8b4a8, 8.4, 8.4, 3, x, 15.5, z, 16);
    bx(all, R, 0x2a2a30, 2.6, 6, 4, x, 19, z + 5); cy(all, R, 0xb8b4a8, .5, .5, 9, x + 12, 18.5, z, 8);
    proxy(parede, new THREE.CylinderGeometry(8.6, 8.6, 6, 16), x, 17, z);
    spinMesh(vis, 'radar_obs', [paint(new THREE.CylinderGeometry(4, .6, .8, 12).rotateX(.9).translate(0, 1.2, 0), 0xcfcfcf, .05, R), paint(new THREE.CylinderGeometry(.3, .3, 2.4, 6), 0x888888, .05, R)], M(), x + 12, 23, z, 'y', .5, false);
    anchor(root, 'ancora_mirante_2', x - 12, 14, z, { radius: 5, type: 'mirante' }); loreA(root, 's4', x - 11, 14, z - 4); }
  // 5. último poço (oásis seco) + moinhos de vento
  { const x = 300, z = -300, y = Y(x, z) + .2;
    all.push(paint(new THREE.CircleGeometry(22, 20).rotateX(-Math.PI / 2).translate(x, y, z), 0x3a2a1a, .25, R));
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; all.push(paint(xf(new THREE.IcosahedronGeometry(1.6, 0), x + Math.cos(a) * 23, Y(x + Math.cos(a) * 23, z + Math.sin(a) * 23) + .8, z + Math.sin(a) * 23, [1, .8, 1]), 0x8a7a64, .2, R)); }
    for (let i = 0; i < 6; i++) { const a = i * 1.1 + .4, px = x + Math.cos(a) * 28, pz = z + Math.sin(a) * 28, py = Y(px, pz); all.push(paint(xf(new THREE.CylinderGeometry(.2, .35, 7, 6).rotateZ(.12), px, py + 3.5, pz), 0x5a4a38, .2, R)); for (let k = 0; k < 5; k++) all.push(paint(xf(new THREE.ConeGeometry(.35, 3.4, 4).rotateZ(1.2).translate(1.6, 0, 0), px + .8, py + 7, pz, [1, 1, 1], k * 1.256), 0x6a5a3a, .2, R)); }
    for (let i = 0; i < 3; i++) { const mx = x - 45 + i * 20, mz = z + 38 + (i % 2) * 8, my = Y(mx, mz); cy(all, R, 0x8a8a90, .5, 1, 10, mx, my + 5, mz, 6); P(new THREE.CylinderGeometry(1, 1, 10, 6), mx, my + 5, mz);
      spinMesh(vis, 'moinho_' + i, [0, 1, 2, 3].map(k => paint(new THREE.BoxGeometry(.4, 5, .1).translate(0, 2.5, 0).rotateZ(k * Math.PI / 2), 0xcfcfcf, .05, R)), M({ side: THREE.DoubleSide }), mx, my + 10, mz + 1, 'z', 1.2, true); }
    [[295, -290], [310, -310], [305, -285]].forEach((q, i) => pt(root, 'oasis', i + 1, q[0], Y(q[0], q[1]), q[1], 6)); loreA(root, 's5', x + 20, Y(x + 20, z), z);
    [[295, -290], [310, -310], [305, -285], [285, -305]].forEach((q, i) => faunaA(root, 'besta_dunas', i + 1, q[0], Y(q[0], q[1]), q[1], 25)); }
  // 6. esqueleto do verme gigante
  { const x = 330, z0 = -140;
    for (let i = 0; i < 9; i++) { const r = 6 * (1 - Math.abs(i - 4) / 10) + 1.5, zz = z0 + i * 5; all.push(paint(xf(new THREE.TorusGeometry(r, .9, 6, 12, Math.PI), x, Y(x, zz) - .5, zz), 0xe0d6bc, .1, R)); }
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832; all.push(paint(xf(new THREE.ConeGeometry(.45, 2.2, 5), x + Math.cos(a) * 3, Y(x, -96) + 3 + Math.sin(a) * 3, -96, [1, 1, 1]), 0xece3cb, .1, R)); }
    all.push(paint(xf(new THREE.TorusGeometry(3.4, 1.2, 6, 12), x, Y(x, -96) + 3, -96), 0xc9bfa6, .1, R)); loreA(root, 's6', x + 8, Y(x + 8, -110), -110); }
  // 7. pilones de energia
  for (let i = 0; i < 11; i++) { const x = -380 + i * 76, z = 385, y = Y(x, z); cy(all, R, 0x6a6a70, .15, .6, 18, x - 1.2, y + 9, z, 5); cy(all, R, 0x6a6a70, .15, .6, 18, x + 1.2, y + 9, z, 5); bx(all, R, 0x6a6a70, 6, .3, .3, x, y + 16, z); if (i < 10) bx(all, R, 0x2a2a2a, 76, .1, .1, x + 38, y + 16, z); if (i % 3 === 0) P(new THREE.CylinderGeometry(1.4, 1.4, 18, 6), x, y + 9, z); }
  // 8. avião caído
  { const x = -30, z = 300, y = Y(x, z) + 2.2; all.push(paint(xf(new THREE.CylinderGeometry(2.4, 2.4, 28, 10).rotateZ(Math.PI / 2), x, y, z, [1, 1, 1], .3), 0xb8b8c0, .12, R), paint(xf(new THREE.ConeGeometry(2.4, 5, 10).rotateZ(-Math.PI / 2), x + 15.5 * Math.cos(.3), y, z - 15.5 * Math.sin(.3)), 0x8a8a90, .1, R), paint(xf(new THREE.BoxGeometry(3, .4, 18), x, y - .6, z, [1, 1, 1], .3), 0xa8a8b0, .12, R), paint(xf(new THREE.BoxGeometry(2, 5, .3), x - 13, y + 3, z + 4, [1, 1, 1], .3), 0xa8a8b0, .12, R));
    P(new THREE.BoxGeometry(28, 4.8, 4.8), x, y, z, .3); loreA(root, 's7', x + 4, y - 2, z + 5); }
  // 9. cemitério de tanques + guardião
  [[120, 300], [140, 322], [98, 330]].forEach((q, i) => { const [x, z] = q, y = Y(x, z), ry = i * 1.7 + .4; bx(all, R, 0x6b3b24, 7, 2, 4.5, x, y + 1.2, z, ry); cy(all, R, 0x5a3220, 1.3, 1.5, 1, x, y + 2.7, z, 8); all.push(paint(xf(new THREE.CylinderGeometry(.2, .2, 5, 6).rotateZ(1.2), x + Math.cos(ry) * 3, y + 3, z - Math.sin(ry) * 3), 0x4a2a1a, .1, R)); P(new THREE.BoxGeometry(7, 3.4, 4.5), x, y + 1.7, z, ry); });
  faunaA(root, 'guardiao_sucata', 1, -250, Y(-250, 40), 40, 40); faunaA(root, 'guardiao_sucata', 2, 110, Y(110, 310), 310, 40);
  [[-250, 40], [-215, 22], [-180, 45], [-230, -10], [110, 300], [135, 318]].forEach((q, i) => pt(root, 'ronda', i + 1, q[0], Y(q[0], q[1]), q[1], 3));
  // 10. arco natural e cânion
  { const x = -380, z = -60, y = Y(x, z); cy(all, R, 0x9a6a42, 5, 7, 22, x - 14, y + 11, z, 8); cy(all, R, 0x9a6a42, 5, 7, 22, x + 14, y + 11, z, 8); bx(all, R, 0x8a5a38, 40, 7, 10, x, y + 24, z); P(new THREE.CylinderGeometry(6, 7, 22, 8), x - 14, y + 11, z); P(new THREE.CylinderGeometry(6, 7, 22, 8), x + 14, y + 11, z);
    const cx = 300, cz = 150, cyy = Y(cx, cz); bx(all, R, 0x9a6a42, 80, 28, 16, cx, cyy + 14, cz - 18); bx(all, R, 0x8a5a38, 80, 28, 16, cx, cyy + 14, cz + 18); P(new THREE.BoxGeometry(80, 28, 16), cx, cyy + 14, cz - 18); P(new THREE.BoxGeometry(80, 28, 16), cx, cyy + 14, cz + 18); loreA(root, 's8', cx + 36, cyy, cz); }
  // 11. monólito negro
  { const x = -390, z = 390, y = Y(x, z); bx(all, R, 0x0a0a10, 3, 10, 1, x, y + 5, z); bx(glowS, R, 0x58ffe0, .2, 9, .1, x, y + 5, z + .55);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; cn(all, R, 0x2a2a30, 1.1, 4 + (i % 3), x + Math.cos(a) * 7, Y(x + Math.cos(a) * 7, z + Math.sin(a) * 7) + 2, z + Math.sin(a) * 7); }
    anchor(root, 'ancora_evento_monolito', x, y, z + 4, { radius: 5, type: 'evento', eventId: 'monolito' }); }
  // 12. placa "404" perto do spawn
  { const x = -60, z = 60, y = Y(x, z); for (const dx of [-7, 7]) cy(all, R, 0x555555, .25, .3, 8, x + dx, y + 4, z, 6);
    bx(all, R, 0x1a1a22, 16, 7, .5, x, y + 8, z); digits404(glowS, R, 0xffe14d, 'z', x - 4.95, y + 5.6, z + .5, .9);
    anchor(root, 'ancora_evento_placa_404', x, y, z + 4, { radius: 6, type: 'evento', eventId: 'placa_404' }); }
  // 13. totens nômades e caveiras
  for (let i = 0; i < 4; i++) { const x = -60 + (i - 1.5) * 9, z = -140 + (i % 2) * 6, y = Y(x, z); cy(all, R, 0x5a3a22, .2, .3, 5, x, y + 2.5, z, 6); sp(all, R, 0xece3cb, .5, x, y + 5.3, z); cn(all, R, 0xa04030, .25, 1, x, y + 6.2, z, 5); }
  for (let i = 0; i < 12; i++) { const x = -380 + R() * 760, z = -380 + R() * 760, y = Y(x, z); sp(all, R, 0xe3d9c0, .45, x, y + .4, z, 1, .85, 1.1); cn(all, R, 0xd8cdb2, .2, .6, x, y + .3, z + .5, 5); }
  // 14. fauna e coletáveis extras
  [[-240, 30], [-220, 10], [110, 290], [130, 310]].forEach((q, i) => faunaA(root, 'rato_ferrugem', i + 1, q[0], Y(q[0], q[1]), q[1], 12));
  for (let i = 0; i < 4; i++) faunaA(root, 'bola_de_feno', i + 1, -300 + i * 160, Y(-300 + i * 160, 100 - i * 90), 100 - i * 90, 20);
  [[-110, 40], [150, 60]].forEach((q, i) => { faunaA(root, 'lagarto_seco', i + 4, q[0], Y(q[0], q[1]), q[1], 8); faunaA(root, 'escaravelho_areia', i + 4, q[0] + 30, Y(q[0] + 30, q[1] + 20), q[1] + 20, 8); });
  faunaA(root, 'escorpiao_gigante', 4, 115, Y(115, 325), 325, 25);
  for (let i = 0; i < 6; i++) { const x = [-240, -270, 100, 330, 300, -330][i], z = [10, -280, 310, -120, -290, 160][i]; anchor(root, 'ancora_coleta_sucata_' + (10 + i), x, Y(x, z), z, { radius: 1.8, type: 'coleta', species: 'sucata' }); }
  if (glowS.length) { const m = new THREE.Mesh(mergeGeometries(glowS), B({ opacity: .95, side: THREE.DoubleSide })); m.name = 'brilhos_superficie'; vid.add(m); }
}

export function detailUnder({ R, all, gnd, glass, glow, lag, parede, vis, vid, root, chao }) {
  const F = FLOOR, P = (g, x, y, z) => proxy(parede, g, x, y, z), cyH = (x, z) => F + 110 * Math.sqrt(Math.max(0, 1 - (Math.hypot(x, z) / 350) ** 2));
  // 1. núcleo energético (anéis giram)
  { const x = -120, z = -250; cy(all, R, 0x3a4a3a, 16, 18, 4, x, F + 2, z, 24); P(new THREE.CylinderGeometry(17, 17, 6, 16), x, F + 3, z);
    glass.push(paint(xf(new THREE.CylinderGeometry(10, 10, 30, 20, 1, true), x, F + 19, z), 0xa0ffd0, .1, R)); glow.push(paint(xf(new THREE.SphereGeometry(5, 16, 12), x, F + 18, z), 0xc8ff60, .1, R));
    for (let i = 0; i < 3; i++) spinMesh(vis, 'anel_nucleo_' + i, [paint(new THREE.TorusGeometry(7 + i * 1.5, .35, 6, 28).rotateX(i * 1.1), 0x7affc0, .1, R)], B({ opacity: .85 }), x, F + 18, z, i % 2 ? 'x' : 'y', .8 + i * .5, false);
    anchor(root, 'ancora_evento_nucleo', x, F + 4, z + 14, { radius: 12, type: 'evento', eventId: 'nucleo_energetico' }); loreA(root, 'u3', x + 12, F, z + 10); pt(root, 'guarda', 7, x + 10, F, z + 18); }
  // 2. bunker pré-colapso (servidores e terminais)
  { const x = -240, z = -120; bx(all, R, 0x6a6a62, .8, 12, 24, x - 15, F + 6, z); bx(all, R, 0x6a6a62, 30, 12, .8, x, F + 6, z - 12); bx(all, R, 0x6a6a62, 30, 12, .8, x, F + 6, z + 12); bx(all, R, 0x5a5a52, 30, .8, 24, x, F + 12.4, z);
    P(new THREE.BoxGeometry(.8, 12, 24), x - 15, F + 6, z); P(new THREE.BoxGeometry(30, 12, .8), x, F + 6, z - 12); P(new THREE.BoxGeometry(30, 12, .8), x, F + 6, z + 12);
    for (let i = 0; i < 5; i++) { const rz = z - 9 + i * 4.5; bx(all, R, 0x2a2e30, 1.4, 4.4, 2.6, x - 13.5, F + 2.2, rz); bx(glow, R, 0xffb030, .1, 3, 2, x - 12.75, F + 2.5, rz); }
    for (let i = 0; i < 2; i++) { bx(all, R, 0x3a3e40, 1.6, 1.2, 2, x - 6, F + .6, z - 4 + i * 8); bx(glow, R, 0x58ffe0, .1, .9, 1.6, x - 5.15, F + 1.3, z - 4 + i * 8); }
    glow.push(paint(new THREE.CircleGeometry(6, 16).rotateX(-Math.PI / 2).translate(x + 12, F + .35, z), 0xa6ff2f, .3, R));
    anchor(root, 'ancora_abrigo_9', x, F + 1, z, { radius: 12, type: 'abrigo' }); loreA(root, 'u2', x - 6, F, z + 3); }
  // 3. pista de patinação circular
  for (let i = 0; i < 24; i++) glow.push(paint(new THREE.RingGeometry(59, 67, 1, 1, i / 24 * 6.2832, 6.2832 / 24 - .02).rotateX(-Math.PI / 2).translate(0, F + 6.18, -40), i % 2 ? 0x58ffe0 : 0xa6ff2f, .1, R));
  // 4. mercado de esferas
  [[70, 60], [90, 60], [110, 60], [70, 80], [90, 80], [110, 80]].forEach((q, i) => { const [x, z] = q;
    bx(all, R, 0x7a5a3a, 3, 1, 1.5, x, F + .5, z); for (const dx of [-1.6, 1.6]) for (const dz of [-.9, .9]) cy(all, R, 0x5a3a22, .08, .08, 3, x + dx, F + 1.5, z + dz, 5);
    all.push(paint(xf(new THREE.BoxGeometry(3.8, .2, 2.4).rotateX(.15), x, F + 3.1, z), [0xff8ad8, 0xffe14d, 0x58ffe0][i % 3], .1, R)); for (let k = -1; k <= 1; k++) glow.push(paint(xf(new THREE.SphereGeometry(.3, 8, 6), x + k * .9, F + 1.3, z), 0xc8ff60, .1, R));
    pt(root, 'mercado', i + 1, x, F, z + 2, 2); }); loreA(root, 'u4', 90, F, 45);
  // 5. floresta de cogumelos gigantes
  for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 6 + (i * 7) % 28, x = -90 + Math.cos(a) * r, z = 170 + Math.sin(a) * r, h = 6 + (i % 5) * 3, cr = 3 + (i % 4);
    cy(all, R, 0xe0d8c0, .5, .9, h, x, F + h / 2, z, 8); glass.push(paint(new THREE.SphereGeometry(cr, 12, 8, 0, 6.2832, 0, 1.5708).translate(x, F + h, z), [0x58ffe0, 0xff8ad8, 0xc8ff60][i % 3], .12, R)); glow.push(paint(new THREE.CircleGeometry(cr * .9, 12).rotateX(Math.PI / 2).translate(x, F + h - .1, z), 0xffffaa, .1, R)); if (i % 2 === 0) P(new THREE.CylinderGeometry(1, 1, h, 8), x, F + h / 2, z); }
  [[-95, 165], [-85, 175], [-100, 180]].forEach((q, i) => pt(root, 'vagalume', i + 1, q[0], F + 3, q[1], 8)); loreA(root, 'u5', -90, F, 140);
  // 6. gotas penduradas, cascatas, lâmpadas, tubos de lodo
  for (let i = 0; i < 28; i++) { const a = R() * 6.28, r = R() * 240, x = Math.cos(a) * r, z = Math.sin(a) * r, c = cyH(x, z); cy(all, R, 0x6a7a5a, .05, .05, 12, x, c - 6, z, 4); glass.push(paint(xf(new THREE.SphereGeometry(.7, 8, 6), x, c - 12, z, [1, 1.4, 1]), 0xb8ffd8, .1, R)); }
  [[150, 120], [-150, 110]].forEach(q => glow.push(paint(xf(new THREE.CylinderGeometry(2.5, 2.5, 92, 10, 1, true), q[0], F + 46, q[1]), 0xb8ff5a, .2, R)));
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, x = Math.cos(a) * 100, z = Math.sin(a) * 100; if (Math.hypot(x - 150, z - 120) < 50 || Math.hypot(x + 150, z - 110) < 45) continue; cy(all, R, 0x4a5a3a, .1, .12, 4, x, F + 2, z, 5); glow.push(paint(xf(new THREE.SphereGeometry(.4, 8, 6), x, F + 4.2, z), 0xeaff80, .1, R)); }
  [.9, 2.2, 3.6, 5.2].forEach(a => glass.push(paint(xf(new THREE.TorusGeometry(9, 1.1, 8, 16, Math.PI), Math.cos(a) * 86, F + 6, -40 + Math.sin(a) * 86, [1, 1, 1], -a), 0xb8ff7a, .12, R)));
  // 7. torre do sino
  { const x = 60, z = -110; cy(all, R, 0x6a6a5a, 1.6, 2.4, 26, x, F + 13, z, 10); glow.push(paint(xf(new THREE.SphereGeometry(2, 12, 8), x, F + 25, z, [1, 1.2, 1]), 0xffc14d, .1, R)); P(new THREE.CylinderGeometry(2.6, 2.6, 26, 10), x, F + 13, z);
    anchor(root, 'ancora_evento_sino', x + 5, F, z, { radius: 6, type: 'evento', eventId: 'sino' }); }
  // 8. gruta secreta atrás da cascata (ovo dourado)
  { bx(all, R, 0x5a5a48, 12, 10, 1, 0, F + 5, -292); bx(all, R, 0x5a5a48, 1, 10, 10, -6, F + 5, -287); bx(all, R, 0x5a5a48, 1, 10, 10, 6, F + 5, -287); bx(all, R, 0x4a4a38, 14, 1, 12, 0, F + 10.5, -287);
    P(new THREE.BoxGeometry(12, 10, 1), 0, F + 5, -292); P(new THREE.BoxGeometry(1, 10, 10), -6, F + 5, -287); P(new THREE.BoxGeometry(1, 10, 10), 6, F + 5, -287);
    glow.push(paint(new THREE.CircleGeometry(3, 16).rotateX(-Math.PI / 2).translate(0, F + .35, -286), 0xffd54a, .2, R)); for (let i = 0; i < 6; i++) glass.push(paint(xf(new THREE.SphereGeometry(.6, 8, 6), -4 + i * 1.6, F + 8 - (i % 2), -288), 0xffe9a0, .1, R));
    anchor(root, 'ancora_coleta_ovo_1', 0, F + 1, -286, { radius: 1.8, type: 'coleta', species: 'ovo' }); loreA(root, 'u8', 0, F, -277); }
  // 9. Sala 404 (easter egg)
  { bx(all, R, 0x3a3a44, 1, 10, 20, -272, F + 5, 60); bx(all, R, 0x3a3a44, 10, 10, 1, -267, F + 5, 50); bx(all, R, 0x3a3a44, 10, 10, 1, -267, F + 5, 70); bx(all, R, 0x2a2a34, 10, 1, 20, -267, F + 10.5, 60);
    P(new THREE.BoxGeometry(1, 10, 20), -272, F + 5, 60); P(new THREE.BoxGeometry(10, 10, 1), -267, F + 5, 50); P(new THREE.BoxGeometry(10, 10, 1), -267, F + 5, 70);
    digits404(glow, R, 0x58ffe0, 'x', -271.4, F + 2, 55, .9); anchor(root, 'ancora_evento_sala404', -264, F, 60, { radius: 8, type: 'evento', eventId: 'sala_404' }); loreA(root, 'u9', -266, F, 56); faunaA(root, 'glitch_404', 1, -265, F, 60, 10); }
  // 10. trono: degraus, trono e estandartes
  bx(all, R, 0xffd54a, 3, 3, 1, 0, F + 17.5, -46); cy(all, R, 0x7a5aaa, 4, 4.4, 1, 0, F + 16.5, -42, 12);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832 + .5, s = new THREE.Mesh(paint(new THREE.PlaneGeometry(2, 7).translate(0, -3.5, 0), i % 2 ? 0xffd54a : 0x8a4aff, .15, R), M({ side: THREE.DoubleSide })); s.name = 'sway_estandarte_' + i; s.position.set(Math.cos(a) * 13, F + 15, -40 + Math.sin(a) * 13); s.rotation.y = -a; s.userData.swayAxis = 'z'; vis.add(s); }
  spinMesh(vis, 'bola_espelhada', [paint(new THREE.IcosahedronGeometry(2.2, 1), 0xeaffff, .05, R)], M(), 0, F + 30, -40, 'y', .6, false); loreA(root, 'u1', 0, F + 6, -28);
  // 11. píeres de pesca, postos de guarda, pontos de arena e de brincar
  [[150, 81, 86], [-150, 76, 81], [0, -166, -171]].forEach((q, i) => { gnd.push(paint(xf(new THREE.BoxGeometry(3, .6, 12), q[0], F + .3, q[1] + (i === 2 ? -2 : 3)), 0x7a5a3a, .1, R)); pt(root, 'pesca', i + 1, q[0], F, q[2], 2); });
  [[-10, F + 6, 28], [10, F + 6, 28], [72, F + 6, -40], [-72, F + 6, -40], [8, F, 190], [-8, F, 190], [150, F, -205], [-100, F, -232]].forEach((q, i) => pt(root, 'guarda', i + 1, q[0], q[1], q[2], 2));
  [[215, 30], [245, 30], [230, 15], [230, 45]].forEach((q, i) => pt(root, 'arena', i + 1, q[0], F + 6, q[1], 3)); loreA(root, 'u6', 230, F, 68);
  [[0, 120], [60, 130], [-60, 125]].forEach((q, i) => pt(root, 'brincar', i + 1, q[0], F, q[1], 8)); glass.push(paint(new THREE.SphereGeometry(6, 14, 8, 0, 6.2832, 0, 1.5708).translate(0, F, 120), 0xb8ff7a, .12, R)); glow.push(paint(new THREE.RingGeometry(6, 7, 24).rotateX(-Math.PI / 2).translate(0, F + .4, 120), 0xffe14d, .1, R));
  loreA(root, 'u7', 120, F, -218);
  // 12. fauna subterrânea extra
  [[-95, 165], [-85, 175], [-100, 180], [-80, 160], [30, 100], [60, 90], [-60, 100], [100, 40]].forEach((q, i) => faunaA(root, 'vagalume_lodo', i + 1, q[0], F + 2.5, q[1], 10));
  [[150, 120], [160, 110], [-150, 110], [-140, 120], [0, -210], [10, -200]].forEach((q, i) => faunaA(root, 'peixe_gelatina', i + 1, q[0], F, q[1], 20));
  [[-70, 180], [-110, 160], [120, -150]].forEach((q, i) => faunaA(root, 'lesma_gigante', i + 1, q[0], F, q[1], 15));
  [[-100, 70], [100, 70], [-60, -150], [60, -150], [0, 150], [190, -80]].forEach((q, i) => faunaA(root, 'morcego_cristal', i + 1, q[0], F + 70, q[1], 30));
  [[110, -100], [-60, -120], [200, 90], [-200, -20]].forEach((q, i) => faunaA(root, 'caranguejo_cristalino', i + 1, q[0], F, q[1], 10));
  for (let i = 0; i < 6; i++) faunaA(root, 'geleca_crianca', i + 1, -20 + i * 8, F, 120, 12);
  [[150, 86], [-150, 81], [0, -171]].forEach((q, i) => faunaA(root, 'geleca_pescadora', i + 1, q[0], F, q[1], 4));
  for (let i = 0; i < 4; i++) faunaA(root, 'geleca_mercadora', i + 1, 70 + (i % 3) * 20, F, 62 + (i > 2 ? 20 : 0), 4);
  for (let i = 0; i < 8; i++) faunaA(root, 'geleca_guarda', i + 1, [-10, 10, 72, -72, 8, -8, 150, -100][i], [F + 6, F + 6, F + 6, F + 6, F, F, F, F][i], [28, 28, -40, -40, 190, 190, -205, -232][i], 4);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; faunaA(root, 'geleca_patinadora', i + 1, Math.cos(a) * 63, F + 6, -40 + Math.sin(a) * 63, 4); }
}
