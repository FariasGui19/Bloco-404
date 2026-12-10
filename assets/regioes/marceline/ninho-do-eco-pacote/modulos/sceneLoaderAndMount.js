// Carrega o GLB, prepara colisão/âncoras e liga clima + vida.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { regionConfig } from './regionConfig.ninhoDoEco.js';
import { createWeatherSystem } from './weatherSystem.js';
import { createLifeSystem } from './lifeAndRoutinesSystem.js';
import { createAudioSystem } from './audioSystem.js';
import { createVillainSystem } from './villainSystem.js';
import { createEventDirector } from './eventDirector.js';
import { createLoreSystem } from './loreSystem.js';
import { createAtmosphere } from './atmosphereFx.js';
import { createCollider } from './colisor.js';

export async function mountRegion({ scene, glbUrl, glbData, config = regionConfig, playerRef, lights, onInteract, onEventTrigger, hooks = {} }) {
  // glbData (ArrayBuffer) evita requisições; glbUrl carrega por rede/arquivo
  const loader = new GLTFLoader();
  const gltf = glbData ? await new Promise((ok, fail) => loader.parse(glbData, '', ok, fail)) : await loader.loadAsync(glbUrl);
  const model = gltf.scene; scene.add(model); model.updateMatrixWorld(true);
  const chunksExt = [], chunksInt = [];
  let plug = null;
  const anchors = {}, colliders = { floor: [], wall: [] }, glass = new Set(), glow = new Set(), swayNodes = [], ceiling = [];
  const under = (o, name) => { for (; o; o = o.parent) if (o.name === name) return true; return false; };
  model.traverse(o => {
    if (o.name.startsWith('ancora_')) anchors[o.name] = o;
    if (o.name.startsWith('balanco_') && o.userData.sway) swayNodes.push(o);
    if (!o.isMesh) return;
    if (config.graphics.shadows && !/vidro|brilho/.test(o.material.name) && !under(o, 'colisao_chao') && !under(o, 'colisao_parede')) { o.castShadow = o.receiveShadow = true; }
    if (under(o, 'colisao_chao')) { colliders.floor.push(o); o.visible = false; }
    else if (under(o, 'colisao_parede')) { colliders.wall.push(o); o.visible = false; }
    else if (under(o, 'decoracao_visual_vidro')) { o.material.emissive = new THREE.Color(0xffffff); o.material.emissive.setHex(0x8a5cc0); glass.add(o.material); }
    else if (under(o, 'decoracao_visual')) {
      if (o.material.name === 'mat_brilho') glow.add(o.material);
      const intr = o.name.includes('_int_'); if (intr) chunksInt.push(o); else if (o.name.includes('_ext_')) chunksExt.push(o); else if (o.name.includes('plug')) plug = o;
      if (intr && /mat_(rocha|madeira)/.test(o.material.name)) ceiling.push(o);
    }
  });
  for (const [name, f] of Object.entries(config.fallbacks)) {
    if (!name.startsWith('ancora_') || anchors[name]) continue;
    console.warn(`[regiao] âncora ausente, usando fallback: ${name}`);
    const o = new THREE.Object3D(); o.name = name; o.position.fromArray(f.position); Object.assign(o.userData, f.userData); model.add(o); anchors[name] = o;
  }

  // grade XZ de triângulos para o teste de teto (barato o bastante para rodar 4x/s)
  const CELL = 8, grid = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const m of ceiling) {
    const p = m.geometry.attributes.position, idx = m.geometry.index, n = idx ? idx.count : p.count;
    for (let i = 0; i < n; i += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, idx ? idx.getX(i + k) : i + k).applyMatrix4(m.matrixWorld));
      const t = new THREE.Triangle(a.clone(), b.clone(), c.clone());
      for (let x = Math.floor(Math.min(a.x, b.x, c.x) / CELL); x <= Math.floor(Math.max(a.x, b.x, c.x) / CELL); x++)
        for (let z = Math.floor(Math.min(a.z, b.z, c.z) / CELL); z <= Math.floor(Math.max(a.z, b.z, c.z) / CELL); z++) {
          const key = x + ',' + z; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(t);
        }
    }
  }
  const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, 1, 0)), hit = new THREE.Vector3();
  const ceilingTest = v => {
    ray.origin.set(v.x, v.y + 1.9, v.z);
    return (grid.get(Math.floor(v.x / CELL) + ',' + Math.floor(v.z / CELL)) || []).some(t => ray.intersectTriangle(t.a, t.b, t.c, false, hit) !== null);
  };

  // altura do teto acima de um ponto (null = céu aberto); usado pela fauna voadora
  const ceilY = (x, y, z) => {
    ray.origin.set(x, y, z); let best = null;
    for (const t of grid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) || []) if (ray.intersectTriangle(t.a, t.b, t.c, false, hit) !== null && (best === null || hit.y < best)) best = hit.y;
    return best;
  };
  // colisor (chão/paredes) compartilhado com o jogo: fauna, vilã e jogador usam o mesmo
  model.updateMatrixWorld(true);
  const soup = list => list.map(m => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(m.matrixWorld); const arr = g.attributes.position.array.slice(); g.dispose(); return arr; });
  const collider = createCollider(soup(colliders.floor), soup(colliders.wall));
  const weather = createWeatherSystem({ scene, config, anchors, playerRef, lights, ceilingTest });
  for (const o of swayNodes) weather.registerSway(o, o.userData.sway);
  const zones = Object.entries(anchors).filter(([n]) => n.startsWith('ancora_zona_')).map(([, z]) => z);
  const zoneAt = v => {
    let best = null, score = -1;
    for (const z of zones) { const d = Math.hypot(v.x - z.position.x, v.z - z.position.z), r = z.userData.radius; if (d > r) continue; const s = (z.userData.priority || 1) + 1 - d / r; if (s > score) { score = s; best = z.userData.zone; } }
    return best && (best === 'casa' || ceilingTest(v)) ? best : 'externo';
  };
  weather.inCave = v => zoneAt(v) !== 'externo';
  const audio = createAudioSystem({ config, playerRef, weather });
  let director = null;
  const life = createLifeSystem({ scene, config, anchors, playerRef, weather, onCall: (n, pos) => audio.playAt(n, pos, 38), collide: collider.pushOut, ground: collider.groundAt, ceilY, glassMaterials: [...glass], glowMaterials: [...glow],
    onInteract: c => { if (c.species === 'gato_preto') { audio.play('purr'); hooks.onMessage?.('Miau Distorção ronrona e esfrega a cabeça na sua perna.'); } audio.play(c.species === 'sapo_roqueiro' ? 'croak' : c.species === 'morcego' ? 'screech' : 'drip'); onInteract?.(c); },
    onEventTrigger: (id, anchor, info) => { onEventTrigger?.(id, anchor, info); director?.handleEvent(id); } });
  const villain = createVillainSystem({ scene, config, anchors, playerRef, weather, life, audio, zoneAt, hooks });
  director = createEventDirector({ scene, config, anchors, playerRef, weather, life, audio, villain, zoneAt, hooks });
  const lore = createLoreSystem({ scene, config, anchors, playerRef, audio, villain, hooks });
  director.lore = lore;
  weather.onFlood = s => hooks.onMessage?.(s === 'subindo' ? 'A água sobe nos túneis. O piso da casa fica acima do nível!' : 'A água dos túneis baixou.');
  const fx = createAtmosphere({ scene, config, anchors, playerRef, weather, life });
  let cullT = 0, guideT = 0;
  function cull() {
    if (!chunksInt.length) return; const p = playerRef.position, z = zoneAt(p), near = Math.hypot(p.x, p.z - 128) < 110;
    audio.zone = z; const showInt = z !== 'externo' || near, deep = z !== 'externo' && !(z === 'tunel' && p.z > 72);
    for (const o of chunksInt) o.visible = showInt; for (const o of chunksExt) o.visible = !deep; if (plug) plug.visible = !showInt;
  }
  weather.onThunder = () => {
    if (weather.cave > .5 && Math.random() < .35) life.setBlackout(1.2); audio.play('thunder', weather.sheltered ? .35 : .9); villain.charge?.(6); if (weather.cave > .5) director.quakeFor(1.5); };

  let disposed = false;
  return {
    anchors, weather, life, villain, director, lore, audio, fx, model, colliders, collider, zoneAt,
    update(dt) { if (disposed) return; if ((cullT -= dt) <= 0) { cullT = .3; cull(); } weather.update(dt); fx.cave = audio.cave = weather.cave; life.update(dt); audio.villainDist = villain.body.position.distanceTo(playerRef.position); if ((guideT -= dt) <= 0) { guideT = 1; life.guideTarget = lore.nearestUnfound?.(playerRef.position) || null; } life.showing = audio.show > 0; life.threat = ['perseguindo', 'atacando'].includes(villain.state) ? villain.body.position : null; villain.update(dt); lore.update(dt); director.update(dt); fx.update(dt); audio.update(dt); },
    dispose() {
      if (disposed) return; disposed = true;
      lore.dispose(); director.dispose(); villain.dispose(); fx.dispose(); life.dispose(); audio.dispose(); weather.dispose(); scene.remove(model);
      const mats = new Set();
      model.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach(m => mats.add(m)); } });
      mats.forEach(m => { for (const v of Object.values(m)) v?.isTexture && v.dispose(); m.dispose(); });
      grid.clear(); colliders.floor.length = colliders.wall.length = ceiling.length = 0;
    }
  };
}
