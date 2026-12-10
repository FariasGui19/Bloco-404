import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildSurface, buildUnder, buildLod } from './regionBuilder.js';
import { createWeather } from './weatherSystem.js';
import { createLife } from './lifeAndRoutinesSystem.js';
import { createEvents } from './eventsSystem.js';
import { createAudio } from './audioSystem.js';
import { createActivities } from './activitiesSystem.js';

function indexLayer(root) {
  const L = { root, ground: [], walls: [], anchors: {}, sway: [], spin: [], lagoons: [], tanks: [] };
  root.traverse(o => {
    if (o.name.startsWith('ancora_')) L.anchors[o.name] = o;
    if (o.name.startsWith('sway_')) L.sway.push(o);
    if (o.name.startsWith('spin_')) L.spin.push(o);
    if (o.name === 'lagoas_viscosas') L.lagoons.push(o);
    if (/^tanque_\d+$/.test(o.name)) L.tanks.push(o);
  });
  L.tanks.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  root.traverse(o => {
    if (!o.isMesh) return; for (let p = o.parent; p; p = p.parent) {
      if (p.name === 'colisao_chao') { L.ground.push(o); break; }
      if (p.name === 'colisao_parede') { L.walls.push(o); o.visible = false; break; }
    }
  });
  return L;
}

// glbUrl: null (geração procedural) ou { superficie, subterraneo }. O LOD externo é carregado pelo seu mundo principal.
export function mountRegion({ scene, glbUrl, config, playerRef, lights }) {
  const ray = new THREE.Raycaster(), layers = {}; let layer = 'superficie', busy = false, cool = 0, loaded = false;
  const bus = { fn: {}, on(t, f) { (this.fn[t] = this.fn[t] || []).push(f); }, emit(t, d) { (this.fn[t] || []).forEach(f => f(d)); (this.fn['*'] || []).forEach(f => f(t, d)); } };
  const weather = createWeather({ scene, lights, config, bus });
  const life = createLife({ scene, playerRef, config, weather, bus, groundAt: (l, x, y, z) => groundAt(x, y, z, l) });
  const events = createEvents({ scene, weather, life, playerRef, config, bus, getLayer: () => layer, getAnchors: () => out.anchors[layer], getTanks: () => (layers.subterraneo ? layers.subterraneo.tanks : []), groundAt: (x, y, z) => groundAt(x, y, z), getActs: () => out.activities });
  const activities = createActivities({ bus, weather, life, playerRef, getLayer: () => layer, getAnchors: () => out.anchors[layer] });
  const audio = createAudio({ bus, weather, life, getLayer: () => layer, getAnchors: () => out.anchors[layer], playerRef });
  const fade = document.createElement('div');
  fade.style.cssText = `position:fixed;inset:0;opacity:0;pointer-events:none;z-index:50;transition:opacity ${config.transition.duration / 2}s ease`; document.body.appendChild(fade);
  const out = { anchors: {}, weather, life, events, audio, bus, activities, setQuality, layers, pois, teleport, roots: {}, get layer() { return layer; }, ready: null, update, dispose, transition, groundAt, blocked, spawn, respawn, interact, attack: () => life.attack() };

  function groundAt(x, y, z, l = layer) { const L = layers[l]; if (!L) return null; ray.set(new THREE.Vector3(x, y + 1.5, z), new THREE.Vector3(0, -1, 0)); ray.far = 700; const h = ray.intersectObjects(L.ground, false)[0]; return h ? h.point.y : null; }
  function blocked(p, dx, dz, r = config.player.radius) { const L = layers[layer], len = Math.hypot(dx, dz); if (!L || !L.walls.length || !len) return false; ray.set(new THREE.Vector3(p.x, p.y + .9, p.z), new THREE.Vector3(dx / len, 0, dz / len)); ray.far = r + len; return ray.intersectObjects(L.walls, false).length > 0; }
  function applyLayer(l) { layer = l; layers.superficie.root.visible = l === 'superficie'; layers.subterraneo.root.visible = l === 'subterraneo'; weather.setLayer(l, out.anchors[l]); life.setLayer(l); events.onLayerChange(l); }
  function put(l, x, z) { const P = playerRef.position; P.set(x, 0, z); P.y = groundAt(x, 60, z, l) ?? 0; if (playerRef.velocity) playerRef.velocity.set(0, 0, 0); }
  function spawn() { const s = out.anchors.superficie.ancora_spawn.position; applyLayer('superficie'); put('superficie', s.x, s.z); }
  function transition(to) {
    if (busy || !loaded) return; busy = true; const next = to || (layer === 'superficie' ? 'subterraneo' : 'superficie'), d = config.transition.duration * 500;
    fade.style.background = next === 'subterraneo' ? '#0c2a10' : '#f0d9a0'; fade.style.opacity = 1;
    setTimeout(() => {
      if (next === 'subterraneo') { const s = out.anchors.subterraneo.ancora_transicao_subir.position; put(next, s.x, s.z - 14); } else put(next, 0, 46);
      applyLayer(next); fade.style.opacity = 0; setTimeout(() => { busy = false; cool = 1.5; }, d);
    }, d);
  }
  function respawn() { playerRef.hp = playerRef.maxHp; life.say('Você desmaiou… e acordou a salvo.', 5); if (layer === 'superficie') spawn(); else transition('superficie'); }
  function interact() { const s = life.state; if (s.near) return events.trigger(s.near.userData.eventId); if (s.nearCreature) return life.talk(s.nearCreature); return ''; }
  function setQuality(q) { weather.setQuality(q); const r = { baixa: [70, 140], media: [110, 220], alta: [150, 300] }[q] || [110, 220]; life.setRange(r[0], r[1]); }
  function pois() { const A = out.anchors[layer] || {}; return Object.keys(A).filter(n => /^ancora_(evento|lore|mirante|spawn|transicao)/.test(n) && A[n].userData.type !== 'ponto'); }
  function teleport(name) { const a = (out.anchors[layer] || {})[name]; if (!a) return false; put(layer, a.position.x, a.position.z + 3); return true; }
  function setup(sup, sub, lod) {
    sup.updateMatrixWorld(true); sub.updateMatrixWorld(true);
    layers.superficie = indexLayer(sup); layers.superficie.crater = sup.getObjectByName('lago_cratera'); layers.subterraneo = indexLayer(sub); out.roots = { superficie: sup, subterraneo: sub, lod };
    scene.add(sup, sub); out.anchors = { superficie: layers.superficie.anchors, subterraneo: layers.subterraneo.anchors };
    for (const l in layers) { layers[l].sway.forEach(o => weather.registerSway(o, { amp: .08, speed: 1.2 })); layers[l].spin.forEach(o => weather.registerSpin(o)); }
    life.init(out.anchors); loaded = true; spawn();
  }
  if (glbUrl) {
    const ld = new GLTFLoader(), load = u => new Promise((res, rej) => ld.load(u, g => res(g.scene), undefined, rej));
    out.ready = Promise.all([load(glbUrl.superficie), load(glbUrl.subterraneo)]).then(([a, b]) => { setup(a, b, null); return out; });
  } else { setup(buildSurface(), buildUnder(), buildLod()); out.ready = Promise.resolve(out); }
  function update(dt) {
    if (!loaded) return; weather.update(dt, layer, playerRef.position);
    layers[layer].lagoons.forEach(m => m.position.y = weather.state.waterOffset);
    life.update(dt); events.update(dt); activities.update(dt); audio.update(dt); cool -= dt;
    if (layer === 'superficie' && layers.superficie.crater) { const w = weather.state; const k = 1 + Math.sin(performance.now() / 500) * .03 + w.overload * .25; layers.superficie.crater.scale.set(k, 1, k); }
    if (playerRef.hp <= 0 && !busy) respawn();
    const a = out.anchors[layer], t = layer === 'superficie' ? a.ancora_transicao_descer : a.ancora_transicao_subir, p = playerRef.position;
    if (t && !busy && cool <= 0 && Math.hypot(p.x - t.position.x, p.z - t.position.z) < t.userData.radius && Math.abs(p.y - t.position.y) < 6) transition();
  }
  function dispose() {
    for (const l in layers) { const r = layers[l].root; scene.remove(r); r.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
    life.dispose(); weather.dispose(); events.dispose(); fade.remove();
  }
  return out;
}
