import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const FLOOR = -120;
export const DG = new THREE.Color(0x5e5044);
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function surfaceHeight(x, z) {
  const d = Math.hypot(x, z);
  const b = 3 * Math.sin(x * .02) * Math.cos(z * .017) + 2 * Math.sin((x + z) * .045) + 5 * Math.max(0, Math.sin(x * .008 + 1) * Math.sin(z * .009));
  const t = Math.min(1, Math.max(0, (d - 40) / 80)), m = t * t * (3 - 2 * t);
  return Math.max(0, (b + 4) * m + 3 * Math.exp(-(((d - 26) / 5) ** 2)));
}
export function paint(g, c, j = .1, r = Math.random) {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3), nm = g.attributes.normal;
  for (let i = 0; i < n; i += 3) { const k = 1 + (r() - .5) * j; for (let v = 0; v < 3; v++) { const s = (.6 + .4 * (nm.getY(i + v) * .5 + .5)) * k; a.set([col.r * s, col.g * s, col.b * s], (i + v) * 3); } }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
export function xf(g, x = 0, y = 0, z = 0, s = [1, 1, 1], ry = 0) {
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(...s))); return g;
}
export const M = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
export const B = (o = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .8, depthWrite: false, ...o });
export const G = n => { const g = new THREE.Group(); g.name = n; return g; };
export const merged = (arr, mat, name) => { const m = new THREE.Mesh(mergeGeometries(arr), mat); m.name = name; return m; };
export function proxy(par, geo, x, y, z, side) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: side || THREE.FrontSide })); m.position.set(x, y, z); m.visible = false; m.name = 'proxy'; par.add(m); return m; }
export function anchor(root, n, x, y, z, ud = {}) { const o = new THREE.Object3D(); o.name = n; o.position.set(x, y, z); o.userData = { radius: 3, species: '', type: '', eventId: '', ...ud }; root.add(o); }
export function ramp(arr, col, x, z0, y0, z1, y1, w) { const L = Math.hypot(z1 - z0, y1 - y0), g = new THREE.BoxGeometry(w, 1, L); g.rotateX(-Math.atan2(y1 - y0, z1 - z0)); g.translate(x, (y0 + y1) / 2 - .5, (z0 + z1) / 2); arr.push(paint(g, col, .05)); }
export function layerRoot(name) { const r = G(name), a = [G('colisao_chao'), G('colisao_parede'), G('decoracao_visual'), G('decoracao_visual_vidro')]; r.add(...a); return [r, ...a]; }


// --- atalhos para estruturas (todos pintados por vértice e mesclados depois)
export const bx = (a, R, c, w, h, d, x, y, z, ry = 0) => a.push(paint(xf(new THREE.BoxGeometry(w, h, d), x, y, z, [1, 1, 1], ry), c, .12, R));
export const cy = (a, R, c, rt, rb, h, x, y, z, seg = 8) => a.push(paint(xf(new THREE.CylinderGeometry(rt, rb, h, seg), x, y, z), c, .12, R));
export const sp = (a, R, c, r, x, y, z, sx = 1, sy = 1, sz = 1) => a.push(paint(xf(new THREE.SphereGeometry(r, 10, 7), x, y, z, [sx, sy, sz]), c, .12, R));
export const cn = (a, R, c, r, h, x, y, z, seg = 6) => a.push(paint(xf(new THREE.ConeGeometry(r, h, seg), x, y, z), c, .12, R));
export function spinMesh(parent, name, geoms, mat, x, y, z, axis, speed, wind) { const m = new THREE.Mesh(mergeGeometries(geoms), mat); m.name = 'spin_' + name; m.position.set(x, y, z); m.userData = { spin: axis, speed, wind: !!wind }; parent.add(m); return m; }
export const pt = (root, kind, n, x, y, z, r = 3) => anchor(root, `ancora_ponto_${kind}_${n}`, x, y, z, { radius: r, type: 'ponto' });
export const loreA = (root, id, x, y, z) => anchor(root, 'ancora_lore_' + id, x, y, z, { radius: 3, type: 'lore', eventId: 'lore_' + id });
export const faunaA = (root, sp, n, x, y, z, r = 10) => anchor(root, `ancora_fauna_${sp}_${n}`, x, y, z, { radius: r, species: sp, type: 'fauna' });
// "404" em blocos: face 'z' (voltado a +z) ou 'x' (voltado a +x); s = escala; (x0,y0,z0) = canto inferior esquerdo
export function digits404(arr, R, col, face, x0, y0, z0, s) {
  const D = { 4: [[0, 2.5, .6, 2.5], [0, 2, 3, .6], [2.4, 0, .6, 5]], 0: [[0, 0, 3, .6], [0, 4.4, 3, .6], [0, 0, .6, 5], [2.4, 0, .6, 5]] };
  [4, 0, 4].forEach((dg, i) => D[dg].forEach(([u, v, w, h]) => { const uc = (u + w / 2 + i * 4) * s, vc = (v + h / 2) * s; face === 'z' ? bx(arr, R, col, w * s, h * s, .5 * s, x0 + uc, y0 + vc, z0) : bx(arr, R, col, .5 * s, h * s, w * s, x0, y0 + vc, z0 + uc); }));
}

export function skeleton(a, R, x, y, z, ry = 0, s = 1) {
  const c = 0xe3d9c0, co = Math.cos(ry), si = Math.sin(ry), W = (lx, lz) => [x + lx * co + lz * si, z - lx * si + lz * co], lng = (r, l, lx, lz, col = c) => { const [wx, wz] = W(lx, lz); a.push(paint(xf(new THREE.CylinderGeometry(r * s, r * s, l * s, 5).rotateX(Math.PI / 2), wx, y + .12 * s, wz, [1, 1, 1], ry), col, .1, R)); };
  { const [wx, wz] = W(0, -.9 * s); sp(a, R, c, .2 * s, wx, y + .22 * s, wz); }
  lng(.05, 1.4, 0, 0); lng(.04, .9, -.5 * s, -.2 * s); lng(.04, .9, .5 * s, -.2 * s); lng(.05, 1, -.2 * s, 1.1 * s); lng(.05, 1, .2 * s, 1.1 * s);
  for (let i = 0; i < 4; i++) { const [wx, wz] = W(0, (-.5 + i * .25) * s); bx(a, R, c, .7 * s, .05 * s, .06 * s, wx, y + .12 * s, wz, ry); }
}
export function car(a, R, col, x, y, z, ry = 0) {
  const co = Math.cos(ry), si = Math.sin(ry), W = (lx, lz) => [x + lx * co + lz * si, z - lx * si + lz * co];
  bx(a, R, col, 4.4, 1.1, 2, x, y + .95, z, ry); { const [wx, wz] = W(-.3, 0); bx(a, R, 0x2a2a30, 2, .9, 1.8, wx, y + 1.95, wz, ry); }
  for (const lx of [-1.4, 1.4]) for (const lz of [-1, 1]) { const [wx, wz] = W(lx, lz); a.push(paint(xf(new THREE.CylinderGeometry(.45, .45, .3, 8).rotateX(Math.PI / 2), wx, y + .45, wz, [1, 1, 1], ry), 0x1a1a1a, .05, R)); }
}
