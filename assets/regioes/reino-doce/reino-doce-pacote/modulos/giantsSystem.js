import * as THREE from 'three';

/**
 * Guardiões de Goma (gigantes da entrada): respiram, olham para o jogador, acenam quando você chega ou o portão abre,
 * assustam com explosões e têm olhos que brilham à noite.
 * Anchors: ancora_gigante_esq / ancora_gigante_dir (userData {yaw}).  bus: escuta 'gate_open' e 'lab_explosion'.
 */
export function createGiantsSystem({ scene, playerRef, config, anchors, weather, bus }) {
  const rr = (p, q) => p + Math.random() * (q - p), G = config.giants, pr = playerRef.position, group = new THREE.Group(); group.name = 'mod_gigantes'; scene.add(group);
  const geos = [], mats = new Map(), mat = (c, o) => { const k = c + (o ? 'e' : ''); let m = mats.get(k); if (!m) { m = new THREE.MeshLambertMaterial(Object.assign({ color: c }, o)); mats.set(k, m); } return m; };
  const add = (geo, c, x, y, z, p, o) => { geos.push(geo); const m = new THREE.Mesh(geo, mat(c, o)); m.position.set(x, y, z); p.add(m); return m; };
  const eyeMat = new THREE.MeshLambertMaterial({ color: 0x1a1118, emissive: 0x000000 });
  const list = (anchors.all || []).filter(e => e.name.startsWith('ancora_gigante')).map((an, idx) => {
    const g = new THREE.Group(), yaw = (an.u && an.u.yaw) || 0; g.position.set(an.x, an.y || 0, an.z); g.rotation.y = yaw; g.name = 'gigante_' + idx; group.add(g);
    [-1, 1].forEach(s => add(new THREE.CylinderGeometry(3.2, 3.6, 26, 10), 0xff9ccc, s * 3.8, 13, 0, g));
    const torso = add(new THREE.CylinderGeometry(7, 6.5, 22, 12), 0xff7fb8, 0, 37, 0, g); [0, 1, 2].forEach(i => add(new THREE.SphereGeometry(1.2, 8, 6), [0xffd24a, 0x5ad1ff, 0xffffff][i], (i - 1) * 3, 36 + (i % 2) * 3, 6.4, g));
    const head = new THREE.Group(); head.position.set(0, 52, 0); g.add(head); add(new THREE.SphereGeometry(9, 14, 10), 0xffc2e2, 0, 4, 0, head);
    const eyeMs = []; [-1, 1].forEach(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 6), eyeMat); e.position.set(s * 3.5, 6, 8.1); head.add(e); geos.push(e.geometry); eyeMs.push(e); });
    add(new THREE.BoxGeometry(4, .7, .5), 0x7a3a55, 0, 1.5, 8.6, head);
    const arms = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * 8.7, 46, 0); g.add(p); add(new THREE.CylinderGeometry(2.2, 2, 18, 8), 0xff7fb8, 0, -9, 0, p); add(new THREE.SphereGeometry(2.6, 8, 6), 0xffc2e2, 0, -19, 0, p); return p; });
    return { g, an, yaw, torso, head, arms, eyes: eyeMs, wave: 0, cool: 0, shake: 0, alert: 0, ax: 0, az: 0, blink: rr(1, 4), blinkT: 0, bow: 0, ph: Math.random() * 6 };
  });
  if (bus) { bus.on('gate_open', () => list.forEach(o => { if (o.wave <= 0) o.wave = 3; })); bus.on('lab_explosion', () => list.forEach(o => { o.shake = 1.5; })); }
  let time = 0, active = true;
  if (bus) {
    bus.on('gate_open', () => list.forEach(o => { if (o.wave <= 0) o.wave = 3; o.bow = 2; }));
    bus.on('lab_explosion', e => list.forEach(o => { o.shake = 1.5; o.alert = 6; o.ax = e.x; o.az = e.z; }));
    bus.on('alarm_on', e => list.forEach(o => { o.alert = Math.max(o.alert, Math.min(10, e.dur)); o.ax = e.x; o.az = e.z; }));
  }
  function update(dt) {
    if (!active) return; time += dt; const ws = weather.state, night = 1 - ws.daylight, sleeping = ws.timeOfDay < 5 || ws.timeOfDay >= 23.5;
    eyeMat.emissive.setRGB(.9 * night, .8 * night, .2 * night);
    for (let i = 0; i < list.length; i++) {
      const o = list[i], dx = pr.x - o.an.x, dz = pr.z - o.an.z, d = Math.sqrt(dx * dx + dz * dz), asleep = sleeping && o.alert <= 0 && d > 60;
      o.torso.scale.y = 1 + G.breathAmp * (asleep ? 1.8 : 1) * Math.sin(time * (asleep ? .5 : .8) + o.ph); o.g.rotation.z = .01 * Math.sin(time * .4 + o.ph);   // respira e muda o peso
      if ((o.blink -= dt) <= 0) { o.blinkT = .15; o.blink = 2.5 + Math.random() * 3.5; } o.blinkT -= dt;
      const ey = (asleep || o.blinkT > 0) ? .1 : 1; o.eyes.forEach(e => { e.scale.y = ey; });
      let tg, tx = 0;
      if (asleep) { tg = 0; tx = .55; }                                                   // dorme em pé, cabeça pendida
      else if (o.alert > 0) { o.alert -= dt; tg = Math.atan2(o.ax - o.an.x, o.az - o.an.z) - o.yaw; }   // alerta: olha o incidente
      else if (d < G.lookRadius) tg = Math.atan2(dx, dz) - o.yaw;                         // acompanha o jogador
      else tg = Math.sin(time * .25 + o.ph) * .9;                                         // vigia varrendo a paisagem
      tg = Math.max(-1.1, Math.min(1.1, ((tg + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI));
      if (o.shake > 0) { o.shake -= dt; tg += Math.sin(time * 25) * .35; }
      if (o.bow > 0) { o.bow -= dt; tx = .45; }
      o.head.rotation.y += (tg - o.head.rotation.y) * Math.min(1, dt * 2.5); o.head.rotation.x += (tx - o.head.rotation.x) * Math.min(1, dt * 3);
      o.cool -= dt; if (o.wave <= 0 && o.cool <= 0 && d < G.waveRadius && !asleep) { o.wave = 4; o.cool = 25; }
      const w = o.wave > 0 ? (o.wave -= dt, 2.4 + .35 * Math.sin(time * 6)) : 0;
      o.arms[1].rotation.z = w ? w : .05 * Math.sin(time + o.ph);
      o.arms[0].rotation.z = o.alert > 0 ? -.9 : -.05 * Math.sin(time * 1.1 + o.ph);       // em alerta, braço em guarda
    }
  }
  function setActive(v) { active = v; }
  function dispose() { scene.remove(group); geos.forEach(g => g && g.dispose()); mats.forEach(m => m.dispose()); eyeMat.dispose(); }
  return { group, giants: list, update, setActive, dispose };
}
