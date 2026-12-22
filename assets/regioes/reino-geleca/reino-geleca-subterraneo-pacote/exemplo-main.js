import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import JSZip from 'jszip';
import { regionConfig as config } from './modulos/regionConfig.reinoGeleca.js';
import { mountRegion } from './modulos/sceneLoaderAndMount.js';

const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true, canvas: $('c') }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(65, 1, .3, 1500);
const lights = { sun: new THREE.DirectionalLight(0xffffff, 2), hemi: new THREE.HemisphereLight(0xffffff, 0x444444, .6) };
scene.add(lights.sun, lights.hemi);
const player = { position: new THREE.Vector3(), velocity: new THREE.Vector3(), grounded: false };
// Para usar os .glb exportados: glbUrl = { superficie: 'deserto_terras_ruins_superficie.glb', subterraneo: 'reino_geleca_subterraneo.glb' }
const region = mountRegion({ scene, glbUrl: null, config, playerRef: player, lights });
const avatar = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CapsuleGeometry(.4, .8, 4, 10), new THREE.MeshLambertMaterial({ color: 0xff9a3c })), h = new THREE.Mesh(new THREE.SphereGeometry(.35, 12, 8), new THREE.MeshLambertMaterial({ color: 0xffd9a0 })); b.position.y = .85; h.position.y = 1.7; avatar.add(b, h); } scene.add(avatar);

let started = false, mode = 'explore', yaw = 0, pitch = .35, dist = 9, logT = 0; const keys = {};
const orbit = new OrbitControls(camera, renderer.domElement); orbit.enableDamping = true; orbit.enabled = false; orbit.maxDistance = 600;
const log = m => { if (!m) return; $('log').textContent = m; logT = 6; };
addEventListener('keydown', e => {
  keys[e.code] = true; if (e.code === 'Space') e.preventDefault(); if (!started) return;
  if (e.code === 'KeyE') log(region.interact());
  if (e.code === 'KeyF') region.attack();
});
addEventListener('keyup', e => keys[e.code] = false);
let drag = false; renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);
addEventListener('pointermove', e => { if (drag && mode === 'explore') { yaw -= e.movementX * .005; pitch = THREE.MathUtils.clamp(pitch + e.movementY * .005, -.2, 1.2); } });
renderer.domElement.addEventListener('wheel', e => { if (mode === 'explore') dist = THREE.MathUtils.clamp(dist + e.deltaY * .01, 4, 25); });
function resize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); } addEventListener('resize', resize); resize();

function stepPlayer(dt) {
  player.yaw = yaw; const P = player.position, V = player.velocity, c = config.player, f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), r = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  if (f || r) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), l = Math.hypot(f, r), sp = c.speed * (keys.ShiftLeft ? 1.6 : 1) * dt;
    const mx = (fx * f + rx * r) / l * sp, mz = (fz * f + rz * r) / l * sp;
    if (!region.blocked(P, mx, 0)) P.x += mx; if (!region.blocked(P, 0, mz)) P.z += mz; avatar.rotation.y = Math.atan2(mx, mz);
  }
  if (keys.Space && player.grounded) { V.y = c.jump; player.grounded = false; }
  V.y -= c.gravity * dt; P.y += V.y * dt;
  const gy = region.groundAt(P.x, P.y, P.z);
  if (gy !== null && V.y <= 0 && P.y <= gy + .05 + (player.grounded ? .6 : 0)) { P.y = gy; V.y = 0; player.grounded = true; } else player.grounded = false;
  if (P.y < -400) region.respawn();
}
function stepCamera(dt) {
  const P = player.position, under = region.layer === 'subterraneo';
  if (mode === 'explore') {
    const want = new THREE.Vector3(P.x + Math.sin(yaw) * Math.cos(pitch) * dist, P.y + 1.6 + Math.sin(pitch) * dist, P.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    if (under) want.y = Math.min(want.y, -16);
    camera.position.lerp(want, 1 - Math.exp(-10 * dt)); const sh = region.weather.state.shake; if (sh > 0) { camera.position.x += (Math.random() - .5) * sh * .8; camera.position.y += (Math.random() - .5) * sh * .8; }
    camera.lookAt(P.x, P.y + 1.4, P.z);
  } else { orbit.update(); if (under && camera.position.y > -22) camera.position.y = -22; }
}
function setMode(m) {
  mode = m; orbit.enabled = m === 'aerial'; $('bMode').textContent = m === 'explore' ? 'Visão Aérea / Câmera Livre' : 'Voltar à Exploração';
  if (m === 'aerial') { const P = player.position; orbit.target.copy(P); camera.position.set(P.x, P.y + 70, P.z + 110); }
}
const hh = h => String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor(h % 1 * 60)).padStart(2, '0');
let hudT = 0, shownLayer = '';
function fillSelects() {
  const l = region.layer, f = (id, items) => { const s = $(id); s.innerHTML = ''; items.forEach(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; s.appendChild(o); }); };
  f('selClimate', region.weather.names(l).map((n, i) => [i, n])); f('selEvent', region.events.list(l).map(e => [e.id, e.label])); f('selTp', region.pois().map(n => [n, n.replace('ancora_', '').replace(/_/g, ' ')]));
  $('selClimate').value = region.weather.climateOf(l);
}
function hud() {
  const w = region.weather.state, u = region.layer === 'subterraneo', s = region.life.state, inv = player.inv;
  $('hLayer').textContent = u ? 'Reino Geleca Subterrâneo' : 'Superfície Árida';
  $('hTime').textContent = u ? `${hh(w.hour)} · brilho ${Math.round(w.glow * 100)}%` : hh(w.hour);
  $('hClimate').textContent = region.weather.climateName(); $('hTemp').textContent = w.temp + '°C';
  $('hWet').textContent = Math.round(w.wet) + '%'; $('hShelter').textContent = w.sheltered ? 'Abrigado' : 'Exposto';
  $('hWater').textContent = u ? `Geleia ${w.waterPct}%` : 'Seco';
  $('hHp').textContent = `${Math.round(player.hp)}/${player.maxHp}`; $('hHp').style.color = player.hp < 30 ? '#ff7a6a' : '';
  $('hInv').textContent = `${inv.esfera} esferas · ${inv.sucata} sucata`;
  $('hEvents').textContent = region.events.activeNames() || '—'; $('hLore').textContent = region.events.state.lore.size + ' / 17';
  if (shownLayer !== region.layer) { shownLayer = region.layer; fillSelects(); }
  $('hFore').textContent = w.forecast ? `${w.forecast.name} em ${w.forecast.in}s` : '—'; const ql = region.activities.state.list[region.layer]; $('quests').innerHTML = '<b>Missões</b>' + ql.map(q => `<div>${q.text} <b>${Math.min(Math.floor(q.prog), q.need)}/${q.need}</b></div>`).join('') + `<div style="opacity:.7">Concluídas: ${region.activities.state.done}</div>`;
  $('hEvent').textContent = s.prompt || (s.messageT > 0 ? s.message : '—');
}
let last = performance.now();
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; logT -= dt; if (logT < 0 && $('log').textContent) $('log').textContent = '';
  if (started) { if (mode === 'explore') stepPlayer(dt); region.update(dt); avatar.position.copy(player.position); stepCamera(dt); hudT -= dt; if (hudT <= 0) { hud(); hudT = .15; } }
  else { camera.position.set(Math.sin(now / 8000) * 300, 90, Math.cos(now / 8000) * 300); camera.lookAt(0, 0, 0); region.weather.update(dt, 'superficie', player.position); }
  renderer.render(scene, camera); requestAnimationFrame(loop);
}
region.ready.then(() => { fillSelects(); requestAnimationFrame(loop); });

$('bEnter').onclick = () => { region.audio.start(); started = true; $('intro').style.display = 'none'; region.spawn(); camera.position.set(player.position.x, player.position.y + 6, player.position.z + 10); };
$('bMode').onclick = () => setMode(mode === 'explore' ? 'aerial' : 'explore');
$('bLayer').onclick = () => { if (started) region.transition(); };
$('bClimate').onclick = () => region.weather.toggleClimate();
$('bDay').onclick = () => region.weather.toggleDayNight();
$('bEvent').onclick = () => { if (started) log(region.events.testEvent()); };
$('bAuto').onclick = () => { const on = !region.events.state.auto; region.events.state.auto = on; region.weather.state.auto = on; $('bAuto').textContent = 'Aleatórios: ' + (on ? 'ligados' : 'desligados'); };
$('selClimate').onchange = e => { region.weather.setClimate(region.layer, +e.target.value); };
$('selEvent').onchange = e => { if (started) log(region.events.trigger(e.target.value)); };
$('selTp').onchange = e => { if (started) region.teleport(e.target.value); e.target.blur(); };
$('bSound').onclick = () => { region.audio.start(); const m = !region.audio.muted; region.audio.setMuted(m); $('bSound').textContent = 'Som: ' + (m ? 'desligado' : 'ligado'); };
$('selQ').onchange = e => region.setQuality(e.target.value);
$('bAttack').onclick = () => { if (started) region.attack(); };
$('bInteract').onclick = () => { if (started) log(region.interact()); };
window.__loaded = true;

function stats(roots) { let tris = 0; const mats = new Set(); roots.forEach(r => r.traverse(o => { if (o.isMesh) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; mats.add(o.material); } })); return `GLB: ${Math.round(tris)} tris, ${mats.size} materiais`; }
async function source(p) { if (window.__SRC && window.__SRC[p]) return window.__SRC[p]; const r = await fetch(p); if (!r.ok) throw new Error('fetch ' + p); return r.text(); }
$('bExport').onclick = async () => {
  const st = $('status'); st.textContent = 'Exportando…';
  try {
    region.weather.resetSway(); Object.values(region.layers).forEach(L => L.lagoons.forEach(m => m.position.y = 0));
    const ex = new GLTFExporter(), parse = o => new Promise((res, rej) => ex.parse(o, res, rej, { binary: true, onlyVisible: false }));
    const R = region.roots, zip = new JSZip(), f = config.files;
    zip.file(f.superficie, await parse(R.superficie)); zip.file(f.subterraneo, await parse(R.subterraneo)); zip.file(f.lod, await parse(R.lod));
    for (const p of ['modulos/regionConfig.reinoGeleca.js', 'modulos/builderKit.js', 'modulos/regionDetails.js', 'modulos/regionStory.js', 'modulos/regionBuilder.js', 'modulos/loreData.js', 'modulos/weatherSystem.js', 'modulos/lifeAndRoutinesSystem.js', 'modulos/eventsSystem.js', 'modulos/activitiesSystem.js', 'modulos/audioSystem.js', 'modulos/sceneLoaderAndMount.js', 'exemplo-main.js', 'exemplo-index.html', 'LEIA-ME.md', 'LORE.md']) zip.file(p, await source(p));
    const blob = await zip.generateAsync({ type: 'blob' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'reino-geleca-subterraneo-pacote.zip'; a.click();
    st.textContent = stats([R.superficie, R.subterraneo, R.lod]);
  } catch (e) { console.error(e); st.textContent = 'Falha: ' + e.message; }
};
