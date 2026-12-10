import * as THREE from 'three';
import { softTexture, pointCloud } from './particles.js';

const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;

export function createWeatherSystem({ scene, config, shelters, groundY }) {
  const c = config.clima, root = new THREE.Group(); root.name = 'clima'; scene.add(root);
  const prevFog = scene.fog, prevBg = scene.background;
  const state = {
    timeOfDay: config.tempo.inicial, weatherState: c.inicial, rainIntensity: 0,
    windStrength: 2, windDirection: new THREE.Vector2(1, 0.3).normalize(),
    temperature: -8, waterLevel: config.agua.nivelBase, iceCover: 1, wetness: 0,
    sheltered: false, exposure: 0, aurora: 0, cloud: 0,
  };
  const white = new THREE.Color(0xffffff);
  let fogDensity = 0.003, hoursLeft = 3, windAngle = 0.3, elapsed = 0, auroraBoost = 0;

  const sky = new THREE.Color(), cDay = new THREE.Color(0x8fc4ee), cNight = new THREE.Color(0x070d22),
        cDusk = new THREE.Color(0xe79a78), cCloud = new THREE.Color(0xa7b2bf);
  scene.background = sky; scene.fog = new THREE.FogExp2(0x8fc4ee, fogDensity);
  const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x56637a, 1.2);
  const sun = new THREE.DirectionalLight(0xfff1dd, 2);
  root.add(hemi, sun, sun.target);
  const sh = config.graficos?.sombras;
  if (sh) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 320 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .08; }

  const soft = softTexture();
  // céu em degradê, sol e lua
  const zenith = new THREE.Color(), zDay = new THREE.Color(0x2f6fd0), zNight = new THREE.Color(0x02040f), zCloud = new THREE.Color(0x748197);
  const skyGeo = new THREE.SphereGeometry(420, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uLow: { value: sky }, uHigh: { value: zenith } },
    vertexShader: 'varying float h; void main(){h=normalize(position).y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying float h; uniform vec3 uLow,uHigh; void main(){gl_FragColor=vec4(mix(uLow,uHigh,pow(clamp(h*1.5,0.0,1.0),0.7)),1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  });
  const dome = new THREE.Mesh(skyGeo, skyMat); dome.renderOrder = -10; dome.frustumCulled = false; root.add(dome);
  const disc = (color, size) => { const m = new THREE.SpriteMaterial({ map: soft, color, fog: false, transparent: true, depthWrite: false }); const sp = new THREE.Sprite(m); sp.scale.setScalar(size); root.add(sp); return sp; };
  const sunDisc = disc(0xfff0c8, 75), moon = disc(0xdce8ff, 38);
  // nuvens
  const clouds = pointCloud(260, { map: soft, color: 0xffffff, size: 55, fog: false, opacity: .3 });
  for (let i = 0; i < 260; i += 10) { const cx = (Math.random() - .5) * 460, cz = (Math.random() - .5) * 460, cy = 95 + Math.random() * 30; for (let k = 0; k < 10; k++) clouds.pos.set([cx + (Math.random() - .5) * 48, cy + Math.random() * 8, cz + (Math.random() - .5) * 24], (i + k) * 3); }
  root.add(clouds.points);
  // neve arrastada pelo vento rente ao chão
  const drift = pointCloud(600, { map: soft, color: 0xffffff, size: .8, opacity: 0 });
  for (let i = 0; i < 600; i++) drift.pos.set([(Math.random() - .5) * 70, 0, (Math.random() - .5) * 70], i * 3);
  root.add(drift.points);

  // precipitação
  const N = c.particulas, pos = new Float32Array(N * 3), BOX = 60;
  for (let i = 0; i < N; i++) pos.set([(Math.random() - .5) * BOX, Math.random() * 30, (Math.random() - .5) * BOX], i * 3);
  const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pMat = new THREE.PointsMaterial({ map: soft, color: 0xffffff, size: 0.16, transparent: true, opacity: 0.95, depthWrite: false });
  const snow = new THREE.Points(pGeo, pMat); snow.frustumCulled = false; root.add(snow);

  // vegetação que reage ao vento (InstancedMesh + shader)
  const wind = { uTime: { value: 0 }, uWind: { value: new THREE.Vector2() } };
  const gGeo = new THREE.ConeGeometry(0.09, 0.6, 4); gGeo.translate(0, 0.3, 0);
  const gMat = new THREE.MeshLambertMaterial({ color: 0x9aa58a });
  gMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, wind);
    s.vertexShader = 'uniform float uTime; uniform vec2 uWind;\n' + s.vertexShader.replace('#include <project_vertex>',
      `vec4 wp = instanceMatrix * vec4(transformed,1.0);
       float k = position.y * position.y;
       wp.xz += uWind * k * (0.12 + 0.07*sin(uTime*3.0 + wp.x*0.7 + wp.z*0.5));
       vec4 mvPosition = modelViewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
  };
  const grass = new THREE.InstancedMesh(gGeo, gMat, c.tufos), dummy = new THREE.Object3D();
  for (let i = 0, n = 0; i < c.tufos * 4 && n < c.tufos; i++) {
    const x = (Math.random() - .5) * 220, z = (Math.random() - .5) * 220, y = groundY(x, z);
    if ((Math.abs(x) < 29 && z > -27 && z < 31) || y < config.agua.nivelBase + .5) continue;
    dummy.position.set(x, y - .05, z); dummy.scale.setScalar(.5 + Math.random()); dummy.updateMatrix();
    grass.setMatrixAt(n++, dummy.matrix); grass.count = n;
  }
  root.add(grass);

  // água e gelo
  const wGeo = new THREE.CircleGeometry(config.agua.raio, 48); wGeo.rotateX(-Math.PI / 2);
  const wMat = new THREE.MeshStandardMaterial({ color: 0x2b6c8f, roughness: .15, metalness: .2, transparent: true, opacity: .85 });
  const water = new THREE.Mesh(wGeo, wMat); water.position.set(config.agua.centro[0], state.waterLevel, config.agua.centro[1]); root.add(water);
  const iceColor = new THREE.Color(0xd3ecf7), liquid = new THREE.Color(0x2b6c8f);

  // estrelas
  const sPos = new Float32Array(900 * 3), v = new THREE.Vector3();
  for (let i = 0; i < 900; i++) { v.randomDirection(); v.y = Math.abs(v.y) + .05; v.normalize().multiplyScalar(350); v.toArray(sPos, i * 3); }
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const sMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false });
  const stars = new THREE.Points(sGeo, sMat); stars.frustumCulled = false; root.add(stars);

  // aurora
  const aGeo = new THREE.CylinderGeometry(260, 260, 90, 64, 1, true);
  const aMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: wind.uTime, uA: { value: 0 } },
    vertexShader: 'varying vec2 u; uniform float uTime; void main(){u=uv; vec3 p=position; p.y+=sin(uv.x*38.0+uTime*.3)*9.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}',
    fragmentShader: 'varying vec2 u; uniform float uTime,uA; void main(){float b=.5+.5*sin(u.x*150.0+sin(u.x*31.0+uTime*.4)*4.0); float f=sin(u.y*3.14159); vec3 c=mix(vec3(.1,1.,.5),vec3(.5,.25,1.),u.y); gl_FragColor=vec4(c,uA*f*f*(.25+.75*b*b));}',
  });
  const aurora = new THREE.Mesh(aGeo, aMat); aurora.position.y = 110; aurora.frustumCulled = false; root.add(aurora);

  function pickNext() {
    const list = Object.entries(c.estados); let total = 0;
    for (const [, s] of list) total += s.peso;
    let r = Math.random() * total;
    for (const [k, s] of list) if ((r -= s.peso) <= 0) return k;
    return c.inicial;
  }
  function setWeather(name, hours) {
    if (!c.estados[name]) return;
    state.weatherState = name;
    hoursLeft = hours ?? lerp(c.duracaoHoras[0], c.duracaoHoras[1], Math.random());
  }

  function update(dt, player) {
    elapsed += dt;
    const dh = dt * 24 / config.tempo.segundosPorDia;
    state.timeOfDay = (state.timeOfDay + dh) % 24;
    if ((hoursLeft -= dh) <= 0) setWeather(pickNext());
    const t = c.estados[state.weatherState], k = 1 - Math.exp(-dt * .35);
    state.rainIntensity = clamp(lerp(state.rainIntensity, t.precipitacao, k), 0, 1);
    state.windStrength = lerp(state.windStrength, t.vento * (1 + .25 * Math.sin(elapsed * .7)), k);
    windAngle += Math.sin(elapsed * .05) * dt * .05;
    state.windDirection.set(Math.cos(windAngle), Math.sin(windAngle));
    state.cloud = lerp(state.cloud, t.nuvem, k);
    fogDensity = lerp(fogDensity, t.neblina, k);

    const sunH = Math.sin((state.timeOfDay - 6) / 12 * Math.PI);
    const day = clamp(sunH * 2 + .35, 0, 1), dusk = clamp(1 - Math.abs(sunH) * 3.5, 0, 1);
    state.temperature = lerp(state.temperature, t.temp - (1 - day) * 6, k);
    state.iceCover = clamp(state.iceCover + (state.temperature > 0 ? -.04 : .02) * dt, 0, 1);
    const targetLevel = config.agua.nivelBase + (1 - state.iceCover) * config.agua.variacao;
    state.waterLevel = lerp(state.waterLevel, targetLevel, k);

    const p = player.position; state.sheltered = false;
    for (let i = 0; i < shelters.length; i++) {
      const s = shelters[i];
      if (Math.abs(p.x - s.x) < s.largura / 2 && Math.abs(p.z - s.z) < s.profundidade / 2 && p.y < s.y + s.altura && p.y > s.y - 1) state.sheltered = true;
    }
    state.exposure = state.sheltered ? 0 : clamp(state.rainIntensity * .6 + state.windStrength / 30, 0, 1);
    state.wetness = clamp(state.wetness + dt * (state.exposure * (state.temperature > 0 ? .08 : .02) - (state.sheltered ? .06 : .005)), 0, 1);

    sky.copy(cNight).lerp(cDay, day).lerp(cDusk, dusk * .6).lerp(cCloud, state.cloud * day * .9);
    scene.fog.color.copy(sky);
    scene.fog.density = lerp(scene.fog.density, state.sheltered ? .003 : fogDensity, 1 - Math.exp(-dt * 3));
    hemi.intensity = .35 + day * 1.0;
    sun.intensity = Math.max(.12, day * 2.2 * (1 - state.cloud * .7));
    const a = (state.timeOfDay - 6) / 12 * Math.PI;
    sun.target.position.set(p.x, 0, p.z);
    sun.position.set(p.x + Math.cos(a) * 100 * (sunH < 0 ? -1 : 1), Math.max(25, Math.abs(sunH) * 110), p.z + 55);
    if (sunH < -.08) sun.color.setHex(0x8fa8ff); else sun.color.setHex(0xfff1dd).lerp(cDusk, dusk);
    if (sunH < -.08) sun.intensity = .45 * (1 - state.cloud * .6);

    const night = 1 - day;
    sMat.opacity = night * (1 - state.cloud); stars.position.copy(p);
    auroraBoost = Math.max(0, auroraBoost - dt);
    const wantAurora = night * (1 - state.cloud) * (auroraBoost > 0 ? 1 : .35);
    state.aurora = lerp(state.aurora, wantAurora, k); aMat.uniforms.uA.value = state.aurora * .75;

    wind.uTime.value = elapsed;
    wind.uWind.value.copy(state.windDirection).multiplyScalar(state.windStrength * .22);

    zenith.copy(zNight).lerp(zDay, day).lerp(zCloud, state.cloud * day * .9);
    dome.position.copy(p);
    sunDisc.position.set(Math.cos(a) * 330, sunH * 260, 120).add(p); sunDisc.material.opacity = clamp(sunH * 4 + .4, 0, 1) * (1 - state.cloud * .85);
    moon.position.set(-Math.cos(a) * 300, -sunH * 220 + 20, -170).add(p); moon.material.opacity = night * (1 - state.cloud * .8);
    for (let i = 0; i < clouds.pos.length; i += 3) { clouds.pos[i] += state.windDirection.x * state.windStrength * .35 * dt; clouds.pos[i + 2] += state.windDirection.y * state.windStrength * .35 * dt; if (Math.abs(clouds.pos[i]) > 240) clouds.pos[i] *= -.99; if (Math.abs(clouds.pos[i + 2]) > 240) clouds.pos[i + 2] *= -.99; }
    clouds.touch(); clouds.material.opacity = .12 + state.cloud * .38; clouds.material.color.copy(cNight).lerp(white, .15 + day * .85).lerp(cDusk, dusk * .7);
    drift.material.opacity = clamp((state.windStrength - 3) / 14, 0, .5);
    if (drift.material.opacity > 0) {
      for (let i = 0; i < drift.pos.length; i += 3) {
        drift.pos[i] += state.windDirection.x * state.windStrength * dt; drift.pos[i + 2] += state.windDirection.y * state.windStrength * dt;
        if (drift.pos[i] - p.x > 35) drift.pos[i] -= 70; else if (drift.pos[i] - p.x < -35) drift.pos[i] += 70;
        if (drift.pos[i + 2] - p.z > 35) drift.pos[i + 2] -= 70; else if (drift.pos[i + 2] - p.z < -35) drift.pos[i + 2] += 70;
        const x = drift.pos[i], z = drift.pos[i + 2];
        drift.pos[i + 1] = Math.abs(x) < 15 && Math.abs(z) < 11 ? -20 : Math.max(groundY(x, z), state.waterLevel) + .2 + Math.abs(Math.sin(elapsed * 2 + i)) * .7;
      }
      drift.touch();
    }

    snow.visible = drift.points.visible = grass.visible = p.y > -5;
    if (p.y < -5) { hemi.intensity = .55; sun.intensity = 0; sky.setHex(0x06101c); zenith.setHex(0x06101c); scene.fog.color.copy(sky); sunDisc.material.opacity = moon.material.opacity = 0; }
    clouds.points.visible = aurora.visible = stars.visible = p.y > -5;
    pGeo.setDrawRange(0, Math.floor(N * state.rainIntensity));
    const wet = state.temperature > 0;
    pMat.size = wet ? .09 : .16; pMat.color.setHex(wet ? 0x9fc6e8 : 0xffffff);
    const fall = wet ? 14 : 1.6 + state.windStrength * .12;
    const vx = state.windDirection.x * state.windStrength * .7, vz = state.windDirection.y * state.windStrength * .7;
    snow.position.set(p.x, 0, p.z);
    for (let i = 0; i < N; i++) {
      const j = i * 3;
      pos[j] += (vx + Math.sin(elapsed + i) * .4) * dt; pos[j + 2] += vz * dt; pos[j + 1] -= fall * dt;
      if (pos[j + 1] < p.y - 3) pos[j + 1] += 22; else if (pos[j + 1] > p.y + 22) pos[j + 1] = p.y + Math.random() * 18;
      if (pos[j] > BOX / 2) pos[j] -= BOX; else if (pos[j] < -BOX / 2) pos[j] += BOX;
      if (pos[j + 2] > BOX / 2) pos[j + 2] -= BOX; else if (pos[j + 2] < -BOX / 2) pos[j + 2] += BOX;
      // não deixa precipitação aparecer dentro de abrigos
      const wx = pos[j] + p.x, wz = pos[j + 2] + p.z;
      for (let s = 0; s < shelters.length; s++) {
        const h = shelters[s];
        if (Math.abs(wx - h.x) < h.largura / 2 && Math.abs(wz - h.z) < h.profundidade / 2 && pos[j + 1] < h.y + h.altura + 1) { pos[j + 1] = h.y + h.altura + 4 + Math.random() * 12; break; }
      }
    }
    pGeo.attributes.position.needsUpdate = true;

    water.position.y = state.waterLevel + (1 - state.iceCover) * Math.sin(elapsed * 1.5) * .03;
    wMat.color.copy(liquid).lerp(iceColor, state.iceCover); wMat.roughness = .08 + state.iceCover * .25;
    wMat.opacity = .82 + state.iceCover * .18;
  }

  function dispose() {
    scene.remove(root); scene.fog = prevFog; scene.background = prevBg;
    for (const o of [pGeo, pMat, gGeo, gMat, wGeo, wMat, sGeo, sMat, aGeo, aMat]) o.dispose();
    grass.dispose(); soft.dispose(); skyGeo.dispose(); skyMat.dispose(); sunDisc.material.dispose(); moon.material.dispose(); clouds.dispose(); drift.dispose(); sun.shadow.map?.dispose();
  }
  return {
    state, update, dispose, setWeather,
    setTime: (h) => { state.timeOfDay = ((h % 24) + 24) % 24; },
    boostAurora: (s = 60) => { auroraBoost = s; },
    isIceWalkable: () => state.iceCover > .65,
  };
}
