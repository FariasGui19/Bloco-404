import * as THREE from 'three';
import { LORE, TALK, RELIQ } from './loreData.js';
const MC = new Map(), mat = (c, e = 0, o = {}) => { const k = c + '|' + e + '|' + JSON.stringify(o); let m = MC.get(k); if (!m) { m = new THREE.MeshLambertMaterial({ color: c, emissive: e, ...o }); MC.set(k, m); } return m; };
const sph = (r, m, sx = 1, sy = 1, sz = 1) => { const x = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), m); x.scale.set(sx, sy, sz); return x; };
const cone = (r, h, m, seg = 6) => new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m);
const cyl = (rt, rb, h, m, seg = 6) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
function eyes(g, y, z, s, col = 0xffffff) { for (const k of [-1, 1]) { const e = sph(s, mat(col, col === 0xffffff ? 0 : col)); e.position.set(k * s * 1.8, y, z); const p = sph(s * .5, mat(0x111111)); p.position.z = s * .7; e.add(p); g.add(e); } }
function blob(col, o = {}) {
  const { em = 0x2f8f1f, s = 1, op = .85, eye = 0xffffff } = o, g = new THREE.Group(), tm = () => mat(col, em, { transparent: true, opacity: op }), b = sph(.7 * s, tm(), 1, 1.1, 1); b.position.y = .77 * s; g.add(b); eyes(g, .98 * s, .56 * s, .12 * s, eye);
  g.add(at(sph(.1 * s, mat(0x143018), 1.8, .6, .6), 0, .68 * s, .66 * s)); for (const k of [-1, 1]) g.add(at(sph(.16 * s, tm()), k * .72 * s, .6 * s, .1 * s));
  const gold = () => mat(0xffd54a, 0x8a6a10), metal = () => mat(0x8a8a90);
  if (o.crown) { const c = new THREE.Group(), r = new THREE.Mesh(new THREE.TorusGeometry(.3 * s, .06 * s, 6, 12), gold()); r.rotation.x = Math.PI / 2; c.add(r); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832; c.add(at(cone(.07 * s, .25 * s, gold()), Math.cos(a) * .3 * s, .12 * s, Math.sin(a) * .3 * s)); } c.position.y = 1.85 * s; g.add(c); g.userData.crown = c; }
  if (o.cap) g.add(at(cone(.45 * s, .6 * s, mat(0x3a2a4a)), 0, 1.9 * s, 0));
  if (o.phones) g.add(at(new THREE.Mesh(new THREE.TorusGeometry(.62 * s, .06 * s, 6, 14, Math.PI), mat(0x222222, 0xff4fd8)), 0, .95 * s, 0));
  if (o.spikes) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; g.add(at(cone(.1 * s, .4 * s, mat(0xff3050, 0x801020)), Math.cos(a) * .35 * s, 1.55 * s, Math.sin(a) * .35 * s)); }
  if (o.helmet) { g.add(at(sph(.5 * s, metal(), 1, .7, 1), 0, 1.55 * s, 0)); g.add(at(cone(.08 * s, .3 * s, mat(0xff3050)), 0, 1.95 * s, 0)); }
  if (o.spear) { const sp = cyl(.03 * s, .03 * s, 2.4 * s, mat(0x6a4a2a), 5); sp.position.set(.85 * s, 1.1 * s, .2 * s); g.add(sp, at(cone(.07 * s, .3 * s, metal()), .85 * s, 2.4 * s, .2 * s)); }
  if (o.hat) { g.add(at(cyl(.7 * s, .7 * s, .05 * s, mat(0xd9a441), 12), 0, 1.55 * s, 0), at(cone(.35 * s, .4 * s, mat(0xd9a441), 12), 0, 1.8 * s, 0)); }
  if (o.basket) g.add(at(sph(.28 * s, mat(0x8a5a3a), 1, .6, 1), -.9 * s, .5 * s, .2 * s));
  if (o.rod) { const r = cyl(.025 * s, .025 * s, 2.6 * s, mat(0x6a4a2a), 5); r.rotation.x = 1.0; r.position.set(.5 * s, 1.2 * s, .9 * s); g.add(r); g.userData.rod = r; }
  if (o.skates) for (const k of [-1, 1]) g.add(at(cyl(.2 * s, .2 * s, .12 * s, mat(0x58ffe0, 0x20a090), 8), k * .3 * s, .06 * s, 0));
  return g;
}
const TINT = [0x8fe040, 0xd8f060, 0x60e0a0, 0xe0e060];
const MK = {
  lagarto_seco() { const g = new THREE.Group(), b = sph(.5, mat(0xb08a4a), .7, .5, 1.8); b.position.y = .3; const t = cone(.2, 1.2, mat(0xa07a3a), 8); t.rotation.x = -Math.PI / 2; t.position.set(0, .25, -1.5); g.add(b, t, at(sph(.3, mat(0xb08a4a)), 0, .35, 1)); eyes(g, .5, 1.1, .08); return g; },
  escaravelho_areia() { const g = new THREE.Group(), d = new THREE.Mesh(new THREE.SphereGeometry(.4, 10, 8, 0, 6.2832, 0, 1.5708), mat(0x3a2a1a)); d.scale.set(1, .8, 1.3); g.add(d, at(sph(.18, mat(0x2a1a0e)), 0, .15, .55)); eyes(g, .22, .65, .05); return g; },
  rato_ferrugem() { const g = new THREE.Group(); g.add(at(sph(.25, mat(0x7a4a2a, 0x200800), 1, .8, 1.6), 0, .25, 0), at(sph(.15, mat(0x7a4a2a)), 0, .27, .45), at(cyl(.1, .1, .05, mat(0x8a8a90), 8), 0, .5, -.05)); const t = cone(.04, .6, mat(0x5a3a2a), 5); t.rotation.x = -Math.PI / 2; g.add(at(t, 0, .2, -.7)); for (const k of [-1, 1]) g.add(at(sph(.07, mat(0x7a4a2a), 1, 1, .3), k * .1, .42, .4)); eyes(g, .32, .55, .03, 0xff3030); return g; },
  aranha_poeira() { const g = new THREE.Group(), m = mat(0x2a2420); g.add(at(sph(.35, m), 0, .5, .2), at(sph(.5, m), 0, .55, -.4)); for (let i = 0; i < 8; i++) { const k = i < 4 ? -1 : 1, l = cyl(.03, .03, 1.1, m, 4); l.rotation.z = k * 1.1; l.position.set(k * .6, .35, .3 - (i % 4) * .25); g.add(l); } eyes(g, .6, .5, .05, 0xff3030); return g; },
  besta_dunas() { const g = new THREE.Group(), m = mat(0xc9b896); g.add(at(sph(1, m, 1, .8, 1.6), 0, 1.5, 0)); const n = cyl(.28, .38, 1.6, m, 8); n.rotation.x = -.6; g.add(at(n, 0, 2.2, 1.5), at(sph(.42, m, 1, .9, 1.3), 0, 2.9, 2.1), at(cone(.08, .5, mat(0xe0d6bc)), -.3, 3.3, 2.0), at(cone(.08, .5, mat(0xe0d6bc)), .3, 3.3, 2.0)); for (const [x, z] of [[-.6, 1], [.6, 1], [-.6, -1], [.6, -1]]) g.add(at(cyl(.15, .2, 1.4, m, 6), x, .7, z)); const t = cone(.1, .9, m, 5); t.rotation.x = -2.2; g.add(at(t, 0, 1.4, -1.8)); eyes(g, 3.0, 2.4, .07); return g; },
  necrofago() { const g = new THREE.Group(); g.add(sph(.5, mat(0x2a2020), 1, .7, 1.3), at(sph(.25, mat(0xaa3030)), 0, .05, .75)); const bk = cone(.08, .3, mat(0xd0b060)); bk.rotation.x = Math.PI / 2; g.add(at(bk, 0, 0, 1.05)); for (const k of [-1, 1]) { const w = new THREE.Group(); w.add(at(sph(1.4, mat(0x1a1414), 1, .08, .5), k * 1.3, 0, 0)); w.position.x = k * .3; g.add(w); g.userData[k < 0 ? 'wl' : 'wr'] = w; } return g; },
  drone_quebrado() { const g = new THREE.Group(); g.add(cyl(.5, .5, .2, mat(0x6a6a72), 10), at(sph(.15, mat(0xff3030, 0xff0000)), 0, -.12, .3)); const r = new THREE.Mesh(new THREE.TorusGeometry(.7, .05, 4, 12), mat(0x3a3a40)); r.rotation.x = Math.PI / 2; r.position.y = .25; g.add(r); g.userData.rotor = r; g.rotation.z = .25; return g; },
  bola_de_feno() { const g = new THREE.Group(); g.add(at(new THREE.Mesh(new THREE.IcosahedronGeometry(.9, 1), new THREE.MeshLambertMaterial({ color: 0x8a6a3a, wireframe: true })), 0, .9, 0)); return g; },
  escorpiao_gigante() {
    const g = new THREE.Group(), m = mat(0x4a4a52); g.add(at(sph(1.1, m, 1, .6, 1.5), 0, .9, 0), at(sph(.55, m), 0, .9, 1.6)); eyes(g, 1.15, 1.95, .09, 0xff3030);
    for (const k of [-1, 1]) { g.add(at(sph(.5, mat(0x5a5a64), .6, .5, 1.3), k * 1.3, .8, 2.1)); for (let i = 0; i < 3; i++) { const l = cyl(.08, .06, 1.4, m, 5); l.rotation.z = k * 1.0; l.position.set(k * 1.2, .45, .6 - i * .7); g.add(l); } }
    const tail = new THREE.Group(); tail.position.set(0, 1, -1.6); for (let i = 0; i < 4; i++) tail.add(at(sph(.38 - i * .05, m), 0, .4 * i, -.12 * i)); const st = cone(.12, .5, mat(0xff3050, 0x801020)); st.position.set(0, 1.75, -.35); st.rotation.x = Math.PI; tail.add(st); g.add(tail); g.userData.tail = tail; return g;
  },
  guardiao_sucata() { const g = new THREE.Group(), m = mat(0x7a6a5a), d = mat(0x4a3a2a); g.add(at(cyl(.9, 1.1, 1.8, m, 8), 0, 2.2, 0), at(sph(.55, m), 0, 3.5, 0)); const eye = at(sph(.28, new THREE.MeshLambertMaterial({ color: 0xffe14d, emissive: 0xffc000 }), 1.5, .5, .5), 0, 3.55, .45); g.add(eye); g.userData.eye = eye; g.add(at(cone(.1, .8, d, 5), .3, 4.1, 0));
    for (const k of [-1, 1]) { g.add(at(cyl(.22, .26, 1.8, d, 6), k * .6, .9, 0), at(sph(.45, d), k * 1.15, 2.9, 0), at(cyl(.2, .22, 1.6, m, 6), k * 1.25, 2.0, .2), at(cone(.2, .5, d, 4), k * 1.25, 1.1, .4)); } return g; },
  geleca_corrompida() { return blob(0x6a2a8a, { em: 0x401060, s: 1.1, eye: 0xff3030, spikes: true, op: .9 }); },
  geleca_cidada(i) { return blob(TINT[i % 4]); }, geleca_anciao() { return blob(0x6aa040, { em: 0x1f4010, s: 1.3, op: .98, cap: true }); },
  geleca_crianca(i) { return blob(TINT[(i + 1) % 4], { s: .6 }); }, geleca_guarda() { return blob(0x9ad850, { s: 1.1, helmet: true, spear: true }); },
  geleca_mercadora(i) { return blob(TINT[(i + 2) % 4], { hat: true, basket: true }); }, geleca_pescadora() { return blob(0x60e0c0, { hat: true, rod: true }); }, geleca_patinadora(i) { return blob(TINT[(i + 3) % 4], { s: .9, skates: true }); },
  dj_geleca() { return blob(0xffd060, { em: 0x806010, phones: true }); }, rainha_geleca() { return blob(0xb0ff70, { s: 1.4, crown: true, em: 0x3faf20 }); },
  slime_saltitante() { const g = new THREE.Group(); g.add(at(sph(.7, mat(0x8fe040, 0x2f8f1f, { transparent: true, opacity: .85 }), 1, .85, 1), 0, .6, 0)); eyes(g, .8, .55, .13); return g; },
  sapo_luminoso() { const g = new THREE.Group(); g.add(at(sph(.5, mat(0x30e0d0, 0x1bbfb0), 1.2, .7, 1), 0, .4, 0)); eyes(g, .75, .35, .12); return g; },
  bolha_flutuante() { const g = new THREE.Group(); g.add(sph(.9, mat(0xb8ffd0, 0x30c070, { transparent: true, opacity: .45 })), sph(.3, mat(0xffffff, 0x80ffb0))); return g; },
  vagalume_lodo() { const g = new THREE.Group(); for (let i = 0; i < 6; i++) g.add(sph(.12, mat(0xeaff80, 0xc8ff40))); return g; },
  peixe_gelatina() { const g = new THREE.Group(); g.add(sph(.4, mat(0x7affc0, 0x30c080, { transparent: true, opacity: .75 }), 1.6, .8, .8)); const t = cone(.25, .5, mat(0x7affc0, 0x30c080, { transparent: true, opacity: .75 })); t.rotation.z = -Math.PI / 2; g.add(at(t, -.8, 0, 0), at(cone(.15, .35, mat(0x50e0a0)), 0, .4, 0)); eyes(g, .1, .1, .06); g.rotation.order = 'YXZ'; return g; },
  lesma_gigante() { const g = new THREE.Group(); g.add(at(sph(.9, mat(0xc8e060, 0x506020), 1, .7, 2.2), 0, .6, 0), at(sph(.7, mat(0x58c8a0, 0x20604a)), 0, 1.2, -.4)); for (const k of [-1, 1]) { g.add(at(cyl(.05, .05, .8, mat(0xc8e060), 5), k * .3, 1.2, 1.6), at(sph(.12, mat(0xffffff)), k * .3, 1.65, 1.6)); } return g; },
  morcego_cristal() { const g = new THREE.Group(); g.add(sph(.25, mat(0x3a2a5a, 0x1a0a3a), 1, 1, 1.3), at(cone(.08, .25, mat(0x3a2a5a)), -.12, .25, .1), at(cone(.08, .25, mat(0x3a2a5a)), .12, .25, .1)); for (const k of [-1, 1]) { const w = new THREE.Group(); w.add(at(sph(.9, mat(0x9affff, 0x2090c0, { transparent: true, opacity: .8 }), 1, .06, .5), k * .9, 0, 0)); g.add(w); g.userData[k < 0 ? 'wl' : 'wr'] = w; } return g; },
  caranguejo_cristalino() { const g = new THREE.Group(), m = mat(0x58e0ff, 0x2090c0, { transparent: true, opacity: .85 }); g.add(at(sph(.45, m, 1.3, .6, 1), 0, .35, 0)); for (const k of [-1, 1]) { g.add(at(sph(.2, m), k * .7, .4, .5)); for (let i = 0; i < 3; i++) { const l = cyl(.03, .03, .5, m, 4); l.rotation.z = k * 1.0; l.position.set(k * .5, .15, .2 - i * .25); g.add(l); } } eyes(g, .6, .35, .06); return g; },
  tentaculo_lodo() { const g = new THREE.Group(); for (let i = 0; i < 9; i++) g.add(at(sph(1.5 - i * .12, mat(0x7bd830, 0x2f8f1f, { transparent: true, opacity: .9 })), Math.sin(i * .5) * .5, i * 1.1 + .8, 0)); g.add(at(cone(.4, 1.4, mat(0xff3050, 0x801020)), .2, 11, 0)); return g; },
  glitch_404() { const g = new THREE.Group(), cs = [0xff2bd6, 0x2bffe8, 0xffe92b, 0xffffff]; for (let i = 0; i < 7; i++) { const o = new THREE.Mesh(new THREE.OctahedronGeometry(.4 + (i % 3) * .1), mat(cs[i % 4], cs[(i + 1) % 4])); o.position.set((i % 3 - 1) * .5, .5 + i * .35, 0); g.add(o); } return g; },
  nomade() { const g = new THREE.Group(); g.add(at(new THREE.Mesh(new THREE.CapsuleGeometry(.4, .9, 4, 8), mat(0x8a5a3a)), 0, .9, 0), at(sph(.34, mat(0x6a4a30)), 0, 1.85, 0), at(cyl(.04, .04, 2.2, mat(0x4a3220), 5), .6, 1.1, .2)); return g; },
  verme_areia() { const g = new THREE.Group(); for (let i = 0; i < 8; i++) g.add(at(sph(1.7 - i * .12, mat(i % 2 ? 0x7a5a3a : 0x8a6a44)), 0, i * 1.15 + .8, 0)); const r = new THREE.Mesh(new THREE.TorusGeometry(1.1, .25, 6, 14), mat(0xc03030, 0x601010)); r.rotation.x = Math.PI / 2; r.position.y = 9.6; g.add(r); return g; },
  coiote_mutante() { const g = new THREE.Group(), m = mat(0x8a6a4a); g.add(at(sph(.5, m, .7, .7, 1.6), 0, .8, 0), at(sph(.28, m, .9, .9, 1.2), 0, 1.0, 1), at(cone(.12, .35, m, 4), -.12, 1.35, .9), at(cone(.12, .35, m, 4), .12, 1.35, .9)); for (const [x, z] of [[-.2, .6], [.2, .6], [-.2, -.6], [.2, -.6]]) g.add(at(cyl(.07, .06, .8, m, 5), x, .4, z)); const t = cone(.12, .8, m, 5); t.rotation.x = -2; g.add(at(t, 0, .9, -1.1)); eyes(g, 1.1, 1.3, .05, 0xffb000); return g; },
  cobra_de_areia() { const g = new THREE.Group(), m = mat(0xb89a5a); for (let i = 0; i < 8; i++) g.add(at(sph(.3 - i * .02, mat(i % 2 ? 0x8a7a40 : 0xb89a5a)), Math.sin(i * .9) * .4, .3, -i * .45 + 1.2)); g.add(at(sph(.28, m, 1, .8, 1.4), 0, .45, 1.45)); eyes(g, .55, 1.6, .05, 0xff3030); return g; },
  tartaruga_blindada() { const g = new THREE.Group(); g.add(at(new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8, 0, 6.2832, 0, 1.5708), mat(0x6a7a4a)), 0, .35, 0), at(sph(.3, mat(0x9aaa6a)), 0, .45, 1.15)); for (const [x, z] of [[-.6, .6], [.6, .6], [-.6, -.6], [.6, -.6]]) g.add(at(sph(.22, mat(0x9aaa6a)), x, .2, z)); eyes(g, .55, 1.3, .05); return g; },
  axolote_lodo() { const g = new THREE.Group(), m = mat(0xffa0d0, 0xa04a80, { transparent: true, opacity: .85 }); g.add(at(sph(.4, m, .8, .6, 1.8), 0, .3, 0), at(sph(.3, m), 0, .35, .9)); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) g.add(at(cone(.05, .4, mat(0xff6aa0), 4), k * .3, .5 + i * .1, 1.0 + i * .08)); eyes(g, .5, 1.05, .05); return g; },
  cervo_cogumelo() { const g = new THREE.Group(), m = mat(0xe0d8c0); g.add(at(sph(.7, m, .8, .8, 1.5), 0, 1.2, 0), at(cyl(.15, .2, 1.1, m, 6), 0, 1.9, .9), at(sph(.3, m, 1, .9, 1.3), 0, 2.45, 1.3)); for (const k of [-1, 1]) { g.add(at(cyl(.04, .05, .9, mat(0x8a6a4a), 4), k * .25, 3.0, 1.2), at(sph(.28, mat(0xff8ad8, 0xa04a80), 1, .5, 1), k * .35, 3.5, 1.2)); } for (const [x, z] of [[-.3, .8], [.3, .8], [-.3, -.8], [.3, -.8]]) g.add(at(cyl(.08, .1, 1.1, m, 5), x, .55, z)); eyes(g, 2.55, 1.6, .05); return g; },
  enguia_luminosa() { const g = new THREE.Group(); for (let i = 0; i < 9; i++) g.add(at(sph(.35 - i * .02, mat(0x58ffe0, 0x20a0b0, { transparent: true, opacity: .85 })), 0, 0, -i * .5 + 2)); eyes(g, .15, 2.15, .06, 0xffffff); return g; },
  comida() { const g = new THREE.Group(); g.add(sph(.3, mat(0xffc040, 0xffa020))); return g; },
};
const SP = {
  lagarto_seco: { k: 'critter', sp: 2, flee: 7, act: 'dia', heat: 1 }, escaravelho_areia: { k: 'critter', sp: 1.4, flee: 5, heat: 1 }, rato_ferrugem: { k: 'critter', sp: 3, flee: 9, act: 'noite' }, aranha_poeira: { k: 'critter', sp: 2.4, flee: 6, act: 'noite' },
  besta_dunas: { k: 'herd' }, necrofago: { k: 'flyer', act: 'dia' }, drone_quebrado: { k: 'flyer', erratic: 1 }, bola_de_feno: { k: 'roll' }, nomade: { k: 'still' }, verme_areia: { k: 'worm', hp: 40, drop: 'sucata', dmg: 25 },
  escorpiao_gigante: { k: 'monster', hp: 70, sp: 2, chase: 6, aggro: 16, dmg: 12, reach: 2.8, drop: 'sucata', heat: 1, noct: 1, prey: ['lagarto_seco', 'escaravelho_areia', 'rato_ferrugem'] }, guardiao_sucata: { k: 'monster', neutral: 1, hp: 160, sp: 1.6, chase: 3.6, aggro: 22, dmg: 22, reach: 3.4, drop: 'sucata', noct: 1 },
  slime_saltitante: { k: 'critter', sp: 2, flee: 7, hop: 1 }, sapo_luminoso: { k: 'critter', sp: 1.8, flee: 6, hop: 1 }, bolha_flutuante: { k: 'critter', sp: .8, flee: 0, float: true }, lesma_gigante: { k: 'critter', sp: .5, flee: 3, trail: 1 }, caranguejo_cristalino: { k: 'critter', sp: 1.6, flee: 0, curl: 6 },
  vagalume_lodo: { k: 'swarm' }, peixe_gelatina: { k: 'swim' }, morcego_cristal: { k: 'flyer', bat: 1 }, geleca_corrompida: { k: 'monster', hp: 35, sp: 2.4, chase: 5, aggro: 45, dmg: 8, reach: 2.2, drop: 'esfera' }, tentaculo_lodo: { k: 'worm', hp: 45, drop: 'esfera', dmg: 18 },
  coiote_mutante: { k: 'monster', neutral: 1, hp: 40, sp: 2.4, chase: 6.5, aggro: 14, dmg: 9, reach: 2, drop: 'sucata', noct: 1, prey: ['lagarto_seco', 'rato_ferrugem', 'escaravelho_areia'], heat: 1 }, cobra_de_areia: { k: 'monster', hp: 20, sp: 1.5, chase: 7.5, aggro: 7, dmg: 11, reach: 1.8, drop: 'sucata', ambush: 1, prey: ['rato_ferrugem', 'escaravelho_areia'] },
  tartaruga_blindada: { k: 'critter', sp: .6, flee: 0, curl: 7 }, axolote_lodo: { k: 'critter', sp: 1, flee: 5, hop: 0 }, cervo_cogumelo: { k: 'herd' }, enguia_luminosa: { k: 'swim', big: 1 },
  geleca_cidada: { k: 'npc', role: 'cidada' }, geleca_anciao: { k: 'npc', role: 'anciao', slow: 1 }, geleca_crianca: { k: 'npc', role: 'crianca' }, geleca_guarda: { k: 'npc', role: 'guarda' }, geleca_mercadora: { k: 'npc', role: 'mercadora' }, geleca_pescadora: { k: 'npc', role: 'pescadora' }, geleca_patinadora: { k: 'npc', role: 'patinadora' }, rainha_geleca: { k: 'npc', role: 'rainha', slow: 1 },
  dj_geleca: { k: 'still' }, glitch_404: { k: 'glitch' },
};
const LABEL = { fenda_deserto: 'Espiar a fenda', cupula_geleca: 'Tocar a cúpula', fonte_bioluminescente: 'Beber da fonte', duelo_danca: 'Desafiar para um duelo de dança', hangar_alerta: 'Acionar o alerta dos tanques', nucleo_energetico: 'Tocar o núcleo energético', sinal_radio: 'Ouvir o rádio', monolito: 'Tocar o monólito', placa_404: 'Ler a placa', sala_404: 'Entrar na Sala 404', sino: 'Tocar o sino', quadro: 'Ver o quadro de missões', audiencia: 'Pedir audiência' };
const nm = s => s.replace(/_/g, ' ');
const STATIC = new Set(['dormir', 'abrigo', 'guarda', 'pesca', 'mercado', 'arena', 'trono', 'guarda_alerta', 'plateia', 'banquete', 'escola', 'templo']), PREYED = new Set(Object.values(SP).flatMap(x => x.prey || []));
export function createLife({ scene, playerRef, config, weather, groundAt, bus }) {
  const root = { superficie: new THREE.Group(), subterraneo: new THREE.Group() }; scene.add(root.superficie, root.subterraneo);
  const ents = { superficie: [], subterraneo: [] }, items = { superficie: [], subterraneo: [] }, foods = { superficie: [], subterraneo: [] }, drops = [], carcass = [], respawn = [], flags = { alerta: false, festaForce: false, procissao: false, cerimonia: false, banquete: false, treino: false }, cache = {}, rng = { near: 110, hide: 220 };
  let layer = 'superficie', anchors = {}, time = 0, atkCd = 0, lastHit = -99, camp = null, dripT = 2, lastFlash = -9;
  playerRef.maxHp = config.player.maxHp; playerRef.hp = playerRef.hp ?? playerRef.maxHp; playerRef.inv = playerRef.inv || { esfera: 0, sucata: 0, ovo: 0 };
  const life = { state: { prompt: '', message: '', messageT: 0, near: null, nearCreature: null, threat: 1e9, crowd: 0 }, flags, onEvent: null }, say = (m, t = 4) => { life.state.message = m; life.state.messageT = t; };
  const emit = (t, d) => { bus && bus.emit(t, d); life.onEvent && life.onEvent(t, d && d.id !== undefined ? d.id : d); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), W = () => weather.state, give = (ty, n = 1) => { playerRef.inv[ty] = (playerRef.inv[ty] || 0) + n; };
  life.say = say; life.emit = emit; life.entities = l => ents[l];
  life.partyOn = () => flags.festaForce || W().hour >= 18 || W().fx.resonance || W().overload > .3;
  const dgeo = new THREE.SphereGeometry(.12, 6, 5), NB = 360, bp = new Float32Array(NB * 3), bc = new Float32Array(NB * 3), bv = new Float32Array(NB * 3), bt = new Float32Array(NB), bcol = new Float32Array(NB * 3), bgeom = new THREE.BufferGeometry(), tmpC = new THREE.Color(); let bi = 0;
  bgeom.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bgeom.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  const bpts = new THREE.Points(bgeom, new THREE.PointsMaterial({ size: .55, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); bpts.frustumCulled = false; scene.add(bpts);
  function burst(pos, col, n = 14) { tmpC.setHex(col); for (let i = 0; i < n; i++) { const k = bi++ % NB, o = k * 3; bp[o] = pos.x; bp[o + 1] = pos.y + 1; bp[o + 2] = pos.z; bv[o] = (Math.random() - .5) * 4; bv[o + 1] = 3 + Math.random() * 3; bv[o + 2] = (Math.random() - .5) * 4; bt[k] = 2; bcol[o] = tmpC.r; bcol[o + 1] = tmpC.g; bcol[o + 2] = tmpC.b; } }
  function stepBursts(dt) { for (let k = 0; k < NB; k++) { const o = k * 3; if (bt[k] <= 0) { if (bc[o] || bc[o + 1] || bc[o + 2]) bc[o] = bc[o + 1] = bc[o + 2] = 0; continue; } bt[k] -= dt; bp[o] += bv[o] * dt; bp[o + 1] += bv[o + 1] * dt; bp[o + 2] += bv[o + 2] * dt; bv[o + 1] -= 2 * dt; const f = Math.max(0, bt[k] / 2); bc[o] = bcol[o] * f; bc[o + 1] = bcol[o + 1] * f; bc[o + 2] = bcol[o + 2] * f; } bgeom.attributes.position.needsUpdate = true; bgeom.attributes.color.needsUpdate = true; }
  life.burst = burst;
  life.hurtPlayer = (d, name, quiet) => { playerRef.hp = Math.max(0, playerRef.hp - d); lastHit = time; if (!quiet) { say(`${nm(name)} te atingiu! (-${Math.round(d)})`, 2.5); weather.state.shake = Math.max(weather.state.shake, .5); emit('dano', { pos: playerRef.position }); } };
  const pts = pre => { const k = layer + pre; if (!cache[k]) cache[k] = Object.values(anchors[layer] || {}).filter(o => o.name.startsWith('ancora_ponto_' + pre + '_')); return cache[k]; };
  const pick = (pre, near, r = 1e9) => { const a = pts(pre).filter(o => !near || Math.hypot(o.position.x - near.x, o.position.z - near.z) < r); return a.length ? a[Math.floor(Math.random() * a.length)] : null; };
  function add(l, sp, pos, o = {}) {
    const d = SP[sp] || SP.slime_saltitante, g = (MK[sp] || MK.slime_saltitante)(o.idx || 0); g.position.copy(pos); root[l].add(g);
    const c = { g, sp, d, l, home: (o.home || pos).clone(), st: 'idle', t: Math.random() * 3, tgt: null, gt: 0, gy: pos.y, hop: 0, atk: 0, hp: d.hp || 0, ttl: o.ttl, vel: o.vel, walk: o.walk, dying: 0, ph: Math.random() * 6, pulse: 0, float: d.float, idx: o.idx || 0, angry: 0, ang: 0, pi: 0 };
    if (d.k === 'swim') { let b = null, bd = 1e9; for (const n in anchors[l]) if (n.startsWith('ancora_agua_')) { const a = anchors[l][n], dd = Math.hypot(a.position.x - pos.x, a.position.z - pos.z); if (dd < bd) { bd = dd; b = a; } } c.lag = b; }
    if (o.scale) g.scale.setScalar(o.scale); if (sp === 'glitch_404') g.visible = false; c.preyed = PREYED.has(sp); c.perm = !o.ttl && !o.vel; if (d.ambush) { c.burrow = true; g.visible = false; }
    ents[l].push(c); return c;
  }
  function spawnCarcass(pos) { const g = new THREE.Group(); g.add(at(sph(.25, mat(0xe3d9c0)), 0, .2, 0), at(cone(.08, .9, mat(0xe3d9c0), 4), .3, .1, 0), at(cone(.08, .9, mat(0xe3d9c0), 4), -.3, .1, .2)); g.rotation.z = 1.4; g.position.copy(pos); root[layer].add(g); carcass.push({ m: g, pos: pos.clone(), l: layer, t: 70 }); }
  life.scare = (pos, r, t = 3) => { for (const c of ents[layer]) { const k = c.d.k; if ((k === 'critter' || k === 'herd') && Math.hypot(c.g.position.x - pos.x, c.g.position.z - pos.z) < r) { c.scare = t; c.sf = V(pos.x, 0, pos.z); } } };
  life.setRange = (near, hide) => { rng.near = near; rng.hide = hide; };
  life.spawn = (sp, pos, o) => add(layer, sp, pos, o); life.spawnTemp = life.spawn; life.find = sp => ents[layer].find(c => c.sp === sp);
  life.spawnWorm = (pos, variant = 'verme') => {
    const tent = variant === 'tentaculo', l = tent ? 'subterraneo' : 'superficie', c = add(l, tent ? 'tentaculo_lodo' : 'verme_areia', pos), ring = new THREE.Mesh(new THREE.RingGeometry(.5, 1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: tent ? 0x6aff30 : 0x5a3a20, transparent: true, opacity: .6, side: THREE.DoubleSide }));
    ring.position.set(pos.x, pos.y + .3, pos.z); ring.scale.setScalar(tent ? 4 : 5.5); root[l].add(ring); Object.assign(c, { ring, wph: 'warn', wt: tent ? 1.6 : 2.4, target: pos.clone(), gy: pos.y, loop: tent ? 3 : 0, rr: tent ? 4 : 5.5 }); c.g.position.y = pos.y - 14; if (tent) c.g.scale.setScalar(.9); return c;
  };
  life.spawnCamp = pos => {
    if (camp) return; const g = new THREE.Group(); g.position.copy(pos);
    [[-4, 0, 0xa0522d], [4, 2, 0x6a8a3a], [0, -5, 0xd9a441]].forEach(t => g.add(at(cone(2.2, 2.6, mat(t[2])), t[0], 1.3, t[1]))); const fire = at(sph(.6, mat(0xff8a20, 0xff6a10)), 0, .5, 2); g.add(fire); g.userData.fire = fire;
    for (const x of [-6, 6]) g.add(at(cyl(.08, .08, 3, mat(0x3a2a1a), 5), x, 1.5, 4), at(sph(.3, mat(0xffd070, 0xffb030)), x, 3.1, 4));
    root.superficie.add(g); camp = { g, nomads: [add('superficie', 'nomade', pos.clone().add(V(1.5, 0, 3)), { home: pos }), add('superficie', 'nomade', pos.clone().add(V(-1.5, 0, 3.5)), { home: pos })] };
  };
  life.removeCamp = () => { if (!camp) return; root.superficie.remove(camp.g); camp.nomads.forEach(n => { const i = ents.superficie.indexOf(n); if (i >= 0) { root.superficie.remove(n.g); ents.superficie.splice(i, 1); } }); camp = null; };
  function makeItem(l, ty, pos, o = {}) {
    const g = new THREE.Group(); if (ty === 'esfera') g.add(sph(.4, mat(0xb8ff5a, 0x70d030, { transparent: true, opacity: .9 }), 1, 1.3, 1)); else if (ty === 'ovo') g.add(sph(.55, mat(0xffd54a, 0xc08a10), 1, 1.35, 1)); else if (ty === 'reliquia') g.add(at(cyl(.3, .3, .08, mat(0x58ffe0, 0x20a0a0), 8), 0, 0, 0), at(sph(.12, mat(0xffffff, 0xaaffff)), 0, .2, 0)); else { const c = cyl(.4, .4, .15, mat(0x8a8a90), 8); c.rotation.x = 1.2; g.add(c); }
    g.position.copy(pos); root[l].add(g); const it = { m: g, ty, pos: pos.clone(), taken: false, rt: 0, l, perm: !o.ttl, ttl: o.ttl, n: o.n }; items[l].push(it); return it;
  }
  life.dropItem = (ty, pos, ttl = 60) => makeItem(layer, ty, pos, { ttl });
  life.init = A => {
    anchors = A; let n = 0;
    for (const l in A) for (const nmA in A[l]) {
      const a = A[l][nmA];
      if (nmA.startsWith('ancora_fauna_')) { const sp = nmA.replace('ancora_fauna_', '').replace(/_\d+$/, ''); if (sp === 'comida') { const g = MK.comida(); g.position.copy(a.position); g.userData.y = a.position.y; root[l].add(g); foods[l].push(g); } else add(l, sp, a.position, { idx: n++ }); }
      else if (nmA.startsWith('ancora_coleta_')) { const mm = nmA.match(/ancora_coleta_(.+)_(\d+)$/); makeItem(l, mm[1], a.position, { n: +mm[2] }); }
    }
    life.setLayer(layer);
  };
  life.setLayer = l => { layer = l; root.superficie.visible = l === 'superficie'; root.subterraneo.visible = l === 'subterraneo'; };
  function hurt(c, dmg, byP = true) {
    c.hp -= dmg; c.pulse = .3; c.angry = 20; const P = playerRef.position, p = c.g.position, dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz) || 1; if (c.d.k !== 'worm') { p.x += dx / d * .8; p.z += dz / d * .8; }
    burst(p.clone().add(V(0, 1, 0)), 0xff6040, 6);
    if (c.hp <= 0 && c.dying <= 0) { c.dying = .5; const dr = c.d.drop; if (byP) { if (dr) { give(dr); say(`${nm(c.sp)} derrotado! +1 ${dr}`, 3); } else say(`${nm(c.sp)} derrotado!`, 3); } emit('abate', { id: c.sp, pos: p, by: byP ? 'player' : 'npc' }); }
  }
  life.hurt = hurt;
  life.attack = () => {
    if (atkCd > 0) return 0; atkCd = .45; const P = playerRef.position; let n = 0; burst(P.clone(), 0xffffff, 5);
    for (const c of ents[layer]) { if (c.dying > 0 || !(c.d.hp > 0)) continue; if (c.d.k === 'worm' && (c.wph === 'warn' || c.wph === 'down')) continue; if (Math.hypot(c.g.position.x - P.x, c.g.position.z - P.z) < (c.d.k === 'worm' ? 5.5 : 4)) { hurt(c, 25); n++; } }
    return n;
  };
  life.talk = c => {
    const inv = playerRef.inv; emit('falar', { pos: c.g.position });
    if (c.sp === 'nomade') { if (inv.sucata >= 3) { inv.sucata -= 3; playerRef.hp = Math.min(playerRef.maxHp, playerRef.hp + 35); say('Nômade: troca justa! Você recuperou 35 de vida.'); } else say('Nômade: traga 3 sucatas e eu cuido de você.'); return life.state.message; }
    if (c.sp === 'rainha_geleca' && inv.esfera >= 5) { inv.esfera -= 5; playerRef.hp = playerRef.maxHp; weather.flash(); burst(c.g.position, 0xffd54a, 20); say('A rainha aceita 5 esferas e abençoa você: vida restaurada!', 5); return life.state.message; }
    if (c.sp === 'glitch_404') { weather.flash(); emit('glitch', { pos: c.g.position }); }
    if (c.sp === 'geleca_mercadora' && inv.esfera >= 2 && Math.random() < .7) { inv.esfera -= 2; playerRef.hp = Math.min(playerRef.maxHp, playerRef.hp + 15); emit('troca', {}); say('Mercadora: dois sonhos por um sorriso! (+15 vida)', 5); return life.state.message; }
    const L = TALK[c.sp]; if (L) { say(L[Math.floor(Math.random() * L.length)], 5); return life.state.message; }
    emit('observar', { id: c.sp }); c.hop = 1.5; emit('pulo', { pos: c.g.position }); say('A criatura se assusta e dá um pulinho.', 3); return life.state.message;
  };
  function nearestCasa(p) { let b = null, bd = 1e9; for (const n in anchors[layer]) if (n.startsWith('ancora_casa_')) { const a = anchors[layer][n], d = Math.hypot(a.position.x - p.x, a.position.z - p.z); if (d < bd) { bd = d; b = a; } } return b; }
  function wormStep(c, dt) {
    const P = playerRef.position, g = c.g, base = c.gy, tent = c.sp === 'tentaculo_lodo'; c.wt -= dt;
    if (c.wph === 'warn') { g.position.set(c.target.x, base - 14, c.target.z); c.ring.scale.setScalar(c.rr + Math.sin(time * 14) * .4); if (c.wt <= 0) { c.wph = 'up'; c.wt = .5; c.ring.visible = false; burst(c.target, tent ? 0x7bd830 : 0xc9a064, 16); emit('worm', { pos: c.target, id: c.sp }); if (Math.hypot(P.x - c.target.x, P.z - c.target.z) < c.rr && Math.abs(P.y - base) < 4) life.hurtPlayer(c.d.dmg, c.sp); } }
    else if (c.wph === 'up') { const k = 1 - Math.max(0, c.wt) / .5; g.position.y = base - 14 + 14 * k * (2 - k); if (c.wt <= 0) { c.wph = 'stay'; c.wt = tent ? 1.4 : 3; } }
    else if (c.wph === 'stay') { g.position.y = base + Math.sin(time * 5) * .3; g.rotation.y += dt * .8; if (c.wt <= 0) { c.wph = 'down'; c.wt = .7; } }
    else { g.position.y -= dt * 18; if (c.wt <= 0) { if (c.loop > 0 && !c.ttlOut) { c.loop--; const a = Math.random() * 6.28; c.target = V(P.x + Math.cos(a) * 10, base, P.z + Math.sin(a) * 10); c.ring.position.set(c.target.x, base + .3, c.target.z); c.ring.visible = true; c.wph = 'warn'; c.wt = 1.4; } else return 'remove'; } }
  }
  const heatHidden = c => c.d.heat && W().fx.hide && W().hour > 9 && W().hour < 17;
  function isActive(c) { const h = W().hour, a = c.d.act; if (heatHidden(c)) return false; if (c.d.k === 'critter' && layer === 'superficie' && W().fx.storm > .5 && !c.d.curl) return false; if (a === 'dia') return h >= 6 && h < 19; if (a === 'noite') return h >= 17.5 || h < 6.5; return true; }
  function modeFor(c, h) {
    const r = c.d.role, f = flags, w = W();
    if (f.alerta || w.fx.dark) return r === 'guarda' ? 'guarda_alerta' : r === 'rainha' ? 'trono' : 'abrigo';
    if (f.procissao) return r === 'rainha' || r === 'guarda' ? 'procissao' : r === 'patinadora' ? 'patina' : 'plateia';
    if (f.cerimonia) return r === 'guarda' ? 'guarda' : 'plateia';
    if (f.banquete) return r === 'guarda' ? 'guarda' : r === 'rainha' ? 'trono' : r === 'patinadora' ? 'patina' : 'banquete';
    if (f.treino && r === 'guarda') return 'treino';
    const party = life.partyOn();
    switch (r) {
      case 'rainha': return 'trono';
      case 'guarda': return h >= 22 || h < 6 ? 'ronda' : 'guarda';
      case 'patinadora': return h < 5 ? 'dormir' : 'patina';
      case 'crianca': return h < 7 || h >= 19 ? (party && h < 21 ? 'festa' : 'dormir') : h < 8 ? 'passeio' : h < 12 ? 'escola' : h < 17 ? 'brincar' : 'passeio';
      case 'mercadora': return h < 7 ? 'dormir' : h < 18 ? 'mercado' : party ? 'festa' : 'passeio';
      case 'pescadora': return h < 5 ? 'dormir' : h < 11 ? 'pesca' : h < 14 ? 'mercado' : h < 18 ? 'passeio' : party ? 'festa' : 'passeio';
      case 'anciao': return h < 6 ? 'dormir' : h < 12 ? 'passeio' : h < 15 ? 'templo' : h < 17 ? 'arena' : party ? 'festa' : 'passeio';
      default: return party && h >= 18 ? 'festa' : h < 6 ? 'dormir' : h < 12 ? 'trabalho' : h < 15 ? 'mercado' : h < 17 ? 'arena' : h < 18 ? 'passeio' : 'festa';
    }
  }
  function step(c, dt) {
    const P = playerRef.position, p = c.g.position, d = c.d, w = W(), fx = w.fx; c.t -= dt; c.atk = Math.max(0, c.atk - dt); c.hop = Math.max(0, c.hop - dt * 4); c.pulse = Math.max(0, c.pulse - dt); c.angry = Math.max(0, c.angry - dt);
    if (c.ttl !== undefined) { c.ttl -= dt; if (c.ttl <= 0) return 'remove'; }
    if (c.dying > 0) { c.dying -= dt; c.g.scale.multiplyScalar(Math.max(.01, 1 - dt * 4)); return c.dying <= 0 ? 'remove' : undefined; }
    if (c.vel) { p.addScaledVector(c.vel, dt); if (c.d.bat) { const u = c.g.userData, f = Math.sin(time * 14 + c.ph) * .6; if (u.wl) { u.wl.rotation.z = f; u.wr.rotation.z = -f; } c.g.rotation.y = Math.atan2(c.vel.x, c.vel.z); } if (c.walk) { c.gt -= dt; if (c.gt <= 0) { c.gt = .3; const y = groundAt(layer, p.x, c.gy + 1, p.z); if (y !== null) c.gy = y; } p.y = c.gy; c.g.rotation.y = Math.atan2(c.vel.x, c.vel.z); } else p.y += Math.sin(time * 2 + c.ph) * .01; return; }
    if (d.k === 'worm') return wormStep(c, dt);
    const dx0 = P.x - p.x, dz0 = P.z - p.z, dist = Math.hypot(dx0, dz0) || .001; let mx = 0, mz = 0, sp = 0;
    const go = (x, z, s) => { const tx = x - p.x, tz = z - p.z, td = Math.hypot(tx, tz); if (td < 1) return true; mx = tx / td; mz = tz / td; sp = s; return false; };
    const rnd = (r = 20) => V((Math.random() - .5) * r, 0, (Math.random() - .5) * r);
    const poof = () => burst(p.clone(), 0xc9a064, 5);
    if (d.k === 'glitch') {
      const hr = w.hour, on = c.force > 0 || (hr >= 4 && hr < 4.35 && layer === 'subterraneo'); c.force = Math.max(0, (c.force || 0) - dt);
      c.g.visible = on && Math.random() < .85; if (on) { c.gt -= dt; if (c.gt <= 0) { c.gt = .5 + Math.random() * .5; p.set(c.home.x + (Math.random() - .5) * 14, c.gy, c.home.z + (Math.random() - .5) * 14); emit('glitch', { pos: p }); } c.g.rotation.y += dt * 8; c.g.scale.set(1 + Math.random() * .4, .6 + Math.random() * .9, 1 + Math.random() * .4); } return;
    }
    if (!c.visInit) { c.visInit = 1; c.g.visible = true; }
    if (d.act || d.heat) { // rotina diurna/noturna: enterra quando inativo
      const act = isActive(c);
      if (!act && !c.burrow) { if (go(c.home.x, c.home.z, 3) || dist < 4) { c.burrow = true; c.g.visible = false; poof(); } }
      else if (act && c.burrow) { c.burrow = false; c.g.visible = true; poof(); }
      if (c.burrow) return;
    }
    if (d.k === 'flyer') {
      c.ph += dt * (d.bat ? .6 : d.erratic ? 1.4 : .35);
      if (d.bat) { const R = 25 + (c.idx % 3) * 6; p.set(c.home.x + Math.cos(c.ph) * R, c.home.y + Math.sin(c.ph * 2.3) * 4, c.home.z + Math.sin(c.ph * 1.1) * R); c.g.rotation.y = -c.ph; }
      else if (d.erratic) { p.set(c.home.x + Math.sin(c.ph * 1.3) * 7 + Math.sin(time * 9) * .3, c.home.y + Math.sin(c.ph * 2) * 1.5, c.home.z + Math.cos(c.ph * .9) * 7); c.g.rotation.y = c.ph; c.t <= 0 && (c.t = 2 + Math.random() * 3, burst(p.clone(), 0xffa030, 3), emit('fagulha', { pos: p })); const r = c.g.userData.rotor; if (r) r.rotation.z += dt * 30; }
      else { let cx = c.home.x, cz = c.home.z, ch = c.home.y, R = 30; for (const k of carcass) if (k.l === layer && Math.hypot(k.pos.x - p.x, k.pos.z - p.z) < 90) { cx = k.pos.x; cz = k.pos.z; ch = k.pos.y + 9; R = 9; break; } const oc = c.oc || (c.oc = { x: cx, z: cz, h: ch, R }), kk = Math.min(1, dt * .6); oc.x += (cx - oc.x) * kk; oc.z += (cz - oc.z) * kk; oc.h += (ch - oc.h) * kk; oc.R += (R - oc.R) * kk; p.set(oc.x + Math.cos(c.ph) * oc.R, oc.h + Math.sin(time * .7 + c.idx) * 2, oc.z + Math.sin(c.ph) * oc.R); c.g.rotation.y = -c.ph + Math.PI; c.g.rotation.z = .25; }
      const u = c.g.userData, f = Math.sin(time * (d.bat ? 14 : 6) + c.ph) * .6; if (u.wl) { u.wl.rotation.z = f; u.wr.rotation.z = -f; } return;
    }
    if (d.k === 'swarm') {
      const lit = 1 + (fx.dark ? 1 : 0) + (w.climate === 2 ? .6 : 0); c.ph += dt * .3; p.x = c.home.x + Math.cos(c.ph) * 8; p.z = c.home.z + Math.sin(c.ph * 1.3) * 8; p.y = c.gy + 2 + Math.sin(time + c.ph) * .6;
      c.gt -= dt; if (c.gt <= 0) { c.gt = .5; const y = groundAt(layer, p.x, c.gy + 1, p.z); if (y !== null) c.gy = y; }
      c.g.children.forEach((s, i) => { s.position.set(Math.cos(time * .8 + i) * 1.3, Math.sin(time * 1.1 + i * 2) * .5, Math.sin(time * .9 + i * 1.7) * 1.3); s.scale.setScalar(lit); }); return;
    }
    if (d.k === 'swim') {
      const lg = c.lag; if (!lg) return; c.ph += dt * (.5 + (c.idx % 3) * .1); const r = lg.userData.radius * (.35 + .25 * Math.sin(c.ph * .7)), by = lg.position.y + w.waterOffset;
      p.x = lg.position.x + Math.cos(c.ph) * r; p.z = lg.position.z + Math.sin(c.ph) * r; c.g.rotation.y = -c.ph + Math.PI; c.g.rotation.x = 0;
      if (c.leap > 0) { c.leap -= dt * 1.4; p.y = by + Math.sin(Math.PI * (1 - c.leap)) * 3; c.g.rotation.x = -(1 - c.leap * 2) * .8; if (c.leap <= 0) { burst(p.clone(), 0x7affc0, 4); emit('splash', { pos: p }); } }
      else { p.y = by - .2 + Math.sin(time * 2 + c.ph) * .15; if (c.t <= 0) { c.t = 6 + Math.random() * 10 + (fx.resonance ? -4 : 0); c.leap = 1; burst(p.clone(), 0x7affc0, 4); emit('splash', { pos: p }); } } return;
    }
    if (d.k === 'roll') {
      const sx = w.windNow * 3; p.x += sx * dt; p.z += sx * .3 * dt; c.g.rotation.z -= sx * dt * .8; if (Math.hypot(p.x - c.home.x, p.z - c.home.z) > 250) p.set(c.home.x - 240, p.y, c.home.z - 70);
      c.gt -= dt; if (c.gt <= 0) { c.gt = .2; const y = groundAt(layer, p.x, c.gy + 1, p.z); if (y !== null) c.gy = y; } p.y = c.gy + Math.abs(Math.sin(time * 3 + c.ph)) * .5; return;
    }
    switch (d.k) {
      case 'critter': {
        const lst = ents[layer];
        if (d.curl) c.sleep = dist < d.curl;
        if (c.preyed) { c.pt = (c.pt || 0) - dt; if (c.pt <= 0) { c.pt = .3; c.pred = null; for (const o of lst) if (o.d.prey && !o.burrow && o.dying <= 0 && o.d.prey.includes(c.sp) && Math.hypot(o.g.position.x - p.x, o.g.position.z - p.z) < 11) { c.pred = o; break; } } }
        if (c.scare > 0) { c.scare -= dt; const sx = p.x - c.sf.x, sz = p.z - c.sf.z, sd = Math.hypot(sx, sz) || 1; mx = sx / sd; mz = sz / sd; sp = 6; c.sleep = false; }
        else if (c.pred && c.pred.g.parent && c.pred.dying <= 0) { const sx = p.x - c.pred.g.position.x, sz = p.z - c.pred.g.position.z, sd = Math.hypot(sx, sz) || 1; mx = sx / sd; mz = sz / sd; sp = 4.2; c.sleep = false; }
        else if (dist < d.flee) { c.st = 'flee'; mx = -dx0 / dist; mz = -dz0 / dist; sp = 5; }
        else if (!c.sleep) { if (c.st === 'flee') { c.st = 'idle'; c.t = 1; } if (c.t <= 0) { const f = foods[layer]; c.tgt = d.float && life.partyOn() ? V((Math.random() - .5) * 40, 0, -40 + (Math.random() - .5) * 40) : f.length && Math.random() < .25 ? f[Math.floor(Math.random() * f.length)].position.clone() : c.home.clone().add(rnd()); c.t = 3 + Math.random() * 5; } if (c.tgt && go(c.tgt.x, c.tgt.z, d.sp)) c.tgt = null; }
        if (d.trail && sp && Math.random() < dt * .8) burst(p.clone(), 0xc8ff60, 1);
      }
        break;
      case 'herd': {
        const h = w.hour, m = (h >= 5 && h < 8) || (h >= 17 && h < 20) ? 'agua' : h >= 8 && h < 17 ? 'pasto' : 'dormir';
        if (c.scare > 0) { c.scare -= dt; const sx = p.x - c.sf.x, sz = p.z - c.sf.z, sd = Math.hypot(sx, sz) || 1; mx = sx / sd; mz = sz / sd; sp = 6; c.sleep = false; }
        else if (dist < 9) { mx = -dx0 / dist; mz = -dz0 / dist; sp = 5; c.sleep = false; }
        else { if (m !== c.mode) { c.mode = m; c.t = 0; c.sleep = false; }
          if (c.t <= 0) { c.t = 4 + Math.random() * 6; const o = m === 'agua' ? pick('oasis') : null; c.tgt = o ? o.position.clone().add(rnd(8)) : c.home.clone().add(rnd(m === 'pasto' ? 40 : 6)); }
          if (c.tgt && go(c.tgt.x, c.tgt.z, 1.8)) { c.tgt = null; if (m === 'dormir') c.sleep = true; } }
        break;
      }
      case 'monster': {
        const night = w.hour >= 19 || w.hour < 6, hide = layer === 'superficie' && w.sheltered && dist > 8;
        if (d.ambush && c.burrow) { if (dist < 7) { c.burrow = false; c.g.visible = true; poof(); c.st = 'chase'; emit('rugido', { pos: p, id: c.sp }); } else return; }
        if (c.eat > 0) { c.eat -= dt; break; }
        if (d.prey && c.st !== 'chase') {
          c.hunger = (c.hunger ?? 15 + Math.random() * 25) - dt;
          if (c.hunger <= 0 && !c.pr) { let b = null, bd = 30; for (const o of ents[layer]) { if (o.dying > 0 || o.burrow || !d.prey.includes(o.sp)) continue; const dd = Math.hypot(o.g.position.x - p.x, o.g.position.z - p.z); if (dd < bd) { bd = dd; b = o; } } if (b) c.pr = b; else c.hunger = 12; }
          if (c.pr) { const o = c.pr; if (o.dying > 0 || o.burrow || !o.g.parent) c.pr = null; else { const tx = o.g.position.x - p.x, tz = o.g.position.z - p.z, td = Math.hypot(tx, tz); if (td < 1.7) { o.dying = .4; spawnCarcass(o.g.position); c.pr = null; c.hunger = 40 + Math.random() * 40; c.eat = 2.5; emit('caca', { pos: p, id: c.sp }); } else { mx = tx / td; mz = tz / td; sp = d.chase * .8; } } }
        }
        if (heatHidden(c) && c.st !== 'chase') { if (!c.burrow) { c.burrow = true; c.g.visible = false; poof(); } return; } else if (c.burrow) { c.burrow = false; c.g.visible = true; poof(); }
        let ag = d.aggro * fx.aggro * (night && d.noct ? 1.5 : 1); if (d.neutral && !(c.angry > 0) && !night) ag = 0;
        if (c.st !== 'chase' && dist < ag && !hide) { c.st = 'chase'; emit('rugido', { pos: p, id: c.sp }); }
        if (c.st === 'chase') {
          mx = dx0 / dist; mz = dz0 / dist; sp = d.chase;
          if (dist < d.reach) { sp = 0; if (c.atk <= 0) { c.atk = 1.3; c.strike = .35; life.hurtPlayer(d.dmg, c.sp); } }
          if (dist > ag * 2 + 5 || Math.hypot(p.x - c.home.x, p.z - c.home.z) > 90 || hide) { c.st = 'return'; c.tgt = c.home.clone(); }
        } else if (c.st === 'return') { if (go(c.home.x, c.home.z, 4)) c.st = 'idle'; }
        else if (c.t <= 0) { c.t = 3 + Math.random() * 5; const r = d.neutral ? pick('ronda', c.home, 100) : null; c.tgt = r ? r.position.clone() : c.home.clone().add(rnd()); }
        if (c.st === 'idle' && c.tgt && !c.pr && go(c.tgt.x, c.tgt.z, d.sp * .6)) c.tgt = null;
        c.strike = Math.max(0, (c.strike || 0) - dt); const tl = c.g.userData.tail; if (tl) tl.rotation.x = -.5 + Math.sin(time * 3 + c.ph) * .2 - (c.strike > 0 ? 1.1 : 0);
        const ey = c.g.userData.eye; if (ey) ey.material.emissive.setHex(c.st === 'chase' ? 0xff1010 : 0xffc000);
        break;
      }
      case 'npc': {
        if (d.role === 'guarda') { let m = null, bd = 24; for (const o of ents[layer]) if (o.d.k === 'monster' && o.dying <= 0 && !o.burrow) { const dd = Math.hypot(o.g.position.x - p.x, o.g.position.z - p.z); if (dd < bd) { bd = dd; m = o; } }
          if (m) { c.mode = 'combate'; c.arr = false; c.sleep = c.dance = c.sit = c.fish = c.drill = false; if (bd < 3.4) { if (c.atk <= 0) { c.atk = 1.2; hurt(m, 10, false); c.hop = .6; } c.g.rotation.y = Math.atan2(m.g.position.x - p.x, m.g.position.z - p.z); } else go(m.g.position.x, m.g.position.z, 4.5); break; } }
        const mode = modeFor(c, w.hour);
        if (mode !== c.mode) { c.mode = mode; c.t = 0; c.tgt = null; c.sleep = c.dance = c.sit = c.fish = c.skate = c.arr = c.drill = false; }
        const A = anchors[layer], spd = ({ abrigo: 5, guarda_alerta: 4, brincar: 3.5, procissao: 1.6, ronda: 2, plateia: 2 }[mode] ?? 2) * (d.slow ? .7 : 1);
        if (mode === 'patina') {
          if (!c.skate) { c.skate = true; c.ang = Math.atan2(p.z + 40, p.x); c.dirn = c.idx % 2 ? 1 : -1; c.R = 60 + (c.idx % 3) * 2.5; }
          c.ang += c.dirn * dt * (.4 + (c.idx % 3) * .05) * (life.partyOn() ? 1.4 : 1) * (1 + w.overload); p.x = Math.cos(c.ang) * c.R; p.z = -40 + Math.sin(c.ang) * c.R; c.g.rotation.y = Math.atan2(-c.dirn * Math.sin(c.ang), c.dirn * Math.cos(c.ang)); c.g.rotation.z = -c.dirn * .2;
        } else {
          c.g.rotation.z = 0;
          if (!(STATIC.has(mode) && c.arr) && c.t <= 0) {
            c.t = 4 + Math.random() * 6; const post = pts('guarda'), pm = pts('mercado');
            if (mode === 'festa') { const a = Math.random() * 6.28, r = 14 + Math.random() * 10; c.tgt = V(Math.cos(a) * r, 0, -40 + Math.sin(a) * r); }
            else if (mode === 'trabalho') { const aw = Object.values(A).filter(o => o.name.startsWith('ancora_agua_')); if (aw.length) { const o = aw[Math.floor(Math.random() * aw.length)], a = Math.random() * 6.28, r = o.userData.radius + 3; c.tgt = V(o.position.x + Math.cos(a) * r, 0, o.position.z + Math.sin(a) * r); } }
            else if (mode === 'passeio') c.tgt = c.home.clone().add(rnd());
            else if (mode === 'mercado') { const o = c.d.role === 'mercadora' && pm.length ? pm[c.idx % pm.length] : pick('mercado'); c.tgt = o ? o.position.clone().add(rnd(3)) : c.home.clone(); }
            else if (mode === 'arena') { const o = pick('arena'); c.tgt = o ? o.position.clone().add(rnd(4)) : c.home.clone(); }
            else if (mode === 'brincar') { const o = pick('brincar'); c.tgt = o ? o.position.clone().add(rnd(12)) : c.home.clone().add(rnd()); c.t = 1.5 + Math.random() * 2; }
            else if (mode === 'guarda' || mode === 'guarda_alerta') { const o = post.length ? post[c.idx % post.length] : null; c.tgt = mode === 'guarda_alerta' ? V(-25 + (c.idx % 6) * 10, 0, -100) : o ? o.position.clone() : c.home.clone(); }
            else if (mode === 'ronda') { c.pi++; const o = post.length ? post[c.pi % post.length] : null; c.tgt = o ? o.position.clone() : c.home.clone(); c.t = 0.1; }
            else if (mode === 'pesca') { const f = pts('pesca'), o = f.length ? f[c.idx % f.length] : null; c.tgt = o ? o.position.clone() : c.home.clone(); }
            else if (mode === 'procissao') { c.pi = (c.pi || 0) + 1; const a = (c.pi * .6 + (c.d.role === 'guarda' ? -.4 - (c.idx % 3) * .2 : 0)); c.tgt = V(Math.cos(a) * 62, 0, -40 + Math.sin(a) * 62); c.t = .1; }
            else if (mode === 'plateia') { const a = Math.random() * 6.28; c.tgt = V(Math.cos(a) * 70, 0, -40 + Math.sin(a) * 70); }
            else if (mode === 'banquete' || mode === 'escola' || mode === 'templo' || mode === 'treino') { const o = pick(mode); c.tgt = o ? o.position.clone().add(rnd(3)) : c.home.clone(); if (mode === 'treino') c.t = 2; }
            else if (mode === 'trono') c.tgt = c.home.clone();
            else c.tgt = (nearestCasa(p) || { position: c.home }).position.clone();
          }
          if (c.tgt) { if (go(c.tgt.x, c.tgt.z, spd)) { c.tgt = null; c.arr = true; if (mode === 'dormir' || mode === 'abrigo') c.sleep = true; else if (mode === 'festa') c.dance = true; else if (mode === 'arena' || mode === 'banquete' || mode === 'escola' || mode === 'templo') c.sit = true; else if (mode === 'treino') c.drill = true; else if (mode === 'pesca') c.fish = true; if (mode === 'ronda' || mode === 'procissao') c.t = 0; } else { c.arr = false; c.sleep = c.dance = c.sit = c.fish = c.drill = false; } }
          if (mode === 'trabalho' && c.arr) { c.prod = (c.prod ?? 6) - dt; if (c.prod <= 0) { c.prod = 25 + Math.random() * 20; if (items[layer].length < 40) makeItem(layer, 'esfera', p.clone().add(V(Math.random() * 3, 0, Math.random() * 3)), { ttl: 70 }); } }
          if (c.dance) c.g.rotation.y += dt * 3; if (c.fish) { const r = c.g.userData.rod; if (r) r.rotation.x = 1 + Math.sin(time * 1.5 + c.ph) * .12; if (c.t <= 0 && Math.random() < .02) burst(p.clone().add(V(0, 0, 3)), 0x7affc0, 3); }
        }
        break;
      }
      case 'still': {
        if (dist < 12) { let a = Math.atan2(dx0, dz0) - c.g.rotation.y; c.g.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 4); }
        c.dance = c.sp === 'dj_geleca' && life.partyOn(); break;
      }
    }
    if (c.g.userData.crown) c.g.userData.crown.position.y = 1.85 * 1.4 + Math.sin(time * 2) * .1;
    if (d.k !== 'still' || sp) {
      p.x += mx * sp * dt; p.z += mz * sp * dt;
      if (sp > 0) { const a = Math.atan2(mx, mz) - c.g.rotation.y; c.g.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 8); }
      if (Math.hypot(p.x - c.home.x, p.z - c.home.z) > 90 && d.k !== 'npc' && d.k !== 'herd') { c.tgt = c.home.clone(); c.st = 'return'; }
    }
    c.gt -= dt; if (c.gt <= 0) { c.gt = .15; const y = groundAt(layer, p.x, c.gy + 1, p.z); if (y !== null) c.gy = y; }
    let y = c.gy + c.hop; if (d.hop && sp) y += Math.abs(Math.sin(time * 6 + c.ph)) * .8; if (c.dance) y += Math.abs(Math.sin(time * 5 + c.ph)) * .6; if (c.drill) y += Math.abs(Math.sin(time * 6 + c.ph)) * .4; if (c.float) y = c.gy + 3 + Math.sin(time * 1.5 + c.ph);
    if (c.mode === 'brincar' && sp) y += Math.abs(Math.sin(time * 8 + c.ph)) * .5; p.y = y;
    const k = 1 + (c.pulse > 0 ? c.pulse * .6 : 0), sleepY = c.sit ? .8 : .72 + Math.sin(time * 1.5 + c.ph) * .03; if (c.sleep || c.sit) c.g.scale.set(k, sleepY, k); else c.g.scale.set(k, k, k);
  }
  life.update = dt => {
    time += dt; atkCd -= dt; const P = playerRef.position, s = life.state, w = W(); s.messageT = Math.max(0, s.messageT - dt);
    if (playerRef.hp > 0 && playerRef.hp < playerRef.maxHp && time - lastHit > 6) playerRef.hp = Math.min(playerRef.maxHp, playerRef.hp + (w.sheltered ? 3 : 1) * dt);
    const list = ents[layer]; s.threat = 1e9; s.crowd = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i], dd0 = Math.hypot(P.x - c.g.position.x, P.z - c.g.position.z), far = dd0 > rng.near && c.d.k !== 'glitch' && !c.vel && !(c.dying > 0); let r;
      if (far) { c.acc = (c.acc || 0) + dt; if (c.acc < .25) { if (!c.burrow) c.g.visible = dd0 < rng.hide; continue; } r = step(c, c.acc); c.acc = 0; } else r = step(c, dt);
      if (r === 'remove') { if (c.ring) c.ring.parent && c.ring.parent.remove(c.ring); root[layer].remove(c.g); list.splice(i, 1); if (c.perm && c.dying > 0 && ['critter', 'herd', 'monster'].includes(c.d.k)) respawn.push({ l: layer, sp: c.sp, home: c.home.clone(), idx: c.idx, t: 70 + Math.random() * 40 }); continue; }
      if (!c.burrow && c.d.k !== 'glitch') c.g.visible = dd0 < rng.hide;
      const d = Math.hypot(P.x - c.g.position.x, P.z - c.g.position.z); if (c.st === 'chase' || (c.d.k === 'worm' && (c.wph === 'warn' || c.wph === 'up'))) s.threat = Math.min(s.threat, d); if (c.d.k === 'npc' && d < 25) s.crowd++;
    }
    for (let i = respawn.length - 1; i >= 0; i--) { const q = respawn[i]; if (q.l !== layer) continue; q.t -= dt; if (q.t <= 0) { add(q.l, q.sp, q.home, { idx: q.idx }); respawn.splice(i, 1); } }
    for (let i = carcass.length - 1; i >= 0; i--) { const k = carcass[i]; k.t -= dt; if (k.t <= 0) { root[k.l].remove(k.m); carcass.splice(i, 1); } }
    if (w.flash > .8 && time - lastFlash > 1) { lastFlash = time; life.scare(P, 150, 2.5); }
    for (const f of foods[layer]) f.position.y = f.userData.y + .5 + Math.sin(time * 2 + f.id) * .12;
    for (let i = items[layer].length - 1; i >= 0; i--) {
      const it = items[layer][i];
      if (it.ttl !== undefined) { it.ttl -= dt; if (it.ttl <= 0) { root[layer].remove(it.m); items[layer].splice(i, 1); continue; } }
      if (it.taken) { if (!it.perm) { root[layer].remove(it.m); items[layer].splice(i, 1); continue; } it.rt -= dt; if (it.rt <= 0) { it.taken = false; it.m.visible = true; } continue; }
      it.m.rotation.y += dt * 2; it.m.position.y = it.pos.y + .7 + Math.sin(time * 2 + it.pos.x) * .15;
      if (Math.hypot(P.x - it.pos.x, P.z - it.pos.z) < 1.8 && Math.abs(P.y - it.pos.y) < 3) { it.taken = true; it.rt = 90; it.m.visible = false; give(it.ty); burst(it.pos, it.ty === 'esfera' ? 0xb8ff5a : it.ty === 'ovo' ? 0xffd54a : 0xcccccc, 6); say(it.ty === 'esfera' ? '+1 esfera de lodo' : it.ty === 'ovo' ? 'Você achou o OVO DOURADO!' : it.ty === 'reliquia' ? (RELIQ[it.n] ? RELIQ[it.n].t + ': ' + RELIQ[it.n].x : '+1 relíquia') : '+1 sucata', it.ty === 'reliquia' ? 10 : 3); emit('coleta', { id: it.ty, pos: it.pos }); }
    }
    if (camp) camp.g.userData.fire.scale.setScalar(1 + Math.sin(time * 12) * .15 + Math.random() * .1);
    stepBursts(dt);
    if (layer === 'subterraneo') { // gotas caindo do teto (mais com chuva lá em cima)
      dripT -= dt * (w.fx.drip + .2); if (dripT <= 0 && drops.length < 14) { dripT = .6 + Math.random(); const x = P.x + (Math.random() - .5) * 50, z = P.z + (Math.random() - .5) * 50, c = -120 + 110 * Math.sqrt(Math.max(0, 1 - (Math.hypot(x, z) / 350) ** 2)) - 3, m = new THREE.Mesh(dgeo, new THREE.MeshBasicMaterial({ color: 0xa8ffd8 })); m.position.set(x, c, z); m.userData = { vy: 0, gy: groundAt('subterraneo', x, c, z) ?? -120 }; scene.add(m); drops.push(m); }
    }
    for (let i = drops.length - 1; i >= 0; i--) { const m = drops[i], u = m.userData; u.vy -= 18 * dt; m.position.y += u.vy * dt; if (m.position.y <= u.gy || layer !== 'subterraneo') { if (layer === 'subterraneo') { burst(m.position.clone().setY(u.gy), 0xa8ffd8, 2); emit('gota', { pos: m.position }); } scene.remove(m); m.material.dispose(); drops.splice(i, 1); } }
    s.prompt = ''; s.near = null; s.nearCreature = null;
    for (const n in anchors[layer]) { const a = anchors[layer][n], ty = a.userData.type; if ((ty === 'evento' || ty === 'lore') && Math.hypot(P.x - a.position.x, P.z - a.position.z) < a.userData.radius + 3 && Math.abs(P.y - a.position.y) < 12) { s.near = a; const id = a.userData.eventId, lr = LORE[id.replace('lore_', '')]; s.prompt = '[E] ' + (ty === 'lore' ? 'Ler: ' + (lr ? lr.t : id) : LABEL[id] || id); break; } }
    if (!s.near) {
      let best = null, bd = 3.6, mon = null, md = 6;
      for (const c of list) { if (c.dying > 0 || c.vel || c.burrow || !c.g.visible) continue; const d = Math.hypot(P.x - c.g.position.x, P.z - c.g.position.z); if (c.d.k === 'monster' || c.d.k === 'worm') { if (d < md) { md = d; mon = c; } } else if (d < bd && c.d.k !== 'roll' && c.d.k !== 'swarm') { bd = d; best = c; } }
      if (best) { s.nearCreature = best; s.prompt = (TALK[best.sp] ? '[E] Falar com ' : '[E] Observar ') + nm(best.sp); } else if (mon) s.prompt = '[F] Atacar ' + nm(mon.sp);
    }
  };
  life.dispose = () => { scene.remove(root.superficie, root.subterraneo, bpts); bgeom.dispose(); drops.forEach(b => scene.remove(b)); MC.forEach(m => m.dispose()); };
  return life;
}
