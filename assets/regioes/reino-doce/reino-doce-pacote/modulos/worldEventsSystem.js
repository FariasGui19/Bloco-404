import * as THREE from 'three';
const rr = (a, b) => a + Math.random() * (b - a), PICK = a => a[(Math.random() * a.length) | 0], COLS = [0xff5aa5, 0x5ad1ff, 0xffd24a, 0x7be07a, 0xb48cff, 0xffffff];

/**
 * Eventos do mundo por hora/clima: fogos (noite), estrela cadente (noite), fantasma no cemitério (noite),
 * balões, carrinho de sorvete e chuva de confete (dia), sinos às horas de config.world.bells.
 * Ambiente: névoa e fogos-fátuos no cemitério à noite. Anchors: ancora_praca, ancora_cemiterio, ancora_castelo_topo, ancora_trilha_*.
 * bus emite: 'world_event' {kind}, 'festival' {x,z,r,dur} (habitantes vêm assistir), 'sfx' {kind: fogos|chime|ghost|jingle|bell|pop}.
 */
export function createWorldEventsSystem({ scene, playerRef, config, anchors, weather, bus }) {
  const W = config.world, all = anchors.all || [], ws = weather.state, emit = (n, d) => bus && bus.emit(n, d), find = p => all.find(e => e.name.startsWith(p));
  const praca = find('ancora_praca') || { x: 0, y: 0, z: 0 }, cem = find('ancora_cemiterio'), top = find('ancora_castelo_topo') || { x: praca.x, y: 100, z: praca.z - 230 };
  const trail = all.filter(e => e.name.startsWith('ancora_trilha')).sort((a, b) => b.z - a.z);
  const group = new THREE.Group(); group.name = 'mod_mundo'; scene.add(group);
  const N = W.particles, pp = new Float32Array(N * 3), pv = new Float32Array(N * 3), pl = new Float32Array(N), pg_ = new Float32Array(N), pc = new Float32Array(N * 3), geo = new THREE.BufferGeometry();
  for (let i = 0; i < N; i++) pp[i * 3 + 1] = -1000;
  geo.setAttribute('position', new THREE.BufferAttribute(pp, 3)); geo.setAttribute('color', new THREE.BufferAttribute(pc, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: .9, vertexColors: true, transparent: true, opacity: .95, depthWrite: false })); pts.frustumCulled = false; group.add(pts);
  const tc = new THREE.Color(); let pi = 0;
  function spawn(x, y, z, vx, vy, vz, life, hex, g) { const i = pi; pi = (pi + 1) % N; pp[i * 3] = x; pp[i * 3 + 1] = y; pp[i * 3 + 2] = z; pv[i * 3] = vx; pv[i * 3 + 1] = vy; pv[i * 3 + 2] = vz; pl[i] = life; pg_[i] = g === undefined ? 3 : g; tc.setHex(hex); pc[i * 3] = tc.r; pc[i * 3 + 1] = tc.g; pc[i * 3 + 2] = tc.b; }
  function burst(x, y, z, n, spd, hexes, life) { for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, s = spd * (.4 + Math.random() * .6), r = Math.sqrt(1 - u * u); spawn(x, y, z, Math.cos(a) * r * s, u * s, Math.sin(a) * r * s, life || 1.8, hexes[k % hexes.length], 4); } }
  const geos = [], mats = [], mk = (g, c, o) => { geos.push(g); const m = new THREE.MeshBasicMaterial(Object.assign({ color: c }, o)); mats.push(m); const me = new THREE.Mesh(g, m); group.add(me); return me; };

  // balões (pool), carrinho, fantasma
  const balloons = []; for (let i = 0; i < 8; i++) { const b = new THREE.Group(), s = mk(new THREE.SphereGeometry(1.2, 8, 6), COLS[i % 5]), l = mk(new THREE.CylinderGeometry(.03, .03, 5, 4), 0xffffff); group.remove(s); group.remove(l); s.scale.y = 1.25; s.position.y = 3; l.position.y = .2; b.add(s, l); b.visible = false; group.add(b); balloons.push({ g: b, t: 0, vx: 0, vz: 0 }); }
  const cart = new THREE.Group(), cb = mk(new THREE.BoxGeometry(3, 1.6, 1.6), 0xff9ac8), cu = mk(new THREE.ConeGeometry(2.2, 1, 8), 0xe0443c), cs = mk(new THREE.SphereGeometry(.6, 8, 6), 0xfff0b8);
  [cb, cu, cs].forEach(m => { group.remove(m); cart.add(m); }); cb.position.y = 1.4; cu.position.y = 3.4; cs.position.set(0, 2.4, .9); cart.visible = false; group.add(cart);
  const ghost = new THREE.Group(), gh = mk(new THREE.SphereGeometry(.9, 8, 6), 0xffffff, { transparent: true, opacity: 0 }), gb = mk(new THREE.ConeGeometry(.9, 2.2, 8), 0xffffff, { transparent: true, opacity: 0 });
  [gh, gb].forEach(m => { group.remove(m); ghost.add(m); }); gh.position.y = 2.2; gb.position.y = 1; gb.rotation.x = Math.PI; ghost.visible = false; group.add(ghost);
  // ambiente do cemitério: fogos-fátuos + névoa
  const nW = 10, nM = 24, wp = new Float32Array(nW * 3), mp = new Float32Array(nM * 3), wg = new THREE.BufferGeometry(), mg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const wisps = new THREE.Points(wg, new THREE.PointsMaterial({ size: .7, color: 0x9affd8, transparent: true, opacity: .9, depthWrite: false })), mist = new THREE.Points(mg, new THREE.PointsMaterial({ size: 8, color: 0xcfd8ff, transparent: true, opacity: .16, depthWrite: false }));
  [wisps, mist].forEach(p => { p.frustumCulled = false; p.visible = false; group.add(p); });

  const nS = 160, sp_ = new Float32Array(nS * 3), sgeo = new THREE.BufferGeometry();
  for (let i = 0; i < nS; i++) { const a = Math.random() * 6.283, u = .1 + Math.random() * .9, r = Math.sqrt(1 - u * u) * 900; sp_[i * 3] = Math.cos(a) * r; sp_[i * 3 + 1] = u * 900; sp_[i * 3 + 2] = Math.sin(a) * r; }
  sgeo.setAttribute('position', new THREE.BufferAttribute(sp_, 3));
  const stars = new THREE.Points(sgeo, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false })); stars.frustumCulled = false; stars.visible = false; group.add(stars);
  const moon = mk(new THREE.SphereGeometry(30, 12, 8), 0xfff6d8, { fog: false }); moon.visible = false;
  const CD = {}, ev = { kind: null, t: 0, dur: 0, acc: 0, n: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ti: 0 }; for (const k in W.events) CD[k] = rr(...W.events[k].cooldown) * .5;
  const state = { active: null }; let sched = 0, time = 0, lastH = -1;
  const ok = {
    fogos: () => ws.daylight < .3, estrela: () => ws.daylight < .3, fantasma: () => ws.daylight < .3 && !!cem,
    feira: () => ws.daylight > .6 && ws.timeOfDay > 9 && ws.timeOfDay < 17, doces: () => ws.daylight > .6 && ws.rainIntensity < .2, balloons: () => ws.daylight > .6, carrinho: () => ws.daylight > .6 && trail.length > 1 && ws.timeOfDay > 10 && ws.timeOfDay < 18, confete: () => ws.daylight > .6
  };
  const DUR = { fogos: 14, balloons: 26, estrela: 1.4, fantasma: 14, carrinho: 40, confete: 5, feira: 30, doces: 14 }, pr = playerRef.position;
  function start(k) {
    ev.kind = k; ev.t = 0; ev.acc = 0; ev.n = 0; ev.dur = DUR[k]; state.active = k; emit('world_event', { kind: k });
    if (k === 'fogos' || k === 'balloons' || k === 'confete' || k === 'feira') emit('festival', { x: praca.x, z: praca.z, r: 120, dur: ev.dur + 6 });
    if (k === 'feira') emit('sfx', { kind: 'jingle' }); else if (k === 'doces') emit('sfx', { kind: 'chime' });
    if (k === 'estrela') { ev.x = rr(-200, 200); ev.y = 170; ev.z = rr(-300, -100); ev.vx = rr(60, 100); ev.vy = -25; ev.vz = rr(30, 60); emit('sfx', { kind: 'chime' }); }
    else if (k === 'balloons') balloons.forEach((b, i) => { b.t = -i * .8; b.g.visible = false; b.vx = rr(-1, 1); b.vz = rr(-1, 1); });
    else if (k === 'carrinho') { ev.ti = 0; cart.visible = true; cart.position.set(trail[0].x, 0, trail[0].z); }
    else if (k === 'fantasma') { ghost.visible = true; emit('sfx', { kind: 'ghost' }); }
  }
  function run(dt) {
    ev.t += dt; ev.acc += dt; const k = ev.kind;
    if (k === 'fogos' && ev.acc > 1.3) { ev.acc = 0; const x = top.x + rr(-70, 70), y = top.y + rr(40, 90), z = top.z + rr(-40, 40); burst(x, y, z, 45, 14, [PICK(COLS), PICK(COLS), 0xffffff], 2); emit('sfx', { kind: 'fogos' }); }
    else if (k === 'estrela') { ev.x += ev.vx * dt; ev.y += ev.vy * dt; ev.z += ev.vz * dt; spawn(ev.x, ev.y, ev.z, 0, 0, 0, .8, PICK([0xffffff, 0xfff0a0]), 0); spawn(ev.x, ev.y, ev.z, rr(-1, 1), rr(-1, 1), rr(-1, 1), .6, 0xffffff, 0); }
    else if (k === 'balloons') for (let i = 0; i < balloons.length; i++) { const b = balloons[i]; b.t += dt; if (b.t < 0) continue; if (!b.g.visible) { b.g.visible = true; b.g.position.set(praca.x + rr(-10, 10), 0, praca.z + rr(-10, 10)); } b.g.position.x += (b.vx + ws.windVector.x * 2) * dt; b.g.position.z += (b.vz + ws.windVector.z * 2) * dt; b.g.position.y += 3 * dt; if (b.g.position.y > 90) { b.g.visible = false; burst(b.g.position.x, 90, b.g.position.z, 12, 3, [COLS[i % 5]], 1); } }
    else if (k === 'carrinho') { const a = trail[ev.ti], b = trail[Math.min(trail.length - 1, ev.ti + 1)], dx = b.x - cart.position.x, dz = b.z - cart.position.z, d = Math.sqrt(dx * dx + dz * dz); if (d < 1.5) { if (++ev.ti >= trail.length - 1) ev.t = ev.dur; } else { cart.position.x += dx / d * 3 * dt; cart.position.z += dz / d * 3 * dt; cart.rotation.y = Math.atan2(dx, dz); } if (ev.acc > 1.5) { ev.acc = 0; emit('sfx', { kind: 'jingle' }); } }
    else if (k === 'confete' && ev.t < 3) { for (let i = 0; i < 4; i++) spawn(praca.x + rr(-25, 25), 28, praca.z + rr(-25, 25), rr(-1, 1), 0, rr(-1, 1), 4, PICK(COLS), .5); }
    else if (k === 'feira' && ev.acc > .4) { ev.acc = 0; for (let i = 0; i < 6; i++) spawn(praca.x + rr(-20, 20), 18, praca.z + rr(-20, 20), rr(-1, 1), rr(2, 5), rr(-1, 1), 3, PICK(COLS), 3); }
    else if (k === 'doces' && ev.acc > .05) { ev.acc = 0; for (let i = 0; i < 3; i++) spawn(pr.x + rr(-30, 30), 30, pr.z + rr(-30, 30), rr(-.5, .5), -3, rr(-.5, .5), 7, PICK(COLS), .3); }
    else if (k === 'fantasma') { const r = (cem.u.radius || 20) * .6, a = ev.t * .5, al = Math.sin(Math.PI * Math.min(1, ev.t / ev.dur)) * .55; ghost.position.set(cem.x + Math.cos(a) * r, 1.5 + Math.sin(ev.t * 2) * .4, cem.z + Math.sin(a) * r); ghost.rotation.y = -a; gh.material.opacity = gb.material.opacity = al; }
    if (ev.t >= ev.dur) { if (k === 'carrinho') cart.visible = false; if (k === 'fantasma') ghost.visible = false; if (k === 'balloons') balloons.forEach(b => { b.g.visible = false; }); CD[k] = rr(...W.events[k].cooldown); ev.kind = null; state.active = null; }
  }
  function update(dt) {
    time += dt; sched += dt;
    const h = Math.floor(ws.timeOfDay); if (h !== lastH) { if (lastH >= 0 && W.bells.indexOf(h) >= 0) { emit('sfx', { kind: 'bell' }); emit('bell', { hour: h }); } lastH = h; }
    if (sched >= W.tickSec) { for (const k in CD) CD[k] -= sched * config.intensity.events; if (!ev.kind) { const L = Object.keys(CD).filter(k => CD[k] <= 0 && ok[k]()); if (L.length) start(PICK(L)); } sched = 0; }
    { const nA = Math.max(0, 1 - ws.daylight * 2.5), q = playerRef.position; stars.visible = moon.visible = nA > .02; stars.material.opacity = nA; stars.position.set(q.x, 0, q.z); moon.position.set(q.x - 400, 500, q.z - 600); }
    if (ev.kind) run(dt);
    for (let i = 0; i < N; i++) if (pl[i] > 0) { pl[i] -= dt; const j = i * 3; pp[j] += pv[j] * dt; pp[j + 1] += pv[j + 1] * dt; pp[j + 2] += pv[j + 2] * dt; pv[j + 1] -= pg_[i] * dt; if (pl[i] <= 0) pp[j + 1] = -1000; }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    if (cem) {
      const night = ws.daylight < .4 || ws.weatherState === 'mist', r = (cem.u.radius || 20); wisps.visible = ws.daylight < .4; mist.visible = night;
      if (wisps.visible) { for (let i = 0; i < nW; i++) { const a = time * .2 + i * 2.1, d = r * (.4 + .5 * Math.abs(Math.sin(i + time * .1))); wp[i * 3] = cem.x + Math.cos(a) * d; wp[i * 3 + 1] = 1 + Math.sin(time * 1.5 + i) * .6; wp[i * 3 + 2] = cem.z + Math.sin(a) * d; } wg.attributes.position.needsUpdate = true; }
      if (mist.visible) { for (let i = 0; i < nM; i++) { const a = i * 2.4 + time * .03, d = r * (.2 + .9 * ((i * .37) % 1)); mp[i * 3] = cem.x + Math.cos(a) * d; mp[i * 3 + 1] = 1.2 + Math.sin(time * .5 + i) * .4; mp[i * 3 + 2] = cem.z + Math.sin(a) * d; } mg.attributes.position.needsUpdate = true; }
    }
  }
  function trigger(kind, force) { if (!ev.kind && ok[kind] !== undefined && !(kind === 'fantasma' && !cem) && (force || ok[kind]())) start(kind); }
  function dispose() { scene.remove(group); geo.dispose(); wg.dispose(); mg.dispose(); geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); [wisps, mist, pts].forEach(p => p.material.dispose()); }
  return { group, state, update, trigger, dispose };
}
