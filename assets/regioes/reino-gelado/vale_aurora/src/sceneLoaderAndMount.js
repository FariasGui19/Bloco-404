import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createWeatherSystem } from './weatherSystem.js';
import { createLifeSystem } from './lifeAndRoutinesSystem.js';
import { createPlayerStatus } from './playerStatusSystem.js';
import { createAudioSystem } from './audioSystem.js';
import { createEnvironmentSystem } from './environmentSystem.js';
import { createAmbienceSystem } from './ambienceSystem.js';
import { embeddedTexturePlugin } from './embeddedTextures.js';

export async function mountRegion({ scene, glbUrl, glbBuffer, config, playerRef, onMessage }) {
  const loader = new GLTFLoader();
  loader.register(embeddedTexturePlugin);
  const gltf = glbBuffer ? await loader.parseAsync(glbBuffer, '') : await loader.loadAsync(glbUrl);
  const model = gltf.scene;
  model.scale.setScalar(config.escala); model.position.fromArray(config.offset);
  scene.add(model); model.updateMatrixWorld(true);
  if (config.graficos?.sombras) model.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = o.name !== 'colisao_chao'; } });

  // âncoras
  const anchors = {};
  model.traverse((o) => { if (o.name.startsWith('ancora_')) anchors[o.name] = { position: o.getWorldPosition(new THREE.Vector3()), data: o.userData }; });
  const ensure = (name, p) => { if (!anchors[name]) { console.warn(`[regiao] âncora ausente: ${name} (usando fallback)`); anchors[name] = { position: new THREE.Vector3(...p), data: {} }; } return anchors[name]; };
  ensure('ancora_spawn', config.spawn);
  const water = ensure('ancora_agua', [config.agua.centro[0], config.agua.nivelBase, config.agua.centro[1]]);
  const cfg = { ...config, agua: { ...config.agua, centro: [water.position.x, water.position.z], raio: (water.data.raio ?? config.agua.raio) * config.escala } };

  let shelters = Object.entries(anchors).filter(([n]) => n.startsWith('ancora_abrigo')).map(([, a]) => ({
    x: a.position.x, y: a.position.y, z: a.position.z,
    largura: (a.data.largura ?? 10) * config.escala, profundidade: (a.data.profundidade ?? 10) * config.escala, altura: (a.data.altura ?? 5) * config.escala,
  }));
  if (!shelters.length) shelters = config.abrigos;

  // chão: grade de alturas (rápida); fallback por raycast
  const floor = model.getObjectByName('colisao_chao');
  let groundY;
  if (floor?.isMesh && floor.userData.grade) {
    const n = floor.userData.grade, size = floor.userData.tamanho * config.escala, p = floor.geometry.attributes.position;
    const ox = floor.getWorldPosition(new THREE.Vector3());
    const h = new Float32Array(n * n); for (let i = 0; i < n * n; i++) h[i] = p.getY(i) * config.escala + ox.y;
    groundY = (x, z) => {
      const fx = THREE.MathUtils.clamp((x - ox.x + size / 2) / size * (n - 1), 0, n - 1.001), fz = THREE.MathUtils.clamp((z - ox.z + size / 2) / size * (n - 1), 0, n - 1.001);
      const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, a = j * n + i;
      return u + v <= 1 ? h[a] + (h[a + 1] - h[a]) * u + (h[a + n] - h[a]) * v
        : h[a + n + 1] + (h[a + n] - h[a + n + 1]) * (1 - u) + (h[a + 1] - h[a + n + 1]) * (1 - v);
    };
  } else {
    const ray = new THREE.Raycaster(), o = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), hits = [];
    groundY = (x, z) => { if (!floor) return 0; ray.set(o.set(x, 500, z), down); hits.length = 0; ray.intersectObject(floor, true, hits); return hits.length ? hits[0].point.y : 0; };
  }

  // paredes → Box3 em uma grade espacial
  const CELL = 8, grid = new Map(), key = (i, j) => (i + 512) * 1024 + (j + 512);
  const walls = model.getObjectByName('colisao_parede');
  if (walls) {
    walls.traverse((o) => {
      if (!o.isMesh) return;
      const b = new THREE.Box3().setFromObject(o);
      for (let i = Math.floor(b.min.x / CELL); i <= Math.floor(b.max.x / CELL); i++)
        for (let j = Math.floor(b.min.z / CELL); j <= Math.floor(b.max.z / CELL); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(b); }
    });
    walls.visible = false;
  }
  // colisores móveis (portão, escombros)
  const dynamic = [];
  function addCollider() { const b = new THREE.Box3(); b.active = false; dynamic.push(b); return { set(a, c, d, e, f, g) { b.min.set(a, c, d); b.max.set(e, f, g); b.active = true; }, clear() { b.active = false; } }; }
  function push(pos, r, feet, b) {
    if (b.max.y < feet + .3 || b.min.y > feet + 1.8) return;
    const l = pos.x - (b.min.x - r), rr = b.max.x + r - pos.x, f = pos.z - (b.min.z - r), k = b.max.z + r - pos.z;
    if (l <= 0 || rr <= 0 || f <= 0 || k <= 0) return;
    const m = Math.min(l, rr, f, k);
    if (m === l) pos.x -= l; else if (m === rr) pos.x += rr; else if (m === f) pos.z -= f; else pos.z += k;
  }
  /** Empurra `pos` (nos pés) para fora das paredes. Modifica o vetor recebido. */
  function collide(pos, r = config.jogador.raio) {
    const ci = Math.floor(pos.x / CELL), cj = Math.floor(pos.z / CELL), ground = groundY(pos.x, pos.z), feet = pos.y < ground - 5 ? pos.y : Math.max(pos.y, ground);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const list = grid.get(key(i, j)); if (!list) continue;
      for (let n = 0; n < list.length; n++) push(pos, r, feet, list[n]);
    }
    // o portão só barra o jogador; os servos têm a passagem deles
    for (let n = 0; n < dynamic.length; n++) if (dynamic[n].active) push(pos, r, feet, dynamic[n]);
    const L = config.limites;
    pos.x = THREE.MathUtils.clamp(pos.x, L.minX, L.maxX); pos.z = THREE.MathUtils.clamp(pos.z, L.minZ, L.maxZ);
    return pos;
  }

  // pisos elevados (passadiços e escadas)
  const floors = [];
  model.getObjectByName('colisao_piso')?.children.forEach((o) => floors.push(o.userData));
  function surface(x, z, fromY, base) {
    for (let i = 0; i < floors.length; i++) {
      const f = floors[i];
      if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
      const k = f.eixo === 'z' ? (z - f.z0) / (f.z1 - f.z0) : (x - f.x0) / (f.x1 - f.x0), h = f.y0 + (f.y1 - f.y0) * k;
      if (h < -5) { if (fromY < -5) return h; } else if (h > base && h <= fromY + .65) base = h;
    }
    return base;
  }

  const weather = createWeatherSystem({ scene, config: cfg, shelters, groundY });
  let sound = null;
  const say = (text) => { sound?.sfx('aviso'); onMessage?.(text); };
  const cue = (name) => sound?.sfx(name);
  const door = model.getObjectByName('porta_portao'), doorBox = addCollider();
  doorBox.set(-4.5, -1, 27.9, 4.5, 4, 28.5);
  let opening = false, lift = 0;
  const gate = { open() { opening = true; }, isOpen: () => opening, update(dt) { if (!opening || lift >= 4.2) return; lift = Math.min(4.2, lift + dt * 1.1); if (door) door.position.y = lift; if (lift > 2.2) doorBox.clear(); } };
  let environment = null;
  const status = createPlayerStatus({ config: cfg, anchors, weather, onMessage: say });
  const audio = createAudioSystem({ config: cfg }); sound = audio;
  const life = createLifeSystem({ scene, config: cfg, anchors, weather, groundY, walkHeight, collide, status, gate, barrier: addCollider(), cue, onMessage: say, worldFx: (kind, player) => { if (kind === 'avalanche') environment?.avalanche(); else if (player) environment?.crystalFall(player.position.x, player.position.z); } });
  environment = createEnvironmentSystem({ scene, config: cfg, weather, walkHeight: (x, z, y) => walkHeight(x, z, y), addCollider });
  const caveLights = ['ancora_luz_cofre', 'ancora_luz_cristais', 'ancora_luz_lab', 'ancora_luz_prisao', 'ancora_luz_espelhos', 'ancora_luz_arquivo', 'ancora_luz_toca', 'ancora_luz_enfermaria', 'ancora_luz_despensa', 'ancora_luz_treino', 'ancora_luz_cripta'].filter((n) => anchors[n]).map((n) => { const l = new THREE.PointLight(0x7fdcff, 70, 34, 1.5); l.position.copy(anchors[n].position); scene.add(l); return l; });
  const ambience = createAmbienceSystem({ scene, model, anchors, weather });
  const fire = new THREE.PointLight(0xff9a45, 30, 18, 1.6);
  fire.position.copy(anchors.ancora_interacao_lareira?.position ?? new THREE.Vector3(0, 0, -7.9)); fire.position.y += 1.2; scene.add(fire);

  /** Altura em que se pisa (chão, gelo, passadiço ou escada). `fromY` = altura atual dos pés. */
  function walkHeight(x, z, fromY = 0) {
    const g = groundY(x, z);
    return surface(x, z, fromY, weather.isIceWalkable() ? Math.max(g, weather.state.waterLevel) : g);
  }
  // culling por setor: subsolo e superfície nunca são desenhados juntos
  const sectors = model.getObjectByName('decoracao_visual')?.children ?? [];
  const surfaceOnly = [floor, door].filter(Boolean);
  function cull() {
    const under = playerRef.position.y < -5;
    for (let i = 0; i < sectors.length; i++) sectors[i].visible = (sectors[i].name === 'setor_subsolo') === under;
    for (let i = 0; i < surfaceOnly.length; i++) surfaceOnly[i].visible = !under;
    // luzes do subsolo apagadas na superfície
    for (let i = 0; i < caveLights.length; i++) caveLights[i].visible = under;
  }
  const earInfo = { weather, life, status, anchors, player: playerRef };
  let t = 0, disposed = false;
  function update(dt) {
    if (disposed) return;
    dt = Math.min(dt, .05); t += dt;
    cull(); weather.update(dt, playerRef); life.update(dt, playerRef); ambience.update(dt); gate.update(dt); environment.update(dt, playerRef); status.update(dt, playerRef);
    audio.update(dt, earInfo);
    fire.intensity = 28 + Math.sin(t * 11) * 3 + Math.sin(t * 27) * 2;
  }
  function dispose() {
    if (disposed) return; disposed = true;
    environment.dispose(); caveLights.forEach((l) => { scene.remove(l); l.dispose(); }); audio.dispose(); life.dispose(); weather.dispose(); ambience.dispose(); scene.remove(model, fire); fire.dispose(); caveLights.forEach((l) => { scene.remove(l); l.dispose(); });
    const seen = new Set();
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      for (const m of [].concat(o.material)) if (!seen.has(m)) { seen.add(m); for (const v of Object.values(m)) if (v?.isTexture) { v.dispose(); v.source.data?.close?.(); } m.dispose(); }
    });
    grid.clear();
  }
  return { model, anchors, weather, life, environment, gate, status, audio, groundY, walkHeight, collide, update, dispose, spawn: anchors.ancora_spawn.position };
}
