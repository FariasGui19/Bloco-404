// Gera proceduralmente as 3 malhas (superfície, subterrâneo, LOD). Só vertexColors, sem texturas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLOOR, DG, rng, surfaceHeight, paint, xf, M, B, G, merged, proxy, anchor, ramp, layerRoot } from './builderKit.js';
import { detailSurface, detailUnder } from './regionDetails.js';
import { storySurface, castleUnder } from './regionStory.js';

export function buildSurface() {
  const R = rng(7), [root, chao, parede, vis, vid] = layerRoot('camada_superficie'), all = [], gnd = [];
  const N = 100, tg = new THREE.PlaneGeometry(900, 900, N, N); tg.rotateX(-Math.PI / 2);
  const p = tg.attributes.position, c = new Float32Array(p.count * 3), A = new THREE.Color(0xc79a52), Bc = new THREE.Color(0x8a7a66), D = new THREE.Color(0x5a3b25), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = surfaceHeight(x, z); p.setY(i, h);
    const dg = Math.min(1, Math.max(0, (x - 150) / 110)), crack = (Math.abs(Math.sin(x * .31 + Math.sin(z * .13) * 3)) < .05 + dg * .03 || (dg > .3 && Math.abs(Math.sin(z * .37 + Math.sin(x * .17) * 2)) < .04)) ? .55 : 1;
    t.copy(A).lerp(Bc, Math.min(1, h / 9)).lerp(DG, dg * .6).lerp(D, Math.max(0, Math.sin(x * .05) * Math.cos(z * .04)) * .35).multiplyScalar(crack * (.9 + .2 * ((i * 7919) % 13) / 13));
    c.set([t.r, t.g, t.b], i * 3);
  }
  tg.setAttribute('color', new THREE.BufferAttribute(c, 3)); tg.computeVertexNormals();
  const ter = new THREE.Mesh(tg, M()); ter.name = 'terreno'; chao.add(ter);
  // rochedos
  for (let i = 0; i < 46; i++) {
    const a = R() * 6.28, r = 60 + R() * 380, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) > 440 || Math.abs(z) > 440) continue;
    const s = 2 + R() * 7, y = surfaceHeight(x, z);
    all.push(paint(xf(new THREE.IcosahedronGeometry(1, 0), x, y + s * .3, z, [s, s * (.8 + R() * .9), s * (.8 + R() * .5)], R() * 6), R() < .5 ? 0x7d6a58 : 0xa07a4a, .2, R));
    if (s > 5) proxy(parede, new THREE.CylinderGeometry(s * .8, s * .9, s * 2, 8), x, y + s * .5, z);
  }
  // falésias no anel externo
  for (let i = 0; i < 8; i++) {
    const a = i * .785 + .3, x = Math.cos(a) * 410, z = Math.sin(a) * 410, y = surfaceHeight(x, z);
    all.push(paint(xf(new THREE.CylinderGeometry(22, 32, 45, 6), x, y + 18, z), 0x8f6a45, .15, R));
    proxy(parede, new THREE.CylinderGeometry(24, 32, 45, 6), x, y + 18, z);
  }
  // ruínas + bandeiras
  for (let i = 0; i < 12; i++) {
    const x = 130 + R() * 40, z = -150 + R() * 40, h = 4 + R() * 5, y = surfaceHeight(x, z);
    all.push(paint(xf(new THREE.CylinderGeometry(1.1, 1.3, h, 8), x, y + h / 2, z), 0xb7ab94, .12, R));
    proxy(parede, new THREE.CylinderGeometry(1.5, 1.5, h, 8), x, y + h / 2, z);
  }
  for (let i = 0; i < 3; i++) { const x = 120 + i * 30, z = -170, y = surfaceHeight(x, z); all.push(paint(xf(new THREE.BoxGeometry(14, 5, 1.2), x, y + 2.5, z), 0x9d8f78, .1, R)); proxy(parede, new THREE.BoxGeometry(14, 5, 1.2), x, y + 2.5, z); }
  const flagMat = M({ side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) {
    const x = 126 + i * 11, z = -128, y = surfaceHeight(x, z);
    all.push(paint(xf(new THREE.CylinderGeometry(.15, .15, 6, 5), x, y + 3, z), 0x3a2a1a, .1, R));
    const f = new THREE.Mesh(paint(new THREE.PlaneGeometry(3, 1.6).translate(1.5, 0, 0), 0xb04a2a, .3, R), flagMat); f.name = 'sway_bandeira_' + i; f.position.set(x, y + 5.2, z); f.userData.swayAxis = 'y'; vis.add(f);
  }
  // ossada colossal
  for (let i = 0; i < 12; i++) {
    const z = -200 + i * 3.4, x = -170, y = surfaceHeight(x, z), s = 1 - Math.abs(i - 6) / 14;
    all.push(paint(xf(new THREE.SphereGeometry(1.4, 8, 6), x, y + .8, z), 0xe3d9c0, .1, R));
    all.push(paint(xf(new THREE.TorusGeometry(7 * s + 2, .7, 5, 12, Math.PI), x, y, z), 0xe3d9c0, .1, R));
  }
  all.push(paint(xf(new THREE.SphereGeometry(4.5, 10, 8), -170, surfaceHeight(-170, -208) + 3, -208, [1, .8, 1.5]), 0xece3cb, .1, R));
  // carcaças de veículos
  for (let i = 0; i < 5; i++) {
    const x = -120 + R() * 240, z = 160 + R() * 120, y = surfaceHeight(x, z), ry = R() * 6;
    all.push(paint(xf(new THREE.BoxGeometry(4.4, 1.3, 2), x, y + .9, z, [1, 1, 1], ry), 0x6b3b24, .2, R));
    all.push(paint(xf(new THREE.BoxGeometry(2, 1, 1.8), x, y + 1.9, z, [1, 1, 1], ry), 0x55311f, .2, R));
    proxy(parede, new THREE.CylinderGeometry(2.4, 2.4, 2.4, 8), x, y + 1.2, z);
  }
  // plateau mirante + rampa
  const py = surfaceHeight(250, 192) - .3;
  gnd.push(paint(xf(new THREE.CylinderGeometry(14, 16, 24, 16), 250, 10, 250), 0x9a7a52, .08, R)); ramp(gnd, 0x8a6a42, 250, 192, py, 236, 22, 10);
  // --- detalhes: árvores petrificadas, arbustos, placas, lajes, fissuras ---
  for (let i = 0; i < 18; i++) { const x = -320 + R() * 740, z = -400 + R() * 800; if (Math.hypot(x, z) < 70) continue; const y = surfaceHeight(x, z), h = 4 + R() * 5;
    all.push(paint(xf(new THREE.CylinderGeometry(.25, .5, h, 6), x, y + h / 2, z), 0x6a5a48, .2, R));
    for (let k = 0; k < 2; k++) all.push(paint(xf(new THREE.ConeGeometry(.18, 3, 5).rotateZ((k ? -1 : 1) * 1.0), x + (k ? -1 : 1) * 1.1, y + h * .8, z), 0x6a5a48, .2, R));
    proxy(parede, new THREE.CylinderGeometry(.6, .6, h, 6), x, y + h / 2, z); }
  for (let i = 0; i < 34; i++) { const x = -400 + R() * 800, z = -400 + R() * 800; if (Math.hypot(x, z) < 50) continue; const y = surfaceHeight(x, z); for (let k = 0; k < 3; k++) all.push(paint(xf(new THREE.ConeGeometry(.5, 1.6 + R(), 5), x + (k - 1) * .7, y + .7, z + R() - .5), 0x7a6a3a, .25, R)); }
  for (let i = 0; i < 6; i++) { const x = -200 + R() * 400, z = -250 + R() * 500, y = surfaceHeight(x, z); all.push(paint(xf(new THREE.CylinderGeometry(.12, .12, 3.2, 5), x, y + 1.6, z), 0x555555, .1, R), paint(xf(new THREE.BoxGeometry(2, 1.2, .1).rotateZ(.3), x, y + 3.2, z, [1, 1, 1], R() * 6), i % 2 ? 0x8a3a2a : 0xc9b25a, .15, R)); }
  for (let i = 0; i < 6; i++) { const x = 230 + R() * 120, z = -250 + R() * 400, y = surfaceHeight(x, z); all.push(paint(xf(new THREE.BoxGeometry(8, 2.5, 1.5).rotateZ(.25), x, y + 1.2, z, [1, 1, 1], R() * 6), 0x9a9486, .12, R)); proxy(parede, new THREE.CylinderGeometry(3.5, 3.5, 3, 8), x, y + 1.2, z); }
  for (const f of [[-160, 120], [230, -60]]) all.push(paint(xf(new THREE.BoxGeometry(16, .12, 1.4), f[0], surfaceHeight(f[0], f[1]) + .25, f[1], [1, 1, 1], .6), 0x120c06, .1, R));
  detailSurface({ R, all, gnd, parede, vis, vid, root, chao });
  storySurface({ R, all, gnd, parede, vis, vid, root, chao });
  chao.add(merged(gnd, M(), 'plataformas'));
  vis.add(merged(all, M(), 'visual_mesclada'));
  const pool = paint(new THREE.CircleGeometry(18, 32).rotateX(-Math.PI / 2).translate(0, .25, 0), 0xa6ff2f, .3, R);
  const pm = new THREE.Mesh(pool, B()); pm.name = 'lago_cratera'; vid.add(pm);
  const fa = (n, x, z, ud) => anchor(root, n, x, surfaceHeight(x, z), z, ud);
  fa('ancora_spawn', 0, 90, { radius: 4, type: 'spawn' });
  fa('ancora_transicao_descer', 0, 0, { radius: 12, type: 'transicao', eventId: 'descer' });
  fa('ancora_mirante', 250, 250, { radius: 5, type: 'mirante' }); root.getObjectByName('ancora_mirante').position.y = 22;
  fa('ancora_abrigo_1', 150, -150, { radius: 12, type: 'abrigo' });
  [[60, 100], [-90, 60], [130, -40]].forEach((q, i) => fa('ancora_fauna_lagarto_seco_' + (i + 1), q[0], q[1], { radius: 8, species: 'lagarto_seco', type: 'fauna' }));
  [[-60, 150], [90, 140], [20, -120]].forEach((q, i) => fa('ancora_fauna_escaravelho_areia_' + (i + 1), q[0], q[1], { radius: 8, species: 'escaravelho_areia', type: 'fauna' }));
  [[100, 100], [-100, 110]].forEach((q, i) => fa('ancora_fauna_comida_' + (i + 1), q[0], q[1], { radius: 2, type: 'comida' }));
  fa('ancora_evento_fenda_deserto', 0, 0, { radius: 20, type: 'evento', eventId: 'fenda_deserto' });
  [[200, -100], [-210, -60], [-120, 240]].forEach((q, i) => fa('ancora_fauna_escorpiao_gigante_' + (i + 1), q[0], q[1], { radius: 25, species: 'escorpiao_gigante', type: 'fauna' }));
  [[-170, -190], [150, -150]].forEach((q, i) => { fa('ancora_fauna_necrofago_' + (i + 1), q[0], q[1], { radius: 30, species: 'necrofago', type: 'fauna' }); root.getObjectByName('ancora_fauna_necrofago_' + (i + 1)).position.y = 38; });
  for (let i = 0; i < 9; i++) fa('ancora_coleta_sucata_' + (i + 1), -280 + R() * 560, -300 + R() * 560, { radius: 1.8, type: 'coleta', species: 'sucata' });
  fa('ancora_evento_acampamento_nomade', -60, -130, { radius: 12, type: 'ponto' });
  fa('ancora_evento_fissura_gas_1', -160, 120, { radius: 9, type: 'ponto' }); fa('ancora_evento_fissura_gas_2', 230, -60, { radius: 9, type: 'ponto' });
  return root;
}

export function buildUnder() {
  const R = rng(11), F = FLOOR, [root, chao, parede, vis, vid] = layerRoot('camada_subterranea'), all = [], gnd = [], glass = [], lag = [], glow = [];
  const fl = paint(new THREE.CircleGeometry(350, 64).rotateX(-Math.PI / 2).translate(0, F, 0), 0x2f4226, .1, R);
  const fm = new THREE.Mesh(fl, M()); fm.name = 'piso_caverna'; chao.add(fm);
  const cyl = (rt, rb, h, x, y, z, col, seg = 16) => paint(xf(new THREE.CylinderGeometry(rt, rb, h, seg), x, y, z), col, .1, R);
  // plataforma do palácio, ilhas, pontes, terraço, elevador
  gnd.push(cyl(100, 104, 6, 0, F + 3, -40, 0x3f6b3a, 56), cyl(30, 33, 6, 160, F + 3, -40, 0x3f6b3a, 32), cyl(30, 33, 6, -170, F + 3, -40, 0x3f6b3a, 32), cyl(14, 16, 30, -100, F + 15, -200, 0x4a6a3a), cyl(12, 12, 1, 0, F + .5, 200, 0x7affc0, 24));
  gnd.push(paint(xf(new THREE.BoxGeometry(60, 1, 9), 100, F + 5.5, -40), 0x6f9a4a, .05, R), paint(xf(new THREE.BoxGeometry(70, 1, 9), -105, F + 5.5, -40), 0x6f9a4a, .05, R));
  ramp(gnd, 0x6a8a44, 0, 60, F + 6, 90, F, 24); ramp(gnd, 0x6a8a44, -100, -186, F + 30, -126, F, 8);
  // --- salão de festas, DJ, esfera espelhada ---
  const tl = [0xffe14d, 0x58ffe0, 0xa6ff2f, 0xff8ad8];
  for (let k = 0; k < 2; k++) for (let i = 0; i < 16; i++) { const r0 = 12 + k * 6; glow.push(paint(new THREE.RingGeometry(r0, r0 + 6, 1, 1, i / 16 * 6.2832, 6.2832 / 16 - .03).rotateX(-Math.PI / 2).translate(0, F + 6.2, -40), tl[(i + k) % 4], .1, R)); }
  all.push(paint(xf(new THREE.BoxGeometry(10, 2.2, 3), 0, F + 7.1, -64), 0x23332a, .1, R), paint(xf(new THREE.BoxGeometry(2, 4.5, 2), -7, F + 8.25, -64), 0x1a1a1a, .1, R), paint(xf(new THREE.BoxGeometry(2, 4.5, 2), 7, F + 8.25, -64), 0x1a1a1a, .1, R), paint(xf(new THREE.CylinderGeometry(.1, .1, 6, 5), 0, F + 33, -40), 0x888888, .05, R));
  proxy(parede, new THREE.BoxGeometry(10, 2.2, 3), 0, F + 7.1, -64);
  // --- casas-alvéolo (abrigos e dormitórios) ---
  const casas = [];
  for (let i = 0; i < 12; i++) { const a0 = i * .5236 + .17, x = Math.cos(a0) * 130, z = Math.sin(a0) * 130; if (Math.hypot(x, z + 40) < 112 || Math.hypot(x - 160, z + 40) < 40 || Math.hypot(x + 170, z + 40) < 40 || Math.hypot(x - 150, z - 120) < 52 || Math.hypot(x + 150, z - 110) < 47 || Math.hypot(x - 230, z - 30) < 50) continue;
    casas.push(1); glass.push(paint(new THREE.SphereGeometry(5, 12, 8, 0, 6.2832, 0, 1.5708).translate(x, F, z), 0xb8ff7a, .15, R)); anchor(root, 'ancora_casa_' + casas.length, x, F, z, { radius: 5, type: 'casa' }); if (casas.length <= 3) anchor(root, 'ancora_abrigo_' + (casas.length + 3), x, F + 1, z, { radius: 5.5, type: 'abrigo' }); }
  // --- arena / coliseu com fosso de lodo ---
  const AX = 230, AZ = 30;
  for (let k = 0; k < 5; k++) { const sh = new THREE.Shape(); sh.absarc(0, 0, 18 + k * 4, 0, 6.2832, false); const hl = new THREE.Path(); hl.absarc(0, 0, 14 + k * 4, 0, 6.2832, true); sh.holes.push(hl); gnd.push(paint(new THREE.ExtrudeGeometry(sh, { depth: 1.2 * (k + 1), bevelEnabled: false, curveSegments: 32 }).rotateX(-Math.PI / 2).translate(AX, F, AZ), k % 2 ? 0x6e6a52 : 0x5a5a44, .08, R)); }
  ramp(gnd, 0x6e6a52, AX, AZ + 34, F + 6, AZ + 58, F, 8);
  glow.push(paint(new THREE.CircleGeometry(13, 32).rotateX(-Math.PI / 2).translate(AX, F + .35, AZ), 0xa6ff2f, .3, R));
  // --- hangar bélico com tanques ---
  all.push(paint(xf(new THREE.BoxGeometry(70, 20, 3), 150, F + 10, -246), 0x3a463a, .1, R), paint(xf(new THREE.BoxGeometry(3, 20, 30), 114, F + 10, -230), 0x3a463a, .1, R), paint(xf(new THREE.BoxGeometry(3, 20, 30), 186, F + 10, -230), 0x3a463a, .1, R), paint(xf(new THREE.BoxGeometry(70, .3, 30), 150, F + .15, -230), 0x2a3a2a, .05, R));
  proxy(parede, new THREE.BoxGeometry(70, 20, 3), 150, F + 10, -246); proxy(parede, new THREE.BoxGeometry(3, 20, 30), 114, F + 10, -230); proxy(parede, new THREE.BoxGeometry(3, 20, 30), 186, F + 10, -230);
  glow.push(paint(xf(new THREE.BoxGeometry(60, .3, .8), 150, F + .4, -214), 0xffc14d, .1, R));
  for (let i = 0; i < 5; i++) {
    const tk = G('tanque_' + (i + 1)), x = 126 + i * 12, z = -232; tk.position.set(x, F + .1, z); tk.userData.home = [x, z];
    const hm = new THREE.Mesh(mergeGeometries([paint(xf(new THREE.BoxGeometry(5, 1.4, 6.5), 0, 1.4, 0), 0x56664a, .08, R), paint(xf(new THREE.BoxGeometry(1, 1.1, 7), -2.8, .7, 0), 0x2a2e26, .05, R), paint(xf(new THREE.BoxGeometry(1, 1.1, 7), 2.8, .7, 0), 0x2a2e26, .05, R)]), M()); hm.name = 'casco';
    const tr = new THREE.Mesh(mergeGeometries([paint(xf(new THREE.CylinderGeometry(1.4, 1.6, 1, 10), 0, 2.6, -.3), 0x62744f, .08, R), paint(xf(new THREE.CylinderGeometry(.2, .2, 5, 6).rotateX(Math.PI / 2), 0, 2.6, 2.8), 0x3a3f33, .05, R)]), M()); tr.name = 'torre'; tk.add(hm, tr); root.add(tk);
  }
  detailUnder({ R, all, gnd, glass, glow, lag, parede, vis, vid, root, chao });
  castleUnder({ R, all, gnd, glass, glow, parede, vis, vid, root, chao });
  chao.add(merged(gnd, M(), 'plataformas'));
  // palácio
  glass.push(paint(new THREE.SphereGeometry(34, 24, 12, 0, 6.2832, 0, 1.5708).translate(0, F + 6, -40), 0x7dffb0, .1, R));
  all.push(cyl(10, 12, 10, 0, F + 11, -40, 0x2a7a50)); proxy(parede, new THREE.CylinderGeometry(12, 12, 10, 16), 0, F + 11, -40);
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + i * Math.PI / 4, x = Math.cos(a) * 50, z = -40 + Math.sin(a) * 50;
    all.push(cyl(5, 5.5, 18, x, F + 15, z, 0x2f8f5a));
    glass.push(paint(xf(new THREE.SphereGeometry(7, 14, 10), x, F + 29, z, [1, 1.2, 1]), 0x9dffc0, .1, R), paint(xf(new THREE.ConeGeometry(4.5, 10, 14), x, F + 40, z), 0xc4ffd8, .1, R));
    proxy(parede, new THREE.CylinderGeometry(5.5, 5.5, 22, 12), x, F + 17, z);
  }
  glass.push(paint(new THREE.SphereGeometry(14, 16, 10, 0, 6.2832, 0, 1.5708).translate(160, F + 6, -40), 0x7dffb0, .1, R), paint(new THREE.SphereGeometry(14, 16, 10, 0, 6.2832, 0, 1.5708).translate(-170, F + 6, -40), 0x7dffb0, .1, R));
  for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(paint(new THREE.PlaneGeometry(2, 8).translate(0, -4, 0), 0x9dff60, .2, R), M({ side: THREE.DoubleSide, transparent: true, opacity: .6 })); s.name = 'sway_cortina_' + i; s.position.set(-10 + i * 5, F + 20, 46); s.userData.swayAxis = 'z'; vis.add(s); }
  // pilares, estalagmites, estalactites
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + .5, x = Math.cos(a) * 230, z = Math.sin(a) * 230; all.push(cyl(8, 12, 110, x, F + 55, z, 0x4a3a28, 12)); proxy(parede, new THREE.CylinderGeometry(12, 12, 110, 12), x, F + 55, z); }
  for (let i = 0; i < 28; i++) { const a = R() * 6.28, r = 90 + R() * 230, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 3 + R() * 11; if (Math.hypot(x, z + 40) < 85) continue; all.push(paint(xf(new THREE.ConeGeometry(1 + R() * 2.5, h, 7), x, F + h / 2, z), 0x5a4a30, .2, R)); }
  for (let i = 0; i < 30; i++) { const a = R() * 6.28, r = R() * 300, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 4 + R() * 12, cy = F + 110 * Math.sqrt(Math.max(0, 1 - (r / 350) ** 2)); all.push(paint(xf(new THREE.ConeGeometry(1.2 + R() * 2, h, 7).rotateX(Math.PI), x, cy - h / 2 + 1, z), 0x4a3c28, .2, R)); }
  // lagoas viscosas, cachoeira, coluna do elevador, cristais
  [[150, 120, 45], [-150, 110, 40], [0, -210, 50]].forEach(q => lag.push(paint(new THREE.CircleGeometry(q[2], 40).rotateX(-Math.PI / 2).translate(q[0], F + .3, q[1]), 0xa6ff2f, .25, R)));
  glow.push(paint(xf(new THREE.CylinderGeometry(4, 4, 110, 12, 1, true), 0, F + 55, -210), 0xb8ff5a, .2, R), paint(xf(new THREE.CylinderGeometry(6, 6, 100, 16, 1, true), 0, F + 50, 200), 0x7affc0, .2, R));
  const cc = [0x58ffe0, 0xffc14d, 0x9dff4a]; for (let i = 0; i < 24; i++) { const a = R() * 6.28, r = 80 + R() * 230; glow.push(paint(xf(new THREE.ConeGeometry(1.2, 6, 5), Math.cos(a) * r, F + 3, Math.sin(a) * r, [1, .6 + R(), 1]), cc[i % 3], .2, R)); }
  vis.add(merged(all, M(), 'visual_mesclada'));
  const ce = new THREE.Mesh(paint(new THREE.SphereGeometry(350, 48, 16, 0, 6.2832, 0, 1.5708), 0x2a2418, .15, R).scale(1, 110 / 350, 1).translate(0, F, 0), M({ side: THREE.BackSide })); ce.name = 'teto_rochoso'; vis.add(ce);
  const gm = new THREE.Mesh(mergeGeometries(glass), M({ transparent: true, opacity: .42, depthWrite: false })); gm.name = 'cupulas_translucidas'; vid.add(gm);
  const lm = new THREE.Mesh(mergeGeometries(lag), B({ opacity: .85 })); lm.name = 'lagoas_viscosas'; vid.add(lm);
  const bm = new THREE.Mesh(mergeGeometries(glow), B({ opacity: .6, side: THREE.DoubleSide })); bm.name = 'brilhos'; vid.add(bm);
  proxy(parede, new THREE.CylinderGeometry(300, 300, 130, 48, 1, true), 0, F + 65, 0, THREE.BackSide);
  const a = (n, x, y, z, ud) => anchor(root, n, x, y, z, ud);
  a('ancora_transicao_subir', 0, F + 1, 200, { radius: 10, type: 'transicao', eventId: 'subir' });
  [[150, 120, 45], [-150, 110, 40], [0, -210, 50]].forEach((q, i) => a('ancora_agua_' + (i + 1), q[0], F + .3, q[1], { radius: q[2], type: 'agua' }));
  a('ancora_abrigo_1', 0, F + 7, -40, { radius: 22, type: 'abrigo' }); a('ancora_abrigo_2', 160, F + 7, -40, { radius: 13, type: 'abrigo' }); a('ancora_abrigo_3', -170, F + 7, -40, { radius: 13, type: 'abrigo' });
  a('ancora_mirante', -100, F + 31, -200, { radius: 5, type: 'mirante' });
  [[30, 100], [-40, 110], [70, 150]].forEach((q, i) => a('ancora_fauna_slime_saltitante_' + (i + 1), q[0], F, q[1], { radius: 10, species: 'slime_saltitante', type: 'fauna' }));
  [[150, 70], [-150, 65]].forEach((q, i) => a('ancora_fauna_sapo_luminoso_' + (i + 1), q[0], F, q[1], { radius: 8, species: 'sapo_luminoso', type: 'fauna' }));
  [[0, -150], [100, 40]].forEach((q, i) => a('ancora_fauna_bolha_flutuante_' + (i + 1), q[0], F + 5, q[1], { radius: 12, species: 'bolha_flutuante', type: 'fauna' }));
  [[40, 150], [-60, 140]].forEach((q, i) => a('ancora_fauna_comida_' + (i + 1), q[0], F, q[1], { radius: 2, type: 'comida' }));
  a('ancora_evento_cupula_geleca', 0, F + 7, -40, { radius: 16, type: 'evento', eventId: 'cupula_geleca' });
  a('ancora_evento_fonte_bioluminescente', 0, F, -200, { radius: 20, type: 'evento', eventId: 'fonte_bioluminescente' });
  for (let i = 0; i < 12; i++) { const ang = i * 2.399, r = 90 + (i * 37) % 190; a('ancora_coleta_esfera_' + (i + 1), Math.cos(ang) * r, F + 1, Math.sin(ang) * r, { radius: 1.8, type: 'coleta', species: 'esfera' }); }
  for (let i = 0; i < 16; i++) { const ang = i * 2.4, r = 14 + (i % 4) * 3; a('ancora_fauna_geleca_cidada_' + (i + 1), Math.cos(ang) * r, F + 6, -40 + Math.sin(ang) * r, { radius: 20, species: 'geleca_cidada', type: 'fauna' }); }
  for (let i = 0; i < 3; i++) a('ancora_fauna_geleca_anciao_' + (i + 1), -26 + i * 26, F + 6, -14, { radius: 20, species: 'geleca_anciao', type: 'fauna' });
  a('ancora_fauna_dj_geleca_1', 0, F + 8.2, -64, { radius: 3, species: 'dj_geleca', type: 'fauna' }); a('ancora_fauna_rainha_geleca_1', 0, F + 16, -40, { radius: 3, species: 'rainha_geleca', type: 'fauna' });
  a('ancora_evento_arena_duelo', 230, F, 30, { radius: 20, type: 'evento', eventId: 'duelo_danca' });
  a('ancora_evento_hangar_alerta', 150, F, -214, { radius: 14, type: 'evento', eventId: 'hangar_alerta' });
  a('ancora_evento_marca_lagoa_corrompida', 0, F, -170, { radius: 10, type: 'ponto' });
  return root;
}

export function buildLod() {
  const R = rng(3), [root, , , vis] = layerRoot('lod_superficie'), N = 18, g = new THREE.PlaneGeometry(900, 900, N, N); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, surfaceHeight(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const arr = [paint(g, 0xb98d50, .25, R)];
  for (let i = 0; i < 8; i++) { const a = i * .785 + .3, x = Math.cos(a) * 410, z = Math.sin(a) * 410; arr.push(paint(xf(new THREE.ConeGeometry(30, 45, 5), x, surfaceHeight(x, z) + 20, z), 0x8f6a45, .15, R)); }
  vis.add(merged(arr, M(), 'lod_mesclado')); return root;
}
