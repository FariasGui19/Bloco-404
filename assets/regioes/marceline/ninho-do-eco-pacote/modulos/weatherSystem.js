// Ciclo dia/noite, clima, chuva, água, vento, molhado % e abrigo.
import * as THREE from 'three';

export function createWeatherSystem({ scene, config, anchors, playerRef, lights, ceilingTest }) {
  const W = config.weather, root = new THREE.Group(); root.name = 'sistema_clima'; scene.add(root);
  const prev = { background: scene.background, fog: scene.fog };
  const sky = new THREE.Color(), cDay = new THREE.Color(W.sky.day), cDusk = new THREE.Color(W.sky.dusk), cNight = new THREE.Color(W.sky.night);
  scene.background = sky; scene.fog = new THREE.FogExp2(0x000000, .005);

  const own = [];
  const L = { ...(lights || {}) };
  if (!L.sun) { L.sun = new THREE.DirectionalLight(0xffffff, 1); own.push(L.sun); root.add(L.sun); }
  if (!L.hemi) { L.hemi = new THREE.HemisphereLight(0xb9b4ff, 0x3a2a55, 1); own.push(L.hemi); root.add(L.hemi); }
  const saved = [L.sun, L.hemi, L.ambient].filter(Boolean).map(l => [l, l.intensity, l.color.clone(), l.position.clone()]);

  // chuva: segmentos de linha em volta do jogador
  const R = W.rain, pos = new Float32Array(R.drops * 6), seeds = [];
  for (let i = 0; i < R.drops; i++) seeds.push([(Math.random() - .5) * 2 * R.radius, Math.random() * R.height, (Math.random() - .5) * 2 * R.radius]);
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xaabfff, transparent: true, opacity: .45 });
  const rain = new THREE.LineSegments(rainGeo, rainMat); rain.frustumCulled = false; root.add(rain);

  // poças / lagos
  const discGeo = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), ringGeo = new THREE.RingGeometry(.92, 1, 32).rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({ color: W.water.color, transparent: true, opacity: W.water.opacity, roughness: .15, metalness: .25, emissive: 0x0a2648 });
  const ringMats = [];
  const pools = Object.entries(anchors).filter(([n]) => n.startsWith('ancora_agua_')).map(([, a]) => {
    const r = a.userData.radius || 6, disc = new THREE.Mesh(discGeo, waterMat); disc.scale.set(r, 1, r); disc.position.copy(a.position); root.add(disc);
    const ripples = Array.from({ length: W.water.ripples }, () => { const m = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, depthWrite: false }); ringMats.push(m); const mesh = new THREE.Mesh(ringGeo, m); root.add(mesh); return { mesh, t: Math.random(), x: 0, z: 0 }; });
    return { a, r, disc, ripples };
  });

  const G = config.graphics, tint = new THREE.Color(), sunDay = new THREE.Color(0xffe3cf);
  let tintT = 0, cave = 0, gustT = 0, fogT = 0; const auroraCol = new THREE.Color(0x3fe0b0), auroraCol2 = new THREE.Color(0x9a5cff), bloodCol = new THREE.Color(0x8a1030); let flood = 0;
  if (G.shadows) {
    L.sun.castShadow = true; L.sun.shadow.mapSize.set(G.shadowMapSize, G.shadowMapSize); L.sun.shadow.bias = -.0006; L.sun.shadow.normalBias = .6;
    const c = L.sun.shadow.camera, r = G.shadowRange; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 600; c.updateProjectionMatrix();
    if (!L.sun.target.parent) root.add(L.sun.target);
  }
  const floodMat = new THREE.MeshStandardMaterial({ color: 0x1d4a78, transparent: true, opacity: .62, roughness: .15, metalness: .2, emissive: 0x08203a, depthWrite: false });
  const floodZones = Object.values(anchors).filter(a => a.userData.type === 'zona' && a.userData.zone !== 'casa').map(a => {
    const m = new THREE.Mesh(discGeo, floodMat), r = a.userData.radius * .9; m.scale.set(r, 1, r); m.position.set(a.position.x, 0, a.position.z); m.visible = false; root.add(m); return { m, a, r };
  });
  const sways = [];
  const shelters = Object.entries(anchors).filter(([n]) => n.startsWith('ancora_abrigo_')).map(([, a]) => a);
  let time = 0, hour = config.dayNight.startHour, current = W.initial, nextPick = W.pick.maxSeconds, flash = 0, shelterTimer = 0;
  const p = { ...W.states[current] };

  const api = {
    gust(s) { gustT = s; }, strike() { flash = 1; }, fogBoost(s) { fogT = s; }, get aurora() { return p.aurora; }, get blood() { return p.blood }, get floodLevel() { return flood }, floodBoost(x) { flood = Math.min(.95, flood + x); }, inFlood: false, onFlood: null, inWater: false, root, setTint(color, seconds) { tint.setHex(color); tintT = seconds; }, get cave() { return cave; }, wet: 0, sheltered: false, waterLevel: 0, night: 0, wind: 0, flash: 0, onChange: null,
    get hour() { return hour; }, get state() { return current; }, get label() { return W.states[current].label; }, get rain() { return p.rain; },
    setState(name) { if (!W.states[name]) return; current = name; nextPick = W.pick.minSeconds + Math.random() * (W.pick.maxSeconds - W.pick.minSeconds); api.onChange?.(name); },
    cycle() { api.setState(W.order[(W.order.indexOf(current) + 1) % W.order.length]); },
    setHour(h) { hour = ((h % 24) + 24) % 24; },
    toggleDayNight() { api.setHour(api.night > .5 ? 12 : 23); },
    registerSway(obj, { amp = .1, axis = 'z', freq = 1, spin = 0 } = {}) { const s = { obj, amp, axis, freq, spin, base: obj.rotation[axis], phase: Math.random() * 6.28 }; sways.push(s); return () => { const i = sways.indexOf(s); if (i >= 0) sways.splice(i, 1); }; },
    isSheltered(v) {
      for (const a of shelters) if (Math.hypot(v.x - a.position.x, v.z - a.position.z) <= (a.userData.radius || 6) && Math.abs(v.y - a.position.y) < 8) return true;
      return ceilingTest ? ceilingTest(v) : false;
    },
    update(dt) {
      time += dt; api.setHour(hour + dt * 24 / config.dayNight.duration);
      if (W.pick.auto && (nextPick -= dt) <= 0) {
        const e = Object.entries(W.pick.weights); let r = Math.random() * e.reduce((s, x) => s + x[1], 0);
        for (const [n, w] of e) if ((r -= w) <= 0) { api.setState(n); break; }
      }
      const t = W.states[current], k = 1 - Math.exp(-dt * .9);
      for (const f of ['rain', 'wind', 'fog', 'light', 'sky', 'aurora', 'blood']) p[f] += (t[f] - p[f]) * k;
      const sunH = Math.sin((hour - 6) / 12 * Math.PI), day = THREE.MathUtils.smoothstep(sunH, -.25, .35);
      api.night = 1 - day;
      flash = Math.max(0, flash - dt * 4);
      if (t.lightning && Math.random() < dt * .22) { flash = 1; api.onThunder?.(); }
      api.flash = flash;
      gustT -= dt; api.wind = p.wind * (1 + Math.sin(time * .9) * Math.sin(time * .37) * W.wind.gust) + (gustT > 0 ? 1.6 : 0);

      const v = playerRef.position;
      if ((shelterTimer -= dt) <= 0) { shelterTimer = .25; api.sheltered = api.isSheltered(v); }
      sky.copy(cNight).lerp(cDay, day).lerp(cDusk, Math.max(0, 1 - Math.abs(sunH) * 3) * .8).multiplyScalar(p.sky).addScalar(flash * .35);
      fogT -= dt; rainMat.color.setHex(t.rainColor || 0xaabfff);
      if (p.blood > .02) sky.lerp(bloodCol, p.blood * .5);
      if (p.aurora > .02) sky.lerp(auroraCol.clone().lerp(auroraCol2, .5 + Math.sin(time * .4) * .5), p.aurora * .4 * api.night);
      cave += ((api.inCave?.(v) ? 1 : 0) - cave) * (1 - Math.exp(-dt * 1.6)); tintT -= dt;
      if (tintT > 0) sky.lerp(tint, Math.min(.7, tintT / 4));
      const dim = 1 - cave * G.caveDarkness;
      sky.multiplyScalar(1 - cave * .55);
      scene.fog.color.copy(sky); scene.fog.density = p.fog * (api.sheltered ? .75 : 1) * (1 + cave * .9) * (fogT > 0 ? 3 : 1);
      L.sun.intensity = (.25 + 1.5 * day) * p.light + flash * 2.5;
      L.sun.color.setHex(0x8fa2ff).lerp(sunDay, day); if (tintT > 0) L.sun.color.lerp(tint, .6);
      L.sun.position.set(v.x + Math.cos((hour - 6) / 12 * Math.PI) * 140, v.y + 60 + Math.abs(sunH) * 120, v.z + 90);
      L.sun.target.position.copy(v); L.sun.target.updateMatrixWorld();
      L.sun.intensity *= 1 - cave * .85;
      L.hemi.intensity = (1.1 + .9 * day) * (.5 + .5 * p.light) * dim + flash * (1 - cave);
      if (L.ambient) L.ambient.intensity = (.3 + .4 * day) * dim;

      const active = Math.floor(R.drops * p.rain), dx = W.wind.direction[0] * api.wind * 4, dz = W.wind.direction[1] * api.wind * 4;
      rain.visible = active > 0 && cave < .5; rainMat.opacity = .45 * (1 - cave * 1.6);
      for (let i = 0; i < active; i++) {
        const s = seeds[i]; s[1] -= R.speed * dt; if (s[1] < 0) s[1] += R.height;
        let x = v.x + s[0], y = v.y - 4 + s[1], z = v.z + s[2];
        // sem chuva dentro de abrigos (o jogador abrigado vê a chuva só ao longe)
        if (api.sheltered && Math.hypot(s[0], s[2]) < 24) y = -999;
        pos.set([x, y, z, x - dx * .04, y + 1, z - dz * .04], i * 6);
      }
      rainGeo.setDrawRange(0, active * 2); rainGeo.attributes.position.needsUpdate = true;

      api.waterLevel = THREE.MathUtils.clamp(api.waterLevel + (p.rain > .05 ? p.rain * W.water.riseRate : -W.water.drainRate) * dt, 0, W.water.maxRise);
      let inWater = false;
      for (const pool of pools) {
        const y = pool.a.position.y + api.waterLevel, r = pool.r * (1 + api.waterLevel * .12);
        pool.disc.position.y = y; pool.disc.scale.set(r, 1, r);
        if (Math.hypot(v.x - pool.a.position.x, v.z - pool.a.position.z) < r && v.y < y + .05) inWater = true;
        for (const q of pool.ripples) {
          q.t += dt * (.35 + p.rain);
          if (q.t > 1) { q.t = 0; const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * pool.r * .7; q.x = Math.cos(a) * d; q.z = Math.sin(a) * d; }
          const s = .2 + q.t * pool.r * .25; q.mesh.scale.set(s, 1, s); q.mesh.position.set(pool.a.position.x + q.x, y + .02, pool.a.position.z + q.z); q.mesh.material.opacity = (1 - q.t) * .5;
        }
      }
      const fPrev = flood; flood = THREE.MathUtils.clamp(flood + (p.rain > .45 ? (p.rain - .4) * .012 : -.004) * dt, 0, .95);
      if (fPrev < .25 && flood >= .25) api.onFlood?.('subindo'); if (fPrev >= .1 && flood < .1) api.onFlood?.('baixando');
      api.inFlood = false;
      for (const z of floodZones) {
        const g = THREE.MathUtils.smoothstep(flood, .0, .45); z.m.visible = flood > .02; z.m.position.y = flood + .02; const rr = z.r * (.12 + .88 * g); z.m.scale.set(rr, 1, rr); floodMat.opacity = .62 * THREE.MathUtils.smoothstep(flood, .01, .12);
        if (flood > .03 && cave > .3 && v.y < flood + .05 && Math.hypot(v.x - z.a.position.x, v.z - z.a.position.z) < z.r) api.inFlood = true;
      }
      inWater = inWater || api.inFlood; api.inWater = inWater;
      const exposedRain = api.sheltered ? 0 : p.rain;
      const dw = inWater ? W.wet.waterRate : exposedRain > .05 ? exposedRain * W.wet.rainRate : -(api.sheltered ? W.wet.shelterDryRate : W.wet.dryRate);
      api.wet = THREE.MathUtils.clamp(api.wet + dw * dt, 0, 100);

      for (const s of sways) {
        if (s.spin) { s.obj.rotation.y += s.spin * dt * (1 + api.wind * .15); continue; }
        const f = api.isSheltered(s.obj.position) ? (gustT > 0 ? .8 : W.wind.caveFactor) : 1;
        s.obj.rotation[s.axis] = s.base + Math.sin(time * s.freq * 2 + s.phase) * s.amp * api.wind * f;
      }
    },
    dispose() {
      scene.remove(root); scene.background = prev.background; scene.fog = prev.fog;
      for (const [l, i, c, ps] of saved) { l.intensity = i; l.color.copy(c); l.position.copy(ps); }
      for (const o of [rainGeo, rainMat, discGeo, ringGeo, waterMat, floodMat, ...ringMats]) o.dispose();
      for (const l of own) l.dispose?.();
      sways.length = 0;
    }
  };
  return api;
}
