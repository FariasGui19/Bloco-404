// Fauna, rotinas (noite/tempestade), luzes da casa e interações com [E].
import * as THREE from 'three';

export function createLifeSystem({ scene, config, anchors, playerRef, weather, glassMaterials = [], glowMaterials = [], onInteract, onEventTrigger, onCall, collide, ground, ceilY }) {
  const F = config.fauna, root = new THREE.Group(); root.name = 'sistema_vida'; scene.add(root);
  const res = [], keep = o => (res.push(o), o);
  const ico = keep(new THREE.IcosahedronGeometry(1, 0)), cone = keep(new THREE.ConeGeometry(1, 1, 4));
  const wing = keep(new THREE.BufferGeometry());
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, .15, -.25, .8, -.05, .35, 0, 0, 0, .8, -.05, .35, .35, -.08, .2], 3)); wing.computeVertexNormals();
  const std = (color, extra) => keep(new THREE.MeshStandardMaterial({ color, flatShading: true, side: THREE.DoubleSide, ...extra }));
  const basic = color => keep(new THREE.MeshBasicMaterial({ color }));
  const dark = std(0x2b1d45), shadow = std(0x100c1c, { emissive: 0x140a28 }), eye = basic(0xffd86b), shell = std(0x24485c);
  const part = (g, geo, mat, s, p, r) => { const m = new THREE.Mesh(geo, mat); m.scale.set(...s); m.position.set(...p); if (r) m.rotation.set(...r); g.add(m); return m; };
  function model(sp, def) {
    const g = new THREE.Group(), wings = [];
    if (sp === 'morcego') {
      part(g, ico, dark, [.22, .28, .3], [0, 0, 0]);
      for (const s of [-1, 1]) { part(g, cone, dark, [.08, .22, .08], [s * .11, .3, .12]); part(g, ico, eye, [.04, .04, .04], [s * .09, .07, .28]); const w = new THREE.Group(); part(w, wing, dark, [s * .95, 1, .9], [0, 0, 0]); w.position.x = s * .15; g.add(w); wings.push([w, s]); }
    } else if (sp === 'besouro_luminoso') {
      part(g, ico, shell, [.32, .22, .45], [0, .25, 0]); part(g, ico, basic(def.glow), [.22, .18, .22], [0, .27, -.38]); part(g, ico, dark, [.17, .15, .17], [0, .22, .47]);
      for (const s of [-1, 1]) for (const z of [-.25, 0, .25]) part(g, cone, dark, [.04, .3, .04], [s * .32, .1, z], [0, 0, s * 2.4]);
    } else if (sp === 'sombra_pequena') {
      part(g, ico, shadow, [.45, .55, .45], [0, .55, 0]);
      for (const s of [-1, 1]) { part(g, cone, shadow, [.14, .4, .14], [s * .25, 1.12, 0], [0, 0, -s * .35]); part(g, ico, eye, [.08, .1, .06], [s * .16, .65, .4]); part(g, ico, shadow, [.15, .12, .22], [s * .22, .1, .08]); }
    } else if (sp === 'gato_preto') {
      const ct = std(0x14101c, { emissive: 0x0a0814 });
      part(g, ico, ct, [.2, .19, .4], [0, .3, 0]); part(g, ico, ct, [.15, .14, .14], [0, .42, .36]);
      for (const s of [-1, 1]) { part(g, cone, ct, [.04, .12, .03], [s * .08, .56, .35]); part(g, ico, basic(0x8dff6a), [.03, .03, .02], [s * .06, .45, .48]); part(g, cone, ct, [.04, .3, .04], [s * .14, .12, .2], [0, 0, 0]); part(g, cone, ct, [.04, .3, .04], [s * .14, .12, -.2]); }
      part(g, cone, ct, [.045, .5, .045], [0, .5, -.45], [-.7, 0, 0]);
    } else if (sp === 'esquilo_planador') {
      const sq = std(0x8a6a4a, { emissive: 0x20140a });
      part(g, ico, sq, [.16, .15, .3], [0, 0, 0]); part(g, ico, sq, [.1, .1, .1], [0, .08, .3]); part(g, cone, sq, [.12, .5, .12], [0, .05, -.4], [-1.2, 0, 0]);
      for (const s of [-1, 1]) { const w = new THREE.Group(); part(w, wing, sq, [s * .6, 1, .7], [0, 0, 0]); g.add(w); wings.push([w, s]); }
    } else if (sp === 'coruja_cinzenta') {
      const ow = std(0x6d6a85, { emissive: 0x15142a });
      part(g, ico, ow, [.3, .42, .28], [0, .4, 0]); part(g, ico, ow, [.24, .22, .22], [0, .85, .02]);
      for (const s of [-1, 1]) { part(g, ico, basic(0xffd86b), [.09, .09, .05], [s * .1, .88, .2]); part(g, cone, ow, [.06, .16, .05], [s * .14, 1.05, 0]); const w = new THREE.Group(); part(w, wing, ow, [s * 1.1, 1.3, 1], [0, .5, 0]); g.add(w); wings.push([w, s]); }
    } else if (sp === 'rato_cantor') {
      const rt = std(0x5a5068);
      part(g, ico, rt, [.14, .11, .24], [0, .12, 0]); part(g, ico, rt, [.09, .08, .1], [0, .14, .24]); part(g, cone, rt, [.02, .4, .02], [0, .08, -.3], [Math.PI / 2 + .5, 0, 0]);
      for (const s of [-1, 1]) { part(g, ico, rt, [.04, .05, .02], [s * .06, .22, .22]); part(g, ico, eye, [.02, .02, .02], [s * .04, .17, .32]); }
    } else if (sp === 'peixe_luminoso') {
      part(g, ico, basic(def.glow), [.34, .13, .13], [0, 0, 0]); part(g, cone, basic(def.glow), [.12, .24, .05], [-.38, 0, 0], [0, 0, Math.PI / 2]); part(g, ico, shadow, [.035, .035, .035], [.22, .05, .09]);
    } else if (sp === 'mariposa_lunar') {
      const wm = keep(new THREE.MeshBasicMaterial({ color: def.glow, side: THREE.DoubleSide }));
      part(g, ico, dark, [.05, .05, .14], [0, 0, 0]);
      for (const s of [-1, 1]) { const w = new THREE.Group(); part(w, wing, wm, [s * .5, 1, .5], [0, 0, 0]); g.add(w); wings.push([w, s]); }
    } else if (sp === 'lesma_cristal') {
      const sl = std(0x4a3a7a, { emissive: 0x1a1236 });
      part(g, ico, sl, [.38, .2, .75], [0, .2, 0]); for (const s of [-1, 1]) { part(g, cone, sl, [.03, .3, .03], [s * .12, .45, .62], [.3, 0, 0]); part(g, ico, eye, [.04, .04, .04], [s * .12, .6, .66]); }
      for (let i = 0; i < 3; i++) part(g, cone, basic(def.glow), [.1, .38 - i * .06, .1], [0, .42, -.1 - i * .2], [.25, 0, 0]);
    } else if (sp === 'aranha_lustrosa') {
      part(g, ico, dark, [.34, .28, .42], [0, .42, -.2]); part(g, ico, shadow, [.2, .18, .2], [0, .35, .28]);
      for (const s of [-1, 1]) { part(g, ico, eye, [.045, .045, .04], [s * .08, .42, .46]); for (const z of [-.3, -.08, .14, .36]) part(g, cone, dark, [.035, .65, .035], [s * .45, .25, z], [0, 0, s * 2.1]); }
    } else if (sp === 'fantasminha') {
      const veil = keep(new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: .55, depthWrite: false }));
      part(g, ico, veil, [.38, .4, .36], [0, .3, 0]); part(g, cone, veil, [.36, .7, .34], [0, -.15, 0], [Math.PI, 0, 0]);
      for (const s of [-1, 1]) part(g, ico, shadow, [.07, .1, .05], [s * .13, .36, .33]);
    } else if (sp === 'caranguejo_pedra') {
      const rock = std(0x6b6580, { emissive: 0x15121f }), claw = std(0xc4574a);
      part(g, ico, rock, [.3, .17, .24], [0, .17, 0]); for (let i = 0; i < 3; i++) part(g, cone, rock, [.06, .12, .06], [(i - 1) * .1, .31, -.04]);
      for (const s of [-1, 1]) { part(g, ico, eye, [.03, .03, .03], [s * .08, .3, .2]); part(g, ico, claw, [.1, .08, .11], [s * .3, .2, .26]); part(g, cone, claw, [.04, .1, .04], [s * .3, .2, .36], [Math.PI / 2, 0, 0]); for (const z of [-.1, .04, .16]) part(g, cone, claw, [.025, .22, .025], [s * .26, .1, z], [0, 0, s * 1.2]); }
    } else if (sp === 'fogo_fatuo') {
      const core = basic(def.glow), halo = keep(new THREE.MeshBasicMaterial({ color: def.glow, transparent: true, opacity: .28, depthWrite: false }));
      part(g, ico, core, [.16, .2, .16], [0, 0, 0]); part(g, ico, halo, [.36, .42, .36], [0, 0, 0]); part(g, cone, halo, [.1, .5, .1], [0, -.35, 0], [Math.PI, 0, 0]);
    } else if (sp === 'sapo_roqueiro') {
      const frog = std(0x4fae5e, { emissive: 0x0f2a14 }), mohawk = basic(0xff4f9a);
      part(g, ico, frog, [.42, .3, .45], [0, .3, 0]); for (let i = 0; i < 4; i++) part(g, cone, mohawk, [.06, .3, .09], [0, .68, .22 - i * .13]);
      for (const s of [-1, 1]) { part(g, ico, frog, [.14, .14, .14], [s * .2, .55, .25]); part(g, ico, eye, [.065, .065, .06], [s * .21, .57, .37]); part(g, ico, frog, [.18, .12, .25], [s * .38, .12, -.18]); }
    } else {
      part(g, ico, basic(def.glow || 0xffffff), [.1, .1, .12], [0, 0, 0]);
      for (const s of [-1, 1]) { const w = new THREE.Group(); part(w, wing, dark, [s * .22, 1, .2], [0, .05, 0]); g.add(w); wings.push([w, s]); }
    }
    return { g, wings };
  }

  const list = Object.entries(anchors);
  const food = list.filter(([n]) => n.startsWith('ancora_fauna_comida_')).map(([, a]) => a.position);
  const shelters = list.filter(([n]) => n.startsWith('ancora_abrigo_')).map(([, a]) => a);
  const events = list.filter(([n]) => n.startsWith('ancora_evento_')).map(([, a]) => a);
  const mouth = new THREE.Vector3(...config.fallbacks.cavernMouth);
  const creatures = [];
  for (const [name, a] of list) {
    const sp = a.userData.species, def = F.species[sp]; if (!def) continue;
    const n = Math.max(1, Math.round(def.count * F.density));
    for (let i = 0; i < n; i++) {
      const { g, wings } = model(sp, def); g.position.copy(a.position); g.position.x += Math.random() * 2 - 1; root.add(g);
      const outside = def.aquatic ? false : !weather.isSheltered(a.position);
      creatures.push({ id: `${name}#${i}`, species: sp, def, object: g, wings, home: a.position.clone(), target: a.position.clone(), outside, wait: Math.random() * 3, flee: 0, path: [], routine: 'livre', phase: Math.random() * 9, radius: a.userData.radius || 8 });
    }
  }

  // poucas luzes reais, reaproveitadas nas âncoras de luz mais próximas do jogador
  const spots = list.filter(([, a]) => a.userData.type === 'luz').map(([, a]) => a);
  const lamps = Array.from({ length: Math.min(config.lights.max, spots.length) }, () => { const l = new THREE.PointLight(0xffffff, 0, 34, 1.1); root.add(l); return { l, spot: null }; });
  let relight = 0;
  function assignLights() {
    const v = playerRef.position, near = [...spots].sort((a, b) => a.position.distanceToSquared(v) - b.position.distanceToSquared(v)).slice(0, lamps.length);
    const free = near.filter(s => !lamps.some(q => q.spot === s));
    for (const q of lamps) if (!near.includes(q.spot)) { q.spot = free.pop(); if (!q.spot) continue; q.l.position.copy(q.spot.position); q.l.color.setHex(q.spot.userData.color ?? 0xffffff); q.l.distance = q.spot.userData.radius || 30; }
  }
  const CALLS = { morcego: 'chirp', coruja_cinzenta: 'hoot', gato_preto: 'meow', rato_cantor: 'squeak', sapo_roqueiro: 'croak', esquilo_planador: 'chitter', caranguejo_pedra: 'chitter', fantasminha: 'whisper', fogo_fatuo: 'chime' };
  for (const c of creatures) { c.cave = !c.def.aquatic && !!weather.inCave?.(c.home); c.callT = 4 + Math.random() * 14; }
  const swarmBats = [], stagePos = anchors.ancora_show?.position;

  const jitter = (v, r, flies) => { const t = v.clone(); t.x += (Math.random() - .5) * r; t.z += (Math.random() - .5) * r; if (flies) t.y += Math.random() * 2 - .8; return t; };
  function setRoutine(c, r) {
    if (c.routine === r) return; c.routine = r; c.wait = 0;
    if (!c.outside) return;
    if (r === 'abrigo') {
      const s = shelters.reduce((b, a) => a.position.distanceToSquared(c.home) < b.position.distanceToSquared(c.home) ? a : b, shelters[0]);
      if (!s) return;
      const end = jitter(s.position, Math.min(8, s.userData.radius || 6), false); if (c.def.flies) end.y += 3;
      c.path = [mouth.clone().setY(c.def.flies ? 5 : 0), end]; c.target.copy(c.path.shift());
    } else { c.path = [mouth.clone().setY(c.def.flies ? 5 : 0), c.home.clone()]; c.target.copy(c.path.shift()); }
  }

  const tmp = new THREE.Vector3(), cv = new THREE.Vector3();
  // mantém criatura dentro do mundo: empurra para fora de paredes, cola no chão (andantes) ou entre chão e teto (voadores)
  function constrain(o, d, c, px, pz, dt) {
    if (!collide) return;
    const r = d.flies ? .4 : .3, x0 = o.position.x, z0 = o.position.z;
    cv.set(x0, o.position.y - .35, z0); collide(cv, r); o.position.x = cv.x; o.position.z = cv.z;
    const bumped = Math.hypot(cv.x - x0, cv.z - z0) > .02;
    if (ground) {
      if (!d.flies) { const gy = ground(o.position.x, o.position.z, o.position.y + 1.3); if (gy === null || Math.abs(gy - o.position.y) > 1.6) { o.position.x = px; o.position.z = pz; } else o.position.y = gy; }
      else {
        const gy = ground(o.position.x, o.position.z, o.position.y + .6); if (gy !== null) o.position.y = Math.max(o.position.y, gy + .9);
        if (ceilY && ((c.ceilT = (c.ceilT || 0) - dt) <= 0)) { c.ceilT = .3 + Math.random() * .1; c.ceil = ceilY(o.position.x, Math.max(gy ?? o.position.y, o.position.y - 2), o.position.z); }
        if (c.ceil != null) o.position.y = Math.min(o.position.y, c.ceil - .7);
      }
    }
    if (bumped || (!d.flies && o.position.x === px && o.position.z === pz && c.target.distanceTo(o.position) > .6)) { if ((c.bump = (c.bump || 0) + dt) > 1.5) { c.bump = 0; c.path.length = 0; c.target.copy(c.home); c.wait = 0; } } else c.bump = 0;
  }
  let time = 0, pulse = 0;
  const api = {
    root, creatures, nearby: null, onInteract, onEventTrigger, blackout: 0, disco: false, threat: null, showing: false,
    setBlackout(seconds) { api.blackout = Math.max(api.blackout, seconds); },
    pulse(seconds) { pulse = Math.max(pulse, seconds); },
    swarm(center, seconds) {
      for (let i = 0; i < 14; i++) { const { g, wings } = model('morcego', F.species.morcego); g.position.set(center.x + Math.random() * 6 - 3, center.y + 1 + Math.random() * 3, center.z + Math.random() * 6 - 3); root.add(g); swarmBats.push({ g, wings, t: seconds + Math.random(), a: Math.random() * 6.28, c: { x: center.x, z: center.z }, r: 1.5 + Math.random() * 4 }); }
    },
    findNearby() {
      const v = playerRef.position; let best = null, bd = Infinity;
      for (const a of events) { const d = v.distanceTo(a.position); if (d <= (a.userData.radius || 4) && d < bd) { bd = d; best = { kind: 'evento', anchor: a, label: config.events[a.userData.eventId]?.label || a.userData.eventId }; } }
      if (best) return best;
      for (const c of creatures) { const d = v.distanceTo(c.object.position); if (d <= F.interactRadius && d < bd) { bd = d; best = { kind: 'criatura', creature: c, label: c.def.label }; } }
      return best;
    },
    interact() {
      const n = api.findNearby(); if (!n) return null;
      if (n.kind === 'evento') { pulse = 3; api.onEventTrigger?.(n.anchor.userData.eventId, n.anchor, config.events[n.anchor.userData.eventId]); }
      else { if (!n.creature.def.follows) n.creature.flee = 2; api.onInteract?.(n.creature); }
      return n;
    },
    update(dt) {
      time += dt; pulse = Math.max(0, pulse - dt);
      const v = playerRef.position, storm = weather.state === 'tempestade' || weather.state === 'tempestade_seca', night = weather.night;
      for (const c of creatures) {
        const o = c.object, d = c.def, px0 = o.position.x, pz0 = o.position.z;
        setRoutine(c, storm || weather.rain > .35 ? 'abrigo' : 'livre');
        const dist = o.position.distanceTo(v);
        const tD = api.threat ? o.position.distanceTo(api.threat) : 1e9, scared = Math.min(dist, tD * .6);
        if (scared < d.fleeRadius && c.flee <= 0) c.flee = 1.6;
        let speed = d.speed;
        const resting = d.nocturnal && night < .35 && c.flee <= 0 && c.routine === 'livre' && (c.species === 'morcego' || c.species === 'coruja_cinzenta');
        if (c.flee > 0 && d.aquatic) c.flee = 0;
        if (c.flee > 0) {
          c.flee -= dt; speed = d.flee; tmp.subVectors(o.position, tD * .6 < dist ? api.threat : v).setY(0).normalize();
          const nx = o.position.x + tmp.x * speed * dt, nz = o.position.z + tmp.z * speed * dt;
          if (Math.hypot(nx - c.home.x, nz - c.home.z) < 14 || c.routine === 'abrigo') { o.position.x = nx; o.position.z = nz; if (d.flies) o.position.y = Math.min(o.position.y + dt * 2, c.home.y + 4); }
        } else {
          if (o.position.distanceTo(c.target) < .4) {
            if (c.path.length) c.target.copy(c.path.shift());
            else if ((c.wait -= dt) <= 0) {
              c.wait = 1 + Math.random() * 4;
              if (d.aquatic) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * c.radius * .75; c.target.set(c.home.x + Math.cos(a) * r, c.home.y, c.home.z + Math.sin(a) * r); }
              else if (api.showing && stagePos && ['morcego', 'fantasminha', 'mariposa_lunar'].includes(c.species) && !storm) { c.target.copy(jitter(stagePos, 12, true)); c.target.y = stagePos.y + 3 + Math.random() * 4; }
              else if (d.phototropic && (night > .4 || weather.aurora > .5)) { const s = spots.reduce((b, q) => q.position.distanceToSquared(c.home) < b.position.distanceToSquared(c.home) ? q : b, spots[0]); c.target.copy(jitter(s.position, 4, true)); }
              else if (c.routine === 'livre') { const f = food.find(q => q.distanceTo(c.home) < 18); c.target.copy(jitter(f && Math.random() < .35 ? f : c.home, f ? 3 : 8, d.flies)); if (!d.flies) c.target.y = c.home.y; }
            }
          }
          if (d.guide && api.guideTarget && dist < 22 && c.routine === 'livre') {
            const gt = api.guideTarget; tmp.set(gt.x - v.x, 0, gt.z - v.z); const gl = tmp.length();
            if (gl > 7) { tmp.multiplyScalar(6 / gl); c.target.set(v.x + tmp.x, v.y + 1.7 + Math.sin(time * 2) * .3, v.z + tmp.z); speed = d.speed * (dist > 9 ? 2 : 1); c.path.length = 0; }
            else c.target.set(gt.x + Math.cos(time) * 1.2, gt.y + 1.8, gt.z + Math.sin(time) * 1.2);
          }
          if (d.follows && !api.threat && dist < 16 && c.flee <= 0 && c.routine === 'livre') { speed = d.speed * 1.8; c.path.length = 0; if (dist > 2.2) c.target.set(v.x, v.y, v.z); else c.target.copy(o.position); }
          if (resting) tmp.copy(c.home).setY(c.home.y + 1.5); else tmp.copy(c.target);
          tmp.sub(o.position); const l = tmp.length();
          if (l > .05) { tmp.multiplyScalar(Math.min(1, speed * (c.routine === 'abrigo' || c.path.length ? 3 : 1) * dt / l)); o.position.add(tmp); o.rotation.y = Math.atan2(tmp.x, tmp.z); }
        }
        for (const [w, s] of c.wings) w.rotation.z = resting ? -s * 1.2 : s * Math.sin(time * (c.species === 'morcego' ? 13 : c.species === 'esquilo_planador' ? 2.5 : 28) + c.phase) * .7;
        if (d.flies && !resting) o.position.y += Math.sin(time * 3 + c.phase) * dt * .35;
        if (!d.aquatic && o.visible !== false) constrain(o, d, c, px0, pz0, dt);
        if (d.aquatic) { o.position.y = c.home.y + weather.waterLevel - .12 + (weather.rain > .3 && Math.sin(time * 2 + c.phase) > .985 ? 1.1 : 0); }
        const nightOnly = c.species === 'vagalume_noturno' || c.species === 'mariposa_lunar';
        if ((c.callT -= dt) <= 0) { c.callT = 7 + Math.random() * 16; const call = CALLS[c.species]; if (call && dist < 38 && c.routine === 'livre' && !resting && (c.species !== 'morcego' && c.species !== 'coruja_cinzenta' || night > .3)) onCall?.(call, o.position); }
        o.visible = dist < 130 && (!nightOnly || c.cave || ((night > .35 || weather.aurora > .5) && weather.rain < .3));
      }
      for (let i = swarmBats.length - 1; i >= 0; i--) {
        const b = swarmBats[i]; b.t -= dt; b.a += dt * 3.4; b.g.position.set(b.c.x + Math.cos(b.a) * b.r, b.g.position.y + Math.sin(time * 5 + b.a) * dt * 2 + (b.t < 1 ? dt * 8 : 0), b.c.z + Math.sin(b.a) * b.r); b.g.rotation.y = -b.a;
        if (collide) { cv.copy(b.g.position); cv.y -= .35; collide(cv, .4); b.g.position.x = cv.x; b.g.position.z = cv.z; if (ground) { const gy = ground(cv.x, cv.z, b.g.position.y + .6); if (gy !== null) b.g.position.y = Math.max(b.g.position.y, gy + .9); } if (ceilY && ((b.ceilT = (b.ceilT || 0) - dt) <= 0)) { b.ceilT = .3; b.ceil = ceilY(cv.x, b.g.position.y - 2, cv.z); } if (b.ceil != null) b.g.position.y = Math.min(b.g.position.y, b.ceil - .6); }
        for (const [w, s] of b.wings) w.rotation.z = s * Math.sin(time * 18 + b.a) * .8;
        if (b.t <= 0) { root.remove(b.g); swarmBats.splice(i, 1); }
      }
      if ((relight -= dt) <= 0) { relight = .4; assignLights(); }
      api.blackout = Math.max(0, api.blackout - dt);
      const dim = Math.max(night, weather.cave, .1) + weather.aurora * .5, flick = storm && Math.random() < .03 ? .35 : 1, power = api.blackout > 0 ? (Math.random() < .04 ? .5 : .03) : 1;
      lamps.forEach(({ l, spot }, i) => {
        if (!spot) return void (l.intensity = 0);
        const candle = spot.userData.flicker ? .82 + Math.sin(time * 11 + i * 3) * .12 + Math.sin(time * 23 + i) * .08 : 1;
        l.intensity = config.lights.intensity * (spot.userData.window ? 6 + 30 * dim : 16 + 16 * dim) * flick * candle * power + pulse * 4;
        if (api.disco) l.color.setHSL((time * .6 + i * .13) % 1, .9, .6); else l.color.setHex(spot.userData.color ?? 0xffffff);
      });
      for (const m of glassMaterials) m.emissiveIntensity = (.12 + 1.25 * dim) * flick * power + Math.min(pulse, 2) * .3;
      for (const m of glowMaterials) { m.color.setScalar((.65 + .55 * dim + Math.sin(time * 2) * .06) * Math.max(power, .12)); if (api.disco) m.color.setHSL((time * .4) % 1, .8, .75); }
      api.nearby = api.findNearby();
    },
    dispose() {
      window.removeEventListener('keydown', onKey); scene.remove(root);
      for (const r of res) r.dispose(); for (const { l } of lamps) l.dispose?.(); creatures.length = 0;
    }
  };
  const onKey = e => { if (e.code === 'KeyE' && !e.repeat) api.interact(); };
  window.addEventListener('keydown', onKey);
  return api;
}
