import * as THREE from 'three';

export const STATES = Object.freeze({ IDLE: 'IDLE', REST: 'REST', WANDER: 'WANDER', PATROL: 'PATROL', SEEK_FOOD: 'SEEK_FOOD', EAT: 'EAT', DRINK: 'DRINK', SEEK_SHELTER: 'SEEK_SHELTER', FLEE: 'FLEE', ALERT: 'ALERT', INTERACT: 'INTERACT' });
const PALETTE = [0xff5aa5, 0x5ad1ff, 0xffd24a, 0x7be07a, 0xb48cff, 0xff9a5a], TAU = Math.PI * 2;
const rr = (a, b) => a + Math.random() * (b - a);

/**
 * Fauna e rotinas. IA em tick controlado (config.fauna.tickHz); animação todo frame sem alocar.
 * weather: saída de createWeatherSystem (lê state.rainIntensity/daylight/waterLevel).
 * circles: Float32Array [x,z,r,...] de colisão (de colisao_parede). factories: { especie: (obj3d)=>void } opcional.
 */
export function createLifeSystem({ scene, playerRef, config, anchors, weather, circles = new Float32Array(0), groundSampler, factories = {}, bus }) {
  const F = config.fauna, S = STATES, pr = playerRef.position, R = config.bounds.radius;
  const sampleGround = groundSampler || (() => config.groundY || 0);
  const group = new THREE.Group(); group.name = 'vida_regiao'; scene.add(group);
  const waters = anchors.water, shelters = anchors.shelters, foods = anchors.foods;

  // recursos compartilhados (geometrias unitárias + materiais por cor)
  const geos = { s: new THREE.SphereGeometry(1, 8, 6), c: new THREE.CylinderGeometry(1, 1, 1, 6), k: new THREE.ConeGeometry(1, 1, 6), b: new THREE.BoxGeometry(1, 1, 1), p: new THREE.PlaneGeometry(1, 1) };
  const mats = new Map();
  const mat = (c, o) => { const k = c + (o && o.side ? 'd' : '') + (o && o.opacity ? 't' : ''); let m = mats.get(k); if (!m) { m = new THREE.MeshLambertMaterial(Object.assign({ color: c }, o)); mats.set(k, m); } return m; };
  const part = (g, c, sx, sy, sz, x, y, z, p, o) => { const m = new THREE.Mesh(geos[g], mat(c, o)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); p.add(m); return m; };
  const pick = () => PALETTE[(Math.random() * PALETTE.length) | 0];
  const wings = (o, w, h, c, o2) => { o.userData.wings = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * .3, .1, 0); o.add(p); const m = part(w, c, h[0], h[1], h[2], s * h[0] / 2, 0, 0, p, o2); if (w === 'p') m.rotation.x = -Math.PI / 2; return p; }); };
  const builders = {
    bunny: o => { part('s', 0xffffff, .45, .45, .45, 0, .5, 0, o); part('s', 0xffffff, .3, .3, .3, 0, .85, .35, o); part('s', 0xffe6f0, .18, .18, .18, 0, .5, -.42, o); [-1, 1].forEach(s => { part('c', 0xffc2e2, .07, .5, .07, s * .12, 1.3, .3, o); part('s', 0x1a1118, .04, .04, .04, s * .12, .9, .62, o); }); },
    snail: o => { part('s', 0xf6c1a8, .2, .2, .5, 0, .2, 0, o); part('s', pick(), .4, .4, .4, 0, .55, -.15, o); },
    bird: o => { const c = pick(); part('s', c, .4, .4, .55, 0, 0, 0, o); part('k', 0xf08a2c, .1, .3, .1, 0, 0, .65, o).rotation.x = Math.PI / 2; wings(o, 'b', [.9, .05, .4], c); },
    butterfly: o => { const c = pick(); part('c', 0x3a2a3a, .04, .4, .04, 0, 0, 0, o).rotation.x = Math.PI / 2; wings(o, 'p', [.5, .4, 1], c, { side: THREE.DoubleSide }); },
    bee: o => { part('s', 0xffd24a, .18, .15, .28, 0, 0, 0, o); part('b', 0x2a1a1a, .19, .16, .06, 0, 0, .02, o); wings(o, 'p', [.3, .2, 1], 0xffffff, { side: THREE.DoubleSide }); },
    frog: o => { part('s', 0x6bd36b, .35, .25, .4, 0, .25, 0, o); [-1, 1].forEach(s => { part('s', 0xffffff, .09, .09, .09, s * .15, .5, .25, o); part('s', 0x1a1118, .04, .04, .04, s * .15, .5, .32, o); }); },
    duck: o => { part('s', 0xffe14a, .4, .35, .55, 0, .35, 0, o); part('s', 0xffe14a, .25, .25, .25, 0, .8, .4, o); part('k', 0xf08a2c, .1, .3, .1, 0, .78, .7, o).rotation.x = Math.PI / 2; [-1, 1].forEach(s => part('s', 0x1a1118, .04, .04, .04, s * .1, .88, .55, o)); },
    mouse: o => { part('s', 0xcfc0c8, .25, .2, .4, 0, .2, 0, o); part('s', 0xffb6c8, .12, .12, .12, 0, .2, .45, o); [-1, 1].forEach(s => part('s', 0xffb6c8, .12, .12, .04, s * .15, .4, .15, o)); },
    bat: o => { part('s', 0x2a1a2a, .25, .25, .3, 0, 0, 0, o); wings(o, 'b', [.9, .04, .5], 0x3a2a4a); },
    jelly: o => { part('s', 0xffb04a, .5, .5, .5, 0, 0, 0, o, { transparent: true, opacity: .8 }); }
  };

  // criação dos agentes (alocação só aqui)
  const agents = [], counters = {};
  for (const name in F.species) {
    const sp = F.species[name], build = factories[name] || builders[name]; if (!build) continue;
    const zones = anchors.faunaZones.filter(z => z.species === name);
    for (let i = 0; i < sp.count; i++) {
      const z = zones.length ? zones[i % zones.length] : { x: anchors.spawn.x * .8, z: anchors.spawn.z * .8, r: 30 };
      const obj = new THREE.Group(); obj.name = 'fauna_' + name; build(obj); group.add(obj);
      const ang = Math.random() * TAU, rd = Math.sqrt(Math.random()) * z.r, alt = sp.altitude || [0, 0];
      const a = { name, sp, obj, kind: sp.kind, idx: i, state: S.IDLE, t: 0, dur: 0, cool: 0, arrived: false, active: true, ph: Math.random() * TAU,
        x: z.x + Math.cos(ang) * rd, z: z.z + Math.sin(ang) * rd, y: 0, gy: config.groundY || 0, tx: 0, ty: 0, tz: 0,
        hx: z.x, hz: z.z, hr: sp.roam || z.r, hunger: Math.random(), thirst: Math.random(), jt: 0, jsx: 0, jsz: 0, pause: Math.random() * 3 };
      a.y = a.kind === 'flyer' ? rr(alt[0], alt[1]) : a.gy;
      obj.position.set(a.x, a.y, a.z); agents.push(a); counters[name] = (counters[name] || 0) + 1;
      if (a.kind !== 'jumper') enter(a, S.WANDER); else obj.visible = false;
    }
  }

  function nearest(list, x, z) { let b = null, bd = 1e18; for (let i = 0; i < list.length; i++) { const e = list[i], dx = e.x - x, dz = e.z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; b = e; } } return b; }
  function reached(a) { const dx = a.tx - a.x, dz = a.tz - a.z, dy = a.kind === 'flyer' ? a.ty - a.y : 0, r = a.kind === 'flyer' ? 2.5 : 1.2; return dx * dx + dz * dz + dy * dy < r * r; }
  function inWater(x, z, pad) { for (let i = 0; i < waters.length; i++) { const w = waters[i], dx = x - w.x, dz = z - w.z, r = w.radius + pad; if (dx * dx + dz * dz < r * r) return true; } return false; }
  function wanderTarget(a) {
    const ang = Math.random() * TAU, rd = Math.sqrt(Math.random()) * a.hr;
    a.tx = a.hx + Math.cos(ang) * rd; a.tz = a.hz + Math.sin(ang) * rd;
    if (a.kind === 'flyer') a.ty = rr(a.sp.altitude[0], a.sp.altitude[1]); else if (inWater(a.tx, a.tz, 1)) { a.tx = a.hx; a.tz = a.hz; }
  }
  function enter(a, s) {
    if (s === S.WANDER && a.kind === 'flyer') s = S.PATROL;
    a.state = s; a.t = 0; a.arrived = false;
    if (s === S.WANDER || s === S.PATROL) wanderTarget(a);
    else if (s === S.SEEK_SHELTER) {
      const e = nearest(shelters, a.x, a.z); if (!e) return enter(a, S.WANDER);
      const dx = a.x - e.x, dz = a.z - e.z, d = Math.sqrt(dx * dx + dz * dz) || 1, k = Math.min(e.r * .92, d);
      if (a.kind === 'flyer') { a.tx = e.x + rr(-1, 1) * e.r * .3; a.tz = e.z + rr(-1, 1) * e.r * .3; a.ty = e.y + .4; }
      else { a.tx = e.x + dx / d * k; a.tz = e.z + dz / d * k; }
    } else if (s === S.SEEK_FOOD) {
      const e = nearest(foods, a.x, a.z); if (!e) return enter(a, S.WANDER); a.tx = e.x + rr(-3, 3); a.tz = e.z + rr(-3, 3);
    } else if (s === S.DRINK) {
      const w = nearest(waters, a.x, a.z); if (!w) return enter(a, S.WANDER);
      const dx = a.x - w.x, dz = a.z - w.z, d = Math.sqrt(dx * dx + dz * dz) || 1; a.tx = w.x + dx / d * (w.radius + 1.2); a.tz = w.z + dz / d * (w.radius + 1.2);
    } else if (s === S.FLEE) {
      const dx = a.x - pr.x, dz = a.z - pr.z, d = Math.sqrt(dx * dx + dz * dz) || 1; a.tx = a.x + dx / d * 25; a.tz = a.z + dz / d * 25;
    }
  }

  // decisão (tick controlado). Prioridade: fugir > abrigo/descanso (clima/hora) > beber > comer > alerta > vagar
  function think(a, dt) {
    const sp = a.sp, ws = weather.state;
    a.hunger += dt * (sp.hungerRate || 0); a.thirst += dt * (sp.thirstRate || 0); a.cool -= dt;
    if (a.kind === 'walker') a.gy = sampleGround(a.x, a.z);
    const s = a.state;
    if (s === S.INTERACT) { if (a.t >= a.dur) enter(a, S.WANDER); return; }
    const dx = pr.x - a.x, dz = pr.z - a.z, dp = Math.sqrt(dx * dx + dz * dz), seen = !playerRef.aerial;
    if (sp.fleeDist && seen && dp < sp.fleeDist) { enter(a, S.FLEE); return; }
    if (s === S.FLEE) { if (a.hz && !reached(a) && a.t < 6) return; a.hz = false; enter(a, S.ALERT); a.dur = 2; return; }
    if ((sp.rainShelter && ws.rainIntensity > .3) || (sp.nightRest && ws.daylight < .3) || (sp.dayRest && ws.daylight >= .3)) {
      if (s === S.SEEK_SHELTER && reached(a)) { enter(a, S.REST); a.dur = 1e9; }
      else if (s !== S.SEEK_SHELTER && s !== S.REST) enter(a, S.SEEK_SHELTER);
      return;
    }
    if (s === S.REST && a.dur > 1e8) { enter(a, S.WANDER); return; }
    if (s === S.SEEK_SHELTER) { enter(a, S.WANDER); return; }
    if (s === S.ALERT) { if (a.t >= a.dur) { a.cool = 8; enter(a, S.WANDER); } return; }
    if (s === S.EAT) { if (a.t >= a.dur) { a.hunger = 0; enter(a, S.WANDER); } return; }
    if (s === S.DRINK) {
      if (!a.arrived) { if (reached(a)) { a.arrived = true; a.t = 0; a.dur = rr(2, 4); } }
      else if (a.t >= a.dur) { a.thirst = 0; enter(a, S.WANDER); }
      return;
    }
    if (s === S.SEEK_FOOD) { if (reached(a)) { enter(a, S.EAT); a.dur = rr(3, 6); } return; }
    if (sp.drinks && a.thirst > 1 && waters.length) { enter(a, S.DRINK); return; }
    if (sp.eats && a.hunger > 1 && foods.length) { enter(a, S.SEEK_FOOD); return; }
    if (sp.alertDist && seen && a.cool <= 0 && dp < sp.alertDist) { enter(a, S.ALERT); a.dur = 3; return; }
    if (s === S.REST) { if (a.t >= a.dur) enter(a, S.WANDER); return; }
    if (reached(a)) { if (Math.random() < .35) { enter(a, S.REST); a.dur = rr(3, 8); } else wanderTarget(a); }
  }

  function animateJumper(a, dt) {
    const ws = weather.state, o = a.obj;
    if (a.jt > 0) {
      a.jt += dt / 1.6;
      if (a.jt >= 1) { a.jt = 0; a.x = a.tx; a.z = a.tz; a.pause = rr(1, 3) / (ws.rainIntensity > .3 ? a.sp.rainBoost : 1); o.visible = false; }
      else { o.visible = true; o.position.set(a.jsx + (a.tx - a.jsx) * a.jt, ws.waterLevel + Math.sin(Math.PI * a.jt) * 3.5, a.jsz + (a.tz - a.jsz) * a.jt); o.rotation.x = (a.jt - .5) * 2; }
      return;
    }
    o.visible = false;
    if ((a.pause -= dt) <= 0 && ws.daylight > .3) {
      const ang = Math.random() * TAU, rd = Math.sqrt(Math.random()) * a.hr * .9;
      a.jsx = a.x; a.jsz = a.z; a.tx = a.hx + Math.cos(ang) * rd; a.tz = a.hz + Math.sin(ang) * rd; a.jt = .001;
    }
  }

  function animate(dt, time) {
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i]; if (!a.active) continue;
      if (a.kind === 'jumper') { animateJumper(a, dt); continue; }
      const o = a.obj, s = a.state, sp = a.sp; a.t += dt;
      const moving = s === S.WANDER || s === S.PATROL || s === S.SEEK_FOOD || s === S.SEEK_SHELTER || s === S.FLEE || (s === S.DRINK && !a.arrived);
      if (moving) {
        let v = sp.speed * (s === S.FLEE ? (sp.fleeMul || 2.2) : s === S.WANDER || s === S.PATROL ? .6 : 1);
        if (sp.rainBoost && weather.state.rainIntensity > .3) v *= sp.rainBoost;
        const dx = a.tx - a.x, dz = a.tz - a.z, dy = a.kind === 'flyer' ? a.ty - a.y : 0, d = Math.sqrt(dx * dx + dz * dz + dy * dy) || 1e-6, st = Math.min(d, v * dt);
        a.x += dx / d * st; a.z += dz / d * st; a.y += dy / d * st;
        if (dx * dx + dz * dz > .01) o.rotation.y = Math.atan2(dx, dz);
      }
      if (a.kind === 'walker') {
        for (let j = 0; j < circles.length; j += 3) {
          const dx = a.x - circles[j], dz = a.z - circles[j + 1], r = circles[j + 2] + .5, d2 = dx * dx + dz * dz;
          if (d2 < r * r && d2 > 1e-6) { const d = Math.sqrt(d2); a.x = circles[j] + dx / d * r; a.z = circles[j + 1] + dz / d * r; }
        }
        for (let j = 0; j < waters.length; j++) {
          const w = waters[j], dx = a.x - w.x, dz = a.z - w.z, r = w.radius + .8, d2 = dx * dx + dz * dz;
          if (d2 < r * r && d2 > 1e-6) { const d = Math.sqrt(d2); a.x = w.x + dx / d * r; a.z = w.z + dz / d * r; }
        }
        const rd = Math.sqrt(a.x * a.x + a.z * a.z); if (rd > R) { a.x *= R / rd; a.z *= R / rd; }
        let hop = 0;
        if (s === S.INTERACT) { o.rotation.y = Math.atan2(pr.x - a.x, pr.z - a.z); hop = Math.abs(Math.sin(time * 9)) * .3; }
        else if (sp.hop && moving) hop = Math.abs(Math.sin(time * 7 + a.ph)) * sp.hop * (s === S.FLEE ? 1.7 : 1);
        o.rotation.x = (s === S.EAT || (s === S.DRINK && a.arrived)) ? Math.sin(time * 8 + a.ph) * .18 : 0;
        o.position.set(a.x, a.gy + hop, a.z);
      } else {
        const w = o.userData.wings, f = (moving || s === S.INTERACT) ? Math.sin(time * (sp.flapHz || 9) + a.ph) * .8 : 0;
        if (w) { w[0].rotation.z = -f; w[1].rotation.z = f; }
        if (s === S.INTERACT) o.rotation.y = Math.atan2(pr.x - a.x, pr.z - a.z);
        o.position.set(a.x, a.y + (moving ? Math.sin(time * 2 + a.ph) * .15 : 0), a.z);
      }
    }
  }

  let acc = 0, time = 0; const step = 1 / F.tickHz;
  function update(dt) {
    time += dt; acc += dt;
    if (acc >= step) { for (let i = 0; i < agents.length; i++) { const a = agents[i]; if (a.active && a.kind !== 'jumper') think(a, acc); } acc = 0; }
    animate(dt, time);
  }
  function getNearest(x, z, maxD) {
    let b = null, bd = maxD * maxD;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i]; if (!a.active || !a.obj.visible || (a.kind === 'flyer' && a.y > 6)) continue;
      const dx = a.x - x, dz = a.z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; b = a; }
    }
    return b;
  }
  function interact(a) { if (!a || a.kind === 'jumper') return null; a.state = S.INTERACT; a.t = 0; a.dur = 2.5; return a; }
  function setDensity(d) { for (let i = 0; i < agents.length; i++) { const a = agents[i]; a.active = a.idx < Math.round(a.sp.count * d); a.obj.visible = a.active && a.kind !== 'jumper'; } }
  function dispose() { scene.remove(group); for (const k in geos) geos[k].dispose(); mats.forEach(m => m.dispose()); mats.clear(); agents.length = 0; }
  if (bus) bus.on('lab_explosion', e => {   // bichos fogem de explosões (pássaros revoam)
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i]; if (!a.active || a.kind === 'jumper') continue;
      const dx = a.x - e.x, dz = a.z - e.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (d < e.r * 5) { a.state = S.FLEE; a.t = 0; a.hz = true; a.tx = a.x + dx / d * 40; a.tz = a.z + dz / d * 40; if (a.kind === 'flyer') a.ty = rr(a.sp.altitude[0], a.sp.altitude[1]) + 8; }
    }
  });
  setDensity(F.density);
  return { agents, group, STATES: S, update, getNearest, interact, setDensity, dispose };
}
