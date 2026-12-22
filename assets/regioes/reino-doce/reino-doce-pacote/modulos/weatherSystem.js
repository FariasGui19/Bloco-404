import * as THREE from 'three';

const rr = (a, b) => a + Math.random() * (b - a);

/**
 * Clima, hora do dia, vento, água/lago e exposição vs. abrigo.
 * Tudo é alocado na criação; update(dt) não cria objetos.
 * playerRef: qualquer objeto com .position {x,y,z} (opcional .aerial = true esconde a chuva).
 * anchors: saída de extractAnchors() { water[], shelters[] }.
 * lights: { sun?, hemi? } (opcional) tem a intensidade ajustada pelo dia e pelo clima.
 */
export function createWeatherSystem({ scene, playerRef, config, anchors, lights = {} }) {
  const W = config.weather, WT = W.water, pos = playerRef.position;
  const cDay = new THREE.Color(W.palette.day), cNight = new THREE.Color(W.palette.night), sky = new THREE.Color();
  if (!scene.background || !scene.background.isColor) scene.background = new THREE.Color(W.palette.day);
  if (!scene.fog) scene.fog = new THREE.Fog(W.palette.day, 250, 1800);

  const first = W.states[W.start];
  const state = {
    weatherState: W.start, timeOfDay: W.startHour, daylight: 1,
    rainIntensity: first.rain, windStrength: first.wind, windDirection: new THREE.Vector3(...W.wind.direction).normalize(),
    windVector: new THREE.Vector3(), waterLevel: WT.baseLevel, wetness: 0, sheltered: false
  };
  const cur = { rain: first.rain, wind: first.wind, fogNear: first.fogNear, fogFar: first.fogFar, dim: first.dim };
  let tgt = first, auto = true, changeIn = rr(...W.changeEverySec), pond = 0, clock = 0;
  const listeners = [], sway = [], cDusk = new THREE.Color(0xff9a6a), tintC = new THREE.Color(); let tintA = 0, tintMax = 0, tintT = 0;

  // chuva (Points reaproveitado)
  const N = W.rainDrops, A = W.rainArea, H = W.rainHeight, rainPos = new Float32Array(N * 3), rainGeo = new THREE.BufferGeometry();
  for (let i = 0; i < N; i++) { rainPos[i * 3] = rr(-A, A); rainPos[i * 3 + 1] = rr(0, H); rainPos[i * 3 + 2] = rr(-A, A); }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({ size: .18, color: 0xcfe3ff, transparent: true, opacity: .75, depthWrite: false });
  const rain = new THREE.Points(rainGeo, rainMat); rain.frustumCulled = false; rain.visible = false; rain.name = 'fx_chuva'; scene.add(rain);

  // água (um disco por âncora com surface) + ondas de chuva (pool fixo)
  const lakes = anchors.water.filter(w => w.surface), waterMat = new THREE.MeshBasicMaterial({ color: WT.color, transparent: true, opacity: .85 });
  const waterGeos = [], waterMeshes = lakes.map(w => {
    const g = new THREE.CircleGeometry(w.radius, 40); g.rotateX(-Math.PI / 2); waterGeos.push(g);
    const m = new THREE.Mesh(g, waterMat); m.position.set(w.x, WT.baseLevel, w.z); m.name = 'fx_agua'; scene.add(m); return m;
  });
  const ripGeo = new THREE.RingGeometry(.35, .5, 20); ripGeo.rotateX(-Math.PI / 2);
  const ripMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .6, depthWrite: false });
  const ripples = [];
  if (lakes.length) for (let i = 0; i < WT.ripples; i++) {
    const m = new THREE.Mesh(ripGeo, ripMat); m.visible = false; m.name = 'fx_ondas'; m.userData.age = 9; scene.add(m); ripples.push(m);
  }

  const emit = () => { for (let i = 0; i < listeners.length; i++) listeners[i](state); };
  function setWeather(name) {
    if (!W.states[name]) return;
    state.weatherState = name; tgt = W.states[name]; changeIn = rr(...W.changeEverySec); emit();
  }
  function isSheltered(x, z) {
    const L = anchors.shelters;
    for (let i = 0; i < L.length; i++) { const s = L[i], dx = x - s.x, dz = z - s.z; if (dx * dx + dz * dz < s.r * s.r) return true; }
    return false;
  }
  function registerSway(obj, { amp = .12, axis = 'z', freq = 1.6 } = {}) {
    sway.push({ obj, amp, axis, freq, ph: Math.random() * 6.283, base: obj.rotation[axis] });
  }

  function update(dt) {
    clock += dt;
    if (auto) state.timeOfDay = (state.timeOfDay + dt * 24 / W.dayLengthSec) % 24;
    state.daylight = Math.min(1, Math.max(0, .5 + .6 * Math.sin((state.timeOfDay - 6) / 24 * 6.2832)));
    if (W.autoWeather && (changeIn -= dt) <= 0) { const L = W.pick[state.weatherState]; setWeather(L[(Math.random() * L.length) | 0]); }

    const k = Math.min(1, dt * .5);
    cur.rain += (tgt.rain * config.intensity.rain - cur.rain) * k; cur.wind += (tgt.wind * config.intensity.wind - cur.wind) * k; cur.dim += (tgt.dim - cur.dim) * k;
    cur.fogNear += (tgt.fogNear - cur.fogNear) * k; cur.fogFar += (tgt.fogFar - cur.fogFar) * k;
    state.rainIntensity = cur.rain;
    state.windStrength = cur.wind * (1 + W.wind.gust * Math.sin(clock * W.wind.gustHz * 6.2832));
    state.windVector.copy(state.windDirection).multiplyScalar(state.windStrength);

    sky.copy(cNight).lerp(cDay, state.daylight).multiplyScalar(cur.dim);
    const dk = Math.max(0, 1 - Math.abs(state.daylight - .4) * 5); if (dk > 0) sky.lerp(cDusk, .35 * dk);                 // amanhecer/entardecer
    if (tintT > 0) { tintT -= dt; tintA = Math.min(tintMax, tintA + dt * .8); } else tintA = Math.max(0, tintA - dt * .8);   // tinta de eventos
    if (tintA > 0) sky.lerp(tintC, tintA);
    scene.background.copy(sky); scene.fog.color.copy(sky); scene.fog.near = cur.fogNear; scene.fog.far = cur.fogFar;
    if (lights.hemi) lights.hemi.intensity = (.4 + .6 * state.daylight) * Math.max(.6, cur.dim);
    if (lights.sun) lights.sun.intensity = (.15 + .65 * state.daylight) * cur.dim;

    // exposição / umidade
    state.sheltered = isSheltered(pos.x, pos.z);
    state.wetness = Math.min(1, Math.max(0, state.wetness + ((cur.rain > .1 && !state.sheltered) ? W.wetness.gainPerSec * cur.rain : -W.wetness.dryPerSec) * dt));

    // chuva
    const drawn = Math.floor(N * (tgt.flake ? Math.min(1, cur.rain * 3) : Math.min(1, cur.rain)));
    rain.visible = drawn > 4 && !playerRef.aerial && !playerRef.indoor;
    if (rain.visible) {
      rainGeo.setDrawRange(0, drawn); rainMat.opacity = .75 * (state.sheltered ? .35 : 1); rainMat.size = tgt.flake ? .6 : .18; rainMat.color.setHex(tgt.flake ? 0xffe6f2 : 0xcfe3ff);
      const vy = (tgt.flake ? 3 : W.rainSpeed) * dt, vx = state.windVector.x * dt * 6, vz = state.windVector.z * dt * 6;
      for (let i = 0; i < drawn; i++) {
        const j = i * 3; let x = rainPos[j] + vx, y = rainPos[j + 1] - vy, z = rainPos[j + 2] + vz;
        if (y < 0) y = H; if (x > A) x -= 2 * A; else if (x < -A) x += 2 * A; if (z > A) z -= 2 * A; else if (z < -A) z += 2 * A;
        rainPos[j] = x; rainPos[j + 1] = y; rainPos[j + 2] = z;
      }
      rainGeo.attributes.position.needsUpdate = true; rain.position.set(pos.x, 0, pos.z);
    }

    // nível da água (sobe com chuva, desce quando seca)
    pond = Math.min(1, Math.max(0, pond + (cur.rain > .05 ? cur.rain * WT.riseRate : -WT.dryRate) * dt));
    state.waterLevel = WT.baseLevel + pond * WT.rainRise;
    for (let i = 0; i < waterMeshes.length; i++) waterMeshes[i].position.y = state.waterLevel + Math.sin(clock * 1.3 + i) * .01;
    for (let i = 0; i < ripples.length; i++) {
      const m = ripples[i], a = m.userData.age;
      if (a < 1) { m.userData.age = a + dt * .9; m.scale.setScalar(1 + a * 4); if (a + dt * .9 >= 1) m.visible = false; }
    }
    if (ripples.length && cur.rain > .05 && Math.random() < cur.rain * dt * 12) {
      for (let i = 0; i < ripples.length; i++) if (ripples[i].userData.age >= 1) {
        const w = lakes[(Math.random() * lakes.length) | 0], ang = Math.random() * 6.283, r = Math.sqrt(Math.random()) * w.radius * .9, m = ripples[i];
        m.position.set(w.x + Math.cos(ang) * r, state.waterLevel + .03, w.z + Math.sin(ang) * r); m.userData.age = 0; m.scale.setScalar(1); m.visible = true; break;
      }
    }

    // vento em vegetação/objetos registrados
    for (let i = 0; i < sway.length; i++) {
      const s = sway[i]; s.obj.rotation[s.axis] = s.base + Math.sin(clock * s.freq * (.6 + state.windStrength) + s.ph) * s.amp * (.3 + state.windStrength);
    }
  }

  function dispose() {
    scene.remove(rain); rainGeo.dispose(); rainMat.dispose();
    waterMeshes.forEach(m => scene.remove(m)); waterGeos.forEach(g => g.dispose()); waterMat.dispose();
    ripples.forEach(m => scene.remove(m)); ripGeo.dispose(); ripMat.dispose();
    sway.length = 0; listeners.length = 0; ripples.length = 0;
  }
  update(0);
  return {
    state, update, setWeather, setTint(hex, amt, dur) { tintC.setHex(hex); tintMax = amt; tintT = dur; }, setTime(h) { state.timeOfDay = ((h % 24) + 24) % 24; }, setAuto(v) { auto = !!v; },
    isSheltered, registerSway, getWaterLevel: () => state.waterLevel,
    onChange(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; }, dispose
  };
}
