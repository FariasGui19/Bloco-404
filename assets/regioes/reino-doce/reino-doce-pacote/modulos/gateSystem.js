import * as THREE from 'three';

/**
 * Portão do mapa com animação de abrir/fechar e transição (fade + troca de mapa).
 * Anchors: ancora_portao (userData {width,height,openAngle,yaw}), ancora_spawn (dentro), ancora_spawn_fora (fora).
 * hooks: { swap(to:'inside'|'outside') -> Promise|void  // carregue/descarte a região e posicione o jogador
 *          onPhase(phase) }.  state.fade (0..1) é para o SEU overlay; este módulo não toca no DOM.
 * Fases: idle > opening > fade_out > swap > fade_in > idle. Use gate.interact() quando state.near for true.
 */
export function createGateSystem({ scene, playerRef, config, anchors, bus, hooks = {} }) {
  const G = config.gate, pr = playerRef.position, an = (anchors.all || []).find(e => e.name.startsWith('ancora_portao'));
  const st = { gate: 'CLOSED', phase: 'idle', fade: 0, openness: 0, near: false, side: 'outside', progress: 0 };
  const group = new THREE.Group(); group.name = 'mod_portao';
  if (!an) { console.warn('[gate] ancora_portao ausente: portão não criado'); return { group, state: st, update() {}, interact() { return false; }, open() {}, close() {}, dispose() {} }; }
  const W = an.u.width || G.width, H = an.u.height || G.height, ang = an.u.openAngle || G.openAngle, yaw = an.u.yaw || 0, fx = Math.sin(yaw), fz = Math.cos(yaw);
  group.position.set(an.x, an.y || 0, an.z); group.rotation.y = yaw; scene.add(group);
  const mats = new Map(), geos = [], mat = c => { let m = mats.get(c); if (!m) { m = new THREE.MeshLambertMaterial({ color: c }); mats.set(c, m); } return m; };
  const add = (geo, c, x, y, z, p) => { geos.push(geo); const m = new THREE.Mesh(geo, mat(c)); m.position.set(x, y, z); (p || group).add(m); return m; };
  [-1, 1].forEach(s => { for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(.9, .9, H / 6, 10), i % 2 ? 0xffffff : 0xe0443c, s * (W / 2 + .9), H / 12 + i * H / 6, 0); add(new THREE.SphereGeometry(1.3, 10, 8), 0xff8ac0, s * (W / 2 + .9), H + .6, 0); });
  add(new THREE.TorusGeometry(W / 2 + .9, .45, 8, 24, Math.PI), 0xff8ac0, 0, H, 0);
  add(new THREE.BoxGeometry(9, 1.8, .5), 0xfff0f6, 0, H + W / 2 + 1.6, 0); for (let i = 0; i < 3; i++) add(new THREE.SphereGeometry(.5, 8, 6), [0xff5aa5, 0xffd24a, 0x5ad1ff][i], (i - 1) * 2.6, H + W / 2 + 1.6, .4);
  const pivots = [-1, 1].map(s => {
    const p = new THREE.Group(); p.position.set(s * W / 2, 0, 0); group.add(p); p.name = s < 0 ? 'portao_pivo_esq' : 'portao_pivo_dir';
    add(new THREE.BoxGeometry(W / 2, H * .88, .3), 0xf6e2c4, -s * W / 4, H * .44, 0, p);
    for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(.18, .18, H * .8, 6), i % 2 ? 0xffffff : 0xe0443c, -s * (W / 4 + (i - 2) * W / 12), H * .44, .25, p);
    add(new THREE.SphereGeometry(.4, 8, 6), 0xffd24a, -s * .6, H * .45, .35, p); return p;
  });
  const emit = (n, d) => bus && bus.emit(n, d);
  const spawnIn = anchors.spawn, spawnOut = anchors.spawnOutside;
  const defaultSwap = to => { const q = to === 'inside' ? spawnIn : (spawnOut || spawnIn); pr.x = q.x; pr.z = q.z; };
  let prog = 0, fadeT = 0, closeT = 0, swapping = false;
  const setPhase = p => { st.phase = p; if (hooks.onPhase) hooks.onPhase(p); };
  function open() { if (st.gate === 'CLOSED' || st.gate === 'CLOSING') { st.gate = 'OPENING'; emit('sfx', { kind: 'gate' }); emit('gate_open', {}); } }
  function close() { if (st.gate === 'OPEN' || st.gate === 'OPENING') { st.gate = 'CLOSING'; emit('sfx', { kind: 'gate' }); } }
  function interact() { if (st.phase !== 'idle' || !st.near) return false; setPhase('opening'); open(); return true; }
  function update(dt) {
    const dx = pr.x - an.x, dz = pr.z - an.z, d = Math.sqrt(dx * dx + dz * dz);
    st.near = d < G.triggerRadius; if (st.phase === 'idle') st.side = (dx * fx + dz * fz) > 0 ? 'outside' : 'inside';
    if (G.autoOpen && st.near && st.phase === 'idle') open();
    if (st.gate === 'OPENING') { prog += dt / G.openSec; if (prog >= 1) { prog = 1; st.gate = 'OPEN'; closeT = G.closeDelaySec; emit('sfx', { kind: 'thud' }); } }
    else if (st.gate === 'CLOSING') { prog -= dt / G.openSec; if (prog <= 0) { prog = 0; st.gate = 'CLOSED'; emit('sfx', { kind: 'thud' }); } }
    else if (st.gate === 'OPEN' && st.phase === 'idle' && (closeT -= dt) <= 0 && d > G.triggerRadius + 3) close();
    st.openness = prog * prog * (3 - 2 * prog); pivots[0].rotation.y = ang * st.openness; pivots[1].rotation.y = -ang * st.openness;
    if (st.phase === 'opening' && st.gate === 'OPEN') { setPhase('fade_out'); fadeT = 0; }
    else if (st.phase === 'fade_out') { fadeT += dt; st.fade = Math.min(1, fadeT / G.fadeSec); if (st.fade >= 1 && !swapping) { setPhase('swap'); swapping = true; const to = st.side === 'outside' ? 'inside' : 'outside', done = () => { swapping = false; fadeT = 0; setPhase('fade_in'); }, r = (hooks.swap || defaultSwap)(to); if (r && r.then) r.then(done, done); else done(); } }
    else if (st.phase === 'fade_in') { fadeT += dt; st.fade = 1 - Math.min(1, fadeT / G.fadeSec); if (st.fade <= 0) { st.fade = 0; setPhase('idle'); closeT = 0; close(); } }
  }
  function dispose() { scene.remove(group); geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); }
  return { group, state: st, update, interact, open, close, setProgress(p) { st.progress = p; }, dispose };
}
