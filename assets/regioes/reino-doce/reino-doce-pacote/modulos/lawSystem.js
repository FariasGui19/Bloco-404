import * as THREE from 'three';
const TAU = Math.PI * 2, rr = (a, b) => a + Math.random() * (b - a), PICK = a => a[(Math.random() * a.length) | 0];

/**
 * Lei e ordem: dois pelotões de soldados (turno do dia e da noite) saem do quartel, marcham pelas ruas e voltam;
 * perseguem e prendem habitantes (ladrão de doces, briga, sonâmbulo) levando-os ao calabouço; e a "Noite dos Zumbis de Bala"
 * (homenagem a "Slumber Party Panic"). Usa a API do crowdSystem (pickCitizen/control/jail/release/infect/cure).
 * Anchors: ancora_quartel (radius), ancora_calabouco (porta), ancora_rota_soldados_* (rota), ancora_praca, ancora_taverna.
 * bus: escuta 'alarm_on'; emite 'announce', 'alarm_on'.
 */
export function createLawSystem({ scene, playerRef, config, anchors, weather, crowd, circles = new Float32Array(0), bus }) {
  const L = config.law, all = anchors.all || [], ws = weather.state, pr = playerRef.position, find = p => all.find(e => e.name.startsWith(p));
  const emit = (n, d) => bus && bus.emit(n, d), group = new THREE.Group(); group.name = 'mod_lei';
  const plaza = find('ancora_praca') || { x: 0, z: 230 }, qE = find('ancora_quartel'), jE = find('ancora_calabouco'), route = all.filter(e => e.name.startsWith('ancora_rota_soldados'));
  if (!qE || !jE || !route.length || !crowd) { console.warn('[law] sem ancora_quartel/calabouco/rota: sistema desligado'); return { group, soldiers: [], state: { active: null }, update() {}, trigger() {}, dispose() {} }; }
  scene.add(group);
  const toward = (e, k) => { const dx = plaza.x - e.x, dz = plaza.z - e.z, d = Math.sqrt(dx * dx + dz * dz) || 1; return { x: e.x + dx / d * k, z: e.z + dz / d * k }; };
  const qDoor = toward(qE, (qE.u.radius || 14) * .8), jDoor = { x: jE.x, z: jE.z };
  const geos = { s: new THREE.SphereGeometry(1, 8, 6), c: new THREE.CylinderGeometry(1, 1, 1, 8), k: new THREE.ConeGeometry(1, 1, 8), b: new THREE.BoxGeometry(1, 1, 1) }, mats = new Map();
  const part = (g, c, sx, sy, sz, x, y, z, p, o) => { const k = c + (o ? 'e' : ''); let m = mats.get(k); if (!m) { m = new THREE.MeshLambertMaterial(Object.assign({ color: c }, o)); mats.set(k, m); } const me = new THREE.Mesh(geos[g], m); me.scale.set(sx, sy, sz); me.position.set(x, y, z); p.add(me); return me; };
  function build() {   // soldado-banana de capa, elmo, lança e escudo
    const o = new THREE.Group(), b = new THREE.Group(); o.add(b);
    part('c', 0xffe14a, .38, 1.3, .38, 0, 1.2, 0, b); part('s', 0x9aa0aa, .42, .3, .42, 0, 1.95, 0, b); part('b', 0xc4262e, .7, 1.1, .08, 0, 1.3, -.4, b);
    part('c', 0x6a4a3a, .03, 2.8, .03, -.55, 1.4, .1, b); part('k', 0xcfd6e6, .07, .3, .07, -.55, 2.9, .1, b); part('s', 0x4a6ac8, .3, .4, .08, .48, 1.3, .1, b);
    [-1, 1].forEach(s => part('s', 0x1a1118, .06, .06, .06, s * .16, 1.55, .36, b));
    const lamp = part('s', 0xffe08a, .12, .12, .12, -.55, 3.1, .1, b, { emissive: 0xffc040 }); lamp.visible = false;
    const legs = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(s * .18, .62, 0); part('c', 0xd9a86a, .05, .62, .05, 0, -.31, 0, l); o.add(l); return l; });
    o.visible = false; group.add(o); return { o, b, legs, lamp };
  }
  const soldiers = [], squads = [0, 1].map(i => ({ shift: i ? 'night' : 'day', members: [], state: 'barracks', wi: 0, alarm: null, out: 0 }));
  squads.forEach((sq, qi) => { for (let k = 0; k < L.soldiers; k++) { const m = build(), s = { ...m, sq, idx: k, x: qDoor.x, z: qDoor.z, face: 0, state: 'IN', tx: 0, tz: 0, delay: 0, trip: 0, ph: Math.random() * 6 }; sq.members.push(s); soldiers.push(s); } });

  function resolve(s) {
    for (let j = 0; j < circles.length; j += 3) { const dx = s.x - circles[j], dz = s.z - circles[j + 1], r = circles[j + 2] + .6, d2 = dx * dx + dz * dz; if (d2 < r * r && d2 > 1e-6) { const d = Math.sqrt(d2); s.x = circles[j] + dx / d * r; s.z = circles[j + 1] + dz / d * r; } }
    for (let j = 0; j < anchors.water.length; j++) { const w = anchors.water[j], dx = s.x - w.x, dz = s.z - w.z, r = w.radius + .6, d2 = dx * dx + dz * dz; if (d2 < r * r && d2 > 1e-6) { const d = Math.sqrt(d2); s.x = w.x + dx / d * r; s.z = w.z + dz / d * r; } }
  }
  function move(s, dt, v) {   // anda até (tx,tz) desviando de círculos
    let dx = s.tx - s.x, dz = s.tz - s.z; const d = Math.sqrt(dx * dx + dz * dz); if (d < .05) return d; dx /= d; dz /= d;
    const lx = s.x + dx * 3, lz = s.z + dz * 3;
    for (let j = 0; j < circles.length; j += 3) {
      const cx = circles[j], cz = circles[j + 1], r = circles[j + 2] + 1, ex = lx - cx, ez = lz - cz;
      if (ex * ex + ez * ez < r * r) { const tx = s.tx - cx, tz = s.tz - cz; if (tx * tx + tz * tz < (r + 1.5) * (r + 1.5)) continue; const side = (dx * (cz - s.z) - dz * (cx - s.x)) > 0 ? -1 : 1, c = Math.cos(.9 * side), sn = Math.sin(.9 * side), nx = dx * c - dz * sn, nz = dx * sn + dz * c; dx = nx; dz = nz; break; }
    }
    const st = Math.min(d, v * dt); s.x += dx * st; s.z += dz * st; s.face = Math.atan2(dx, dz); resolve(s); return d;
  }
  let time = 0, sched = 0, arrest = null; const jailed = [], CD = {}, state = { active: null }; for (const k in L.events) CD[k] = rr(...L.events[k].cooldown) * .5;

  function dutyUpdate() {
    const h = ws.timeOfDay, day = h >= L.shifts[0] && h < L.shifts[1];
    squads.forEach(sq => {
      const on = (sq.shift === 'day') === day;
      if (on && sq.state === 'barracks') { sq.state = 'marching'; sq.wi = 0; sq.members.forEach((s, i) => { s.state = 'WAIT'; s.delay = i * 1.4; s.x = qDoor.x; s.z = qDoor.z; }); }
      else if (!on && sq.state === 'marching') { sq.state = 'returning'; sq.members.forEach(s => { if (s.state !== 'IN') { s.state = 'RETURN'; s.tx = qDoor.x; s.tz = qDoor.z; } }); }
      else if (sq.state === 'returning' && sq.members.every(s => s.state === 'IN')) sq.state = 'barracks';
    });
  }
  function squadStep(sq, dt) {
    const lead = sq.members[0]; if (sq.state !== 'marching') return;
    if (lead.state === 'MARCH') {
      const tgt = sq.alarm && sq.alarm.until > time ? sq.alarm : route[sq.wi % route.length]; lead.tx = tgt.x; lead.tz = tgt.z;
      if (move(lead, dt, 1.7) < 2.5 && !(sq.alarm && sq.alarm.until > time)) sq.wi++;
    }
    for (let i = 1; i < sq.members.length; i++) {   // seguidores marcham em coluna
      const s = sq.members[i]; if (s.state !== 'MARCH' || lead.state === 'WAIT' || lead.state === 'IN') continue;
      s.tx = lead.x - Math.sin(lead.face) * 1.7 * i + Math.cos(lead.face) * (i % 2 ? .6 : -.6); s.tz = lead.z - Math.cos(lead.face) * 1.7 * i - Math.sin(lead.face) * (i % 2 ? .6 : -.6);
      move(s, dt, 1.9 + Math.min(1.5, Math.hypot(s.tx - s.x, s.tz - s.z) * .3));
    }
  }
  function say(t, k) { emit('announce', { text: t, kind: k }); }
  function startArrest(kind) {
    if (arrest || kind === 'briga' && !find('ancora_taverna')) return false;
    const free = soldiers.filter(s => s.state === 'MARCH' && s.idx > 0 && s.o.visible), p = crowd.pickCitizen(); if (free.length < 2 || !p) return false;
    arrest = { kind, p, sol: [free[0], free[1]], phase: 'chase', t: 0, tripped: false, aT: 0 }; state.active = kind; arrest.sol.forEach(s => { s.state = 'CHASE'; });
    say(kind === 'ladrao' ? 'Ladrão de doces! Os soldados estão na perseguição!' : kind === 'briga' ? 'Confusão na taverna! Soldados a caminho.' : 'Um habitante sonâmbulo foi visto vagando pela cidade.', kind === 'sonambulo' ? 'info' : 'alarm');
    if (kind !== 'sonambulo') emit('alarm_on', { x: p.x, z: p.z, dur: 20 });
    return true;
  }
  function arrestStep(dt) {
    const a = arrest; a.t += dt; a.aT -= dt; const p = a.p;
    if (a.t > 70) { crowd.release(p, p.x, p.z); a.sol.forEach(s => { s.state = 'MARCH'; }); arrest = null; state.active = null; return; }
    if (a.phase === 'chase') {
      const near = a.sol[0], dx = p.x - near.x, dz = p.z - near.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (a.aT <= 0) { a.aT = .6; if (a.kind === 'sonambulo') crowd.control(p, p.x + rr(-8, 8), p.z + rr(-8, 8), .8, false); else crowd.control(p, p.x + dx / d * 30, p.z + dz / d * 30, 3.0, false); }
      a.sol.forEach((s, i) => { if (s.trip > 0) return; s.tx = p.x; s.tz = p.z; move(s, dt, 3.8); });
      if (!a.tripped && a.t > 3 && Math.random() < dt * .3) { a.tripped = true; a.sol[0].trip = 1.5; }   // os guardas-banana são desastrados
      if (a.sol.some(s => Math.hypot(p.x - s.x, p.z - s.z) < 1.8)) {
        a.phase = 'escort'; const dest = a.kind === 'sonambulo' ? p.home.door : jDoor; a.dest = dest; crowd.control(p, dest.x, dest.z, 1.7, a.kind !== 'sonambulo');
        say(a.kind === 'sonambulo' ? 'O sonâmbulo está sendo levado de volta para casa.' : 'Suspeito preso! A caminho do calabouço.', 'info');
      }
    } else {
      const hx = a.dest.x - p.x, hz = a.dest.z - p.z, hd = Math.sqrt(hx * hx + hz * hz) || 1;
      a.sol.forEach((s, i) => { s.tx = p.x + (-hz / hd) * (i ? 1.4 : -1.4) - hx / hd * .5; s.tz = p.z + (hx / hd) * (i ? 1.4 : -1.4) - hz / hd * .5; move(s, dt, 1.9 + Math.min(2, Math.hypot(s.tx - s.x, s.tz - s.z) * .5)); });
      if (hd < 2.5) {
        if (a.kind === 'sonambulo') crowd.release(p, p.x, p.z); else { crowd.jail(p); jailed.push({ p, until: time + rr(...L.jailSec) }); }
        a.sol.forEach(s => { s.state = 'MARCH'; }); arrest = null; state.active = null;
      }
    }
  }
  function startZombies() { if (arrest || ws.daylight > .3) return false; crowd.infect(12); state.active = 'zumbis'; say('Noite dos Zumbis de Bala! (homenagem a "Slumber Party Panic")', 'alarm'); emit('alarm_on', { x: plaza.x, z: plaza.z, dur: 45 }); zT = 45; return true; }
  let zT = 0;
  bus && bus.on('alarm_on', e => { squads.forEach(sq => { if (sq.state === 'marching') sq.alarm = { x: e.x, z: e.z + 8, until: time + e.dur }; }); });
  const ok = { ladrao: () => ws.daylight > .5, briga: () => ws.daylight < .3, sonambulo: () => ws.daylight < .3, zumbis: () => ws.daylight < .3 };

  function update(dt) {
    time += dt; sched += dt; dutyUpdate();
    if (sched >= L.tickSec) { for (const k in CD) CD[k] -= sched * config.intensity.events; sched = 0; if (!arrest && zT <= 0) { const Lk = Object.keys(CD).filter(k => CD[k] <= 0 && ok[k]()); if (Lk.length) { const k = PICK(Lk); if (trigger(k)) CD[k] = rr(...L.events[k].cooldown); } } }
    if (zT > 0 && (zT -= dt) <= 0) { crowd.cure(); state.active = null; say('Os habitantes voltaram ao normal.', 'info'); }
    for (let i = jailed.length - 1; i >= 0; i--) if (time > jailed[i].until) { crowd.release(jailed[i].p, jDoor.x, jDoor.z + 3); jailed.splice(i, 1); }
    squads.forEach(sq => squadStep(sq, dt));
    if (arrest) arrestStep(dt);
    for (let i = 0; i < soldiers.length; i++) {
      const s = soldiers[i];
      if (s.state === 'WAIT') { if (s.idx === 0 && !s.o.visible) s.o.visible = true; if ((s.delay -= dt) <= 0) { s.o.visible = true; s.state = 'MARCH'; } }
      else if (s.state === 'RETURN') { if (move(s, dt, 2.4) < 2) { s.state = 'IN'; s.o.visible = false; } }
      if (!s.o.visible) continue;
      if (s.trip > 0) { s.trip -= dt; s.b.rotation.x = Math.min(1.4, (1.5 - s.trip) * 6); } else s.b.rotation.x *= .85;   // tropeço e levanta
      let d = s.face - s.o.rotation.y; d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI; s.o.rotation.y += d * Math.min(1, dt * 8);
      const mv = s.state !== 'WAIT' && s.trip <= 0, sw = mv ? Math.sin(time * 7 + s.ph) * .6 : 0; s.legs[0].rotation.x = sw; s.legs[1].rotation.x = -sw;
      s.b.position.y = mv ? Math.abs(sw) * .1 : 0; s.lamp.visible = ws.daylight < .4; s.o.position.set(s.x, 0, s.z);
    }
  }
  function trigger(kind) { if (kind === 'zumbis') return startZombies(); if (kind === 'ladrao' || kind === 'briga' || kind === 'sonambulo') return startArrest(kind); return false; }
  function dispose() { scene.remove(group); for (const k in geos) geos[k].dispose(); mats.forEach(m => m.dispose()); soldiers.length = 0; }
  return { group, soldiers, squads, state, update, trigger, dispose };
}
