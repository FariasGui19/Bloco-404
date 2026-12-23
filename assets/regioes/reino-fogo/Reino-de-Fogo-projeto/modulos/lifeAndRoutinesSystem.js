// =====================================================================================================
//  lifeAndRoutinesSystem.js — Fauna viva, habitantes com rotinas, eventos fixos/aleatórios, easter eggs.
//  Depende apenas de 'three'. Todas as criaturas são geometria procedural com cores por vértice.
//  API principal:  life.update(dt) · life.interact() (tecla E) · life.simulateInteract() · life.triggerEvent(id)
//                  life.startRandomEvent(id) · life.nearest · life.on('interact'|'event'|'toast'|'shake'|'camera', fn)
// =====================================================================================================
import * as THREE from 'three';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const C = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

class Emitter {
  constructor() { this._h = new Map(); }
  on(evt, fn) { if (!this._h.has(evt)) this._h.set(evt, new Set()); this._h.get(evt).add(fn); return () => this.off(evt, fn); }
  off(evt, fn) { this._h.get(evt)?.delete(fn); }
  emit(evt, data) { this._h.get(evt)?.forEach((fn) => { try { fn(data); } catch (e) { console.error('[life] handler', evt, e); } }); }
  clear() { this._h.clear(); }
}

// ---------------------------------------------------------------------------------------------
//  Mini geometria procedural (cores por vértice, normais planas)
// ---------------------------------------------------------------------------------------------
class Bag {
  constructor() { this.p = []; this.c = []; }
  tri(a, b, c, ca, cb, cc) { cb = cb || ca; cc = cc || ca; this.p.push(...a, ...b, ...c); this.c.push(...ca, ...cb, ...cc); }
  quad(a, b, c, d, ca, cb, cc, cd) { this.tri(a, b, c, ca, cb, cc); this.tri(a, c, d, ca, cc, cd || cc); }
  shift(x, y, z) { for (let i = 0; i < this.p.length; i += 3) { this.p[i] -= x; this.p[i + 1] -= y; this.p[i + 2] -= z; } return this; }
  get empty() { return this.p.length === 0; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
}
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// tubo cônico de a até b (r0 -> r1). r1 = 0 faz ponta.
function limb(bag, a, b, r0, r1, seg, c0, c1 = c0, o = {}) {
  const ax = sub3(b, a), len = Math.hypot(...ax) || 1e-4, u = [ax[0] / len, ax[1] / len, ax[2] / len];
  const h = Math.abs(u[1]) < 0.92 ? [0, 1, 0] : [1, 0, 0];
  const v = norm3(cross3(u, h)), w = cross3(u, v);
  const rs = o.sx ?? 1, rz = o.sz ?? 1;
  const ring = (p, r) => Array.from({ length: seg }, (_, i) => { const t = (i / seg) * Math.PI * 2 + (o.rot || 0), cs = Math.cos(t) * r * rs, sn = Math.sin(t) * r * rz; return [p[0] + v[0] * cs + w[0] * sn, p[1] + v[1] * cs + w[1] * sn, p[2] + v[2] * cs + w[2] * sn]; });
  const A = ring(a, r0), B = ring(b, r1);
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg, k0 = mul(c0, 0.92 + 0.1 * ((i & 1) ? 1 : 0)), k1 = mul(c1, 0.92 + 0.1 * ((i & 1) ? 1 : 0));
    if (r1 < 1e-5) bag.tri(A[i], A[j], b, k0, k0, k1); else bag.quad(A[i], A[j], B[j], B[i], k0, k0, k1, k1);
  }
  if (r1 > 1e-5 && o.cap !== false) for (let i = 1; i < seg - 1; i++) bag.tri(b, B[i], B[i + 1], mul(c1, 1.05));
  if (o.capStart) for (let i = 1; i < seg - 1; i++) bag.tri(a, A[i + 1], A[i], mul(c0, 0.7));
}

// octaedro subdividido (detail 1 = 32 faces, 2 = 128 faces)
const subdivide = (faces) => { const out = [], mid = (a, b) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], l = Math.hypot(...m); return [m[0] / l, m[1] / l, m[2] / l]; }; for (const [A, B, Cc] of faces) { const ab = mid(A, B), bc = mid(B, Cc), ca = mid(Cc, A); out.push([A, ab, ca], [ab, B, bc], [ca, bc, Cc], [ab, bc, ca]); } return out; };
const OCT0 = []; for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) { const X = [sx, 0, 0], Y = [0, sy, 0], Z = [0, 0, sz]; OCT0.push(sx * sy * sz > 0 ? [X, Y, Z] : [X, Z, Y]); }
const OCT = [OCT0, subdivide(OCT0), subdivide(subdivide(OCT0))];
function blob(bag, cx, cy, cz, rx, ry, rz, cBot, cTop = cBot, detail = 1, jit = 0) {
  const faces = OCT[detail];
  const V = (u) => { const k = 1 + (jit ? (Math.sin(u[0] * 91.7 + u[1] * 53.3 + u[2] * 17.9) * 0.5) * jit : 0); return [cx + u[0] * rx * k, cy + u[1] * ry * k, cz + u[2] * rz * k]; };
  for (const f of faces) { const a = V(f[0]), b = V(f[1]), c = V(f[2]), t = clamp(((f[0][1] + f[1][1] + f[2][1]) / 3) * 0.5 + 0.5, 0, 1); bag.tri(a, b, c, mixc(cBot, cTop, t)); }
}

// ---- partículas CPU (brasas/faíscas/fogos): um único Points aditivo ------------------------------------
const FX_VS = `attribute vec3 aCol; attribute float aSize; attribute float aAlpha; varying vec3 vC; varying float vA;
void main(){ vC=aCol; vA=aAlpha; vec4 mv=viewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(aSize*(300.0/max(-mv.z,1.0)),1.0,64.0); }`;
const FX_FS = `varying vec3 vC; varying float vA;
void main(){ vec2 c=gl_PointCoord-0.5; float d=length(c); if(d>0.5) discard; float a=smoothstep(0.5,0.0,d)*vA; gl_FragColor=vec4(vC*(1.0+a),a);
  #include <colorspace_fragment>
}`;
class FX {
  constructor(scene, N = 1400) {
    this.N = N; this.scene = scene; this.n = 0; this.head = 0;
    this.pos = new Float32Array(N * 3); this.col = new Float32Array(N * 3); this.size = new Float32Array(N); this.alpha = new Float32Array(N);
    this.vel = new Float32Array(N * 3); this.life = new Float32Array(N); this.max = new Float32Array(N); this.grav = new Float32Array(N); this.s0 = new Float32Array(N); this.drag = new Float32Array(N);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1)); g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    this.mat = new THREE.ShaderMaterial({ vertexShader: FX_VS, fragmentShader: FX_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 8; this.points.name = 'fx_particulas'; scene.add(this.points);
  }
  emit(x, y, z, vx, vy, vz, color, size, life, grav = 0, drag = 0) {
    const i = this.head; this.head = (this.head + 1) % this.N;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.col[i * 3] = color[0]; this.col[i * 3 + 1] = color[1]; this.col[i * 3 + 2] = color[2]; this.s0[i] = size; this.size[i] = size; this.life[i] = life; this.max[i] = life; this.grav[i] = grav; this.drag[i] = drag; this.alpha[i] = 1;
  }
  burst(p, o = {}) {
    const n = o.count ?? 40, cols = o.colors || [C(0xff7a1a), C(0xffc040)], sp = o.speed ?? 8, up = o.up ?? 0.6, life = o.life ?? 1.4, size = o.size ?? 0.5, grav = o.gravity ?? 9, spread = o.spread ?? 1;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, e = (Math.random() * 0.9 + 0.1) * spread, s = sp * (0.4 + Math.random() * 0.8);
      this.emit(p.x, p.y, p.z, Math.cos(a) * Math.sin(e) * s, (Math.cos(e) * up + 0.3) * s, Math.sin(a) * Math.sin(e) * s, cols[(Math.random() * cols.length) | 0], size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.8), grav, 0.4);
    }
  }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      any = true; this.life[i] -= dt; const t = this.life[i] / this.max[i];
      const d = 1 - this.drag[i] * dt; this.vel[i * 3] *= d; this.vel[i * 3 + 2] *= d; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d - this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.alpha[i] = clamp(t * 1.6, 0, 1); this.size[i] = this.s0[i] * (0.5 + t * 0.5);
    }
    if (any || this._dirty) { const g = this.points.geometry.attributes; g.position.needsUpdate = g.aCol.needsUpdate = g.aSize.needsUpdate = g.aAlpha.needsUpdate = true; this._dirty = any; }
  }
  dispose() { this.scene.remove(this.points); this.points.geometry.dispose(); this.mat.dispose(); }
}

// ---------------------------------------------------------------------------------------------
//  Rigs das criaturas (grupos de poucas malhas; membros articulados em pivôs)
// ---------------------------------------------------------------------------------------------
function mkMesh(bag, mat, pivot = [0, 0, 0], name = '') {
  if (bag.empty) return null;
  bag.shift(pivot[0], pivot[1], pivot[2]);
  const m = new THREE.Mesh(bag.geometry(), mat); m.position.set(pivot[0], pivot[1], pivot[2]); m.name = name; return m;
}
const grp = (name) => { const g = new THREE.Group(); g.name = name; return g; };

function buildLagarto(M, gold) {
  const base = gold ? C(0xe8b020) : C(0x4a2a24), belly = gold ? C(0xffe58a) : C(0x8a4a2a), ridge = gold ? C(0xfff2b0) : C(0xff6a1a), root = grp('lagarto_brasa');
  const body = new Bag(), glow = new Bag(), tail = new Bag(), la = new Bag(), lb = new Bag();
  blob(body, 0, 0.25, 0, 0.17, 0.14, 0.42, belly, base, 1, 0.12); blob(body, 0, 0.27, 0.5, 0.13, 0.1, 0.2, belly, base, 1, 0.1);
  limb(body, [0, 0.3, 0.6], [0, 0.26, 0.72], 0.07, 0.03, 5, base); limb(body, [0.0, 0.22, 0.3], [0.0, 0.24, 0.55], 0.1, 0.07, 6, mul(belly, 0.9));
  for (const z of [0.3, 0.12, -0.06, -0.24]) limb(glow, [0, 0.36, z], [0, 0.47, z - 0.03], 0.05, 0, 4, ridge, mul(ridge, 1.3));
  for (const sx of [-1, 1]) blob(glow, sx * 0.07, 0.31, 0.62, 0.028, 0.028, 0.03, C(0xffd040), C(0xffe890), 0);
  limb(tail, [0, 0.22, -0.38], [0, 0.2, -0.65], 0.11, 0.075, 6, base, base); limb(tail, [0, 0.2, -0.65], [0, 0.17, -0.92], 0.075, 0.035, 5, base, mul(base, 1.15)); limb(tail, [0, 0.17, -0.92], [0, 0.18, -1.2], 0.035, 0, 5, ridge, ridge);
  const leg = (bag, sx, z) => { limb(bag, [sx * 0.14, 0.2, z], [sx * 0.24, 0.1, z + 0.02], 0.055, 0.04, 5, base); limb(bag, [sx * 0.24, 0.1, z + 0.02], [sx * 0.25, 0.01, z + 0.07], 0.04, 0.028, 5, mul(base, 0.8)); };
  leg(la, -1, 0.24); leg(la, 1, -0.24); leg(lb, 1, 0.24); leg(lb, -1, -0.24);
  const parts = { body: mkMesh(body, M.body, [0, 0, 0], 'corpo'), glow: mkMesh(glow, M.glow, [0, 0, 0], 'brilho'), tail: mkMesh(tail, M.body, [0, 0.21, -0.38], 'cauda'), legA: mkMesh(la, M.body, [0, 0.2, 0], 'pernasA'), legB: mkMesh(lb, M.body, [0, 0.2, 0], 'pernasB') };
  for (const p of Object.values(parts)) root.add(p);
  return { root, parts, kind: 'lagarto', r: 0.5 };
}

function buildEscaravelho(M) {
  const shell = C(0x2a1c1a), cop = C(0xb05a24), root = grp('escaravelho_forja');
  const body = new Bag(), glow = new Bag(), L = new Bag(), R = new Bag();
  blob(body, 0, 0.17, -0.02, 0.17, 0.12, 0.27, shell, cop, 1, 0.08); blob(body, 0, 0.13, 0.3, 0.085, 0.07, 0.085, shell, mul(cop, 0.8), 1);
  limb(body, [0, 0.17, 0.36], [0, 0.3, 0.5], 0.035, 0, 4, cop); limb(body, [0.0, 0.08, 0.34], [0, 0.04, 0.4], 0.05, 0.03, 4, shell);
  blob(glow, 0, 0.275, -0.02, 0.035, 0.018, 0.2, C(0xff7a1a), C(0xffd060), 0); for (const sx of [-1, 1]) { blob(glow, sx * 0.05, 0.15, 0.36, 0.02, 0.02, 0.02, C(0xffe070), C(0xfff0b0), 0); limb(glow, [sx * 0.04, 0.17, 0.36], [sx * 0.12, 0.26, 0.5], 0.01, 0, 3, C(0xffa030)); }
  for (const sx of [-1, 1]) for (const z of [0.14, 0, -0.14]) { const bag = sx < 0 ? L : R; limb(bag, [sx * 0.1, 0.12, z], [sx * 0.22, 0.16, z + 0.03], 0.022, 0.016, 4, shell); limb(bag, [sx * 0.22, 0.16, z + 0.03], [sx * 0.28, 0.0, z + 0.06], 0.016, 0.01, 4, shell); }
  const parts = { body: mkMesh(body, M.body, [0, 0, 0], 'casco'), glow: mkMesh(glow, M.glow, [0, 0, 0], 'brilho'), legL: mkMesh(L, M.body, [0, 0.12, 0], 'pernasE'), legR: mkMesh(R, M.body, [0, 0.12, 0], 'pernasD') };
  for (const p of Object.values(parts)) root.add(p);
  return { root, parts, kind: 'escaravelho', r: 0.3 };
}

function buildAve(M) {
  const gray = C(0x5a5258), light = C(0x8a8088), ember = C(0xff7a1a), root = grp('ave_cinza');
  const body = new Bag(), glow = new Bag(), WL = new Bag(), WR = new Bag();
  blob(body, 0, 0, 0, 0.17, 0.15, 0.38, light, gray, 1, 0.08); blob(body, 0, 0.1, 0.4, 0.1, 0.1, 0.11, light, gray, 1);
  limb(body, [0, 0.09, 0.48], [0, 0.04, 0.68], 0.04, 0, 4, C(0xb8862a)); for (const k of [-1, 0, 1]) limb(body, [0, 0, -0.32], [k * 0.14, -0.02, -0.95], 0.06, 0, 4, gray, mul(gray, 0.7));
  blob(glow, 0, -0.04, 0.2, 0.1, 0.08, 0.15, C(0xff5a14), C(0xffa040), 1); for (const sx of [-1, 1]) blob(glow, sx * 0.055, 0.13, 0.47, 0.022, 0.022, 0.02, C(0xffe070), C(0xffffff), 0);
  for (const [bag, sx] of [[WL, -1], [WR, 1]]) {
    const tips = [[0, 0.02, -0.28], [0.55, 0.07, -0.34], [1.05, 0.1, -0.22], [1.38, 0.08, 0.02], [1.1, 0.05, 0.28]].map((p) => [p[0] * sx, p[1], p[2]]);
    const r0 = [0, 0.0, 0.22], r1 = [0, 0.0, -0.18];
    for (let i = 0; i < tips.length - 1; i++) { bag.tri(r0, tips[i + 1], tips[i], gray, light, gray); bag.tri(r0, tips[i], tips[i + 1], mul(gray, 0.6)); }
    bag.tri(r1, tips[0], r0, gray); bag.tri(r1, r0, tips[0], mul(gray, 0.6));
    limb(bag, [0, 0.02, 0.0], tips[3], 0.04, 0.012, 4, mul(gray, 0.8)); for (let i = 1; i < 4; i++) limb(bag, [0, 0.02, -0.05], tips[i], 0.012, 0.004, 3, ember, ember);
  }
  const parts = { body: mkMesh(body, M.body, [0, 0, 0], 'corpo'), glow: mkMesh(glow, M.glow, [0, 0, 0], 'brilho'), wingL: mkMesh(WL, M.bodyDS, [-0.14, 0.06, 0.05], 'asaE'), wingR: mkMesh(WR, M.bodyDS, [0.14, 0.06, 0.05], 'asaD') };
  for (const p of Object.values(parts)) root.add(p);
  return { root, parts, kind: 'ave', r: 0.6 };
}

function buildFaisca(M) {
  const root = grp('faisca_noturna'), core = new Bag(), halo = new Bag();
  blob(core, 0, 0, 0, 0.1, 0.1, 0.1, C(0xffa030), C(0xfff0b0), 1, 0.15);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; limb(core, [Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09], [Math.cos(a) * 0.24, Math.sin(i * 2) * 0.08, Math.sin(a) * 0.24], 0.025, 0, 3, C(0xff8a20), C(0xffe080)); }
  blob(halo, 0, 0, 0, 0.34, 0.34, 0.34, C(0xff6a10), C(0xffb040), 1);
  const a = mkMesh(core, M.glow, [0, 0, 0], 'nucleo'), b = mkMesh(halo, M.halo, [0, 0, 0], 'halo'); root.add(a, b);
  return { root, parts: { core: a, halo: b }, kind: 'faisca', r: 0.3 };
}

// habitante (Brasidiano): corpo estilizado com cabelo de chama
function buildNPC(M, def, seed = 0) {
  const s = (def.altura || 1.8) / 1.8, kid = !!def.crianca, hs = kid ? 1.28 : 1;
  const cloth = C(def.cor || '#c25a2a'), trouser = mul(cloth, 0.38), skin = def.skin ? C(def.skin) : C(0x6a3a30), shoe = C(0x1e1618), metal = C(0x4a4452), gold = C(0xf0b030);
  const hairA = def.realeza ? C(0xffc040) : C(0xff6a1a), hairB = def.realeza ? C(0xfff2c0) : C(0xffd060);
  const root = grp('habitante_' + (def.id || 'npc')), body = new Bag(), glow = new Bag(), aL = new Bag(), aR = new Bag(), lL = new Bag(), lR = new Bag();
  const P = (x, y, z) => [x * s, y * s, z * s];
  // pernas
  for (const [bag, sx] of [[lL, -1], [lR, 1]]) { limb(bag, P(sx * 0.12, 0.88, 0), P(sx * 0.13, 0.1, 0), 0.105 * s, 0.075 * s, 6, trouser, mul(trouser, 0.8)); blob(bag, sx * 0.13 * s, 0.05 * s, 0.07 * s, 0.085 * s, 0.055 * s, 0.15 * s, shoe, mul(shoe, 1.4), 1); }
  // tronco
  blob(body, 0, 1.18 * s, 0, 0.25 * s, 0.31 * s, 0.17 * s, mul(cloth, 0.75), cloth, 1, 0.05);
  limb(body, P(0, 0.86, 0), P(0, 1.02, 0), 0.2 * s, 0.22 * s, 7, mul(cloth, 0.5), mul(cloth, 0.55));
  limb(body, P(0, 0.99, 0), P(0, 1.05, 0), 0.225 * s, 0.225 * s, 7, def.realeza ? gold : C(0x2a1c1a), def.realeza ? gold : C(0x2a1c1a));
  limb(body, P(0, 1.45, 0), P(0, 1.57, 0), 0.07 * s, 0.065 * s, 6, skin);
  // cabeça
  blob(body, 0, 1.69 * s, 0, 0.15 * s * hs, 0.17 * s * hs, 0.15 * s * hs, mul(skin, 0.75), skin, 2, 0.04);
  for (const sx of [-1, 1]) blob(glow, sx * 0.058 * s * hs, 1.71 * s, 0.135 * s * hs, 0.032 * s, 0.024 * s, 0.02 * s, C(0xffc040), C(0xfff0b0), 0);
  // cabelo de chama
  if (!def.capuz && !def.armadura) {
    const n = def.realeza ? 7 : kid ? 3 : 5;
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + seed, rr = 0.075 * s * hs, hgt = (0.22 + 0.2 * ((i * 37 + seed * 11) % 7) / 7 + (def.realeza ? 0.22 : 0)) * s; limb(glow, [Math.cos(a) * rr, (1.69 + 0.14 * hs) * s, Math.sin(a) * rr], [Math.cos(a) * rr * 0.4 + 0.02 * s, (1.69 + 0.14 * hs) * s + hgt, Math.sin(a) * rr * 0.4], 0.055 * s, 0, 4, hairA, hairB); }
  }
  // ombros / braços
  for (const [bag, sx] of [[aL, -1], [aR, 1]]) {
    limb(bag, P(sx * 0.28, 1.38, 0), P(sx * 0.3, 1.13, 0.02), 0.08 * s, 0.065 * s, 6, cloth, mul(cloth, 0.9));
    limb(bag, P(sx * 0.3, 1.13, 0.02), P(sx * 0.31, 0.93, 0.07), 0.058 * s, 0.045 * s, 5, skin); blob(bag, sx * 0.315 * s, 0.9 * s, 0.08 * s, 0.05 * s, 0.05 * s, 0.05 * s, mul(skin, 0.8), skin, 1);
  }
  if (def.armadura) {
    blob(body, 0, 1.22 * s, 0.02 * s, 0.27 * s, 0.31 * s, 0.185 * s, mul(metal, 0.8), mul(metal, 1.4), 1);
    for (const sx of [-1, 1]) blob(body, sx * 0.31 * s, 1.47 * s, 0, 0.14 * s, 0.09 * s, 0.14 * s, metal, mul(metal, 1.5), 1);
    blob(body, 0, 1.73 * s, 0, 0.175 * s, 0.17 * s, 0.175 * s, mul(metal, 0.9), mul(metal, 1.5), 1);
    limb(glow, P(0, 1.86, 0), P(0, 2.22, -0.05), 0.05 * s, 0, 4, C(0xff4a10), C(0xffc040)); limb(glow, P(0, 1.86, 0), P(0.0, 2.05, -0.2), 0.04 * s, 0, 4, C(0xff4a10), C(0xffc040));
    for (const sx of [-1, 1]) blob(glow, sx * 0.058 * s, 1.71 * s, 0.165 * s, 0.028 * s, 0.02 * s, 0.015 * s, C(0xffc040), C(0xfff0b0), 0);
  }
  if (def.realeza) {
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; limb(glow, [Math.cos(a) * 0.12 * s, 1.84 * s, Math.sin(a) * 0.12 * s], [Math.cos(a) * 0.12 * s, 2.0 * s + (i % 2) * 0.06 * s, Math.sin(a) * 0.12 * s], 0.03 * s, 0, 4, gold, C(0xfff0b0)); }
    const top = [[-0.32, 1.46, -0.17], [0.32, 1.46, -0.17]], bot = [[-0.55, 0.15, -0.5], [0.55, 0.15, -0.5]], cc = C(0x8a1a12), cc2 = C(0xd8501a);
    body.quad(P(...top[0]), P(...top[1]), P(...bot[1]), P(...bot[0]), cc, cc, cc2, cc2); body.quad(P(...top[0]), P(...bot[0]), P(...bot[1]), P(...top[1]), mul(cc, 0.7));
    limb(body, P(0, 0.2, 0), P(0, 0.98, 0), 0.34 * s, 0.22 * s, 8, cc, mul(cc, 0.9));
  }
  if (def.capuz) { limb(body, P(0, 1.5, 0), P(0, 2.1, -0.12), 0.28 * s, 0, 7, C(0x2a1838), C(0x4a2a5a)); limb(body, P(0, 0.3, 0), P(0, 1.45, 0), 0.4 * s, 0.26 * s, 8, C(0x2a1838), C(0x3a2450)); for (const sx of [-1, 1]) blob(glow, sx * 0.058 * s, 1.7 * s, 0.17 * s, 0.03 * s, 0.022 * s, 0.015 * s, C(0xff3a20), C(0xffa040), 0); }
  if (def.avental) limb(body, P(0, 0.4, 0.1), P(0, 1.1, 0.16), 0.2 * s, 0.17 * s, 6, C(0x2a2a30), C(0x3a3a44), { sz: 0.35 });
  const parts = { body: mkMesh(body, M.body, [0, 0, 0], 'corpo'), glow: mkMesh(glow, M.glow, [0, 0, 0], 'brilho'), armL: mkMesh(aL, M.body, P(-0.28, 1.38, 0), 'bracoE'), armR: mkMesh(aR, M.body, P(0.28, 1.38, 0), 'bracoD'), legL: mkMesh(lL, M.body, P(-0.12, 0.88, 0), 'pernaE'), legR: mkMesh(lR, M.body, P(0.12, 0.88, 0), 'pernaD') };
  for (const p of Object.values(parts)) root.add(p);
  return { root, parts, kind: 'npc', r: 0.5 * s, s };
}

function buildFenix(M) {
  const root = grp('fenix_cinzas'), body = new Bag(), WL = new Bag(), WR = new Bag();
  const red = C(0xc8280a), org = C(0xff7a1a), yel = C(0xffd060), white = C(0xfff4c0);
  blob(body, 0, 0, 0, 0.55, 0.5, 1.5, red, org, 1, 0.1); blob(body, 0, 0.4, 1.6, 0.3, 0.3, 0.38, org, yel, 1);
  limb(body, [0, 0.38, 1.9], [0, 0.25, 2.5], 0.12, 0, 5, C(0xffb030), C(0xffe080));
  for (const sx of [-1, 0, 1]) limb(body, [sx * 0.1, 0.65, 1.55], [sx * 0.3, 1.3 + (sx === 0 ? 0.3 : 0), 1.1], 0.1, 0, 4, org, yel);
  for (let i = 0; i < 7; i++) { const t = (i - 3) / 3; limb(body, [t * 0.1, 0, -1.3], [t * 1.6, -0.2 + Math.abs(t) * -0.1, -6.5 - (3 - Math.abs(t)) * 1.1], 0.18, 0, 4, org, i % 2 ? white : yel); }
  for (const sx of [-1, 1]) blob(body, sx * 0.16, 0.5, 1.88, 0.06, 0.06, 0.04, white, white, 0);
  for (const [bag, sx] of [[WL, -1], [WR, 1]]) {
    const tips = [[0.0, 0, -1.2], [1.6, 0.4, -1.8], [3.2, 0.7, -1.5], [4.6, 0.6, -0.7], [5.0, 0.2, 0.3], [3.8, -0.1, 0.9]].map((p) => [p[0] * sx, p[1], p[2]]);
    const r0 = [0, 0.1, 0.9], r1 = [0, 0.1, -1.0];
    for (let i = 0; i < tips.length - 1; i++) { bag.tri(r0, tips[i + 1], tips[i], org, yel, org); bag.tri(r0, tips[i], tips[i + 1], red, org, red); }
    bag.tri(r1, tips[0], r0, red); bag.tri(r1, r0, tips[0], red);
    for (const t of tips.slice(1)) limb(bag, [0, 0.1, 0.1], t, 0.1, 0.02, 4, red, yel);
  }
  const parts = { body: mkMesh(body, M.glow, [0, 0, 0], 'corpo'), wingL: mkMesh(WL, M.glowDS, [-0.4, 0.2, 0.2], 'asaE'), wingR: mkMesh(WR, M.glowDS, [0.4, 0.2, 0.2], 'asaD') };
  for (const p of Object.values(parts)) root.add(p);
  return { root, parts, kind: 'fenix', r: 5 };
}

function buildCarroca(M) {
  const root = grp('carroca'), bed = new Bag(), wh = new Bag(), top = new Bag(), wood = C(0x5a3a28), cloth = C(0xc0661a);
  blob(bed, 0, 0.78, 0, 0.8, 0.22, 1.25, mul(wood, 0.7), wood, 1, 0.05); limb(bed, [0, 0.6, 1.2], [0, 0.55, 2.7], 0.07, 0.05, 5, wood);
  for (const sx of [-1, 1]) limb(wh, [sx * 0.86, 0.5, 0.1], [sx * 0.8, 0.5, 0.1], 0.5, 0.5, 10, mul(wood, 0.6), mul(wood, 0.9));
  limb(top, [0, 1.1, -1.1], [0, 1.1, 1.1], 0.85, 0.85, 9, mul(cloth, 0.8), cloth, { sx: 0.95, sz: 0.62 });
  for (let i = 0; i < 3; i++) blob(bed, (i - 1) * 0.35, 1.05, -0.2, 0.2, 0.17, 0.2, C(0x6a3a20), C(0xb08040), 1);
  const a = mkMesh(bed, M.body, [0, 0, 0], 'caixa'), b = mkMesh(wh, M.body, [0, 0.5, 0.1], 'rodas'), c = mkMesh(top, M.body, [0, 0, 0], 'toldo'); root.add(a, b, c);
  return { root, parts: { bed: a, wheels: b, top: c }, kind: 'carroca', r: 1.5 };
}

// ---------------------------------------------------------------------------------------------
//  Diálogos (pt-BR). Fáceis de trocar: o jogo pode sobrescrever life.dialogue.LINES.
// ---------------------------------------------------------------------------------------------
const LINES = {
  ferreiro: ['Essa bigorna é mais velha que o castelo. Bata nela com respeito!', 'Ferro bom é ferro que já levou muita marretada.', 'Dizem que a Forja Ancestral nunca esfria. Eu acredito.'],
  ferreira: ['Cuidado com as faíscas! Elas mordem.', 'Fiz uma espada hoje. A lâmina saiu gargalhando.', 'De noite a fornalha canta. Você já ouviu?'],
  guarda_portao: ['Alto! ...Ah, é só você. Pode passar.', 'O portão ficou aberto de novo? Quem inventou essa grade...', 'Em dia de tempestade eu fico debaixo da portaria. Sou valente, não burro.'],
  guarda_patrulha: ['Patrulha de rotina. Nada de errado — só um pato, mas isso é assunto de outra pessoa.', 'Se ouvir a corneta, corra para um abrigo!', 'Passo por aqui a cada ronda. O pátio é meu.'],
  guarda_trono: ['Silêncio no salão do trono.', 'A Rainha ouve tudo. Até o que você pensa.', 'Não encoste no trono. Bom, ... a Rainha deixa. Mas finja que eu não disse.'],
  rainha_chama: ['Seja bem-vindo ao meu reino, viajante. Ele é quente, mas o coração é maior.', 'Governar é manter o fogo aceso sem queimar o povo.', 'Já visitou o mirante? Dali o castelo parece uma coroa.'],
  mercador: ['Brasas frescas! Carvão premium! Nada de pimenta no carvão, juro.', 'Compre três tições, leve um faísca de brinde.', 'Ouvi falar de um mercador encapuzado que só aparece à noite, perto da ponte...'],
  mercadora: ['Pimenta de vulcão! Se não arder, devolvo o dinheiro.', 'Tem uma sala de cristais na gruta do oeste — onde o mapa diz "404". Curioso, né?', 'Na praça tem festival quando o céu fica laranja de noite.'],
  cozinheira: ['Sopa de brasa, quentinha! Cuidado, ainda está fervendo desde ontem.', 'Quem brinda na taverna ganha a próxima rodada. Ou queimadura. Depende.', 'Minha receita é segredo. Segredo de estado, na verdade.'],
  aldeao: ['Moro aqui desde antes da última erupção. E da outra.', 'Dizem que há um pato dourado vigiando o canal do oeste. Eu nunca vi, claro. Nunca.', 'Quando chove brasa, a gente fecha as janelas e canta.'],
  aldeaoa: ['O poço dos desejos devolve eco em vez de moedas. Estranho, né?', 'As faíscas noturnas seguem quem anda devagar. Experimente!', 'As aves-de-cinza dormem nas torres. Gosto de vê-las dar voltas de manhã.'],
  crianca: ['Vem brincar! Eu sou a faísca, você é o carvão!', 'Se chegar bem devagar, o lagarto deixa você fazer carinho!', 'Eu vi o vulcão piscar pra mim. Juro!'],
  mensageiro: ['Não posso parar! Mensagem urgente do castelo!', 'Corro daqui até o portal em dois minutos. Não me atrase!', 'Notícia fresca: vem tempestade por aí. Ou não. Sempre digo isso.'],
  sacerdote: ['O vulcão escuta quem escuta o vulcão.', 'Toque no altar com cuidado. Ele acorda de mau humor.', 'Cada erupção é um suspiro do mundo.'],
  guia_mirante: ['Aqui de cima dá pra ver tudo. Olhe pelo telescópio!', 'Quer um marshmallow? A fogueira é por conta da casa.', 'Naquele cume tem algo minúsculo acenando. Todo dia. Eu aceno de volta.'],
  eremita: ['404... Região não encontrada. E mesmo assim estamos aqui.', 'Os cristais contam histórias para quem toca o pedestal.', 'Fique um pouco. A gruta é quieta, e o silêncio é quente.'],
  misterioso: ['Psiu. Quer um mapa? Um pato dourado... a oeste do canal, atrás de uma pedra grande.', 'Eu não vendo nada que você precise. Vendo tudo que você quer.', 'Quando amanhecer, eu nunca estive aqui.'],
  caravaneiro: ['Viemos de longe, de muito além do cânion. Só o cheiro de lava já valeu a viagem!', 'Trazemos tecidos, ferro frio e canecas de néctar.', 'Que castelo! Dá vontade de pedir aumento na Rainha só de olhar.'],
};
const CTX_LINES = {
  tempestade: ['Que tempestade! Procure um abrigo!', 'Os raios acertam o vulcão de propósito, sabia?', 'Vai chover brasa! Fique debaixo de um teto!'],
  chuva: ['Chuva escaldante... meu chapéu agradece.', 'Essa chuva faz o rio de lava subir. Fique longe da margem!'],
  cinzas: ['Brisa de cinzas hoje. Tampe o nariz.'],
  erupcao: ['O vulcão está rugindo! CORRA PARA UM ABRIGO!'],
  festival: ['É noite de festival! Corra pra praça!', 'Viu os fogos? Os melhores do reino!'],
  noite: ['Já é tarde... as faíscas estão saindo.', 'Cuidado no escuro. Tem criaturas brilhando por aí.'],
  alvorecer: ['Bom dia! O sol nasce laranja aqui. Sempre.'],
};
const SECRET = { eremita: 'Você falou comigo cinco vezes. O número 404 não existe... mas você existe. Obrigado.', rainha_chama: 'Entre nós: o Trono tem uma almofada. Ninguém sabe. Agora você sabe.', crianca: 'Psiu... atrás da pedra grande perto do canal oeste tem algo dourado!', mercador: 'O pato dourado é real, e ele me deve dinheiro.', ferreiro: 'Se bater a Bigorna Ancestral 3 vezes seguidas... nada acontece. Mas é divertido.' };

const inHours = (h, [a, b]) => (a <= b ? h >= a && h < b : h >= a || h < b);
const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

export class LifeSystem extends Emitter {
  constructor(o) {
    super();
    this.scene = o.scene; this.cfg = o.config; this.anchors = o.anchors; this.weather = o.weather; this.player = o.playerRef; this.rng = o.rng || Math.random;
    this.ground = o.ground || {}; this.camera = o.camera || null; this.t = 0; this.hour = this.weather?.hour ?? 12;
    this.group = new THREE.Group(); this.group.name = 'vida_reino_fogo'; this.scene.add(this.group);
    this.M = {
      body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.0 }),
      bodyDS: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true }), glowDS: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      halo: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }),
    };
    this.fx = new FX(this.scene);
    this.dialogue = { LINES, CTX_LINES, SECRET };
    this.nodes = new Map(); this.shelterNodes = []; this._buildGraph();
    this.npcs = []; this.fauna = []; this.actors = []; this.activeEvents = []; this.cool = new Map(); this.eventAnchors = [];
    this.festival = null; this.alarmUntil = 0; this.eruptFlee = 0;
    this.nearest = null; this._nearT = 0; this.playerSpeed = 0; this._pp = new THREE.Vector3(); this._ppInit = false;
    this._scanEvents(); this._spawnFauna(); this._spawnNPCs();
    const R = this.cfg.events.random; this._randT = R ? R.minGapSec * 0.6 + this.rng() * (R.maxGapSec - R.minGapSec) * 0.5 : 1e9;
    this.stats = { fauna: this.fauna.length, habitantes: this.npcs.length, nos: this.nodes.size, eventos: this.eventAnchors.length };
    this._bindKeys();
    this._tmpV = new THREE.Vector3();
  }

  // ------------------------------------------------------------------------ grafo de rotas
  _buildGraph() {
    for (const a of this.anchors.values()) {
      if (!a.name.startsWith('ancora_rota_')) continue;
      const id = a.name.slice('ancora_rota_'.length); this.nodes.set(id, { id, pos: a.position.clone(), links: (a.data.links || []).slice() });
    }
    for (const a of this.anchors.values()) {
      if (a.data?.type !== 'abrigo') continue;
      let best = null, bd = 40;
      for (const n of this.nodes.values()) { const d = Math.hypot(n.pos.x - a.position.x, n.pos.z - a.position.z) + Math.abs(n.pos.y - a.position.y) * 2; if (d < bd) { bd = d; best = n; } }
      if (best) this.shelterNodes.push({ node: best.id, anchor: a });
    }
  }
  _nearestNode(pos, filter) {
    let best = null, bd = 1e9;
    for (const n of this.nodes.values()) { if (filter && !filter(n)) continue; const d = Math.hypot(n.pos.x - pos.x, n.pos.z - pos.z) + Math.abs(n.pos.y - pos.y) * 2; if (d < bd) { bd = d; best = n; } }
    return best;
  }
  _path(a, b) {
    if (!this.nodes.has(a) || !this.nodes.has(b)) return null;
    const dist = new Map([[a, 0]]), prev = new Map(), open = new Set([a]);
    while (open.size) {
      let u = null, du = 1e9; for (const id of open) { const d = dist.get(id); if (d < du) { du = d; u = id; } }
      open.delete(u); if (u === b) break; const nu = this.nodes.get(u);
      for (const v of nu.links) { const nv = this.nodes.get(v); if (!nv) continue; const alt = du + nu.pos.distanceTo(nv.pos); if (alt < (dist.get(v) ?? 1e9)) { dist.set(v, alt); prev.set(v, u); open.add(v); } }
    }
    if (!dist.has(b)) return null; const out = []; for (let c = b; c !== undefined; c = prev.get(c)) out.push(c); return out.reverse();
  }
  _resolveNode(id) { if (id && this.nodes.has(id)) return id; const f = this.cfg.fallbacks.habitantesNo; if (this.nodes.has(f)) return f; return this.nodes.keys().next().value; }
  _nearestShelterNode(pos) { let best = null, bd = 1e9; for (const s of this.shelterNodes) { const n = this.nodes.get(s.node), d = Math.hypot(n.pos.x - pos.x, n.pos.z - pos.z) + Math.abs(n.pos.y - pos.y) * 3; if (d < bd) { bd = d; best = s; } } return best; }

  // ------------------------------------------------------------------------ eventos fixos
  _scanEvents() {
    for (const a of this.anchors.values()) {
      if (!a.name.startsWith('ancora_evento_')) continue;
      const eventId = a.data?.eventId || a.name.slice('ancora_evento_'.length);
      this.eventAnchors.push({ anchor: a, eventId, def: this.cfg.events.fixed[eventId] || { prompt: 'Interagir', efeito: 'none', mensagem: '', cooldown: 3 } });
    }
  }

  // ------------------------------------------------------------------------ fauna
  _spawnFauna() {
    const F = this.cfg.fauna; if (!F || F.density <= 0) return;
    const fb = this.cfg.fallbacks.faunaCenters;
    for (const [sp, def] of Object.entries(F.species)) {
      let list = [...this.anchors.values()].filter((a) => a.name.startsWith(def.anchorPrefix));
      if (!list.length) list = fb.map((p, i) => ({ name: 'fallback_' + sp + i, position: new THREE.Vector3(...p), data: { radius: 14 } }));
      for (const a of list) {
        let n = def.perAnchor * F.density; n = Math.floor(n) + (this.rng() < n - Math.floor(n) ? 1 : 0);
        for (let k = 0; k < n && this.fauna.length < F.maxTotal; k++) this._makeFauna(sp, def, a);
      }
    }
  }
  _makeFauna(sp, def, anchor) {
    const rare = def.rareVariant && this.rng() < def.rareVariant.chance;
    let rig; if (sp === 'lagarto_brasa') rig = buildLagarto(this.M, rare); else if (sp === 'escaravelho_forja') rig = buildEscaravelho(this.M); else if (sp === 'ave_cinza') rig = buildAve(this.M); else rig = buildFaisca(this.M);
    const holder = new THREE.Group(); holder.name = 'fauna_' + sp; holder.add(rig.root); holder.scale.setScalar((def.scale || 1) * (rare ? 1.15 : 1)); this.group.add(holder);
    const home = anchor.position.clone(), rad = anchor.data?.radius || 12, a = this.rng() * 6.283, d = this.rng() * rad * 0.6;
    const pos = home.clone(); pos.x += Math.cos(a) * d; pos.z += Math.sin(a) * d;
    if (this.ground.isLava?.(pos.x, pos.z)) { pos.copy(home); }
    pos.y = sp === 'ave_cinza' ? home.y : this._gy(pos.x, pos.z, home.y);
    const f = { kind: 'fauna', id: sp + '_' + this.fauna.length, species: sp, def, rig, holder, home, pos, yaw: this.rng() * 6.283, state: 'idle', timer: this.rng() * 3, target: null, speed: 0, phase: this.rng() * 6.28, seed: this.rng(), rare, hunger: this.rng(), eatT: 0, hideT: 0, react: 0, nome: rare ? def.rareVariant.nome : def.nome,
      orbit: this.rng() * 6.283, dir: this.rng() < 0.5 ? 1 : -1, theta: this.rng() * 6.283, R: def.circleRadius ? lerp(def.circleRadius[0], def.circleRadius[1], this.rng()) : 0, alt: def.altitude ? lerp(def.altitude[0], def.altitude[1], this.rng()) : 0, vis: 1, flee: 0, curAlt: 0 };
    holder.position.copy(pos); this.fauna.push(f); return f;
  }
  _gy(x, z, hint = 0) { const g = this.ground.groundAt ? this.ground.groundAt(x, z, hint) : hint; return Number.isFinite(g) ? g : hint; }

  // ------------------------------------------------------------------------ habitantes
  _spawnNPCs() {
    const H = this.cfg.habitantes; if (!H || !H.enabled || !this.nodes.size) { if (H?.enabled) console.warn('[life] sem ancora_rota_*: habitantes desativados.'); return; }
    const skins = [0x6a3a30, 0x5a2e28, 0x7a4636, 0x4e2a26, 0x80503a];
    let count = 0;
    for (const p of H.populacao) {
      const def = H.roles[p.role]; if (!def) continue;
      for (const nome of p.nomes) {
        if (count >= H.maxTotal) break; if (this.rng() > H.density && count > 6) continue;
        this._makeNPC({ ...def, id: p.role, skin: '#' + skins[(count * 7 + 3) % skins.length].toString(16).padStart(6, '0') }, nome, p.role); count++;
      }
    }
  }
  _makeNPC(def, nome, role, extra = {}) {
    const rig = buildNPC(this.M, def, hashStr(nome) * 10);
    const holder = new THREE.Group(); holder.name = 'habitante_' + nome.replace(/\s+/g, '_'); holder.add(rig.root); this.group.add(holder);
    const n = { kind: 'npc', id: role + '_' + nome, nome, role, def, rig, holder, pos: new THREE.Vector3(), yaw: this.rng() * 6.28, path: [], destNode: null, act: 'idle', phase: this.rng() * 6.28, speedMul: 1, patrolIdx: 0, talks: 0, lastLine: '', segA: null, segB: null, segLen: 1, override: null, bow: 0, strikeT: 0, script: extra.script || null, scriptIdx: 0, scriptWait: 0, temp: !!extra.temp, glowT: 0, vis: true, seed: hashStr(nome) };
    const first = this._desire(n, this.weather?.hour ?? 12);
    const node = this.nodes.get(this._resolveNode(first.node)); n.pos.copy(node.pos); n.destNode = node.id; n.act = first.act; holder.position.copy(n.pos);
    this.npcs.push(n); return n;
  }
  /** O que o habitante quer fazer agora? { node, act, run } */
  _desire(n, hour) {
    const W = this.weather?.state || {}, H = this.cfg.habitantes, now = this.t;
    if (n.script) { const st = n.script[Math.min(n.scriptIdx, n.script.length - 1)]; return { node: st.node, act: st.act || 'idle' }; }
    if (n.override && now < n.override.until) return n.override;
    const guard = !!n.def.armadura;
    if (this.eruptFlee > now && !guard) { const s = this._nearestShelterNode(n.pos); return { node: s ? s.node : n.destNode, act: 'abrigado', run: true }; }
    if (this.alarmUntil > now && guard) return { node: 'portao', act: 'vigiar', run: true };
    if (this.festival && !guard) { const ring = ['praca_o', 'praca_l', 'praca_s', 'merc_o', 'merc_l', 'praca_n'], k = Math.floor(n.seed * 997) % ring.length; return { node: ring[k], act: 'festa' }; }
    if (W.isStorm && !guard && n.role !== 'sacerdote' && n.role !== 'eremita') { const s = this._nearestShelterNode(n.pos); if (s) return { node: s.node, act: 'abrigado', run: false }; }
    if (W.isRaining && !W.isStorm && (n.def.crianca || n.role === 'mercador' || n.role === 'mercadora') ) { const s = this._nearestShelterNode(n.pos); if (s) return { node: s.node, act: 'abrigado' }; }
    const sch = n.def.schedule; let cur = sch[0];
    for (const e of sch) if (hour >= e[0]) cur = e;
    let node = cur[1];
    if (node === 'PATRULHA') { const pl = n.def.patrol; if (this.nodes.has(n.destNode) && pl.includes(n.destNode) && n.path.length) node = n.destNode; else { if (!n.path.length && pl.includes(n.destNode)) n.patrolIdx = (pl.indexOf(n.destNode) + 1) % pl.length; node = pl[n.patrolIdx % pl.length]; } }
    return { node, act: cur[2] };
  }
  _route(n, destId) {
    destId = this._resolveNode(destId); n.destNode = destId;
    const start = this._nearestNode(n.pos); if (!start) return;
    const ids = this._path(start.id, destId);
    n.path = []; if (!ids) { n.path = [this.nodes.get(destId).pos]; return; }
    if (n.pos.distanceTo(start.pos) > 1.2) n.path.push(start.pos);
    for (const id of ids) n.path.push(this.nodes.get(id).pos);
    n.segA = n.pos.clone(); n.segB = null;
  }

  // ------------------------------------------------------------------------ loop
  update(dt, camera) {
    dt = Math.min(dt, 0.1); this.t += dt; if (camera) this.camera = camera;
    const W = this.weather?.state || {}, hour = this.weather?.hour ?? this.hour, pp = this.player?.position; this.hour = hour;
    if (pp) { if (!this._ppInit) { this._pp.copy(pp); this._ppInit = true; } const sp = Math.hypot(pp.x - this._pp.x, pp.z - this._pp.z) / Math.max(dt, 1e-3); this.playerSpeed = lerp(this.playerSpeed, Math.min(sp, 30), 1 - Math.exp(-dt * 6)); this._pp.copy(pp); }
    for (let i = this.npcs.length - 1; i >= 0; i--) { const n = this.npcs[i]; this._npcUpdate(n, dt, hour, W, pp); if (n.done) this._removeNPC(i); }
    for (const f of this.fauna) this._faunaUpdate(f, dt, hour, W, pp);
    this._eventsUpdate(dt, W, hour, pp);
    this.fx.update(dt);
    this._nearT -= dt; if (this._nearT <= 0) { this._nearT = 0.1; this._updateNearest(); }
  }

  _removeNPC(i) { const n = this.npcs[i]; this.group.remove(n.holder); n.holder.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); this.npcs.splice(i, 1); }

  // ---- habitantes
  _npcUpdate(n, dt, hour, W, pp) {
    const H = this.cfg.habitantes, d = this._desire(n, hour), dest = this._resolveNode(d.node);
    if (dest !== n.destNode) this._route(n, dest);
    const speed = (n.def.velocidade || 1.4) * (d.run ? 2.2 : 1); n.curSpeed = speed;
    let moving = false;
    if (n.path.length) {
      const tgt = n.path[0];
      if (n.segB !== tgt) { n.segA = n.pos.clone(); n.segB = tgt; n.segLen = Math.max(0.05, Math.hypot(tgt.x - n.pos.x, tgt.z - n.pos.z)); }
      const dx = tgt.x - n.pos.x, dz = tgt.z - n.pos.z, dist = Math.hypot(dx, dz), step = speed * dt;
      if (dist <= step + 0.05) { n.pos.copy(tgt); n.path.shift(); n.segB = null; }
      else { n.pos.x += (dx / dist) * step; n.pos.z += (dz / dist) * step; n.pos.y = lerp(n.segA.y, tgt.y, clamp(1 - (dist - step) / n.segLen, 0, 1)); n.yawT = Math.atan2(dx, dz); moving = true; }
    }
    if (!moving && !n.path.length) {
      n.act = d.act;
      if (n.script) { const st = n.script[Math.min(n.scriptIdx, n.script.length - 1)]; if (st && n.destNode === this._resolveNode(st.node)) { n.scriptWait += dt; if (n.scriptWait >= (st.wait || 0)) { n.scriptWait = 0; if (n.scriptIdx < n.script.length - 1) n.scriptIdx++; else n.done = true; } } }
    } else n.act = 'andar';
    n.running = !!d.run;
    const dpl = pp ? Math.hypot(pp.x - n.pos.x, pp.z - n.pos.z) : 0;
    if (moving) n.yaw += angDiff(n.yaw, n.yawT) * (1 - Math.exp(-dt * 8));
    else if (pp && dpl < H.greetRange && !['dormir', 'festa', 'abrigado'].includes(n.act)) n.yaw += angDiff(n.yaw, Math.atan2(pp.x - n.pos.x, pp.z - n.pos.z)) * (1 - Math.exp(-dt * 3.5));
    n.vis = dpl < H.cullDistance; n.holder.visible = n.vis;
    n.holder.position.copy(n.pos); n.holder.rotation.y = n.yaw;
    if (n.vis) this._npcPose(n, dt, moving);
  }

  _npcPose(n, dt, moving) {
    const P = n.rig.parts, s = n.rig.s, t = this.t, sd = n.seed * 6.28, root = n.rig.root;
    root.rotation.set(0, 0, 0); root.position.set(0, 0, 0);
    for (const k of ['legL', 'legR', 'armL', 'armR']) P[k].rotation.set(0, 0, 0);
    if (moving) {
      n.phase += dt * (n.curSpeed || 1.4) * 3.4 / Math.max(0.6, s); const a = Math.sin(n.phase) * (n.running ? 1.05 : 0.72);
      P.legL.rotation.x = a; P.legR.rotation.x = -a; P.armL.rotation.x = -a * 0.85; P.armR.rotation.x = a * 0.85; root.position.y = Math.abs(Math.sin(n.phase)) * 0.05 * s * (n.running ? 1.8 : 1);
      if (n.running) root.rotation.x = 0.12;
    } else {
      const act = n.act;
      switch (act) {
        case 'dormir': root.rotation.x = -Math.PI / 2; root.position.y = 0.2 * s; root.position.z = -0.1 * s; break;
        case 'forjar': {
          const w = Math.sin(t * 5 + sd); P.armR.rotation.x = -1.25 + w * 0.95; P.armL.rotation.x = -0.85; root.rotation.x = 0.08 + Math.max(0, -w) * 0.1;
          if ((n._pw ?? 0) > 0.7 && w <= 0.7) { const f = this._tmpV.set(Math.sin(n.yaw) * 0.7 * s, 1.0 * s, Math.cos(n.yaw) * 0.7 * s).add(n.pos); this.fx.burst(f, { count: 7, speed: 3.6, life: 0.7, size: 0.22, gravity: 8 }); if (this.player && n.pos.distanceTo(this.player.position) < 30) this.emit('sfx', { name: 'clang', pos: n.pos }); }
          n._pw = w; break;
        }
        case 'cozinhar': P.armR.rotation.x = -0.95 + Math.sin(t * 3 + sd) * 0.3; P.armL.rotation.x = -0.7; break;
        case 'vender': { const wv = Math.sin(t * 0.7 + sd * 3) > 0.82; if (wv) { P.armR.rotation.z = -2.5 + Math.sin(t * 9) * 0.3; } else { P.armR.rotation.x = -0.5; P.armL.rotation.x = -0.4; } root.position.y = Math.sin(t * 1.6 + sd) * 0.012 * s; break; }
        case 'festa': { const j = Math.abs(Math.sin(t * 4 + sd)); root.position.y = j * 0.2 * s; root.rotation.y = Math.sin(t * 2 + sd) * 0.5; P.armL.rotation.x = -2.6 * (0.5 + 0.5 * Math.sin(t * 4 + sd)); P.armR.rotation.x = -2.6 * (0.5 - 0.5 * Math.sin(t * 4 + sd)); P.legL.rotation.x = Math.sin(t * 8 + sd) * 0.3; P.legR.rotation.x = -Math.sin(t * 8 + sd) * 0.3; break; }
        case 'orar': root.position.y = -0.28 * s; P.legL.rotation.x = P.legR.rotation.x = -1.25; P.armL.rotation.x = P.armR.rotation.x = -2.7; root.rotation.x = Math.sin(t * 0.8) * 0.06; break;
        case 'meditar': root.position.y = -0.46 * s; P.legL.rotation.x = P.legR.rotation.x = -1.5; P.armL.rotation.x = P.armR.rotation.x = -0.7; root.position.y += Math.sin(t * 1.1) * 0.01; break;
        case 'brincar': { const hp = Math.abs(Math.sin(t * 5 + sd)); root.position.y = hp * 0.34 * s; P.armL.rotation.x = P.armR.rotation.x = -2.4 * hp; P.legL.rotation.x = -hp * 0.5; P.legR.rotation.x = hp * 0.5; break; }
        case 'beber': P.armR.rotation.x = -1.4 - 0.6 * Math.max(0, Math.sin(t * 1.1 + sd)); break;
        case 'comer': P.armR.rotation.x = -1.7 + Math.sin(t * 4 + sd) * 0.25; break;
        case 'banquete': P.armR.rotation.x = -1.3 - 0.5 * Math.max(0, Math.sin(t * 0.9 + sd)); P.armL.rotation.x = -0.4; break;
        case 'assar': P.armR.rotation.x = -1.25; P.armL.rotation.x = -0.25; break;
        case 'observar': P.armR.rotation.x = -2.0; P.armL.rotation.x = -0.2; break;
        case 'abrigado': P.armL.rotation.x = P.armR.rotation.x = -1.15; root.rotation.x = 0.14; root.position.y = Math.sin(t * 9 + sd) * 0.006 * s; break;
        case 'vigiar': case 'patrulhar': P.armL.rotation.x = -0.05; root.position.y = Math.sin(t * 1.2 + sd) * 0.006 * s; break;
        default: root.position.y = Math.sin(t * 1.5 + sd) * 0.01 * s;
      }
    }
    if (n.bow > 0) { n.bow -= dt; root.rotation.x += Math.sin(clamp(n.bow / 3, 0, 1) * Math.PI) * 0.75; }
  }

  // ---- fauna
  _faunaUpdate(f, dt, hour, W, pp) {
    const F = this.cfg.fauna, def = f.def, dxp = pp ? pp.x - f.pos.x : 1e4, dzp = pp ? pp.z - f.pos.z : 1e4, dp = Math.hypot(dxp, dzp);
    if (dp > F.simDistance) { f.holder.visible = false; return; }
    f.dp = dp; f.holder.visible = dp < F.cullDistance;
    if (f.species === 'ave_cinza') return this._birdUpdate(f, dt, hour, W, pp, dp);
    if (f.species === 'faisca_noturna') return this._sparkUpdate(f, dt, hour, W, pp, dp);
    this._crawlerUpdate(f, dt, hour, W, pp, dp, dxp, dzp);
  }

  _moveGround(f, target, speed, dt) {
    const dx = target.x - f.pos.x, dz = target.z - f.pos.z, dist = Math.hypot(dx, dz);
    if (dist < 0.25) return true;
    const step = Math.min(dist, speed * dt), nx = f.pos.x + (dx / dist) * step, nz = f.pos.z + (dz / dist) * step;
    if (this.ground.isLava?.(nx, nz)) return true;
    f.pos.x = nx; f.pos.z = nz; f.yawT = Math.atan2(dx, dz); f.speed = speed; return false;
  }

  _crawlerUpdate(f, dt, hour, W, pp, dp, dxp, dzp) {
    const def = f.def, F = this.cfg.fauna, P = f.rig.parts, t = this.t;
    const active = inHours(hour, def.activeHours), storm = W.isStorm || (W.rain ?? 0) > 0.6 || W.erupting;
    const fleeR = (def.fleeRadius || 0) * clamp(this.playerSpeed / 5, 0.25, 1);
    f.speed = 0; f.timer -= dt; if (f.react > 0) f.react -= dt;
    let state = f.state;
    if (F.fleeFromPlayer && fleeR > 0 && dp < fleeR && state !== 'sleep') {
      if (state !== 'flee') f.react = 0.35;
      state = 'flee'; f.flee = 2.4; const k = dp || 1; f.target = new THREE.Vector3(f.pos.x - (dxp / k) * 11 + (this.rng() - 0.5) * 4, f.pos.y, f.pos.z - (dzp / k) * 11 + (this.rng() - 0.5) * 4);
    } else if (state === 'flee') { f.flee -= dt; if (f.flee <= 0) { state = 'idle'; f.timer = 1 + this.rng() * 2; } }
    if (state !== 'flee') {
      if (!active) state = 'sleep';
      else if (storm && def.shelterOnStorm) {
        if (state !== 'shelter' && state !== 'hide') { const sh = this._nearestShelterAnchor(f.pos, 90); if (sh) { f.target = sh.position.clone(); state = 'shelter'; } else state = 'hide'; }
      } else if (state === 'sleep' || state === 'shelter' || state === 'hide') { state = 'idle'; f.timer = 0.5 + this.rng() * 2; }
      else if (f.timer <= 0) {
        const r = this.rng(); f.hunger += 0.12;
        const food = def.eatsAt && f.hunger > 0.7 ? this._nearestAnchor(def.eatsAt, f.pos, 50) : null;
        if (food) { f.target = food.position.clone(); state = 'forage'; f.timer = 14; }
        else if (def.sunbathe && W.weatherId === 'calor_radiante' && r < 0.4) { state = 'sun'; f.timer = 6 + this.rng() * 8; }
        else if (r < 0.62) { const a = this.rng() * 6.28, d = 2 + this.rng() * def.wander; f.target = new THREE.Vector3(f.home.x + Math.cos(a) * d, f.pos.y, f.home.z + Math.sin(a) * d); state = 'wander'; f.timer = 12; }
        else { state = 'idle'; f.timer = 2 + this.rng() * 4; }
      }
    }
    // execução
    const walk = def.speed, run = def.runSpeed || def.speed * 3;
    if (state === 'flee') { this._moveGround(f, f.target, run, dt); }
    else if (state === 'wander' || state === 'forage' || state === 'shelter') {
      const arrived = this._moveGround(f, f.target, walk, dt);
      if (arrived) { if (state === 'forage') { state = 'eat'; f.timer = 4 + this.rng() * 3; f.hunger = 0; } else if (state === 'shelter') { state = 'hide'; } else { state = 'idle'; f.timer = 1.5 + this.rng() * 3; } }
    } else if (state === 'sleep' && Math.hypot(f.home.x - f.pos.x, f.home.z - f.pos.z) > 1.5) this._moveGround(f, f.home, walk, dt);
    else if (state === 'eat') { if (f.timer <= 0) { state = 'idle'; f.timer = 1; } else if (this.rng() < dt * 1.6) this.fx.burst(this._tmpV.set(f.pos.x, f.pos.y + 0.1, f.pos.z), { count: 2, speed: 1.6, life: 0.6, size: 0.14, gravity: 4 }); }
    f.state = state;
    // terreno + orientação
    f.pos.y = lerp(f.pos.y, this._gy(f.pos.x, f.pos.z, f.pos.y), 1 - Math.exp(-dt * 16));
    if (f.speed > 0) f.yaw += angDiff(f.yaw, f.yawT) * (1 - Math.exp(-dt * (state === 'flee' ? 14 : 7)));
    else if (pp && dp < 14 && state === 'idle') f.yaw += angDiff(f.yaw, Math.atan2(pp.x - f.pos.x, pp.z - f.pos.z)) * (1 - Math.exp(-dt * 1.2));
    f.holder.position.copy(f.pos); f.holder.rotation.y = f.yaw;
    if (!f.holder.visible) return;
    // animação
    f.phase += dt * (f.speed > 0 ? f.speed * (f.species === 'lagarto_brasa' ? 4.2 : 6.5) : 0);
    const root = f.rig.root, sleepy = state === 'sleep' || state === 'hide', ph = f.phase;
    root.scale.y = lerp(root.scale.y, sleepy ? 0.72 : state === 'sun' ? 0.88 : 1, 1 - Math.exp(-dt * 5));
    root.position.y = f.speed > 0 ? Math.abs(Math.sin(ph)) * 0.015 : 0;
    root.rotation.x = state === 'eat' ? 0.25 + Math.sin(t * 7 + f.seed * 9) * 0.15 : f.react > 0 ? -0.35 : 0;
    if (f.species === 'lagarto_brasa') {
      P.legA.rotation.x = Math.sin(ph) * 0.7; P.legB.rotation.x = -Math.sin(ph) * 0.7;
      P.tail.rotation.y = f.speed > 0 ? Math.sin(ph * 0.5) * 0.55 : Math.sin(t * 1.3 + f.seed * 9) * (sleepy ? 0.02 : 0.2);
      if (f.rare && this.rng() < dt * 5) this.fx.emit(f.pos.x + (this.rng() - 0.5) * 0.4, f.pos.y + 0.3, f.pos.z + (this.rng() - 0.5) * 0.4, 0, 0.6, 0, C(0xffe080), 0.18, 0.9, -0.4);
    } else { P.legL.rotation.x = Math.sin(ph) * 0.5; P.legR.rotation.x = -Math.sin(ph) * 0.5; P.glow.visible = !sleepy; }
  }

  _birdUpdate(f, dt, hour, W, pp, dp) {
    const def = f.def, P = f.rig.parts, t = this.t, active = inHours(hour, def.activeHours) && !(W.isStorm || (W.rain ?? 0) > 0.7 || W.erupting);
    const prev = this._tmpV.copy(f.pos); let tx, ty, tz;
    if (active) {
      f.theta += f.dir * (def.speed / f.R) * dt;
      const cx = f.home.x + Math.cos(f.seed * 6.28) * f.R * 0.35, cz = f.home.z + Math.sin(f.seed * 6.28) * f.R * 0.35;
      const lift = def.thermalLover ? (W.thermal ?? 0) * 16 * (0.5 + 0.5 * Math.sin(t * 0.06 + f.seed * 9)) : 0;
      tx = cx + Math.cos(f.theta) * f.R; tz = cz + Math.sin(f.theta) * f.R; ty = f.home.y + f.alt + lift + Math.sin(t * 0.35 + f.seed * 7) * 3; f.state = 'fly';
    } else { tx = f.home.x; ty = f.home.y + 0.1; tz = f.home.z; f.state = 'perch'; }
    const dx = tx - f.pos.x, dy = ty - f.pos.y, dz = tz - f.pos.z, dist = Math.hypot(dx, dy, dz);
    let speed = def.speed * (active ? 1 : 1.35); const step = speed * dt;
    if (dist < 0.15) { f.pos.set(tx, ty, tz); f.landed = true; } else { f.landed = false; if (active && dist < 14) f.pos.lerp(this._tgt || (this._tgt = new THREE.Vector3()).set(tx, ty, tz), 1 - Math.exp(-dt * 3)); else { const k = Math.min(1, step / dist); f.pos.x += dx * k; f.pos.y += dy * k; f.pos.z += dz * k; } }
    const vx = f.pos.x - prev.x, vz = f.pos.z - prev.z, vy = f.pos.y - prev.y, moving = Math.hypot(vx, vz) > 1e-4;
    let yawT = f.yaw; if (moving) yawT = Math.atan2(vx, vz); const dy2 = angDiff(f.yaw, yawT); f.yaw += dy2 * (1 - Math.exp(-dt * 4));
    f.holder.position.copy(f.pos); f.holder.rotation.y = f.yaw; f.holder.rotation.z = f.landed ? 0 : clamp(-dy2 * 1.2, -0.7, 0.7);
    f.holder.rotation.x = f.landed ? 0 : clamp(-vy / Math.max(dt, 1e-3) * 0.03, -0.5, 0.5);
    if (!f.holder.visible) return;
    if (f.landed) { P.wingL.rotation.z = 1.3; P.wingR.rotation.z = -1.3; f.holder.position.y += Math.sin(t * 1.2 + f.seed * 9) * 0.005; }
    else { const glide = clamp((W.thermal ?? 0) * 1.4, 0, 0.85) + 0.15 * Math.sin(t * 0.4 + f.seed * 9); f.phase += dt * (glide > 0.6 ? 2.2 : 9.5); const amp = 0.12 + 0.62 * (1 - clamp(glide, 0, 0.9)); P.wingL.rotation.z = Math.sin(f.phase) * amp; P.wingR.rotation.z = -Math.sin(f.phase) * amp; }
  }

  _sparkUpdate(f, dt, hour, W, pp, dp) {
    const def = f.def, t = this.t, elev = W.sunElevation ?? -1, night = smooth(0.08, -0.12, elev), rainHide = 1 - clamp(((W.rain ?? 0) - 0.4) / 0.4, 0, 1);
    f.vis = lerp(f.vis, night * rainHide, 1 - Math.exp(-dt * 1.5)); f.holder.visible = f.holder.visible && f.vis > 0.03;
    if (f.vis < 0.03) return;
    let tx, tz, ty;
    const follow = def.followsPlayerAtNight && pp && dp < 24 && f.seed < 0.66 && this.playerSpeed < 7;
    if (follow) { f.orbit += dt * 0.9; const rr = 2.8 + f.seed * 2.2; tx = pp.x + Math.cos(f.orbit + f.seed * 6) * rr; tz = pp.z + Math.sin(f.orbit + f.seed * 6) * rr; ty = pp.y + 1.2 + f.seed * 1.8 + Math.sin(t * 2 + f.seed * 9) * 0.4; }
    else {
      if (!f.target || f.timer <= 0) { const a = this.rng() * 6.28, d = this.rng() * def.wander; f.target = new THREE.Vector3(f.home.x + Math.cos(a) * d, 0, f.home.z + Math.sin(a) * d); f.hy = def.hover[0] + this.rng() * (def.hover[1] - def.hover[0]); f.timer = 2.5 + this.rng() * 4; }
      f.timer -= dt; tx = f.target.x; tz = f.target.z; ty = this._gy(tx, tz, f.home.y) + (f.hy || 2) + Math.sin(t * 1.7 + f.seed * 9) * 0.3;
      if (pp && dp < def.fleeRadius) { const k = dp || 1; tx = f.pos.x - ((pp.x - f.pos.x) / k) * 8; tz = f.pos.z - ((pp.z - f.pos.z) / k) * 8; }
    }
    const dx = tx - f.pos.x, dy = ty - f.pos.y, dz = tz - f.pos.z, dist = Math.hypot(dx, dy, dz) || 1, sp = def.speed * (follow ? 1.8 : 1), k = Math.min(1, (sp * dt) / dist);
    f.pos.x += dx * k + Math.sin(t * 3.1 + f.seed * 20) * 0.01; f.pos.y += dy * k; f.pos.z += dz * k;
    f.holder.position.copy(f.pos); const pulse = 1 + 0.2 * Math.sin(t * 7 + f.seed * 30);
    f.rig.parts.core.scale.setScalar(f.vis * pulse); f.rig.parts.halo.scale.setScalar(f.vis * (1.2 + 0.4 * Math.sin(t * 3 + f.seed * 9)));
    f.rig.parts.core.rotation.y += dt * 2; f.holder.visible = f.holder.visible && true;
    if (this.rng() < dt * 5 * f.vis) this.fx.emit(f.pos.x, f.pos.y, f.pos.z, (this.rng() - 0.5) * 0.4, 0.2, (this.rng() - 0.5) * 0.4, C(0xffb050), 0.16, 0.9, -0.1);
  }
  _nearestAnchor(prefix, pos, maxD) { let best = null, bd = maxD; for (const a of this.anchors.values()) { if (!a.name.startsWith(prefix)) continue; const d = Math.hypot(a.position.x - pos.x, a.position.z - pos.z); if (d < bd) { bd = d; best = a; } } return best; }
  _nearestShelterAnchor(pos, maxD) { let best = null, bd = maxD; for (const a of this.anchors.values()) { if (a.data?.type !== 'abrigo') continue; const d = Math.hypot(a.position.x - pos.x, a.position.z - pos.z); if (d < bd && Math.abs(a.position.y - pos.y) < 14) { bd = d; best = a; } } return best; }

  // ------------------------------------------------------------------------ interação (tecla E)
  _updateNearest() {
    const pp = this.player?.position; if (!pp) { this.nearest = null; return; }
    const range = this.cfg.events.interactRange, now = this.t; let best = null, bs = 1e9;
    const consider = (kind, id, label, dist, rg, ref, extra) => { if (dist > rg) return; const sc = dist / rg; if (sc < bs) { bs = sc; best = { kind, id, label, dist, range: rg, ref, ...extra }; } };
    for (const ea of this.eventAnchors) {
      const a = ea.anchor; if (Math.abs(pp.y - a.position.y) > 10) continue;
      const d = Math.hypot(pp.x - a.position.x, pp.z - a.position.z), cd = (this.cool.get(ea.eventId) || 0) > now;
      consider('evento', ea.eventId, '[E] ' + ea.def.prompt + (cd ? ' (recarregando)' : ''), d, Math.max(a.data?.radius || 5, range), ea, { eventId: ea.eventId, nome: a.data?.nome || ea.eventId, cooldown: cd });
    }
    for (const f of this.fauna) {
      if (!f.holder.visible || !f.def.interact || (f.species === 'faisca_noturna' && f.vis < 0.4)) continue;
      const d = Math.hypot(pp.x - f.pos.x, pp.z - f.pos.z) + Math.abs(pp.y - f.pos.y) * (f.species === 'ave_cinza' ? 0.4 : 0.2);
      const evId = f.rare && f.def.rareVariant?.evento ? f.def.rareVariant.evento : f.def.interact.eventId, ed = this.cfg.events.fixed[evId];
      consider('fauna', f.id, '[E] ' + (f.rare && ed ? ed.prompt : f.def.interact.label), d, f.def.interact.range * (f.species === 'ave_cinza' ? 3 : 1), f, { eventId: evId, nome: f.nome });
    }
    for (const n of this.npcs) { if (!n.vis || n.act === 'dormir') continue; const d = Math.hypot(pp.x - n.pos.x, pp.z - n.pos.z) + Math.abs(pp.y - n.pos.y) * 0.5; consider('npc', n.id, '[E] Conversar com ' + n.nome, d, 3.8, n, { nome: n.nome }); }
    this.nearest = best;
  }
  _nearestAny() {
    const pp = this.player?.position; if (!pp) return null; let best = null, bd = 1e9;
    const take = (kind, id, label, d, ref, extra) => { if (d < bd) { bd = d; best = { kind, id, label, dist: d, ref, ...extra }; } };
    for (const ea of this.eventAnchors) take('evento', ea.eventId, '[E] ' + ea.def.prompt, Math.hypot(pp.x - ea.anchor.position.x, pp.z - ea.anchor.position.z), ea, { eventId: ea.eventId, nome: ea.anchor.data?.nome || ea.eventId });
    for (const f of this.fauna) { if (!f.def.interact) continue; take('fauna', f.id, '[E] ' + f.def.interact.label, Math.hypot(pp.x - f.pos.x, pp.z - f.pos.z) + 15, f, { eventId: f.def.interact.eventId, nome: f.nome }); }
    for (const n of this.npcs) take('npc', n.id, '[E] Conversar com ' + n.nome, Math.hypot(pp.x - n.pos.x, pp.z - n.pos.z) + 30, n, { nome: n.nome });
    return best;
  }
  /** Tecla E. Retorna { interact, event } ou null. */
  interact(opts = {}) {
    const force = !!opts.force, source = opts.source || 'interact'; let tgt = this.nearest;
    if (!tgt && force) tgt = this._nearestAny(); if (!tgt) return null;
    let eventPayload = null, extra = {};
    if (tgt.kind === 'evento') eventPayload = this._fireEvent(tgt.eventId, { source, anchor: tgt.ref.anchor, force });
    else if (tgt.kind === 'fauna') { this._faunaReact(tgt.ref); eventPayload = this._fireEvent(tgt.eventId, { source, pos: tgt.ref.pos, force }); }
    else if (tgt.kind === 'npc') extra = this._talk(tgt.ref);
    const ip = { kind: tgt.kind, id: tgt.id, nome: tgt.nome, eventId: tgt.eventId || null, source, ...extra };
    this.emit('interact', ip); this.cfg.callbacks?.onInteract?.(ip);
    return { interact: ip, event: eventPayload };
  }
  /** Simula o [E] no evento/criatura/habitante mais próximo (ignora o alcance). Útil para testar callbacks. */
  simulateInteract() { return this.interact({ force: true, source: 'test' }); }

  _talk(n) {
    const L = this.dialogue.LINES, K = this.dialogue.CTX_LINES, S = this.dialogue.SECRET, W = this.weather?.state || {};
    let pool = [...(L[n.role] || L.aldeao)], segredo = false, line;
    if (this.eruptFlee > this.t) pool = [...K.erupcao]; else if (W.isStorm) pool.push(...K.tempestade, ...K.tempestade); else if (W.isRaining) pool.push(...K.chuva); else if (W.weatherId === 'brisa_cinzas' && this.rng() < 0.4) pool.push(...K.cinzas);
    if (this.festival) pool.push(...K.festival); if (W.isNight) pool.push(...K.noite); else if (W.phase === 'amanhecer') pool.push(...K.alvorecer);
    n.talks++;
    if (n.talks === 5 && S[n.role]) { line = S[n.role]; segredo = true; }
    else { do { line = pool[(this.rng() * pool.length) | 0]; } while (line === n.lastLine && pool.length > 1); }
    n.lastLine = line;
    this.emit('toast', { title: n.nome, text: line, kind: segredo ? 'segredo' : 'dialogo' });
    return { line, segredo, role: n.role, atividade: n.act };
  }
  _faunaReact(f) {
    const p = f.pos;
    if (f.species === 'lagarto_brasa') { f.state = 'idle'; f.timer = 5; f.react = 0.3; this.fx.burst(this._tmpV.set(p.x, p.y + 0.4, p.z), { count: 14, speed: 2, life: 1.1, size: 0.26, gravity: -1, colors: [C(0xff9a50), C(0xffd0a0)] }); }
    else if (f.species === 'escaravelho_forja') { f.state = 'flee'; f.flee = 2; const a = this.rng() * 6.28; f.target = new THREE.Vector3(p.x + Math.cos(a) * 8, p.y, p.z + Math.sin(a) * 8); this.fx.burst(this._tmpV.set(p.x, p.y + 0.2, p.z), { count: 10, speed: 3, life: 0.5, size: 0.2 }); }
    else if (f.species === 'faisca_noturna') { this.fx.burst(this._tmpV.set(p.x, p.y, p.z), { count: 26, speed: 3.5, life: 1.2, size: 0.3, gravity: 0, colors: [C(0xffb050), C(0xfff0b0)] }); f.target = null; f.timer = 0; f.pos.x += (this.rng() - 0.5) * 12; f.pos.z += (this.rng() - 0.5) * 12; }
  }

  // ------------------------------------------------------------------------ eventos
  /** Dispara um evento por id (usa a âncora ancora_evento_* se existir). Para testes e missões. */
  triggerEvent(id, opts = {}) {
    const ea = this.eventAnchors.find((e) => e.eventId === id);
    const p = this._fireEvent(id, { source: opts.source || 'test', anchor: ea?.anchor, pos: ea ? undefined : this.player?.position, force: opts.force !== false });
    return p;
  }
  _fireEvent(id, ctx = {}) {
    const def = this.cfg.events.fixed[id] || ctx.def; if (!def) { console.warn('[life] evento sem definição:', id); return null; }
    if (!ctx.force && (this.cool.get(id) || 0) > this.t) { this.emit('toast', { title: def.nome || id, text: 'Ainda recarregando…', kind: 'info' }); return { eventId: id, bloqueado: true }; }
    this.cool.set(id, this.t + (def.cooldown || 5));
    const pos = ctx.anchor ? ctx.anchor.position.clone() : (ctx.pos ? ctx.pos.clone() : (this.player?.position?.clone() || new THREE.Vector3()));
    let msg = def.mensagem || ''; if (msg.includes('{desejo}')) { const d = this.cfg.events.efeitos.desejos; msg = msg.replace('{desejo}', d[(this.rng() * d.length) | 0]); }
    this._effect(def.efeito, pos, id);
    const W = this.weather?.state || {};
    const payload = { eventId: id, nome: ctx.anchor?.data?.nome || def.nome || id, mensagem: msg, source: ctx.source || 'interact', tipo: ctx.tipo || 'fixo', segredo: !!def.segredo, anchor: ctx.anchor?.name || null, position: { x: pos.x, y: pos.y, z: pos.z }, hora: W.clock, clima: W.weatherId };
    this.emit('event', payload); this.cfg.callbacks?.onEventTrigger?.(payload);
    this.emit('toast', { title: payload.nome, text: msg, kind: def.segredo ? 'segredo' : 'evento' });
    return payload;
  }
  _effect(name, pos, id) {
    const fx = this.fx, up = (y) => new THREE.Vector3(pos.x, pos.y + y, pos.z), W = this.weather, G = C(0xffc040), O = C(0xff7a1a), R = C(0xd8281a);
    switch (name) {
      case 'brasas': fx.burst(up(2), { count: 70, speed: 7, colors: [O, G], life: 1.8 }); this.emit('sfx', { name: 'chime' }); break;
      case 'pulso_calor': for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.283; fx.emit(pos.x, pos.y + 0.4, pos.z, Math.cos(a) * 7, 0.6, Math.sin(a) * 7, i % 2 ? O : R, 0.5, 1.1, 0, 1.2); } break;
      case 'coroa': fx.burst(up(5), { count: 120, speed: 9, colors: [G, C(0xfff0b0)], life: 2.2, gravity: 4 }); if (W) W.flash = Math.max(W.flash, 0.3); for (const n of this.npcs) if (n.pos.distanceTo(pos) < 70) n.bow = 3.2; this.emit('sfx', { name: 'fanfarra' }); break;
      case 'martelada': fx.burst(up(1.5), { count: 140, speed: 13, colors: [G, O, C(0xfff0b0)], life: 1.4, gravity: 12 }); this.emit('shake', { amp: 0.35, dur: 0.5 }); this.emit('sfx', { name: 'clang' }); for (const n of this.npcs) if (n.act === 'forjar' && n.pos.distanceTo(pos) < 40) n.yaw = Math.atan2(pos.x - n.pos.x, pos.z - n.pos.z); break;
      case 'erupcao_menor': W?.triggerEruption(18); this.eruptFlee = this.t + 10; this.emit('shake', { amp: 0.5, dur: 3 }); this.emit('sfx', { name: 'rumble' }); break;
      case 'cristais': fx.burst(up(2), { count: 90, speed: 6, colors: [C(0xff4a8a), C(0xffa030), C(0xffe0a0), C(0xff7a50)], life: 2, gravity: 1 }); this.emit('sfx', { name: 'chime' }); break;
      case 'quack': fx.burst(up(1.2), { count: 36, speed: 4, colors: [G, C(0xfff0b0)], life: 1.2 }); this.emit('sfx', { name: 'quack' }); break;
      case 'zoom': this.emit('camera', { zoom: 4, look: [0, 176, -330], dur: 4 }); break;
      case 'marshmallow': fx.burst(up(1.4), { count: 24, speed: 3, colors: [C(0xfff4e0), O], life: 1 }); this.emit('sfx', { name: 'pop' }); break;
      case 'desejo': fx.burst(up(2.5), { count: 40, speed: 3.5, colors: [C(0xc060ff), C(0xff80c0), G], life: 1.8, gravity: -0.5 }); this.emit('sfx', { name: 'plim' }); break;
      case 'brinde': fx.burst(up(2), { count: 50, speed: 5, colors: [G, O], life: 1.4 }); this.emit('sfx', { name: 'pop' }); break;
      case 'obelisco': for (let k = 0; k < 6; k++) fx.burst(up(8 + k * 5), { count: 22, speed: 4, colors: [O, G], life: 1.6, gravity: -2 }); if (W) W.flash = Math.max(W.flash, 0.18); this.emit('sfx', { name: 'chime' }); break;
      case 'afago': fx.burst(up(0.8), { count: 18, speed: 2, colors: [C(0xff9a70), C(0xffd0b0)], life: 1.2, gravity: -1.5 }); break;
      case 'ouro': fx.burst(up(1), { count: 80, speed: 5, colors: [G, C(0xfff4c0)], life: 2, gravity: 2 }); this.emit('sfx', { name: 'chime' }); break;
      case 'faisca': fx.burst(up(0.5), { count: 20, speed: 3, life: 1, gravity: 0 }); break;
      default: break;
    }
  }

  // ------------------------------------------------------------------------ eventos aleatórios
  /** Lista de eventos aleatórios ativos: [{ id, nome, t, dur }]. */
  get active() { return this.activeEvents.map((e) => ({ id: e.id, nome: e.nome, t: e.t, dur: e.dur })); }
  _pickRandom(W, hour) {
    const R = this.cfg.events.random, night = !!W.isNight, storm = !!W.isStorm;
    const ok = R.list.filter((e) => {
      const w = e.when || {}; if (this.activeEvents.some((a) => a.id === e.id)) return false;
      if (w.dayOnly && night) return false; if (w.nightOnly && !night) return false; if (w.notStorm && (storm || W.isRaining)) return false;
      if (w.hours && !inHours(hour, w.hours)) return false; return true;
    });
    if (!ok.length) return null;
    let tot = 0; for (const e of ok) tot += e.weight; let r = this.rng() * tot; for (const e of ok) { r -= e.weight; if (r <= 0) return this.startRandomEvent(e.id, { source: 'random' }); }
    return this.startRandomEvent(ok[0].id, { source: 'random' });
  }
  /** Inicia um evento aleatório pelo id (botão de teste ou missões). */
  startRandomEvent(id, { source = 'test' } = {}) {
    const def = this.cfg.events.random.list.find((e) => e.id === id); if (!def) return null;
    const old = this.activeEvents.find((e) => e.id === id); if (old) old.t = old.dur; // reinicia
    const ev = { id, nome: def.nome, t: 0, dur: def.duration || 30, tick: null, end: null };
    const pp = this.player?.position || new THREE.Vector3(), W = this.weather, rng = this.rng;
    const startNPC = (defn, nome, role, node, script) => { const n = this._makeNPC({ ...defn, id: role }, nome, role, { script, temp: true }); const nd = this.nodes.get(this._resolveNode(node)); n.pos.copy(nd.pos); n.destNode = nd.id; n.holder.position.copy(nd.pos); return n; };
    switch (id) {
      case 'erupcao_menor': {
        W?.triggerEruption(ev.dur); this.eruptFlee = this.t + 12; this.emit('shake', { amp: 0.5, dur: 3 }); this.emit('sfx', { name: 'rumble' }); ev.sh = 4;
        ev.tick = (dt) => { ev.sh -= dt; if (ev.sh <= 0) { this.emit('shake', { amp: 0.22, dur: 1 }); ev.sh = 4.5; } }; break;
      }
      case 'fenix_passa': {
        const rig = buildFenix(this.M), holder = new THREE.Group(); holder.name = 'fenix'; holder.add(rig.root); holder.scale.setScalar(2.2); this.group.add(holder);
        const side = rng() < 0.5 ? -1 : 1, L = this.cfg.fauna.lendas.fenix, alt = lerp(L.altitude[0], L.altitude[1], rng()), z0 = -220 + rng() * 260, z1 = z0 + (rng() - 0.5) * 220;
        const a = new THREE.Vector3(-side * 560, alt, z0), b = new THREE.Vector3(side * 560, alt + 15, z1), dir = b.clone().sub(a), len = dir.length(); dir.normalize(); ev.dur = len / L.speed + 2;
        holder.position.copy(a); holder.rotation.y = Math.atan2(dir.x, dir.z); this.emit('sfx', { name: 'fenix' });
        ev.tick = (dt) => { const k = clamp(ev.t / (ev.dur - 2), 0, 1); holder.position.lerpVectors(a, b, k); holder.position.y += Math.sin(ev.t * 0.8) * 4; const ph = ev.t * 3.2; rig.parts.wingL.rotation.z = Math.sin(ph) * 0.7; rig.parts.wingR.rotation.z = -Math.sin(ph) * 0.7; holder.rotation.z = Math.sin(ev.t * 0.6) * 0.25;
          for (let i = 0; i < 4; i++) { const tp = holder.position; this.fx.emit(tp.x - dir.x * (8 + i * 2) + (rng() - 0.5) * 4, tp.y + (rng() - 0.5) * 3, tp.z - dir.z * (8 + i * 2) + (rng() - 0.5) * 4, (rng() - 0.5) * 2, -1 - rng() * 3, (rng() - 0.5) * 2, i % 2 ? O_ : Y_, 2.2 + rng() * 1.5, 2.4, 2, 0.4); } };
        ev.end = () => { this.group.remove(holder); holder.traverse((o) => o.isMesh && o.geometry.dispose()); }; break;
      }
      case 'caravana': {
        const base = { cor: '#b0702a', altura: 1.8, velocidade: 1.5, schedule: [[0, 'portal', 'idle']] }, nomes = ['Zé Cinzeiro', 'Lia Cobreira', 'Tatu Fuligem', 'Bela Sal'], nodes = ['merc_o', 'praca_o', 'merc_l', 'praca_l'], cols = ['#b0702a', '#8a3a5a', '#4a6a8a', '#a08a2a'];
        const group = nomes.map((nm, i) => startNPC({ ...base, cor: cols[i], altura: 1.7 + 0.1 * (i % 2) }, nm, 'caravaneiro', 'portal', [{ node: 'portal', wait: i * 2.5 }, { node: nodes[i], act: i === 0 ? 'vender' : 'passear', wait: 55 }, { node: 'portal', act: 'andar', wait: 0 }]));
        const cart = buildCarroca(this.M), ch = new THREE.Group(); ch.name = 'carroca'; ch.add(cart.root); this.group.add(ch); ev.dur = 190; const lead = group[0]; ch.position.copy(lead.pos); ev.dist = 0; let last = lead.pos.clone();
        ev.tick = (dt) => { const fw = new THREE.Vector3(Math.sin(lead.yaw), 0, Math.cos(lead.yaw)), tp = lead.pos.clone().addScaledVector(fw, -3.6); ch.position.lerp(tp, 1 - Math.exp(-dt * 4)); ch.rotation.y += angDiff(ch.rotation.y, lead.yaw) * (1 - Math.exp(-dt * 3)); const mv = lead.pos.distanceTo(last); last.copy(lead.pos); cart.parts.wheels.rotation.x += mv / 0.5; ch.visible = lead.vis; if (group.every((g) => g.done)) ev.t = ev.dur; };
        ev.end = () => { this.group.remove(ch); ch.traverse((o) => o.isMesh && o.geometry.dispose()); for (const g of group) g.done = true; }; break;
      }
      case 'chuva_meteoros': {
        const geo = (() => { const b = new Bag(); blob(b, 0, 0, 0, 0.9, 0.9, 1.4, C(0xff4a10), C(0xffd060), 1, 0.2); return b.geometry(); })(), meteors = []; ev.nxt = 0.5;
        const target = () => { for (let i = 0; i < 12; i++) { const a = rng() * 6.28, d = 60 + rng() * 280, x = pp.x + Math.cos(a) * d, z = pp.z + Math.sin(a) * d; if (!this.ground.isLava?.(x, z)) return new THREE.Vector3(x, this._gy(x, z, 0), z); } return new THREE.Vector3(pp.x + 100, 0, pp.z); };
        ev.tick = (dt) => {
          ev.nxt -= dt; if (ev.nxt <= 0) { ev.nxt = 0.7 + rng() * 1.8; const tg = target(), st = tg.clone().add(new THREE.Vector3((rng() - 0.5) * 260, 320, (rng() - 0.5) * 260)), m = new THREE.Mesh(geo, this.M.glow); m.position.copy(st); this.group.add(m); meteors.push({ m, st, tg, t: 0, T: 1.6 + rng() * 0.8 }); }
          for (let i = meteors.length - 1; i >= 0; i--) { const q = meteors[i]; q.t += dt; const k = q.t / q.T; q.m.position.lerpVectors(q.st, q.tg, k); q.m.lookAt(q.tg); this.fx.emit(q.m.position.x, q.m.position.y, q.m.position.z, 0, 0, 0, O_, 3, 1.1, 0, 0); this.fx.emit(q.m.position.x, q.m.position.y, q.m.position.z, (rng() - 0.5) * 3, (rng() - 0.5) * 3, (rng() - 0.5) * 3, Y_, 1.6, 0.9, 0, 0.3);
            if (k >= 1) { this.fx.burst(q.tg.clone().setY(q.tg.y + 0.5), { count: 70, speed: 12, colors: [O_, Y_, R_], life: 1.6, gravity: 10, size: 0.9 }); const d = pp.distanceTo(q.tg); if (d < 200) this.emit('shake', { amp: 0.25 * (1 - d / 200), dur: 0.5 }); this.emit('sfx', { name: 'impacto', dist: d }); this.group.remove(q.m); meteors.splice(i, 1); } }
        };
        ev.end = () => { for (const q of meteors) this.group.remove(q.m); geo.dispose(); }; break;
      }
      case 'festival_chamas': {
        this.festival = true; ev.nxt = 1; const pal = [[O_, Y_], [C(0xff3a8a), C(0xffb0d0)], [C(0x60c0ff), C(0xffffff)], [C(0xc060ff), C(0xffe0ff)], [Y_, C(0xfff4c0)]];
        ev.tick = (dt) => { ev.nxt -= dt; if (ev.nxt <= 0) { ev.nxt = 1.1 + rng() * 1.6; const c = pal[(rng() * pal.length) | 0]; const p = new THREE.Vector3((rng() - 0.5) * 50, 78 + rng() * 30, 120 + (rng() - 0.5) * 30); this.fx.burst(p, { count: 90, speed: 15, colors: c, life: 2, gravity: 5, size: 0.9, up: 0 }); this.emit('sfx', { name: 'firework' }); } };
        ev.end = () => { this.festival = false; }; break;
      }
      case 'mercador_misterioso': {
        const n = startNPC({ cor: '#3a2450', altura: 1.85, velocidade: 1.2, capuz: true, schedule: [[0, 'ponte_norte', 'vender']] }, 'Mercador Encapuzado', 'misterioso', 'ponte_norte', [{ node: 'ponte_norte', act: 'vender', wait: ev.dur }]);
        this.fx.burst(n.pos.clone().setY(n.pos.y + 1), { count: 60, speed: 4, colors: [C(0xa060ff), O_], life: 1.4, gravity: -1 });
        ev.end = () => { this.fx.burst(n.pos.clone().setY(n.pos.y + 1), { count: 70, speed: 5, colors: [C(0xa060ff), O_], life: 1.4, gravity: -1 }); n.done = true; }; break;
      }
      case 'redemoinho_brasas': {
        const a = rng() * 6.28, d = 40 + rng() * 50; ev.c = new THREE.Vector3(pp.x + Math.cos(a) * d, 0, pp.z + Math.sin(a) * d); ev.ang = rng() * 6.28;
        ev.tick = (dt) => { ev.ang += (rng() - 0.5) * dt * 2; ev.c.x += Math.cos(ev.ang) * 3.2 * dt; ev.c.z += Math.sin(ev.ang) * 3.2 * dt; ev.c.y = this._gy(ev.c.x, ev.c.z, ev.c.y);
          const n = Math.ceil(dt * 900); for (let i = 0; i < n; i++) { const h = rng() * 22, rr = 0.6 + h * 0.28, th = rng() * 6.283; this.fx.emit(ev.c.x + Math.cos(th) * rr, ev.c.y + h, ev.c.z + Math.sin(th) * rr, -Math.sin(th) * 9, 3 + rng() * 4, Math.cos(th) * 9, rng() < 0.5 ? O_ : Y_, 0.8, 1.1, 1, 0.8); } };
        break;
      }
      case 'alarme_guarda': { this.alarmUntil = this.t + ev.dur; this.emit('sfx', { name: 'corneta' }); ev.end = () => { this.alarmUntil = 0; }; break; }
      default: break;
    }
    this.activeEvents.push(ev);
    const payload = { eventId: id, nome: def.nome, mensagem: def.nome + '!', source, tipo: 'aleatorio', duracao: ev.dur, position: { x: pp.x, y: pp.y, z: pp.z } };
    this.emit('event', payload); this.cfg.callbacks?.onEventTrigger?.(payload); this.emit('toast', { title: 'Evento', text: def.nome, kind: 'aleatorio' });
    return payload;
  }
  _eventsUpdate(dt, W, hour) {
    const R = this.cfg.events.random;
    if (R?.enabled) { this._randT -= dt; if (this._randT <= 0) { this._pickRandom(W, hour); this._randT = R.minGapSec + this.rng() * (R.maxGapSec - R.minGapSec); } }
    for (let i = this.activeEvents.length - 1; i >= 0; i--) {
      const ev = this.activeEvents[i]; ev.t += dt; ev.tick?.(dt);
      if (ev.t >= ev.dur) { ev.end?.(); this.activeEvents.splice(i, 1); this.emit('event-end', { eventId: ev.id }); }
    }
  }

  // ------------------------------------------------------------------------ teclado e limpeza
  setInputEnabled(v) { this.inputEnabled = !!v; }
  _bindKeys() {
    this.inputEnabled = this.cfg.input?.bindE !== false;
    this._onKey = (e) => {
      if (e.code !== 'KeyE' || e.repeat || !this.inputEnabled) return;
      const tg = e.target; if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable)) return;
      this.interact();
    };
    if (typeof window !== 'undefined') window.addEventListener('keydown', this._onKey);
  }
  dispose() {
    if (typeof window !== 'undefined') window.removeEventListener('keydown', this._onKey);
    for (const ev of this.activeEvents) { try { ev.end?.(); } catch (e) { /* noop */ } } this.activeEvents.length = 0; this.festival = false;
    this.scene.remove(this.group);
    this.group.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    for (const m of Object.values(this.M)) m.dispose();
    this.fx.dispose(); this.npcs.length = 0; this.fauna.length = 0; this.nodes.clear(); this.clear();
  }
}

// cores usadas nos efeitos aleatórios (módulo-nível para ficar barato)
const O_ = C(0xff7a1a), Y_ = C(0xffd060), R_ = C(0xd8281a);
export default LifeSystem;
