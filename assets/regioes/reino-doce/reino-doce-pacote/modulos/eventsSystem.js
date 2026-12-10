import * as THREE from 'three';
const rr = (a, b) => a + Math.random() * (b - a), PICK = a => a[(Math.random() * a.length) | 0];
const DUR = { bubbles: 8, smoke: 6, boom: 1.2, alarm: 6, vapor: 6, meteor: 4, overflow: 18, slime: 22, blackout: 14, fog: 16, rainbow: 20 };
const LN = { castelo: 'Laboratório da Princesa Jujuba', praca: 'Laboratório da cidade' };

/**
 * Eventos aleatórios dos laboratórios (castelo e praça) + easter eggs.
 * Anchors: ancora_lab_castelo, ancora_lab_praca (Y = altura do vidro/cúpula), ancora_easter_* (userData {id,text}).
 * bus emite: 'lab_event', 'lab_explosion' {x,z,r}, 'shake' {amp,dur}, 'alarm', 'sfx' {kind}, 'easter' {id,count}, 'easter_all'.
 * Partículas: um único Points com pool fixo (sem alocação no loop).
 */
export function createEventsSystem({ scene, playerRef, config, anchors, weather, bus }) {
  const E = config.events, all = anchors.all || [], emit = (n, d) => bus && bus.emit(n, d);
  const group = new THREE.Group(); group.name = 'mod_eventos'; scene.add(group);
  const N = E.particles, pp = new Float32Array(N * 3), pv = new Float32Array(N * 3), pl = new Float32Array(N), pc = new Float32Array(N * 3), pg = new THREE.BufferGeometry();
  for (let i = 0; i < N; i++) pp[i * 3 + 1] = -1000;
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3));
  const nF = 36, fp = new Float32Array(nF * 3), fgeo = new THREE.BufferGeometry(); fgeo.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  const fogPts = new THREE.Points(fgeo, new THREE.PointsMaterial({ size: 16, color: 0x66ff88, transparent: true, opacity: .22, depthWrite: false })); fogPts.frustumCulled = false; fogPts.visible = false; group.add(fogPts);
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: .8, vertexColors: true, transparent: true, opacity: .9, depthWrite: false })); pts.frustumCulled = false; group.add(pts);
  const tc = new THREE.Color(); let pi = 0;
  function spawn(x, y, z, vx, vy, vz, life, hex) { const i = pi; pi = (pi + 1) % N; pp[i * 3] = x; pp[i * 3 + 1] = y; pp[i * 3 + 2] = z; pv[i * 3] = vx; pv[i * 3 + 1] = vy; pv[i * 3 + 2] = vz; pl[i] = life; tc.setHex(hex); pc[i * 3] = tc.r; pc[i * 3 + 1] = tc.g; pc[i * 3 + 2] = tc.b; }
  function burst(x, y, z, n, spd, hexes, life) { for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, u = Math.random() * .8 + .2, s = spd * (.4 + Math.random() * .6); spawn(x, y, z, Math.cos(a) * s, s * u * 1.2, Math.sin(a) * s, life || 1.6, hexes[k % hexes.length]); } }
  const mk = (geo, hex) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0 })); group.add(m); return m; };

  const labs = [], cl = E.labs, castle = all.find(e => e.name.startsWith('ancora_lab_castelo')), plaza = all.find(e => e.name.startsWith('ancora_lab_praca'));
  if (castle) { const g = mk(new THREE.BoxGeometry(8, 6, .5), 0x66ff88), l = mk(new THREE.SphereGeometry(.7, 8, 6), 0xff2222); g.position.set(castle.x, castle.y, castle.z + .3); g.rotation.y = castle.u.yaw || 0; l.position.set(castle.x + 6, castle.y + 4, castle.z + .5); labs.push({ key: 'castelo', x: castle.x, y: castle.y, z: castle.z, glow: g, lamp: l, blob: null, cool: rr(12, 25), ev: null, kinds: ['bubbles', 'smoke', 'boom', 'alarm', 'blackout', 'fog', 'rainbow'], cfg: cl.castelo }); }
  if (plaza) { const g = mk(new THREE.SphereGeometry(5.4, 14, 10), 0x66ccff), b = mk(new THREE.SphereGeometry(1, 10, 8), 0x55dd55); g.position.set(plaza.x, plaza.y, plaza.z); labs.push({ key: 'praca', x: plaza.x, y: plaza.y, z: plaza.z, glow: g, lamp: null, blob: b, cool: rr(30, 50), ev: null, kinds: ['vapor', 'meteor', 'overflow', 'boom', 'blackout', 'slime'], cfg: cl.praca }); }

  function say(lab, kind) {
    const n = LN[lab.key], T = { boom: 'Explosão no ' + n + '!', alarm: 'Alarme disparou no ' + n + '!', blackout: 'Queda de energia em todo o reino!', fog: 'Névoa verde saiu do laboratório! Todos para dentro!', rainbow: 'Experimento arco-íris no ' + n + '!', slime: 'Uma gosma verde escapou do ' + n + '!', overflow: 'Uma gosma verde escapou do ' + n + '!', bubbles: 'Borbulhas suspeitas no ' + n + '.', smoke: 'Fumaça roxa saindo do ' + n + '.', vapor: 'Vapor colorido no ' + n + '.', meteor: 'O ' + n + ' está disparando doces!' };
    emit('announce', { text: T[kind] || n, kind });
  }
  function effects(lab, kind) {   // efeitos que interferem no reino todo
    if (kind === 'boom') { emit('shelter_all', { dur: 15 }); emit('alarm_on', { x: lab.x, z: lab.z, dur: 25 }); }
    else if (kind === 'alarm') { state.alarm = 15; emit('alarm_on', { x: lab.x, z: lab.z, dur: 15 }); }
    else if (kind === 'blackout') { state.blackout = 14; emit('blackout', { dur: 14 }); emit('sfx', { kind: 'power' }); }
    else if (kind === 'fog') { state.fog = 16; emit('tint', { hex: 0x66ff88, amt: .35, dur: 16 }); emit('shelter_all', { dur: 16 }); }
    else if (kind === 'rainbow') { emit('tint', { hex: 0xff8ad0, amt: .4, dur: 20 }); emit('festival', { x: lab.x, z: lab.z, r: 150, dur: 26 }); }
    else if (kind === 'overflow' || kind === 'slime') emit('alarm_on', { x: lab.x, z: lab.z, dur: 20 });
  }
  function start(lab, kind) {
    if (lab.ev) return; lab.ev = { kind, t: 0, dur: DUR[kind] || 5, acc: 0 }; emit('lab_event', { lab: lab.key, kind }); state.active = lab.key + ':' + kind; say(lab, kind); effects(lab, kind);
    if (kind === 'boom') { burst(lab.x, lab.y, lab.z + 2, 60, 9, [0xff5aa5, 0xffd24a, 0x6fd0ff, 0xffffff], 1.8); emit('lab_explosion', { x: lab.x, z: lab.z, r: 30 }); emit('shake', { amp: .5, dur: .7 }); emit('sfx', { kind: 'boom' }); }
    else if (kind === 'alarm') { emit('alarm', { lab: lab.key }); emit('sfx', { kind: 'alarm' }); }
    else if (kind === 'bubbles' || kind === 'vapor') emit('sfx', { kind: 'bubble' });
    else if (kind === 'overflow') emit('sfx', { kind: 'splat' });
  }
  function run(lab, dt, time) {
    const e = lab.ev, k = e.kind, gm = lab.glow.material; e.t += dt; e.acc += dt;
    if (k === 'bubbles') { gm.color.setHex(0x66ff88); gm.opacity = .45 + .3 * Math.sin(time * 8); if (e.acc > .12) { e.acc = 0; spawn(lab.x + rr(-3, 3), lab.y - 2, lab.z + rr(1, 3), rr(-.2, .2), rr(1.5, 3), rr(-.2, .2), 2.2, 0x88ffaa); } }
    else if (k === 'smoke') { gm.color.setHex(0xb06bff); gm.opacity = .3 + .2 * Math.sin(time * 5); if (e.acc > .08) { e.acc = 0; spawn(lab.x + rr(-2, 2), lab.y + 3, lab.z + rr(1, 3), rr(-.3, .3), rr(1, 2), rr(.2, 1.2), 3, 0xb88ae8); } }
    else if (k === 'boom') { gm.color.setHex(0xffffff); gm.opacity = Math.max(0, 1 - e.t / .5); }
    else if (k === 'alarm') { const on = Math.sin(time * 10) > 0; lab.lamp.material.opacity = on ? 1 : .1; gm.color.setHex(0xff4444); gm.opacity = on ? .35 : 0; }
    else if (k === 'vapor') { gm.color.setHSL((time * .3) % 1, .8, .6); gm.opacity = .4; if (e.acc > .05) { e.acc = 0; spawn(lab.x + rr(-1, 1), lab.y + 4, lab.z + rr(-1, 1), rr(-.5, .5), rr(3, 5), rr(-.5, .5), 2, PICK([0xff9ad0, 0x9ad8ff, 0xffe08a])); } }
    else if (k === 'meteor') { gm.color.setHex(0xffd24a); gm.opacity = .3; if (e.acc > .12) { e.acc = 0; const a = Math.random() * 6.283; spawn(lab.x, lab.y + 5, lab.z, Math.cos(a) * 8, rr(8, 14), Math.sin(a) * 8, 2.4, PICK([0xff5aa5, 0x5ad1ff, 0xffd24a])); } }
    else if (k === 'blackout') { gm.color.setHex(0x111122); gm.opacity = .5 + .3 * Math.sin(time * 20); }
    else if (k === 'fog') { gm.color.setHex(0x66ff88); gm.opacity = .35; if (e.acc > .06) { e.acc = 0; spawn(lab.x + rr(-6, 6), lab.y - 3, lab.z + rr(0, 4), rr(-2, 2), rr(.5, 2), rr(1, 4), 3.5, 0x88ffaa); } }
    else if (k === 'rainbow') { gm.color.setHSL((time * .5) % 1, .9, .6); gm.opacity = .5; if (e.acc > .05) { e.acc = 0; spawn(lab.x + rr(-3, 3), lab.y + 3, lab.z + 2, rr(-4, 4), rr(3, 8), rr(1, 5), 2.4, PICK([0xff5aa5, 0x5ad1ff, 0xffd24a, 0x7be07a, 0xb48cff])); } }
    else if (k === 'overflow' || k === 'slime') {
      const b = lab.blob, a = e.t * .6, r = 6 + Math.sin(e.t * .4) * 8, sc = 1 + .2 * Math.sin(e.t * 10); b.material.opacity = .85; if ((e.t * 2 | 0) !== ((e.t - dt) * 2 | 0)) emit('hazard', { x: b.position.x, z: b.position.z, r: 14 });
      b.position.set(lab.x + Math.cos(a) * r * 1.5, Math.abs(Math.sin(e.t * 5)) * 1.2 + .8, lab.z + Math.sin(a) * r * 1.5 + 8); b.scale.set(sc * 1.3, 1.2 / sc, sc * 1.3);
      if (e.t > e.dur - .3 && b.material.opacity > 0) { burst(b.position.x, 1, b.position.z, 25, 4, [0x55dd55, 0xaaffaa], 1.2); b.material.opacity = 0; }
    }
    if (e.t >= e.dur) { gm.opacity = 0; if (lab.lamp) lab.lamp.material.opacity = 0; if (lab.blob) lab.blob.material.opacity = 0; lab.ev = null; state.active = null; lab.cool = rr(...lab.cfg.cooldown); }
  }

  // easter eggs
  const eggs = all.filter(e => e.name.startsWith('ancora_easter')).map(e => ({ id: (e.u && e.u.id) || e.name, text: (e.u && e.u.text) || '', x: e.x, y: e.y, z: e.z, found: false, effect: (e.u && e.u.effect) || null }));
  const ep = new Float32Array(Math.max(1, eggs.length) * 3), eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
  const sparkles = new THREE.Points(eg, new THREE.PointsMaterial({ size: 1.3, color: 0xffd24a, transparent: true, opacity: .95, depthWrite: false })); sparkles.frustumCulled = false; group.add(sparkles);
  const state = { found: 0, total: eggs.length, blackout: 0, alarm: 0, fog: 0, active: null };
  function getNearEgg(x, z, r) { const rr2 = (r || 4) * (r || 4); for (let i = 0; i < eggs.length; i++) { const e = eggs[i]; if (!e.found && (e.x - x) * (e.x - x) + (e.z - z) * (e.z - z) < rr2) return e; } return null; }
  function collect(e) {
    if (!e || e.found) return null; e.found = true; state.found++; burst(e.x, e.y + 1, e.z, 40, 6, [0xffd24a, 0xffffff, 0xff9ad0], 1.6);
    emit('easter', { id: e.id, count: state.found, effect: e.effect }); emit('sfx', { kind: 'easter' });
    if (state.found === state.total) { emit('easter_all', {}); burst(e.x, e.y + 2, e.z, 100, 12, [0xffd24a, 0xff5aa5, 0x5ad1ff, 0x7be07a], 2.2); }
    return e.text;
  }

  let time = 0, sched = 0;
  function update(dt) {
    time += dt; sched += dt;
    state.blackout = Math.max(0, state.blackout - dt); state.alarm = Math.max(0, state.alarm - dt); state.fog = Math.max(0, state.fog - dt);
    fogPts.visible = state.fog > 0;
    if (fogPts.visible && labs[0]) { for (let i = 0; i < nF; i++) { const a = time * .05 + i * 2.4, d = 20 + ((i * 37) % 70); fp[i * 3] = labs[0].x + Math.cos(a) * d; fp[i * 3 + 1] = .8 + ((i * 13) % 5) * .6; fp[i * 3 + 2] = labs[0].z + 25 + Math.sin(a) * d; } fgeo.attributes.position.needsUpdate = true; }
    if (sched >= E.tickSec) { const night = weather.state.daylight < .3; for (let i = 0; i < labs.length; i++) { const l = labs[i]; if (!l.ev && (l.cool -= sched * (night ? l.cfg.nightBoost : 1) * config.intensity.events) <= 0) start(l, PICK(l.kinds)); } sched = 0; }
    for (let i = 0; i < labs.length; i++) if (labs[i].ev) run(labs[i], dt, time);
    for (let i = 0; i < N; i++) if (pl[i] > 0) { pl[i] -= dt; const j = i * 3; pp[j] += pv[j] * dt; pp[j + 1] += pv[j + 1] * dt; pp[j + 2] += pv[j + 2] * dt; pv[j + 1] -= 3 * dt; if (pl[i] <= 0) pp[j + 1] = -1000; }
    pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;
    for (let i = 0; i < eggs.length; i++) { const e = eggs[i]; ep[i * 3] = e.x; ep[i * 3 + 1] = e.found ? -1000 : e.y + 1.4 + Math.sin(time * 2 + i) * .3; ep[i * 3 + 2] = e.z; }
    eg.attributes.position.needsUpdate = true;
  }
  function trigger(key, kind) { const l = labs.find(x => x.key === key) || labs[0]; if (l) start(l, kind || PICK(l.kinds)); }
  function dispose() { scene.remove(group); group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); labs.length = 0; eggs.length = 0; }
  return { group, labs, eggs, state, update, trigger, getNearEgg, collect, dispose };
}
