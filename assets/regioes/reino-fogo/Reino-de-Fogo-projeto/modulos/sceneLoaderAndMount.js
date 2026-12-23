// sceneLoaderAndMount.js — Reino de Fogo (Bloco 404)
// Carrega o GLB, cataloga as âncoras, liga clima + vida e devolve uma API única.
//
//   const region = await mountRegion({ scene, glbUrl, config, playerRef, lights, camera });
//   // por frame:  region.update(dt)
//   // ao sair:    region.dispose()
//
// playerRef: qualquer objeto com `.position` (THREE.Vector3) — pode ser o Object3D do jogador.
// lights   : { sun, hemi } opcionais. Se omitidos, o clima cria as próprias luzes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { regionConfig as defaultConfig, mergeConfig } from './regionConfig.reinoFogo.js';
import { WeatherSystem } from './weatherSystem.js';
import { LifeSystem } from './lifeAndRoutinesSystem.js';

const _v = new THREE.Vector3();

/** Carrega um GLB (URL, blob: URL ou ArrayBuffer) com progresso opcional. */
export function loadGLB(src, onProgress) {
  const loader = new GLTFLoader();
  return new Promise((resolve, reject) => {
    if (src instanceof ArrayBuffer) return loader.parse(src, '', resolve, reject);
    loader.load(src, resolve, (e) => { if (onProgress && e.total) onProgress(e.loaded / e.total); }, reject);
  });
}

/** Percorre o GLB e devolve Map(nome → { name, position(world), radius, data, object }) das âncoras `ancora_*`. */
export function collectAnchors(root) {
  root.updateMatrixWorld(true);
  const anchors = new Map();
  root.traverse((o) => {
    if (!o.name || !o.name.startsWith('ancora_')) return;
    const position = o.getWorldPosition(new THREE.Vector3());
    const data = o.userData || {};
    anchors.set(o.name, { name: o.name, position, radius: data.radius ?? data.raio ?? 0, data, object: o });
  });
  return anchors;
}

/** Heightfield do terreno natural (embutido em root.userData.alturas) — mesma triangulação do gerador. */
export function makeGroundSampler(alturas, anchors) {
  const lavas = [];
  if (anchors) for (const a of anchors.values()) if (a.data?.type === 'lava' && !a.data.pequena) lavas.push(a);
  const out = { hasField: !!alturas };
  if (alturas) {
    const { n: N, metade: HALF, passo: step, dados: H } = alturas;
    const ID = (i, j) => j * (N + 1) + i;
    out.groundAt = (x, z, hint = 0) => {
      if (x < -HALF || x > HALF || z < -HALF || z > HALF) return hint;
      const fx = (x + HALF) / step, fz = (z + HALF) / step;
      const i = Math.min(N - 1, Math.max(0, Math.floor(fx))), j = Math.min(N - 1, Math.max(0, Math.floor(fz)));
      const u = fx - i, v = fz - j;
      const h00 = H[ID(i, j)], h10 = H[ID(i + 1, j)], h01 = H[ID(i, j + 1)], h11 = H[ID(i + 1, j + 1)];
      if (((i + j) & 1) === 0) { // diagonal p01–p10
        return u + v <= 1 ? h00 + (h10 - h00) * u + (h01 - h00) * v : h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v);
      }
      // diagonal p00–p11
      return u >= v ? h00 + (h10 - h00) * u + (h11 - h10) * v : h00 + (h11 - h01) * u + (h01 - h00) * v;
    };
  } else out.groundAt = (x, z, hint = 0) => hint;
  out.isLava = (x, z) => {
    for (const a of lavas) {
      const d = a.data;
      if (d.linha && d.linha.length > 1) {
        for (let i = 0; i < d.linha.length - 1; i++) {
          const A = d.linha[i], B = d.linha[i + 1], dx = B[0] - A[0], dz = B[1] - A[1], l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[1]) * dz) / l2));
          if (Math.hypot(x - (A[0] + dx * t), z - (A[1] + dz * t)) < (d.radius || 5) * 0.85) return true;
        }
      } else if (Math.hypot(x - a.position.x, z - a.position.z) < (d.radius || 8) * 0.92) return true;
    }
    return false;
  };
  return out;
}

class Bus {
  constructor() { this._h = new Map(); this._unsub = []; }
  on(evt, fn) { if (!this._h.has(evt)) this._h.set(evt, new Set()); this._h.get(evt).add(fn); return () => this._h.get(evt)?.delete(fn); }
  off(evt, fn) { this._h.get(evt)?.delete(fn); }
  emit(evt, d) { this._h.get(evt)?.forEach((fn) => { try { fn(d); } catch (e) { console.error('[region] handler', evt, e); } }); }
  forward(src, evts) { for (const e of evts) this._unsub.push(src.on(e, (d) => this.emit(e, d))); }
  clear() { this._unsub.forEach((u) => u()); this._unsub.length = 0; this._h.clear(); }
}

/**
 * Monta a região na cena.
 * @param {object} o
 *  - scene, glbUrl (ou glb: ArrayBuffer), config (parcial; é mesclada ao padrão), playerRef, lights, camera
 *  - lodUrl?: GLB do LOD externo (ficará oculto até region.showLod(true))
 *  - onProgress?(0..1)
 *  - rng?: função aleatória (seed) para reprodutibilidade
 * @returns {Promise<{anchors, weather, life, update, dispose, on, root, colliders, groundAt, isLava, ...}>}
 */
export async function mountRegion(o) {
  const { scene, glbUrl, glb, playerRef, lights, camera, lodUrl, onProgress, rng } = o;
  if (!scene) throw new Error('mountRegion: scene é obrigatório');
  const config = o.config ? mergeConfig(defaultConfig, o.config) : defaultConfig;
  const G = config.grupos;

  const gltf = await loadGLB(glb || glbUrl, onProgress);
  const root = gltf.scene;
  root.name = root.name || 'reino_fogo';
  scene.add(root);
  root.updateMatrixWorld(true);

  const grp = (n) => root.getObjectByName(n);
  const chao = grp(G.chao), parede = grp(G.parede), deco = grp(G.deco), vidro = grp(G.vidro);
  const meshesOf = (g) => { const a = []; g?.traverse((m) => { if (m.isMesh) a.push(m); }); return a; };
  const chaoMeshes = meshesOf(chao), paredeMeshes = meshesOf(parede);

  // colisão: chão visível (é o piso real), paredes invisíveis porém raycastáveis
  for (const m of chaoMeshes) { m.visible = config.render.groundVisible !== false; m.frustumCulled = true; }
  for (const m of paredeMeshes) { m.visible = !!config.render.wallsVisible; if (m.material) m.material.side = THREE.DoubleSide; m.matrixAutoUpdate = false; }
  for (const m of [...meshesOf(deco), ...meshesOf(vidro)]) m.castShadow = m.receiveShadow = !!config.render.shadows;
  // proxies invisíveis ainda são raycastáveis; o que está em colisao_chao com visible=false também (raycaster ignora visible)
  const colliders = [...chaoMeshes, ...paredeMeshes];

  const anchors = collectAnchors(root);
  const ground = makeGroundSampler(root.userData?.alturas, anchors);

  const player = playerRef || { position: new THREE.Vector3(0, 0, 398) };
  const weather = new WeatherSystem({ scene, root, config, anchors, playerRef: player, lights, ceilingTargets: paredeMeshes, rng, camera });
  const life = new LifeSystem({ scene, root, config, anchors, weather, playerRef: player, rng, ground, camera });

  const bus = new Bus();
  bus.forward(weather, ['weather', 'phase', 'lightning', 'eruption']);
  bus.forward(life, ['interact', 'event', 'event-end', 'toast', 'shake', 'camera', 'sfx']);

  let lod = null;
  if (lodUrl) {
    const g = await loadGLB(lodUrl); lod = g.scene; lod.visible = false; scene.add(lod);
  }

  const spawnA = anchors.get('ancora_spawn');
  const api = {
    root, anchors, weather, life, colliders,
    colisaoChao: chao, colisaoParede: parede, decoracao: deco, vidro,
    groundAt: ground.groundAt, isLava: ground.isLava,
    spawn: spawnA ? spawnA.position.clone() : new THREE.Vector3(0, 0.05, 398),
    mirante: anchors.get('ancora_mirante')?.position.clone() || null,
    on: (e, fn) => bus.on(e, fn), off: (e, fn) => bus.off(e, fn),
    /** Âncoras cujo nome começa com `prefix` (ex.: 'ancora_abrigo_'). */
    anchorsBy: (prefix) => [...anchors.values()].filter((a) => a.name.startsWith(prefix)),
    /** Move o jogador para o spawn. */
    respawn(p = player) { p.position.copy(api.spawn); return p; },
    showLod(v) { if (lod) lod.visible = !!v; if (root) root.visible = !v; },
    update(dt, cam = camera) {
      dt = Math.min(dt, 0.1);
      weather.update(dt, cam);
      life.update(dt, cam);
    },
    dispose() {
      life.dispose(); weather.dispose(); bus.clear();
      const free = (r) => {
        if (!r) return; scene.remove(r);
        r.traverse((m) => { if (m.geometry) m.geometry.dispose(); const mt = m.material; if (mt) (Array.isArray(mt) ? mt : [mt]).forEach((x) => { for (const k in x) if (x[k] && x[k].isTexture) x[k].dispose(); x.dispose(); }); });
      };
      free(root); free(lod);
      anchors.clear();
    },
  };
  return api;
}

export default mountRegion;
