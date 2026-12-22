import * as THREE from 'three';

/**
 * Transporte: vagonetes dentro do tubo (Caminho das Tortas) e o trem da estação (chega e parte nas horas de config.transport.trainHours).
 * Anchors: ancora_tubo_inicio/fim (Y = centro do tubo), ancora_trilho_inicio (estação) / ancora_trilho_fim.
 * bus emite 'sfx' {kind:'train'} nas chegadas/partidas. A malha estática (tubo, trilhos) vem do .glb; só o que se move é criado aqui.
 */
export function createTransportSystem({ scene, config, anchors, weather, bus }) {
  const T = config.transport, all = anchors.all || [], find = n => all.find(e => e.name.startsWith(n)), ws = weather.state;
  const ti = find('ancora_tubo_inicio'), tf = find('ancora_tubo_fim'), ri = find('ancora_trilho_inicio'), rf = find('ancora_trilho_fim');
  const group = new THREE.Group(); group.name = 'mod_transporte'; scene.add(group);
  const geos = [], mats = [];
  const mk = (geo, c, x, y, z, p, o) => { geos.push(geo); const m = new THREE.MeshLambertMaterial(Object.assign({ color: c }, o)); mats.push(m); const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); (p || group).add(me); return me; };
  const emit = (n, d) => bus && bus.emit(n, d);

  // vagonetes do tubo
  const carts = [], tl = ti && tf ? Math.hypot(tf.x - ti.x, tf.z - ti.z) : 1;
  if (ti && tf) for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); g.visible = false; g.rotation.y = Math.atan2(tf.x - ti.x, tf.z - ti.z); group.add(g);
    const b = mk(new THREE.SphereGeometry(1, 10, 8), [0xff9ac8, 0xffe14a, 0x8ad0ff, 0xb48cff][i], 0, 0, 0, g); b.scale.set(1.1, .8, 1.9); mk(new THREE.SphereGeometry(.35, 8, 6), 0xffffff, 0, .75, .3, g, { emissive: 0xffffaa });
    carts.push({ g, t: -1 });
  }
  // trem
  const train = new THREE.Group(); train.visible = false; group.add(train);
  const trL = ri && rf ? Math.hypot(ri.x - rf.x, ri.z - rf.z) : 1, dx = ri && rf ? (ri.x - rf.x) / trL : 0, dz = ri && rf ? (ri.z - rf.z) / trL : 1, yaw = Math.atan2(dx, dz);
  const cars = [];
  if (ri && rf) {
    const defs = [[0xff9ccc, 7, 2.6], [0xffe14a, 9, 3.2], [0x8ad0ff, 9, 3.2]];
    defs.forEach((q, i) => { const c = new THREE.Group(); train.add(c); mk(new THREE.BoxGeometry(3, q[2], q[1]), q[0], 0, 1.45 + q[2] / 2, 0, c); mk(new THREE.BoxGeometry(3.2, .3, q[1] + .4), 0x6a3d2c, 0, 1.3, 0, c); [-1, 1].forEach(s => [-1, 1].forEach(u => { mk(new THREE.CylinderGeometry(.6, .6, .3, 10), 0x2a1a2a, s * 1.3, .9, u * q[1] * .3, c).rotation.z = Math.PI / 2; })); if (i === 0) { mk(new THREE.CylinderGeometry(1.1, 1.1, 3, 10), 0xe0443c, 0, 3.2, 3.2, c).rotation.x = Math.PI / 2; mk(new THREE.CylinderGeometry(.35, .5, 1.5, 8), 0x2a1a2a, 0, 4.9, 3.6, c); } cars.push(c); });
  }
  let tState = 'away', tU = 0, tT = 0, spawnT = 3, lastH = -1;
  function update(dt) {
    if (carts.length) {
      if ((spawnT -= dt) <= 0) { const c = carts.find(x => x.t < 0); if (c) { c.t = 0; c.g.visible = true; } spawnT = T.cartEverySec; }
      for (let i = 0; i < carts.length; i++) { const c = carts[i]; if (c.t < 0) continue; c.t += dt * T.cartSpeed / tl; if (c.t >= 1) { c.t = -1; c.g.visible = false; } else c.g.position.set(ti.x + (tf.x - ti.x) * c.t, ti.y - 1.35, ti.z + (tf.z - ti.z) * c.t); }
    }
    if (!cars.length) return;
    const h = Math.floor(ws.timeOfDay);
    if (h !== lastH) { lastH = h; if (tState === 'away' && T.trainHours.indexOf(h) >= 0) { tState = 'arriving'; tU = 0; train.visible = true; } }
    if (tState === 'arriving') { const stop = trL - 4; tU += T.trainSpeed * Math.max(.15, Math.min(1, (stop - tU) / 20)) * dt; if (tU >= stop - .3) { tU = stop; tState = 'stopped'; tT = 0; emit('sfx', { kind: 'train' }); } }
    else if (tState === 'stopped') { if ((tT += dt) >= T.dwellSec) { tState = 'departing'; tT = 0; emit('sfx', { kind: 'train' }); } }
    else if (tState === 'departing') { tT += dt; tU -= T.trainSpeed * Math.min(1, tT / 6 + .1) * dt; if (tU <= 0) { tU = 0; tState = 'away'; train.visible = false; } }
    if (train.visible) for (let i = 0; i < cars.length; i++) { const o = tU - i * 10.5 - 3; cars[i].position.set(rf.x + dx * o, 0, rf.z + dz * o); cars[i].rotation.y = yaw; }
  }
  function dispose() { scene.remove(group); geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); }
  return { group, update, get trainState() { return tState; }, dispose };
}
