import * as THREE from 'three';
const rr = (a, b) => a + Math.random() * (b - a), PICK = a => a[(Math.random() * a.length) | 0], TAU = Math.PI * 2;

/**
 * Eventos sociais (lore): protesto da Liga dos Azedos, rito da Ordem de Hortelã (meia-noite, cemitério) e Concurso do Bolo Real (Padaria x Rosquinhas).
 * Figuras e cenário são criados ao começar e descartados ao terminar. bus emite: 'announce', 'festival', 'lore_unlock' {id}, 'sfx' {kind}, 'world_event'.
 * Anchors: ancora_praca, ancora_cemiterio, ancora_beco (opcional: de onde sai o protesto).
 */
export function createSocialEventsSystem({ scene, playerRef, config, anchors, weather, bus }) {
  const S = config.social, all = anchors.all || [], ws = weather.state, pr = playerRef.position, emit = (n, d) => bus && bus.emit(n, d), find = p => all.find(e => e.name.startsWith(p));
  const praca = find('ancora_praca') || { x: 0, z: 230 }, cem = find('ancora_cemiterio'), beco = find('ancora_beco') || { x: praca.x - 90, z: praca.z + 40 };
  const group = new THREE.Group(); group.name = 'mod_social'; scene.add(group);
  const geos = { s: new THREE.SphereGeometry(1, 8, 6), c: new THREE.CylinderGeometry(1, 1, 1, 8), k: new THREE.ConeGeometry(1, 1, 8), b: new THREE.BoxGeometry(1, 1, 1) }, mats = new Map();
  const part = (g, c, sx, sy, sz, x, y, z, p, o) => { const k = c + (o ? 'e' : ''); let m = mats.get(k); if (!m) { m = new THREE.MeshLambertMaterial(Object.assign({ color: c }, o)); mats.set(k, m); } const me = new THREE.Mesh(geos[g], m); me.scale.set(sx, sy, sz); me.position.set(x, y, z); p.add(me); return me; };
  const CD = {}, state = { active: null }; for (const k in S.events) CD[k] = rr(...S.events[k].cooldown) * .5;
  const ok = { protesto: () => ws.daylight > .5 && ws.timeOfDay > 9 && ws.timeOfDay < 17 && ws.rainIntensity < .3, ritual: () => !!cem && ws.daylight < .2, concurso: () => ws.daylight > .5 && ws.timeOfDay > 10 && ws.timeOfDay < 16 && ws.rainIntensity < .3 };
  const DUR = { protesto: 45, ritual: 40, concurso: 38 };
  let ev = null, sched = 0, time = 0, fl = null;

  function figure(kind, i) {
    const o = new THREE.Group(), b = new THREE.Group(); o.add(b);
    if (kind === 'azedo') { part('s', 0xe8e04a, .45, .6, .45, 0, 1.1, 0, b); part('k', 0x7bd06a, .15, .3, .15, 0, 1.75, 0, b); part('c', 0x6a4a3a, .03, 1.6, .03, .5, 1.5, 0, b); part('b', 0xffffff, .8, .5, .05, .5, 2.4, 0, b).rotation.z = .1 * (i % 2 ? 1 : -1); }
    else if (kind === 'monge') { part('k', 0x1f3a2a, .5, 1.6, .5, 0, .8, 0, b); part('s', 0x2a5a3a, .3, .3, .3, 0, 1.7, 0, b); part('s', 0x66ff99, .06, .06, .06, .1, 1.7, .25, b, { emissive: 0x66ff99 }); }
    else if (kind === 'jurado') { part('b', 0x4a3a6a, .6, .9, .4, 0, .9, 0, b); part('s', 0xffd9b0, .28, .28, .28, 0, 1.55, 0, b); part('b', 0xffffff, .5, .12, .5, 0, 1.85, 0, b); }
    return { o, b, kind, i };
  }
  function spawnFigs(kind, n, x, z) { const L = []; for (let i = 0; i < n; i++) { const f = figure(kind, i); f.o.position.set(x, 0, z); group.add(f.o); L.push(f); } return L; }
  function start(kind) {
    if (ev) return false; ev = { kind, t: 0, dur: DUR[kind], figs: [], extra: [] }; state.active = kind; emit('world_event', { kind });
    if (kind === 'protesto') {
      emit('announce', { text: 'A Liga dos Azedos marcha pela praça! “Uma cadeira para os azedos!”', kind: 'info' }); emit('festival', { x: praca.x, z: praca.z, r: 120, dur: DUR.protesto }); emit('sfx', { kind: 'chime' });
      ev.figs = spawnFigs('azedo', 7, beco.x, beco.z); emit('lore_unlock', { id: 'azedos' }); emit('lore_unlock', { id: 'conselho' });
    } else if (kind === 'ritual') {
      emit('announce', { text: 'Cantos de hortelã soam no cemitério...', kind: 'fog' }); emit('sfx', { kind: 'chant', x: cem.x, z: cem.z });
      ev.figs = spawnFigs('monge', 6, cem.x, cem.z - 2); const ring = new THREE.Mesh(new THREE.RingGeometry(5, 7, 32), new THREE.MeshBasicMaterial({ color: 0x66ff99, transparent: true, opacity: .45 })); ring.rotation.x = -Math.PI / 2; ring.position.set(cem.x, .15, cem.z - 2); group.add(ring); ev.extra.push(ring);
      const fg = new THREE.Mesh(new THREE.ConeGeometry(.8, 2.4, 8), new THREE.MeshBasicMaterial({ color: 0x66ff99, transparent: true, opacity: .6 })); fg.position.set(cem.x, 1.2, cem.z - 2); group.add(fg); ev.extra.push(fg); fl = fg;
      if (Math.hypot(pr.x - cem.x, pr.z - cem.z) < 40) emit('lore_unlock', { id: 'rito' });
    } else {
      emit('announce', { text: 'Concurso do Bolo Real na praça! Marzipã contra Glacê.', kind: 'info' }); emit('festival', { x: praca.x, z: praca.z, r: 120, dur: DUR.concurso }); emit('sfx', { kind: 'jingle' });
      const t = new THREE.Group(); t.position.set(praca.x + 10, 0, praca.z + 8); group.add(t); ev.extra.push(t);
      part('b', 0xc9966a, 7, .9, 1.8, 0, .45, 0, t); part('c', 0xff8ac0, .8, .6, .8, -2, 1.2, 0, t); part('s', 0xffffff, .8, .3, .8, -2, 1.6, 0, t); part('c', 0xf2b05a, .8, .6, .8, 2, 1.2, 0, t); part('s', 0xff9ac8, .8, .3, .8, 2, 1.6, 0, t);
      ev.figs = spawnFigs('jurado', 3, praca.x + 10, praca.z + 12); ev.figs.forEach((f, i) => f.o.position.set(praca.x + 7 + i * 3, 0, praca.z + 12)); ev.win = Math.random() < .5; emit('lore_unlock', { id: 'bolo_real' });
    }
    return true;
  }
  function stop() {
    if (ev.kind === 'concurso') emit('announce', { text: ev.win ? 'Dona Marzipã venceu o Bolo Real! Seu Glacê jura vingança.' : 'Seu Glacê venceu o Bolo Real! Dona Marzipã pede recontagem.', kind: 'info' });
    if (ev.kind === 'protesto') emit('announce', { text: 'O protesto termina. A cadeira no Conselho segue vazia.', kind: 'info' });
    ev.figs.forEach(f => group.remove(f.o)); ev.extra.forEach(o => { group.remove(o); if (o.geometry) o.geometry.dispose(); if (o.material && o.material.dispose) o.material.dispose(); }); fl = null; ev = null; state.active = null;
  }
  function run(dt) {
    ev.t += dt; const k = ev.kind;
    if (k === 'protesto') { ev.figs.forEach((f, i) => { const a = ev.t * .25 + i * .5, tx = praca.x + Math.cos(a) * 16, tz = praca.z + Math.sin(a) * 16, e = Math.min(1, ev.t / 12); f.o.position.x = beco.x + (tx - beco.x) * e; f.o.position.z = beco.z + (tz - beco.z) * e; f.o.rotation.y = -a; f.b.position.y = Math.abs(Math.sin(ev.t * 6 + i)) * .12; }); }
    else if (k === 'ritual') { ev.figs.forEach((f, i) => { const a = i / 6 * TAU + ev.t * .15; f.o.position.set(cem.x + Math.cos(a) * 6, 0, cem.z - 2 + Math.sin(a) * 6); f.o.rotation.y = -a + Math.PI; f.b.rotation.z = Math.sin(ev.t * 2 + i) * .08; }); if (fl) fl.scale.y = 1 + .3 * Math.sin(ev.t * 9); if (Math.hypot(pr.x - cem.x, pr.z - cem.z) < 35) emit('lore_unlock', { id: 'hortela' }); }
    else { ev.figs.forEach((f, i) => { f.b.rotation.z = Math.sin(ev.t * 3 + i) * .05; f.o.rotation.y = Math.PI; }); }
    if (ev.t >= ev.dur) stop();
  }
  function update(dt) {
    time += dt; sched += dt;
    if (sched >= S.tickSec) { for (const k in CD) CD[k] -= sched * config.intensity.events; sched = 0; if (!ev) { const Lk = Object.keys(CD).filter(k => CD[k] <= 0 && ok[k]()); if (Lk.length) { const k = PICK(Lk); start(k); CD[k] = rr(...S.events[k].cooldown); } } }
    if (ev) run(dt);
  }
  function trigger(kind, force) { if (ev || !DUR[kind] || (kind === 'ritual' && !cem)) return false; if (!force && !ok[kind]()) return false; return start(kind); }
  function dispose() { if (ev) stop(); scene.remove(group); for (const k in geos) geos[k].dispose(); mats.forEach(m => m.dispose()); }
  return { group, state, update, trigger, dispose };
}
