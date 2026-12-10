import * as THREE from 'three';

/**
 * Interiores pequenos (mapas à parte, construídos ao entrar e descartados ao sair): a sala é montada em um deslocamento
 * distante (x = 4000+), com luz própria, móveis, dono da loja e pontos de interação.
 * Dados em config.interiors (itens: [forma,cor,sx,sy,sz,x,y,z,rotZ,opções,'pulse']; 'b' caixa, 'c' cilindro, 's' esfera, 'k' cone, 't' toro).
 * Anchors: ancora_porta_<id> (userData {interior:'padaria', name}) na calçada, na frente da porta.
 * state: { fade (0..1, use no seu overlay), phase, inside, nearDoor, nearHot }.  interact: enter(id) / activate(hotspot) / exit().
 * hooks: { onEnter(id), onExit(id) }.  bus emite: 'interior_treat', 'lab_trigger' {lab,kind}, 'announce', 'shake'.
 */
export function createInteriorSystem({ scene, playerRef, config, anchors, weather, bus, hooks = {} }) {
  const IC = config.interiors || {}, all = anchors.all || [], pr = playerRef.position, emit = (n, d) => bus && bus.emit(n, d);
  const doors = all.filter(e => e.name.startsWith('ancora_porta_') && IC[e.u.interior]).map(e => ({ x: e.x, z: e.z, id: e.u.interior, name: e.u.name || IC[e.u.interior].title }));
  const st = { fade: 0, phase: 'idle', inside: null, nearDoor: null, nearHot: null };
  const unit = { b: new THREE.BoxGeometry(1, 1, 1), c: new THREE.CylinderGeometry(1, 1, 1, 10), s: new THREE.SphereGeometry(1, 10, 8), k: new THREE.ConeGeometry(1, 1, 10), t: new THREE.TorusGeometry(1, .25, 6, 12) };
  let room = null, pend = null, fT = 0, back = { x: 0, z: 0 }, time = 0;

  function build(id) {
    const R = IC[id], W = R.size[0], D = R.size[1], H = R.h || 5, OX = 4000 + Object.keys(IC).indexOf(id) * 100, g = new THREE.Group(); g.position.set(OX, 0, 0); scene.add(g);
    const mats = [], pulse = [], mat = (c, o) => { const m = new THREE.MeshLambertMaterial(Object.assign({ color: c }, o)); mats.push(m); return m; };
    const add = (k, c, sx, sy, sz, x, y, z, rz, o, p) => { const m = new THREE.Mesh(unit[k], mat(c, o)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); if (rz) { if (k === 't') m.rotation.x = rz; else m.rotation.z = rz; } (p || g).add(m); return m; };
    add('b', R.floor, W, .2, D, 0, -.1, 0); add('b', R.wall, W, H, .3, 0, H / 2, -D / 2); add('b', R.wall, .3, H, D, -W / 2, H / 2, 0); add('b', R.wall, .3, H, D, W / 2, H / 2, 0);
    const pw = (W - 3.6) / 2; add('b', R.wall, pw, H, .3, -(1.8 + pw / 2), H / 2, D / 2); add('b', R.wall, pw, H, .3, 1.8 + pw / 2, H / 2, D / 2); add('b', R.wall, 3.6, H - 4.4, .3, 0, 4.4 + (H - 4.4) / 2, D / 2);
    add('b', 0x7a3a55, 3.2, 4.2, .2, 0, 2.1, D / 2 - .1); add('b', 0xfff4e8, W, .3, D, 0, H + .15, 0);
    const light = new THREE.PointLight(R.light, R.lightI || 1.2, 40); light.position.set(OX, H - 1, 0); scene.add(light);
    R.items.forEach(q => { const m = add(q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8], q[9]); if (q[10] === 'pulse') pulse.push(m.material); });
    const kg = new THREE.Group(); kg.position.set(R.keeper.x, 0, R.keeper.z); g.add(kg);
    add('c', R.keeper.color, .45, 1.2, .45, 0, .6, 0, 0, null, kg); add('s', R.keeper.color, .35, .35, .35, 0, 1.45, 0, 0, null, kg); [-1, 1].forEach(s => add('s', 0x1a1118, .05, .05, .05, s * .13, 1.5, .3, 0, null, kg)); add('b', 0xffffff, .5, .12, .5, 0, 1.85, 0, 0, null, kg);
    const pat = []; if (R.seats && R.seats.length) { const n = Math.ceil(R.seats.length * (weather.state.daylight < .4 ? 1 : .4)); for (let i = 0; i < n; i++) { const pg = new THREE.Group(), c = [0xff6fb0, 0x6fd0ff, 0xffd24a, 0x8be07a, 0xb48cff][i % 5]; pg.position.set(R.seats[i][0], 0, R.seats[i][1]); add('c', c, .3, .8, .3, 0, .85, 0, 0, null, pg); add('s', c, .26, .26, .26, 0, 1.4, 0, 0, null, pg); g.add(pg); pat.push(pg); } }
    const hot = (R.hotspots || []).concat([{ id: 'sair', x: 0, z: D / 2 - 1.4, r: 2, name: 'Sair', text: 'Aperte E para sair.', action: 'exit' }]);
    return { g, light, pulse, kg, pat, mats, W, D, H, OX, R, hot, blockers: R.blockers || [], dark: 0, bake: 0, bread: null, flick: 0 };
  }
  function dropRoom() { if (!room) return; scene.remove(room.g); scene.remove(room.light); room.mats.forEach(m => m.dispose()); room = null; }
  function swap() {
    if (pend.t === 'enter') { back = { x: pr.x, z: pr.z }; room = build(pend.id); st.inside = pend.id; pr.x = room.OX; pr.z = room.D / 2 - 2.8; emit('interior_enter', { id: pend.id }); if (hooks.onEnter) hooks.onEnter(pend.id); }
    else { const id = st.inside; dropRoom(); st.inside = null; st.nearHot = null; pr.x = back.x; pr.z = back.z; emit('interior_exit', { id }); if (hooks.onExit) hooks.onExit(id); }
    pend = null;
  }
  function enter(id) { if (st.phase !== 'idle' || !IC[id] || st.inside) return false; pend = { t: 'enter', id }; st.phase = 'out'; fT = 0; return true; }
  function exit() { if (st.phase !== 'idle' || !st.inside) return false; pend = { t: 'exit' }; st.phase = 'out'; fT = 0; return true; }

  function update(dt) {
    time += dt;
    if (st.phase === 'out') { fT += dt; st.fade = Math.min(1, fT / .4); if (st.fade >= 1) { swap(); st.phase = 'in'; fT = 0; } }
    else if (st.phase === 'in') { fT += dt; st.fade = 1 - Math.min(1, fT / .4); if (st.fade <= 0) { st.fade = 0; st.phase = 'idle'; } }
    if (!room) {
      st.nearDoor = null; if (st.phase === 'idle') for (let i = 0; i < doors.length; i++) { const d = doors[i], dx = pr.x - d.x, dz = pr.z - d.z; if (dx * dx + dz * dz < 10) { st.nearDoor = d; break; } }
      return;
    }
    const R = room, hx = R.W / 2 - .8, hz = R.D / 2 - .8; let lx = Math.max(-hx, Math.min(hx, pr.x - R.OX)), lz = Math.max(-hz, Math.min(hz, pr.z));
    for (let i = 0; i < R.blockers.length; i++) {   // móveis: caixas [x,z,meiaLargura,meiaProfundidade]
      const b = R.blockers[i], dx = lx - b[0], dz = lz - b[1], px = b[2] + .5 - Math.abs(dx), pz = b[3] + .5 - Math.abs(dz);
      if (px > 0 && pz > 0) { if (px < pz) lx += (dx < 0 ? -px : px); else lz += (dz < 0 ? -pz : pz); }
    }
    pr.x = R.OX + lx; pr.z = lz;
    let best = null, bd = 1e9; for (let i = 0; i < R.hot.length; i++) { const h = R.hot[i], dx = lx - h.x, dz = lz - h.z, d = dx * dx + dz * dz; if (d < h.r * h.r && d < bd) { bd = d; best = h; } } st.nearHot = best;
    const k = .5 + .5 * Math.sin(time * 3); for (let i = 0; i < R.pulse.length; i++) R.pulse[i].emissiveIntensity = .4 + .8 * k;
    for (let i = 0; i < R.pat.length; i++) R.pat[i].position.y = Math.abs(Math.sin(time * 1.5 + i)) * .03; R.kg.position.y = Math.abs(Math.sin(time * 2)) * .05; R.kg.rotation.y = Math.atan2(lx - R.R.keeper.x, lz - R.R.keeper.z) * .6;
    if (R.dark > 0) { R.dark -= dt; R.light.intensity = R.dark > 0 ? .08 + (Math.sin(time * 40) > 0 ? .4 : 0) : (R.R.lightI || 1.2); }
    if (R.bake > 0 && (R.bake -= dt) <= 0) {
      emit('interior_treat', { id: st.inside }); emit('announce', { text: 'Fornada pronta! Pão de mel quentinho.', kind: 'info' });
      if (!R.bread) { const m = new THREE.Mesh(unit.s, new THREE.MeshLambertMaterial({ color: 0xd9a86a })); m.scale.set(.5, .3, .7); m.position.set(1.5, 1.25, -2); R.g.add(m); R.mats.push(m.material); R.bread = m; }
    }
  }
  function activate(h) {
    if (!h || !room) return null; const R = room; if (h.lore) emit('interior_lore', { id: h.lore });
    switch (h.action) {
      case 'exit': exit(); return null;
      case 'treat': emit('interior_treat', { id: st.inside }); return { title: h.name, text: h.text };
      case 'play': emit('sfx', { kind: 'jingle' }); return { title: h.name, text: h.text };
      case 'talk': { const L = R.R.keeper.lines; return { title: h.name, text: L[(Math.random() * L.length) | 0] }; }
      case 'bake': if (R.bake > 0) return { title: h.name, text: 'A fornada ainda está assando...' }; R.bake = 4; return { title: h.name, text: 'Você coloca a massa no forno. Espere uns segundos...' };
      case 'lab': emit('lab_trigger', { lab: 'praca', kind: h.kind }); if (h.kind === 'boom') { emit('shake', { amp: .5, dur: .7 }); R.dark = 1.2; } else if (h.kind === 'blackout') R.dark = 5; return { title: h.name, text: h.text };
      default: return { title: h.name, text: h.text };
    }
  }
  function dispose() { dropRoom(); for (const k in unit) unit[k].dispose(); doors.length = 0; }
  return { state: st, update, enter, exit, activate, dispose };
}
