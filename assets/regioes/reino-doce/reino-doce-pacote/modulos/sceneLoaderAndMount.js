import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createWeatherSystem } from './weatherSystem.js';
import { createLifeSystem } from './lifeAndRoutinesSystem.js';
import { createCrowdSystem } from './crowdSystem.js';
import { createEventsSystem } from './eventsSystem.js';
import { createGateSystem } from './gateSystem.js';
import { createGiantsSystem } from './giantsSystem.js';
import { createVegetationSystem } from './vegetationSystem.js';
import { createWorldEventsSystem } from './worldEventsSystem.js';
import { createTransportSystem } from './transportSystem.js';
import { createLawSystem } from './lawSystem.js';
import { createInteriorSystem } from './interiorSystem.js';
import { createLoreSystem } from './loreSystem.js';
import { createAudioSystem } from './audioSystem.js';
import { createSocialEventsSystem } from './socialEventsSystem.js';

/** Barramento de eventos simples entre os sistemas (sfx, shake, lab_explosion, gate_open, easter...). */
export function createBus() { const l = {}; return { on(n, f) { (l[n] || (l[n] = [])).push(f); }, emit(n, d) { const a = l[n]; if (a) for (let i = 0; i < a.length; i++) a[i](d); } }; }

/** Lê as âncoras (objetos ancora_*) da hierarquia. Se faltar algo, usa config.fallback e avisa no console. */
export function extractAnchors(root, config) {
  const N = config.names, fb = config.fallback, k = root.scale.x || 1, tmp = new THREE.Vector3();
  const out = { spawn: new THREE.Vector3(), water: [], shelters: [], faunaZones: [], foods: [], lookout: null, spawnOutside: null, all: [] };
  let hasSpawn = false;
  root.updateMatrixWorld(true);
  root.traverse(o => {
    const n = o.name || ''; if (!n.startsWith('ancora_')) return;
    o.getWorldPosition(tmp); const u = o.userData || {}; out.all.push({ name: n, x: tmp.x, y: tmp.y, z: tmp.z, u });
    if (n.startsWith('ancora_spawn_fora')) out.spawnOutside = tmp.clone();
    else if (n.startsWith(N.spawn)) { out.spawn.copy(tmp); hasSpawn = true; }
    else if (n.startsWith(N.water)) out.water.push({ x: tmp.x, y: tmp.y, z: tmp.z, radius: (u.radius || 10) * k, surface: u.surface !== false });
    else if (n.startsWith(N.shelter)) out.shelters.push({ x: tmp.x, y: tmp.y || config.shelterHeight, z: tmp.z, r: (u.radius || 8) * k });
    else if (n.startsWith(N.fauna)) (u.type === 'food' ? out.foods : out.faunaZones).push({ x: tmp.x, y: tmp.y, z: tmp.z, r: (u.radius || 15) * k, species: u.species });
    else if (n.startsWith(N.lookout)) out.lookout = tmp.clone();
  });
  if (!hasSpawn) { console.warn('[mountRegion] ancora_spawn ausente: usando fallback'); out.spawn.set(...fb.spawn); }
  if (!out.water.length && fb.water) { console.warn('[mountRegion] ancora_agua ausente: usando fallback'); fb.water.forEach(w => out.water.push({ x: w.pos[0], y: w.pos[1], z: w.pos[2], radius: w.radius, surface: w.surface !== false })); }
  if (!out.lookout && fb.lookout) out.lookout = new THREE.Vector3(...fb.lookout);
  if (!out.shelters.length) console.warn('[mountRegion] sem ancora_abrigo: nada protege da chuva');
  return out;
}

/** Monta a região a partir de uma raiz Object3D já carregada (preview procedural ou gltf.scene). */
export function mountFromRoot({ scene, root, config, playerRef, lights, ownsRoot = false, camera, hooks = {} }) {
  root.scale.setScalar(config.scale || 1); root.position.set(...(config.offset || [0, 0, 0]));
  if (ownsRoot) scene.add(root);
  const N = config.names, k = root.scale.x, off = root.position, anchors = extractAnchors(root, config);
  const ground = root.getObjectByName(N.ground), walls = root.getObjectByName(N.walls);
  const raw = (walls && walls.userData && walls.userData.circles) || []; let circles = new Float32Array(raw.length * 3);
  raw.forEach((c, i) => { circles[i * 3] = c[0] * k + off.x; circles[i * 3 + 1] = c[1] * k + off.z; circles[i * 3 + 2] = c[2] * k; });
  if (walls && config.hideColliders) walls.visible = false;

  let groundSampler;
  if (config.groundMode === 'raycast' && ground) {
    const rc = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(0, -1, 0);
    groundSampler = (x, z) => { o.set(x, 200, z); rc.set(o, d); const h = rc.intersectObject(ground, false); return h.length ? h[0].point.y : config.groundY; };
  }
  const weather = createWeatherSystem({ scene, playerRef, config, anchors, lights });
  const bus = createBus(), on = config.systems || {};
  const vegetation = on.vegetation !== false ? createVegetationSystem({ scene, config, anchors, weather, circles }) : null;
  if (vegetation && vegetation.circles.length) { const all = new Float32Array(circles.length + vegetation.circles.length); all.set(circles); all.set(vegetation.circles, circles.length); circles = all; }
  const life = createLifeSystem({ scene, playerRef, config, anchors, weather, circles, groundSampler, bus });
  const lore = on.lore !== false && config.lore ? createLoreSystem({ config, anchors, weather, bus, data: config.lore }) : null;
  const audio = on.audio !== false ? createAudioSystem({ playerRef, config, weather, anchors, bus }) : null;
  const crowd = on.crowd !== false ? createCrowdSystem({ scene, playerRef, config, anchors, weather, circles, bus, lore }) : null;
  const social = on.social !== false ? createSocialEventsSystem({ scene, playerRef, config, anchors, weather, bus }) : null;
  const events = on.events !== false ? createEventsSystem({ scene, playerRef, config, anchors, weather, bus }) : null;
  const giants = on.giants !== false ? createGiantsSystem({ scene, playerRef, config, anchors, weather, bus }) : null;
  const world = on.world !== false ? createWorldEventsSystem({ scene, playerRef, config, anchors, weather, bus }) : null;
  const transport = on.transport !== false ? createTransportSystem({ scene, config, anchors, weather, bus }) : null;
  const law = on.law !== false && crowd ? createLawSystem({ scene, playerRef, config, anchors, weather, crowd, circles, bus }) : null;
  const interior = on.interior !== false ? createInteriorSystem({ scene, playerRef, config, anchors, weather, bus, hooks: hooks.interior || {} }) : null;
  bus.on('lab_trigger', e => events && events.trigger(e.lab, e.kind));
  const gate = on.gate !== false ? createGateSystem({ scene, playerRef, config, anchors, bus, hooks }) : null;
  bus.on('tint', e => weather.setTint(e.hex, e.amt, e.dur));
  const WK = ['fogos', 'balloons', 'confete', 'estrela', 'fantasma', 'carrinho', 'feira', 'doces'];
  bus.on('easter', e => {   // easter eggs podem disparar eventos do mundo ou dos laboratórios (userData.effect)
    const f = e.effect; if (!f) return;
    if (WK.indexOf(f) >= 0) { if (world) world.trigger(f, true); } else if (['ladrao', 'briga', 'sonambulo', 'zumbis'].indexOf(f) >= 0) { if (law) law.trigger(f); } else if (events) events.trigger(f === 'slime' ? 'praca' : 'castelo', f);
  });
  let active = true;
  const update = dt => { weather.update(dt); if (gate) gate.update(dt); if (giants) giants.update(dt); if (interior) interior.update(dt); if (lore) lore.update(dt); if (audio) audio.update(dt); if (!active) return; life.update(dt); if (crowd) crowd.update(dt); if (law) law.update(dt); if (social) social.update(dt); if (events) events.update(dt); if (world) world.update(dt); if (transport) transport.update(dt); };   // chame 1x por frame
  /** false = pausa e esconde fauna/habitantes/eventos (o portão e os gigantes continuam). Use ao sair do mapa. */
  function setActive(v) { active = v; life.group.visible = v; if (crowd) crowd.setActive(v); if (events) events.group.visible = v; if (law) law.group.visible = v; if (social) social.group.visible = v; if (world) world.group.visible = v; if (transport) transport.group.visible = v; if (vegetation) vegetation.group.visible = v; }
  function dispose() {
    [gate, giants, interior, law, social, audio, lore, events, world, vegetation, transport, crowd].forEach(s => s && s.dispose()); life.dispose(); weather.dispose();
    if (ownsRoot) {
      scene.remove(root);
      root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { for (const key in m) if (m[key] && m[key].isTexture) m[key].dispose(); m.dispose(); }); });
    }
  }
  return { root, anchors, circles, ground, weather, life, crowd, events, giants, gate, vegetation, world, transport, law, interior, lore, audio, social, bus, update, setActive, dispose };
}

/** Carrega o .glb e monta a região. Devolve { anchors, weather, life, update(dt), dispose() }. */
export async function mountRegion({ scene, glbUrl, config, playerRef, camera, lights, loader, onProgress }) {
  const gltf = await (loader || new GLTFLoader()).loadAsync(glbUrl, onProgress);
  return mountFromRoot({ scene, root: gltf.scene, config, playerRef, camera, lights, ownsRoot: true });
}
