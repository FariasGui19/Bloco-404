import * as THREE from 'three';
export const NAMES = {
  superficie: ['Céu limpo', 'Ventania', 'Tempestade de areia', 'Neblina de poeira', 'Calor escaldante', 'Tempestade elétrica seca', 'Chuva ácida rara'],
  subterraneo: ['Pulso calmo', 'Maré viscosa', 'Névoa de esporos', 'Gotejamento', 'Ressonância', 'Escuridão profunda', 'Aurora de lodo'],
};
const SF = { fog: [[120, 900], [60, 600], [8, 140], [10, 90], [160, 1000], [30, 320], [25, 260]], wind: [1, 2.2, 3.5, .4, .6, 2.8, 1.5], sun: [1, .85, .45, .4, 1.25, .35, .3], hem: [1, .9, .65, .6, 1.1, .5, .5], aggro: [1, 1, .6, .6, 1, 1.2, .8], toff: [0, -1, -6, -2, 12, -4, -8],
  tint: [null, [0xb08a5a, .2], [0xb08a5a, .7], [0xa89a88, .8], [0xf0a060, .35], [0x3a3340, .75], [0x5d6b4a, .7]],
  part: [[.25, .12, 0xe0c08a], [.5, .18, 0xe0c08a], [.85, .26, 0xd2ac72], [.6, .2, 0xb8ad9a], [.2, .1, 0xffd9a0], [.45, .18, 0xc8b8a0], [.35, .12, 0xb8d8a8]] };
const UG = { fog: [[30, 430], [30, 300], [12, 160], [25, 320], [30, 420], [6, 70], [40, 520]], wind: [.8, 2, 1.2, 1, .6, .4, 1.4], hem: [1, 1.3, .75, .9, 1.2, .25, 1.5], drip: [.15, .1, .1, 1.2, .15, .1, .1], aggro: [1, 1, 1.1, 1, 1, 1.6, 1],
  bg: [0x03140a, 0x04200f, 0x0a2a0a, 0x03181a, 0x0a0a24, 0x010402, 0x052a22], hc: [0x9dff6a, 0x9dff6a, 0xd8ff7a, 0x7affd0, 0xb08aff, 0x405030, 0x7affb0],
  part: [[.7, .2, 0xb8ff6a], [.7, .2, 0x8fffd0], [1, .3, 0xe8ff7a], [.8, .18, 0x9ae8ff], [.9, .24, 0xc9a8ff], [.3, .15, 0x70a060], [1, .28, 0x9affd0]] };
export function createWeather({ scene, lights, config, bus }) {
  const W = config.weather, emit = (t, d) => bus && bus.emit(t, d);
  const st = { time: W.startHour / 24 * W.dayLength, hour: W.startHour, layer: 'superficie', climate: 0, wet: 0, sheltered: false, waterOffset: 0, waterPct: 50, glow: .5, pulse: 0, flash: 0, deepNight: false, temp: 30, shake: 0, party: 0, partyTarget: 0, autoLock: false, auto: W.auto, dayF: 1, eclipse: 0, overload: 0, windNow: 1,
    autoT: { superficie: 60, subterraneo: 50 }, nextC: {}, forecast: null, fx: { rain: 0, storm: 0, drip: .15, rumble: 0, hide: false, dark: false, resonance: false, aggro: 1 } };
  const cl = { superficie: 0, subterraneo: 0 }, sway = [], spin = [], stars2 = []; let anchors = {}, prevSur = 0, ltT = 8, ltU = 12, boltT = 0, rainOn = false;
  const sm = {}, Ls = (k, v, dt, r = .6) => (sm[k] = sm[k] === undefined ? v : sm[k] + (v - sm[k]) * Math.min(1, dt * r)), bgCur = new THREE.Color(); let bgInit = false;
  const T = new THREE.Color(), night = new THREE.Color(0x070a14), day = new THREE.Color(0xe6c48c), dusk = new THREE.Color(0xd9733a), tc = new THREE.Color(), white = new THREE.Color(0xdde8ff), lime = new THREE.Color(0x4aff30);
  scene.background = scene.background || new THREE.Color(); scene.fog = scene.fog || new THREE.Fog(0xe6c48c, 100, 900);
  const { sun, hemi } = lights;
  // partículas (poeira/esporos), chuva, céu, relâmpago, anel de pulso, luzes de festa
  const NP = 450, pa = new Float32Array(NP * 3), pv = new Float32Array(NP * 3), pg = new THREE.BufferGeometry();
  for (let i = 0; i < NP * 3; i++) { pa[i] = (Math.random() - .5) * 70; pv[i] = Math.random() - .5; }
  pg.setAttribute('position', new THREE.BufferAttribute(pa, 3));
  const pm = new THREE.PointsMaterial({ size: .15, transparent: true, depthWrite: false, opacity: .3, color: 0xe0c08a }), pts = new THREE.Points(pg, pm); pts.frustumCulled = false; scene.add(pts);
  const NR = 420, ra = new Float32Array(NR * 6), rg = new THREE.BufferGeometry(); for (let i = 0; i < NR; i++) { ra[i * 6] = (Math.random() - .5) * 60; ra[i * 6 + 1] = Math.random() * 30; ra[i * 6 + 2] = (Math.random() - .5) * 60; }
  rg.setAttribute('position', new THREE.BufferAttribute(ra, 3)); const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xa8c8a0, transparent: true, opacity: .55 })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const sky = new THREE.Group(), sa = new Float32Array(500 * 3);
  for (let i = 0; i < 500; i++) { const u = Math.random() * 6.2832, v = Math.acos(Math.random()); sa.set([800 * Math.sin(v) * Math.cos(u), 800 * Math.cos(v), 800 * Math.sin(v) * Math.sin(u)], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sa, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0, color: 0xffffff }));
  const sunM = new THREE.Mesh(new THREE.SphereGeometry(40, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff2c0, fog: false })), moonM = new THREE.Mesh(new THREE.SphereGeometry(25, 12, 8), new THREE.MeshBasicMaterial({ color: 0xdfe8ff, fog: false }));
  const bolt = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 9 }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: 0xe8f0ff, fog: false })); bolt.visible = false; bolt.frustumCulled = false; scene.add(bolt);
  sky.add(stars, sunM, moonM); scene.add(sky);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.5, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9dff6a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); ring.position.set(0, -119.5, -40); ring.visible = false; scene.add(ring);
  const party = [0xff4fd8, 0x4fffe0, 0xffe14d].map(c => { const l = new THREE.PointLight(c, 0, 90, 1); scene.add(l); return l; });
  function registerSway(o, { amp = .06, speed = 1, axis } = {}) { axis = axis || o.userData.swayAxis || 'z'; sway.push({ o, amp, speed, axis, base: o.rotation[axis] }); sway[sway.length - 1].ph = Math.random() * 6; }
  function registerSpin(o) { const u = o.userData || {}; spin.push({ o, axis: u.spin || 'y', speed: u.speed || 1, wind: !!u.wind, base: o.rotation[u.spin || 'y'] }); }
  function lightning(pos) {
    st.flash = 1; const a = Math.random() * 6.2832, d = 120 + Math.random() * 200, bx = pos.x + Math.cos(a) * d, bz = pos.z + Math.sin(a) * d, p = bolt.geometry.attributes.position;
    for (let i = 0; i < 9; i++) p.setXYZ(i, bx + (Math.random() - .5) * 18 * (i ? 1 : 0), 220 - i * 27, bz + (Math.random() - .5) * 18 * (i ? 1 : 0)); p.needsUpdate = true; bolt.visible = true; boltT = .18;
    emit('trovao', { delay: d / 340, dist: d });
  }
  function shootingStar() {
    const a = Math.random() * 6.2832, s = new THREE.Vector3(Math.cos(a) * 600, 300 + Math.random() * 200, Math.sin(a) * 600), e = s.clone().add(new THREE.Vector3(-Math.sin(a) * 300, -180, Math.cos(a) * 300));
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([s, s.clone().lerp(e, .12)]), new THREE.LineBasicMaterial({ color: 0xffffff, fog: false, transparent: true })); l.frustumCulled = false; sky.add(l); stars2.push({ l, s, e, t: 0 });
  }
  function pickClimate(l) {
    const k = cl[l], pool = [0, 1, 2, 3, 4, 5, 6].filter(i => i !== k); if (l === 'superficie') { const dayish = st.dayF > .6; return pool.filter(i => !(i === 4 && !dayish) && !(i === 3 && dayish && Math.random() < .6))[Math.floor(Math.random() * 5)] ?? 0; }
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function update(dt, layer, pos) {
    st.layer = layer; st.time += dt; st.hour = (st.time / W.dayLength * 24) % 24; const t = st.time; st.pulse = Math.max(0, st.pulse - dt * 1.2); st.shake = Math.max(0, st.shake - dt * .8); st.flash = Math.max(0, st.flash - dt * 5);
    // macro-clima: as duas camadas evoluem mesmo quando só uma está carregada
    if (st.auto && !st.autoLock) for (const l of ['superficie', 'subterraneo']) { st.autoT[l] -= dt; if (st.autoT[l] <= 0) { st.autoT[l] = W.autoEvery[0] + Math.random() * (W.autoEvery[1] - W.autoEvery[0]); cl[l] = st.nextC[l] ?? pickClimate(l); st.nextC[l] = undefined; } else if (st.autoT[l] < 20 && st.nextC[l] === undefined) st.nextC[l] = pickClimate(l); }
    st.forecast = st.nextC[layer] !== undefined && st.autoT[layer] < 20 ? { name: NAMES[layer][st.nextC[layer]], in: Math.round(st.autoT[layer]) } : null;
    const ks = cl.superficie, ku = cl.subterraneo, k = cl[layer]; st.climate = k;
    if (ks === 6 && prevSur !== 6 && !st.autoLock) cl.subterraneo = 3; prevSur = ks;
    const fx = st.fx; fx.rain = ks === 6 ? 1 : 0; fx.storm = ks === 5 ? 1 : ks === 2 ? .6 : 0; fx.drip = UG.drip[ku] * (ks === 6 ? 6 : 1); fx.rumble = (ks === 5 ? .3 : 0) + (ks === 2 ? .15 : 0) + st.overload * .5; fx.hide = ks === 4; fx.dark = ku === 5; fx.resonance = ku === 4; fx.aggro = layer === 'superficie' ? SF.aggro[ks] : UG.aggro[ku];
    const sf = layer === 'superficie', kn = st.nextC[layer], wt = (sf ? SF.wind[k] : UG.wind[k]) + (kn !== undefined && st.autoT[layer] < 20 ? ((sf ? SF.wind[kn] : UG.wind[kn]) - (sf ? SF.wind[k] : UG.wind[k])) * (1 - st.autoT[layer] / 20) * .5 : 0), wind = Ls('wind', wt, dt, .5); st.windNow = wind;
    if (sf) {
      const A = (st.hour - 6) / 12 * Math.PI, el = Math.sin(A), dayF = THREE.MathUtils.clamp(el * 2 + .3, 0, 1); st.dayF = dayF; const ecl = 1 - .92 * st.eclipse;
      sun.position.set(Math.cos(A) * 300, Math.max(20, el * 300), 100); sun.color.set(0xfff0d0); sun.intensity = (Math.max(0, el) * 2.2 * SF.sun[k] + st.pulse) * ecl + st.flash * 2;
      hemi.color.set(0xffe3b0); hemi.groundColor.set(0x6b4a2a); hemi.intensity = (.25 + .6 * dayF * SF.hem[k]) * (1 - .6 * st.eclipse) + st.flash * 2.5;
      T.copy(night).lerp(day, dayF * (1 - st.eclipse * .9)); if (Math.abs(el) < .25) T.lerp(dusk, .5 * (1 - Math.abs(el) / .25)); if (SF.tint[k]) T.lerp(tc.setHex(SF.tint[k][0]), SF.tint[k][1] * (k === 5 || k === 6 ? 1 : dayF + .2)); T.lerp(white, st.flash * .35);
      st.temp = Math.round(((-3 + 49 * (.5 + .5 * Math.sin((st.hour - 8) / 24 * 6.2832))) + SF.toff[k]) * (st.sheltered ? .5 : 1) + (st.sheltered ? 12 : 0)); if (st.eclipse > 0) st.temp -= Math.round(8 * st.eclipse);
      st.wet = (k === 6 && !st.sheltered) ? Math.min(100, st.wet + 30 * dt) : Math.max(0, st.wet - 10 * dt);
      sky.visible = true; sky.position.copy(pos); sunM.position.set(Math.cos(A) * 800, Math.sin(A) * 800, 240); moonM.position.copy(sunM.position).negate().lerp(sunM.position, st.eclipse);
      sunM.material.color.setHex(0xfff2c0).lerp(tc.setHex(0x080808), st.eclipse); stars.material.opacity = Math.max((1 - dayF) * (k === 2 || k === 3 ? 0 : 1), st.eclipse * .8);
      if (k === 5) { ltT -= dt; if (ltT <= 0) { ltT = 6 + Math.random() * 8; lightning(pos); } }
      rainOn = k === 6;
    } else {
      sky.visible = false; st.glow = .5 + .5 * Math.sin(t * 6.2832 / W.glowPeriod); sun.intensity = 0; hemi.color.setHex(UG.hc[k]); hemi.groundColor.set(0x1a6a3a);
      hemi.intensity = ((st.deepNight ? .5 : 1.1) + .6 * st.glow) * UG.hem[k] + st.pulse * 2 + st.overload * 1.2 + st.flash * 2;
      T.setHex(UG.bg[k]).lerp(lime, st.overload * .12); st.temp = Math.round(24 + 3 * st.glow + st.overload * 8);
      st.waterOffset = Math.sin(t * (k === 1 ? .6 : .2)) * .25 + (k === 1 ? .9 : 0) + (fx.rain ? .6 : 0) + st.overload * 1.4; st.waterPct = Math.round(50 + st.waterOffset * 40);
      let inW = false; for (const n in anchors) if (n.startsWith('ancora_agua_')) { const a = anchors[n]; if (Math.hypot(pos.x - a.position.x, pos.z - a.position.z) < a.userData.radius + 3 && pos.y < a.position.y + 3) inW = true; }
      st.wet = inW ? Math.min(100, st.wet + 60 * dt) : Math.max(k === 1 && !st.sheltered ? 35 : 0, st.wet + (k === 3 && !st.sheltered ? 6 * dt : 0) - (st.sheltered ? 12 : 5) * dt); st.wet = Math.min(100, st.wet);
      if (ks === 5) { ltU -= dt; if (ltU <= 0) { ltU = 8 + Math.random() * 10; emit('trovao', { delay: 1.2 + Math.random(), muffled: true }); st.shake = Math.max(st.shake, .15); } }
      if (st.overload > 0) st.shake = Math.max(st.shake, .25 * st.overload);
      rainOn = false;
    }
    scene.fog.near = Ls('fn', sf ? SF.fog[k][0] : UG.fog[k][0], dt, .5); scene.fog.far = Ls('ff', sf ? SF.fog[k][1] : UG.fog[k][1], dt, .5); if (!bgInit) { bgCur.copy(T); bgInit = true; } else bgCur.lerp(T, Math.min(1, dt * (st.flash > 0 ? 12 : .8))); scene.background.copy(bgCur); scene.fog.color.copy(bgCur);
    sun.intensity = Ls('sun', sun.intensity, dt, 2.5); hemi.intensity = Ls('hem', hemi.intensity, dt, 2.5);
    st.sheltered = false; for (const n in anchors) if (n.startsWith('ancora_abrigo_')) { const a = anchors[n]; if (Math.hypot(pos.x - a.position.x, pos.z - a.position.z) < a.userData.radius && Math.abs(pos.y - a.position.y) < 12) st.sheltered = true; }
    for (const s of sway) s.o.rotation[s.axis] = s.base + Math.sin(t * s.speed + s.ph) * s.amp * wind;
    for (const s of spin) s.o.rotation[s.axis] += s.speed * dt * (s.wind ? (sf ? wind : 1) : 1);
    // partículas
    const [op, sz, col] = sf ? SF.part[k] : UG.part[k]; pm.opacity = op * (sf && st.sheltered ? .4 : 1) * (rainOn ? .3 : 1); pm.size = sz; pm.color.setHex(col);
    for (let i = 0; i < NP; i++) {
      const o = i * 3; pa[o] += (sf ? wind * 5 + pv[o] : pv[o] * .6) * dt; pa[o + 1] += (sf ? -.3 : .3 + pv[o + 1] * .3) * dt; pa[o + 2] += (sf ? wind * 1.5 + pv[o + 2] : pv[o + 2] * .6) * dt;
      let rx = pa[o] - pos.x, ry = pa[o + 1] - pos.y, rz = pa[o + 2] - pos.z; rx = ((rx + 35) % 70 + 70) % 70 - 35; rz = ((rz + 35) % 70 + 70) % 70 - 35; ry = ((ry + 4) % 20 + 20) % 20 - 4;
      pa[o] = pos.x + rx; pa[o + 1] = pos.y + ry; pa[o + 2] = pos.z + rz;
    }
    pg.attributes.position.needsUpdate = true;
    rain.visible = rainOn && sf;
    if (rain.visible) { for (let i = 0; i < NR; i++) { const o = i * 6; let rx = ra[o] - pos.x, ry = ra[o + 1] - pos.y - 2, rz = ra[o + 2] - pos.z; ry -= 28 * dt; rx = ((rx + 30) % 60 + 60) % 60 - 30; rz = ((rz + 30) % 60 + 60) % 60 - 30; if (ry < -4) ry += 30; ra[o] = pos.x + rx; ra[o + 1] = pos.y + 2 + ry; ra[o + 2] = pos.z + rz; ra[o + 3] = ra[o] + .08; ra[o + 4] = ra[o + 1] - .9; ra[o + 5] = ra[o + 2]; } rg.attributes.position.needsUpdate = true; }
    if (boltT > 0) { boltT -= dt; if (boltT <= 0) bolt.visible = false; }
    for (let i = stars2.length - 1; i >= 0; i--) { const s = stars2[i]; s.t += dt / .9; const p = s.l.geometry.attributes.position; p.setXYZ(0, ...s.s.clone().lerp(s.e, s.t).toArray()); p.setXYZ(1, ...s.s.clone().lerp(s.e, Math.min(1, s.t + .12)).toArray()); p.needsUpdate = true; s.l.material.opacity = 1 - s.t; if (s.t >= 1) { sky.remove(s.l); s.l.geometry.dispose(); stars2.splice(i, 1); } }
    // anel de pulso subterrâneo
    ring.visible = !sf; if (!sf) { const per = W.glowPeriod / (ku === 4 || st.overload > .3 ? 4 : 1), u = (t % per) / per; ring.scale.setScalar(10 + u * 300); ring.material.opacity = (1 - u) * (.28 + st.overload * .3); ring.material.color.setHex(UG.hc[k]); }
    st.party += (st.partyTarget - st.party) * Math.min(1, dt * 2);
    party.forEach((l, i) => { const a = t * (1.2 + i * .3) + i * 2.1; l.position.set(Math.cos(a) * 18, -120 + 16 + Math.sin(t * 2 + i) * 3, -40 + Math.sin(a) * 18); l.intensity = st.party * 80 * (.6 + .4 * Math.sin(t * 8 + i)) * (fx.dark ? .4 : 1); });
  }
  return {
    state: st, registerSway, registerSpin, update, lightning, shootingStar, setLayer(l, a) { st.layer = l; anchors = a; for (const k in sm) delete sm[k]; bgInit = false; },
    setQuality(q) { const n = { baixa: [160, 120], media: [300, 260], alta: [450, 420] }[q] || [450, 420]; pg.setDrawRange(0, n[0]); rg.setDrawRange(0, n[1] * 2); },
    toggleClimate() { cl[st.layer] = (cl[st.layer] + 1) % 7; st.autoT[st.layer] = 90; }, setClimate(l, i) { cl[l] = i; }, climateOf: l => cl[l], flash() { st.pulse = 1; }, names: l => NAMES[l],
    toggleDayNight() { if (st.layer === 'superficie') st.time = (st.hour >= 6 && st.hour < 18 ? 22 : 10) / 24 * W.dayLength; else st.deepNight = !st.deepNight; },
    resetSway() { sway.forEach(s => s.o.rotation[s.axis] = s.base); spin.forEach(s => s.o.rotation[s.axis] = s.base); },
    climateName: () => NAMES[st.layer][cl[st.layer]],
    dispose() { sway.length = 0; spin.length = 0; scene.remove(pts, sky, rain, bolt, ring, ...party); pg.dispose(); pm.dispose(); rg.dispose(); },
  };
}
