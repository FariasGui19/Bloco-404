import * as THREE from 'three';
import config from './src/regionConfig.valeAurora.js';
import { createSave } from './src/saveSystem.js';
import { createMinimap } from './src/minimap.js';
import { createIntro } from './src/introCinematic.js';
import { mountRegion } from './src/sceneLoaderAndMount.js';

// [x, z, direção, altura, inclinação]
const PLACES = { 'acampamento': [0, 84, 0], 'posto da Brasa': [-84, 77, 0], despensa: [-44, 64, 1.57, -16], 'sala comum': [-22, 64, 1.57, -16], 'enfermaria': [-29, 48, 0, -16], 'sala de treino': [-29, 78, 3.14, -16], 'bastião do Arauto': [-82, -68, 0], 'altar sul': [44, 106, 0], 'Toca da Brasa': [-34, 64, -1.57, -16], 'navio preso': [76, 45, -1.57], 'cabana em ruínas': [80, -28, 0], memorial: [-94, -36, 0], cripta: [74, -38, -1.57, -16], 'ossada colossal': [50, -82, 0], 'primeiro farol': [0, -92, 0], refúgios: [24, 74, .2], forja: [-6.5, -12, 0, 0], 'salão dos espelhos': [0, -16, 0, -16], arquivo: [-36, -4, 1.57, -16], 'vista do castelo': [0, 66, 0, undefined, .3], laboratório: [-14, -4, 1.57, -16], prisão: [0, 8, 3.14, -16], portão: [0, 36, 0, undefined, .15], 'salão': [0, 7.5, 0, .02], 'dormitório': [-7, -4, 1.57, .02], cozinha: [6.5, -3, -1.2, .02], estufa: [8.8, 1.5, 3.14, .02], muralha: [0, 26.7, 0, 4.5, .1], lago: [-34, 20, 1.57], mirante: [62, -48, 0, 14], gruta: [48, 60, 0], cofre: [0, 2, 0, -16], 'caverna de cristal': [32, -4, -1.57, -16] };

export async function startPreview(source) {
  const $ = (id) => document.getElementById(id);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const touch = matchMedia('(pointer: coarse)').matches;
  renderer.shadowMap.enabled = !touch; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.prepend(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, .1, 600);
  camera.rotation.order = 'YXZ';
  let msgTimer = 0;
  const onMessage = (m) => { $('msg').textContent = m; msgTimer = 6; };
  const region = await mountRegion({ scene, config: { ...config, graficos: { sombras: !touch } }, playerRef: camera, onMessage, ...source });
  camera.position.copy(region.spawn); camera.position.y += config.jogador.altura;
  $('load').remove();
  const save = createSave(region), SLOT = 'vale-aurora-save';
  try { const d = JSON.parse(localStorage.getItem(SLOT)); if (d && save.import(d)) onMessage('Progresso restaurado.'); } catch { /* sem armazenamento */ }
  let saving = true;
  const store = () => { if (saving) try { localStorage.setItem(SLOT, JSON.stringify(save.export())); } catch { /* ignora */ } };
  setInterval(store, 5000); addEventListener('pagehide', store);
  $('wipe').onclick = () => { saving = false; try { localStorage.removeItem(SLOT); } catch { /* ignora */ } location.reload(); };
  const minimap = createMinimap({ canvas: $('map'), region, config });
  let intro = null;
  const playIntro = () => { intro?.dispose(); intro = createIntro({ scene, camera, config, spawn: region.spawn }); $('title').innerHTML = `<b>${config.abertura.titulo}</b><br>${config.abertura.subtitulo}<br><small>clique ou Enter para pular</small>`; };
  playIntro(); $('replay').onclick = (e) => { playIntro(); e.target.blur(); };
  addEventListener('keydown', (e) => { if (e.code === 'Enter') intro?.skip(); });

  const keys = {}; let yaw = 0, pitch = 0, drag = false, mx = 0, my = 0;
  addEventListener('keydown', (e) => { keys[e.code] = true; if (e.code === 'KeyE') region.life.interact(camera); if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', (e) => { if (intro?.active) intro.skip(); drag = true; mx = e.clientX; my = e.clientY; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointerup', () => { drag = false; });
  cv.addEventListener('pointercancel', () => { drag = false; });
  cv.addEventListener('pointermove', (e) => { if (!drag) return; yaw -= (e.clientX - mx) * .004; pitch = THREE.MathUtils.clamp(pitch - (e.clientY - my) * .004, -1.4, 1.4); mx = e.clientX; my = e.clientY; });
  for (const b of document.querySelectorAll('[data-key]')) {
    const k = b.dataset.key;
    b.addEventListener('pointerdown', () => { keys[k] = true; });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { keys[k] = false; });
  }
  $('go').onchange = (e) => { const d = PLACES[e.target.value]; if (d) { feet.set(d[0], 0, d[1]); baseY = d[3] ?? region.walkHeight(d[0], d[1]); camera.position.set(d[0], baseY + config.jogador.altura, d[1]); yaw = d[2]; pitch = d[4] ?? 0; } e.target.value = ''; e.target.blur(); };
  for (const n in PLACES) $('go').add(new Option(n, n));
  $('som').onclick = (e) => { e.target.textContent = region.audio.start() ? 'Som: ligado' : 'Som: desligado'; e.target.blur(); };
  for (const i of document.querySelectorAll('[data-vol]')) i.oninput = () => region.audio.setVolume(i.dataset.vol, +i.value);
  for (const n of region.audio.names) $('sfx').add(new Option(n, n));
  $('sfx').onchange = (e) => { region.audio.sfx(e.target.value); e.target.value = ''; e.target.blur(); };
  $('act').onclick = () => region.life.interact(camera);
  $('weather').onchange = (e) => region.weather.setWeather(e.target.value, 6);
  for (const k in config.clima.estados) $('weather').add(new Option(k, k));
  $('hour').oninput = (e) => region.weather.setTime(+e.target.value);
  $('event').onchange = (e) => { e.target.value.startsWith('castelo:') ? region.life.castle.trigger(e.target.value.slice(8), camera) : region.life.trigger(e.target.value, camera); e.target.value = ''; e.target.blur(); };
  for (const n of region.life.eventNames) $('event').add(new Option(n, n));
  for (const n of region.life.castle.names) $('event').add(new Option('castelo: ' + n, 'castelo:' + n));
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

  const feet = new THREE.Vector3(), clock = new THREE.Clock(); let hud = 0, bob = 0;
  let baseY = region.spawn.y;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), .05);
    if (intro?.active) {
      intro.update(dt); region.update(dt); $('veil').style.opacity = intro.fade; $('title').style.opacity = intro.titleAlpha;
      if (!intro.active) { camera.rotation.order = 'YXZ'; yaw = 0; pitch = 0; baseY = region.spawn.y; }
      renderer.render(scene, camera); return;
    }
    $('veil').style.opacity = 0; $('title').style.opacity = 0;
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    yaw += ((keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0)) * dt * 1.8;
    const speed = (keys.ShiftLeft ? 7.5 : 3.2) * region.status.speedFactor() * (region.life.villain.state.frozen > 0 ? .4 : 1) * dt / (Math.hypot(f, s) || 1);
    feet.set(camera.position.x, baseY, camera.position.z);
    const px = feet.x, pz = feet.z;
    feet.x += (-Math.sin(yaw) * f + Math.cos(yaw) * s) * speed; feet.z += (-Math.cos(yaw) * f - Math.sin(yaw) * s) * speed;
    region.collide(feet);
    if (baseY > -5 && !region.weather.isIceWalkable() && region.groundY(feet.x, feet.z) < region.weather.state.waterLevel - .9) { feet.x = px; feet.z = pz; }
    const inHouse = baseY > -5 && baseY < 2 && Math.abs(feet.x) < 14 && Math.abs(feet.z) < 10;
    const target = inHouse ? .02 : region.walkHeight(feet.x, feet.z, baseY);
    baseY += (target - baseY) * Math.min(1, dt * 14);
    if (f || s) bob += dt * (keys.ShiftLeft ? 13 : 9);
    const sh = (region.life.getShake() + region.life.castle.getShake()) * .02;
    camera.position.set(feet.x, baseY + config.jogador.altura + Math.sin(bob) * .035 + (Math.random() - .5) * sh, feet.z);
    camera.rotation.set(pitch, yaw, (Math.random() - .5) * sh * .3);
    region.update(dt);
    const tp = region.life.takeTeleport(); if (tp) { baseY = tp.y; camera.position.set(tp.x, tp.y + config.jogador.altura, tp.z); }
    if (region.status.consumeRespawn()) { baseY = region.spawn.y; camera.position.copy(region.spawn); camera.position.y += config.jogador.altura; }
    const st = region.status.state;
    $('fx').style.opacity = Math.max(0, (50 - st.calor) / 50); $('hit').style.opacity = st.hurt;
    renderer.render(scene, camera);
    msgTimer -= dt; if (msgTimer <= 0 && $('msg').textContent) $('msg').textContent = '';
    if ((hud -= dt) <= 0) {
      hud = .25; const w = region.weather.state, h = Math.floor(w.timeOfDay), m = Math.floor((w.timeOfDay % 1) * 60);
      $('goal').textContent = 'Objetivo: ' + region.life.journey.objetivo + ' · ' + region.life.missions.objetivo; $('diary').textContent = region.life.journey.state.pistas.join('\n');
      minimap.draw(camera, yaw);
      $('vida').value = st.vida; $('calor').value = st.calor;
      $('bag').textContent = Object.entries(st.inventario).map(([k, n]) => `${k} ×${n}`).join(' · ');
      $('stats').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} · ${w.weatherState} · ${w.temperature.toFixed(0)} °C · vento ${w.windStrength.toFixed(0)} m/s · precip. ${w.rainIntensity.toFixed(2)} · gelo ${(w.iceCover * 100).toFixed(0)}% · umidade ${(w.wetness * 100).toFixed(0)}% · ${w.sheltered ? 'abrigado' : 'exposto'} · ${renderer.info.render.calls} draws`;
      const near = region.life.nearest(camera); $('prompt').textContent = near ? `[E] ${near.label}` : '';
    }
  });
  window.__region = region; window.__camera = camera;
  return { region, renderer, dispose: () => { renderer.setAnimationLoop(null); region.dispose(); renderer.dispose(); } };
}
