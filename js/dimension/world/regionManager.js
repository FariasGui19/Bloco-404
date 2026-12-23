import * as T from '../../vendor/three.module.js';
import { GLTFLoader } from '../../vendor/GLTFLoader.js';
import { CONTINENT, terrainHeight as continentTerrainHeight } from './continentTerrain.js';
import { createReinoDoceFacade } from './reino-doce/reinoDoceFacade.js';
import { mountReinoFogoPacote } from './reinoFogoPacote.js';

// Pacotes extraídos (APIs próprias de cada pasta)
import { mountRegion as mountCasaArvore } from '../../../assets/regioes/casa-arvore/casa-arvore-pacote/modulos/sceneLoaderAndMount.js';
import casaArvoreConfig from '../../../assets/regioes/casa-arvore/casa-arvore-pacote/modulos/regionConfig.casaArvore.js';

import { mountRegion as mountNinhoDoEco } from '../../../assets/regioes/marceline/ninho-do-eco-pacote/modulos/sceneLoaderAndMount.js';

import { mountRegion as mountReinoGeleca } from '../../../assets/regioes/reino-geleca/reino-geleca-subterraneo-pacote/modulos/sceneLoaderAndMount.js';
import { regionConfig as reinoGelecaConfig } from '../../../assets/regioes/reino-geleca/reino-geleca-subterraneo-pacote/modulos/regionConfig.reinoGeleca.js';

import { mountRegion as mountValeAurora } from '../../../assets/regioes/reino-gelado/vale_aurora/src/sceneLoaderAndMount.js';
import valeAuroraConfig from '../../../assets/regioes/reino-gelado/vale_aurora/src/regionConfig.valeAurora.js';

const R = CONTINENT.REGIONS;

function assetUrl(rel) {
  // resolve relativo à raiz do site (index.html)
  return new URL(rel, window.location.href).href;
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function smooth(a, b, x) { const t = clamp((x - a) / (b - a || 1), 0, 1); return t * t * (3 - 2 * t); }

function makePlayerProxy() {
  return {
    position: new T.Vector3(),
    velocity: new T.Vector3(),
    yaw: 0,
    grounded: false,
    // campos esperados por pacotes (ex.: reino geleca)
    hp: 100,
    maxHp: 100,
    inv: { esfera: 0, sucata: 0, ovo: 0, chave_mestra: 0, mapa_glitch: 0 },
  };
}

function disposeObject3D(obj) {
  if (!obj) return;
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
        m.dispose();
      }
    }
  });
}

const REGION_DEFS = [
  {
    id: 'casa_arvore',
    name: 'Casa na Árvore',
    kind: 'hub',
    // Montada sempre no centro (hub)
    center: { x: 0, z: 0 },
    spawn: { x: 34, z: 2, yaw: Math.PI * 0.5 },
    glb: 'assets/regioes/casa-arvore/casa-arvore-pacote/casa_arvore.glb',
    lodGlb: null, // hub não usa LOD externo (é o próprio centro)
  },
  {
    id: 'reino_doce',
    name: 'Reino Doce',
    kind: 'portal',
    center: R.reino_doce,
    triggerRadius: 140,
    // entrada: ao sul do reino (frente do portão, voltado para o hub)
    entry: { x: R.reino_doce.x, z: R.reino_doce.z + 340, yaw: Math.PI },
    exit: { x: R.reino_doce.x, z: R.reino_doce.z + 420, yaw: 0 },
    enterRadius: 270, exitRadius: 520,
    glb: 'assets/models/reino_doce.glb',
    lodGlb: null, // usa fachada procedural leve (silhueta externa)
    hasFacade: true,
  },
  {
    id: 'reino_gelado',
    name: 'Reino Gelado (Vale Aurora)',
    kind: 'portal',
    center: R.reino_gelado,
    triggerRadius: 120,
    entry: { x: R.reino_gelado.x, z: R.reino_gelado.z + 180, yaw: Math.PI },
    exit: { x: R.reino_gelado.x, z: R.reino_gelado.z + 260, yaw: 0 },
    enterRadius: 150, exitRadius: 280,
    glb: 'assets/regioes/reino-gelado/vale_aurora/assets/vale_aurora.glb',
    lodGlb: null, // sem LOD externo: usa silhueta leve
    hasSilhouette: true,
  },
  {
    id: 'reino_geleca',
    name: 'Deserto da Morte / Reino Geleca',
    kind: 'portal',
    center: R.reino_geleca,
    triggerRadius: 140,
    entry: { x: R.reino_geleca.x, z: R.reino_geleca.z + 320, yaw: Math.PI },
    exit: { x: R.reino_geleca.x, z: R.reino_geleca.z + 400, yaw: 0 },
    enterRadius: 240, exitRadius: 560, lodScale: 0.6,
    glbSuperficie: 'assets/regioes/reino-geleca/reino-geleca-subterraneo-pacote/deserto_terras_ruins_superficie.glb',
    glbSubterraneo: 'assets/regioes/reino-geleca/reino-geleca-subterraneo-pacote/reino_geleca_subterraneo.glb',
    lodGlb: 'assets/regioes/reino-geleca/reino-geleca-subterraneo-pacote/deserto_terras_ruins_lod_externo.glb',
  },
  {
    id: 'marceline',
    name: 'Caverna da Marceline (Ninho do Eco)',
    kind: 'portal',
    center: R.marceline,
    triggerRadius: 120,
    entry: { x: R.marceline.x, z: R.marceline.z + 290, yaw: Math.PI },
    exit: { x: R.marceline.x, z: R.marceline.z + 370, yaw: 0 },
    enterRadius: 220, exitRadius: 480, lodScale: 0.75,
    glb: 'assets/regioes/marceline/ninho-do-eco-pacote/ninho_do_eco.glb',
    lodGlb: 'assets/regioes/marceline/ninho-do-eco-pacote/ninho_do_eco_lod_externo.glb',
  },
  {
    id: 'reino_fogo',
    name: 'Reino de Fogo',
    kind: 'portal',
    center: R.reino_fogo,
    triggerRadius: 140,
    entry: { x: R.reino_fogo.x, z: R.reino_fogo.z + 300, yaw: Math.PI },
    exit: { x: R.reino_fogo.x, z: R.reino_fogo.z + 380, yaw: 0 },
    enterRadius: 240, exitRadius: 640,
    // pacote do Guilherme em assets/regioes/reino-fogo (construtor +
    // clima/vida próprios), silhueta de longe no continente
    glb: null,
    lodGlb: null,
    hasSilhouette: true,
  },
];

export function createRegionManager({ scene, lights, state }) {
  const loader = new GLTFLoader();
  const defs = REGION_DEFS;
  const defById = new Map(defs.map(d => [d.id, d]));

  // Estado
  let hub = null;                 // adaptador da casa na árvore (sempre montado)
  let activePortal = null;        // id da região portal ativa
  let activePortalAdapter = null; // adaptador da região portal ativa
  let busy = false;               // transição em andamento
  let clockHour = null;           // relógio compartilhado dentro de região portal
  let sharedWeather = 'ensolarado';
  let horizonRing = null;         // anel de horizonte da região ativa
  const lods = new Map();         // id -> { group, mixer?, url }
  const playerProxy = makePlayerProxy();
  let reportFn = (msg) => { log(msg); };

  // Overlay de transição
  const fade = document.createElement('div');
  fade.style.cssText = 'position:fixed;inset:0;background:#1a1a16;opacity:0;pointer-events:none;transition:opacity .4s ease;z-index:60';
  document.body.appendChild(fade);

  // Grupo para LODs no continente
  const lodGroup = new T.Group();
  lodGroup.name = 'region-lods';
  scene.add(lodGroup);

  // Grupo para marcadores de portal
  const markerGroup = new T.Group();
  markerGroup.name = 'portal-markers';
  scene.add(markerGroup);

  function log(...args) { console.log('[RegionManager]', ...args); }
  function warn(...args) { console.warn('[RegionManager]', ...args); }

  function syncPlayerProxy(controller) {
    playerProxy.position.set(controller.x, controller.y, controller.z);
    playerProxy.velocity.set(controller.vx || 0, controller.vy || 0, controller.vz || 0);
    playerProxy.yaw = controller.yaw || 0;
    playerProxy.grounded = !!controller.grounded;
  }

  function syncControllerFromProxy(controller) {
    controller.x = playerProxy.position.x;
    controller.y = playerProxy.position.y;
    controller.z = playerProxy.position.z;
    if (playerProxy.velocity) {
      controller.vx = playerProxy.velocity.x || 0;
      controller.vy = playerProxy.velocity.y || 0;
      controller.vz = playerProxy.velocity.z || 0;
    }
  }

  function makeRegionPlayerRef(controller) {
    // Proxy compartilhado: posição sincronizada antes/depois do update da região
    syncPlayerProxy(controller);
    return playerProxy;
  }

  async function fadeTo(opacity, ms = 400) {
    fade.style.transition = `opacity ${ms}ms ease`;
    fade.style.opacity = String(opacity);
    await new Promise(r => setTimeout(r, ms));
  }

  // ---- LODs / marcadores ----
  function makePortalMarker(def) {
    const g = new T.Group();
    g.name = `portal-marker-${def.id}`;
    g.position.set(def.center.x, 0, def.center.z);

    // base de portal simples
    const ringGeo = new T.TorusGeometry(3.5, 0.25, 8, 28);
    const ringMat = new T.MeshLambertMaterial({ color: def.placeholder ? 0x665544 : 0x9ad7c8, emissive: def.placeholder ? 0x221100 : 0x1a3a33 });
    const ring = new T.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 4.5;
    g.add(ring);

    const postGeo = new T.CylinderGeometry(0.25, 0.3, 5, 8);
    const postMat = new T.MeshLambertMaterial({ color: 0x6a6258 });
    for (const sx of [-3.2, 3.2]) {
      const p = new T.Mesh(postGeo, postMat);
      p.position.set(sx, 2.5, 0);
      g.add(p);
    }
    const beam = new T.Mesh(new T.BoxGeometry(7.2, 0.35, 0.35), postMat);
    beam.position.set(0, 5.0, 0);
    g.add(beam);

    // placa leve (sprite-like via canvas texture)
    const label = makeLabelSprite(def.placeholder ? `${def.name} (em breve)` : def.name);
    label.position.set(0, 7.2, 0);
    g.add(label);

    // chão do portal
    const pad = new T.Mesh(new T.CylinderGeometry(5, 5.5, 0.3, 20), new T.MeshLambertMaterial({ color: 0x7a7668 }));
    pad.position.y = 0.15;
    pad.receiveShadow = true;
    g.add(pad);

    g.userData.defId = def.id;
    markerGroup.add(g);
    return g;
  }

  function makeLabelSprite(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0,0,512,96);
    ctx.fillStyle = 'rgba(20,20,18,0.55)';
    ctx.fillRect(16, 16, 480, 64);
    ctx.font = 'bold 28px sans-serif';
    ctx.fillStyle = '#f4f1e8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 48);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    const mat = new T.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
    const sp = new T.Sprite(mat);
    sp.scale.set(10, 1.9, 1);
    sp.userData.texture = tex;
    return sp;
  }

  async function loadLod(def) {
    if (!def.lodGlb) return null;
    const url = assetUrl(def.lodGlb);
    try {
      const gltf = await loader.loadAsync(url);
      const obj = gltf.scene;
      obj.name = `lod-${def.id}`;
      // posiciona no centro da região no continente
      const px = def.center.x;
      const pz = def.center.z;
      const py = continentTerrainHeight(px, pz);
      obj.position.set(px, py, pz);
      if (def.lodScale) obj.scale.setScalar(def.lodScale);
      obj.traverse((o) => {
        if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; }
      });
      lodGroup.add(obj);
      const rec = { obj, url, defId: def.id };
      lods.set(def.id, rec);
      log(`LOD carregado: ${def.id} <- ${def.lodGlb} @ (${px.toFixed(1)}, ${py.toFixed(1)}, ${pz.toFixed(1)})`);
      return rec;
    } catch (err) {
      warn(`Falha ao carregar LOD ${def.id} (${def.lodGlb}):`, err);
      // fallback: silhueta simples
      const s = makeSimpleSilhouette(def);
      lodGroup.add(s);
      lods.set(def.id, { obj: s, url, defId: def.id, fallback: true });
      return lods.get(def.id);
    }
  }

  function makeSimpleSilhouette(def) {
    const g = new T.Group();
    g.name = `lod-silhouette-${def.id}`;
    const px = def.center.x, pz = def.center.z;
    const py = continentTerrainHeight(px, pz);
    g.position.set(px, py, pz);

    const color = def.id === 'reino_gelado' ? 0xcfe8f4
      : def.id === 'reino_doce' ? 0xf2b6d0
      : def.id === 'reino_fogo' ? 0x5a2a1a
      : def.id === 'marceline' ? 0x5b3f6a
      : 0x9a8a6a;
    const mat = new T.MeshLambertMaterial({ color });

    if (def.id === 'reino_gelado') {
      // castelo de gelo: picos + torres com janelas acesas + anel de aurora
      const base = new T.Mesh(new T.CylinderGeometry(90, 120, 18, 7), new T.MeshLambertMaterial({ color: 0xd8ecf4 }));
      base.position.y = 9; g.add(base);
      for (const [dx,dz,h,r] of [[0,0,90,40],[ -50,20,60,26],[55,-10,70,30],[10,-50,52,22]]) {
        const m = new T.Mesh(new T.ConeGeometry(r, h, 6), mat);
        m.position.set(dx, 18 + h/2, dz); g.add(m);
      }
      const winMat = new T.MeshBasicMaterial({ color: 0xbfeaff });
      for (const [dx,dz,h] of [[-26,34,52],[30,30,64],[0,-34,44]]) {
        const tower = new T.Mesh(new T.CylinderGeometry(7, 9, h, 6), new T.MeshLambertMaterial({ color: 0xe8f4fa }));
        tower.position.set(dx, 18 + h/2, dz); g.add(tower);
        const cap = new T.Mesh(new T.ConeGeometry(10, 18, 6), new T.MeshLambertMaterial({ color: 0x9fd4ee }));
        cap.position.set(dx, 18 + h + 9, dz); g.add(cap);
        for (let i = 0; i < 3; i++) {
          const w = new T.Mesh(new T.BoxGeometry(2.4, 3.4, 0.6), winMat);
          w.position.set(dx, 30 + i * (h / 3), dz + 8.4); g.add(w);
        }
      }
      const aurora = new T.Mesh(new T.TorusGeometry(96, 2.2, 6, 42),
        new T.MeshBasicMaterial({ color: 0x7dffc8, transparent: true, opacity: 0.4, fog: false }));
      aurora.rotation.x = Math.PI / 2.25; aurora.position.y = 132; aurora.name = 'beacon';
      g.add(aurora); g.userData.beacons = [aurora];
    } else if (def.id === 'reino_doce') {
      // silhueta de castelo doce
      const base = new T.Mesh(new T.CylinderGeometry(110, 130, 14, 10), new T.MeshLambertMaterial({ color: 0xf7d2e2 }));
      base.position.y = 7; g.add(base);
      const wall = new T.Mesh(new T.CylinderGeometry(95, 100, 28, 12, 1, true), new T.MeshLambertMaterial({ color: 0xf0a8c8, side: T.DoubleSide }));
      wall.position.y = 28; g.add(wall);
      for (let i=0;i<5;i++){
        const a = (i/5)*Math.PI*2;
        const t = new T.Mesh(new T.ConeGeometry(14, 42, 6), new T.MeshLambertMaterial({ color: 0xf6c6da }));
        t.position.set(Math.cos(a)*70, 49, Math.sin(a)*70); g.add(t);
      }
      const keep = new T.Mesh(new T.CylinderGeometry(28, 34, 60, 8), mat);
      keep.position.y = 44; g.add(keep);
      const roof = new T.Mesh(new T.ConeGeometry(34, 40, 8), new T.MeshLambertMaterial({ color: 0xffd3e5 }));
      roof.position.y = 94; g.add(roof);
    } else if (def.id === 'reino_fogo') {
      // vulcão / pico escuro (slot reservado)
      const base = new T.Mesh(new T.ConeGeometry(150, 60, 8), new T.MeshLambertMaterial({ color: 0x3a2a22 }));
      base.position.y = 30; g.add(base);
      const peak = new T.Mesh(new T.ConeGeometry(70, 90, 8), new T.MeshLambertMaterial({ color: 0x4a2e22 }));
      peak.position.y = 75; g.add(peak);
      const crater = new T.Mesh(new T.CylinderGeometry(22, 30, 18, 8), new T.MeshLambertMaterial({ color: 0x2a1a16 }));
      crater.position.y = 112; g.add(crater);
      const glow = new T.Mesh(new T.CylinderGeometry(16, 16, 4, 8), new T.MeshBasicMaterial({ color: 0xff6a2a }));
      glow.position.y = 106; glow.name = 'beacon'; g.add(glow);
      // rios de lava descendo a encosta + torres negras com janelas de brasa
      const lavaMat = new T.MeshBasicMaterial({ color: 0xff5a1a });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.4;
        const flow = new T.Mesh(new T.BoxGeometry(5, 78, 2), lavaMat);
        flow.position.set(Math.cos(a) * 58, 52, Math.sin(a) * 58);
        flow.rotation.z = Math.cos(a) * 0.62; flow.rotation.x = -Math.sin(a) * 0.62;
        flow.rotation.y = -a; g.add(flow);
      }
      for (const [dx,dz,h] of [[-86,52,58],[92,38,72],[20,104,46]]) {
        const tower = new T.Mesh(new T.CylinderGeometry(10, 14, h, 6), new T.MeshLambertMaterial({ color: 0x2e201c }));
        tower.position.set(dx, h/2, dz); g.add(tower);
        const win = new T.Mesh(new T.BoxGeometry(3, 5, 0.8), lavaMat);
        win.position.set(dx, h - 12, dz + 11); g.add(win);
      }
      g.userData.beacons = [glow];
    } else if (def.id === 'marceline') {
      const rock = new T.Mesh(new T.DodecahedronGeometry(70, 0), mat);
      rock.position.y = 50; rock.scale.set(1.4, 0.8, 1.2); g.add(rock);
      const door = new T.Mesh(new T.BoxGeometry(26, 34, 20), new T.MeshBasicMaterial({ color: 0x120d18 }));
      door.position.set(0, 17, 70); g.add(door);
      // cogumelos luminosos + árvores mortas ao redor da caverna
      const capMat = new T.MeshBasicMaterial({ color: 0xff7ad9 });
      const stemMat = new T.MeshLambertMaterial({ color: 0xe8ddf2 });
      const beacons = [];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2, r = 96 + (i % 3) * 22, h = 12 + (i % 4) * 5;
        const stem = new T.Mesh(new T.CylinderGeometry(1.6, 2.4, h, 6), stemMat);
        stem.position.set(Math.cos(a) * r, h/2, Math.sin(a) * r); g.add(stem);
        const cap = new T.Mesh(new T.ConeGeometry(7 + (i % 3) * 2, 6, 8), capMat.clone());
        cap.position.set(Math.cos(a) * r, h + 3, Math.sin(a) * r); cap.name = 'beacon'; g.add(cap);
        beacons.push(cap);
      }
      for (const [dx,dz] of [[-120,60],[128,44],[-70,-104]]) {
        const trunk = new T.Mesh(new T.CylinderGeometry(1.4, 2.6, 34, 5), new T.MeshLambertMaterial({ color: 0x241a2e }));
        trunk.position.set(dx, 17, dz); trunk.rotation.z = 0.12; g.add(trunk);
        for (const k of [-1, 1]) {
          const branch = new T.Mesh(new T.CylinderGeometry(0.5, 1, 18, 4), trunk.material);
          branch.position.set(dx + k * 7, 36, dz); branch.rotation.z = k * 0.9; g.add(branch);
        }
      }
      g.userData.beacons = beacons;
    } else if (def.id === 'reino_geleca') {
      // torres em ruína do deserto + poças de geleca luminosa
      const ruinMat = new T.MeshLambertMaterial({ color: 0xc9b083 });
      for (const [dx,dz,h,r] of [[0,0,64,26],[-58,30,42,18],[62,-16,52,20],[16,66,34,14]]) {
        const t = new T.Mesh(new T.CylinderGeometry(r * 0.72, r, h, 7), ruinMat);
        t.position.set(dx, h/2, dz); g.add(t);
        const cap = new T.Mesh(new T.ConeGeometry(r * 0.8, 14, 7), new T.MeshLambertMaterial({ color: 0xa88a5e }));
        cap.position.set(dx, h + 7, dz); g.add(cap);
      }
      const slimeMat = new T.MeshBasicMaterial({ color: 0x7cf06a, transparent: true, opacity: 0.75 });
      const beacons = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.7, r = 92 + (i % 2) * 30;
        const pool = new T.Mesh(new T.CylinderGeometry(13 + (i % 3) * 5, 15 + (i % 3) * 5, 1.6, 12), slimeMat.clone());
        pool.position.set(Math.cos(a) * r, 1, Math.sin(a) * r); pool.name = 'beacon'; g.add(pool);
        beacons.push(pool);
      }
      g.userData.beacons = beacons;
    } else {
      const m = new T.Mesh(new T.BoxGeometry(40, 30, 40), mat);
      m.position.y = 15; g.add(m);
    }
    return g;
  }

  function getRegionDef(id) { return defById.get(id) || null; }

  function makeCasaArvoreConfig() {
    // clona superficial o config e desliga o worldSystem interno
    // (o continente base é o nosso terrain)
    const cfg = { ...casaArvoreConfig, world: { ...(casaArvoreConfig.world || {}), enabled: false } };
    return cfg;
  }

  const hubObjects = [];
  function makeHubSceneProxy() {
    return new Proxy(scene, {
      get(target, prop) {
        if (prop === 'add') return (...objs) => { objs.forEach(o => { if (!hubObjects.includes(o)) hubObjects.push(o); target.add(o); }); };
        if (prop === 'remove') return (...objs) => { objs.forEach(o => { const i = hubObjects.indexOf(o); if (i >= 0) hubObjects.splice(i, 1); target.remove(o); }); };
        return target[prop];
      },
      set(target, prop, val) { target[prop] = val; return true; }
    });
  }

  async function mountHub() {
    const def = getRegionDef('casa_arvore');
    const url = assetUrl(def.glb);
    try {
      const hubScene = makeHubSceneProxy();
      hub = await mountCasaArvore({
        scene: hubScene,
        glbUrl: url,
        config: makeCasaArvoreConfig(),
        playerRef: playerProxy,
        lights,
        onInteract: (info) => { log('Hub interact:', info); reportFn(`Você interagiu: ${info?.species || 'objeto'}.`); },
        onEventTrigger: (id) => { log('Hub event:', id); reportFn(`Evento: ${id}`); },
        onRandomEvent: (id, ev) => { log('Hub random event:', id, ev?.label); },
      });
      fixHubChocolateBase(hub?.root);
      log(`Casa na Árvore montada @ (0,0,0) <- ${def.glb}`);
      log('Âncoras hub:', Object.keys(hub.anchors || {}).slice(0, 20).join(', '), '...');
      return hub;
    } catch (err) {
      warn('Falha ao montar Casa na Árvore:', err);
      hub = null;
      return null;
    }
  }

  // ---- Montagem de regiões portal ----

  function hideContinentAndHub(hide) {
    // esconde/mostra o continente e o hub (ao entrar numa região portal)
    if (hubObjects.length) {
      for (const o of hubObjects) o.visible = !hide;
    } else if (hub?.root) {
      hub.root.visible = !hide;
    }
    lodGroup.visible = !hide;
    markerGroup.visible = !hide;
    if (continentGroup) continentGroup.visible = !hide;
  }

  let continentGroup = null; // setado pelo scene
  function setContinentGroup(g) { continentGroup = g; }

  let savedLightState = null;
  function saveLights() {
    savedLightState = {
      sun: { vis: lights.sun.visible, intensity: lights.sun.intensity, color: lights.sun.color.clone(), pos: lights.sun.position.clone() },
      hemi: { vis: lights.hemi.visible, intensity: lights.hemi.intensity, color: lights.hemi.color.clone(), ground: lights.hemi.groundColor.clone() },
      fog: scene.fog ? { color: scene.fog.color.clone(), near: scene.fog.near, far: scene.fog.far } : null,
      bg: scene.background ? (scene.background.clone ? scene.background.clone() : scene.background) : null,
    };
  }
  function restoreLights() {
    if (!savedLightState) return;
    const s = savedLightState;
    lights.sun.visible = s.sun.vis; lights.sun.intensity = s.sun.intensity; lights.sun.color.copy(s.sun.color); lights.sun.position.copy(s.sun.pos);
    lights.hemi.visible = s.hemi.vis; lights.hemi.intensity = s.hemi.intensity; lights.hemi.color.copy(s.hemi.color); lights.hemi.groundColor.copy(s.hemi.ground);
    if (s.fog) { scene.fog = new T.Fog(s.fog.color, s.fog.near, s.fog.far); }
    if (s.bg) scene.background = s.bg;
    savedLightState = null;
  }

  // O GLB do hub traz uma caixa-base de diorama (±350 m, topo em y=-0,1,
  // marrom chocolate 0x261207-ish) dentro da malha `estatico`. O terreno
  // das Terras Gramadas desce abaixo de -0,1 nas depressões, então o topo
  // da caixa furava o gramado como um "lago de chocolate" cobrindo até a
  // árvore. Abaixa o topo da caixa para baixo do terreno e repinta as
  // laterais de terra musgosa: chocolate só no Reino Doce e arredores.
  const lerpC = (a, b, t) => a + (b - a) * t;
  function fixHubChocolateBase(root) {
    if (!root) return;
    root.traverse((o) => {
      if (o.isMesh && o.name === 'terreno') {
        // as grandes manchas marrons do terreno do hub (terra batida em
        // depressões) liam como lago de chocolate; Terras Gramadas são
        // grama — mistura o marrom para verde mantendo a variação
        const col = o.geometry.getAttribute('color');
        let n = 0;
        if (col) for (let i = 0; i < col.count; i++) {
          const r = col.getX(i), g = col.getY(i), b = col.getZ(i);
          if (r > g && g > b) { col.setXYZ(i, lerpC(r, 0.33, 0.82), lerpC(g, 0.60, 0.82), lerpC(b, 0.20, 0.82)); n++; }
        }
        if (col) col.needsUpdate = true;
        log(`Hub: manchas marrons do terreno viraram grama (${n} vértices).`);
        return;
      }
      if (!o.isMesh || o.name !== 'estatico') return;
      const pos = o.geometry.getAttribute('position');
      const col = o.geometry.getAttribute('color');
      let lowered = 0, repainted = 0;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        if (Math.abs(x) < 349.5 && Math.abs(z) < 349.5) continue; // só a caixa-base
        if (y > -1) { pos.setY(i, -13.5); lowered++; }
        if (col && col.getX(i) < 0.2 && col.getY(i) < 0.1 && col.getZ(i) < 0.06) {
          col.setXYZ(i, 0.32, 0.40, 0.20); repainted++;
        }
      }
      pos.needsUpdate = true;
      if (col) col.needsUpdate = true;
      log(`Hub: caixa-base chocolate abaixada (${lowered} vértices) e laterais repintadas (${repainted}).`);
    });
  }

  // ---- atmosfera compartilhada das regiões sem clima próprio ----
  // Reino Doce (só GLB) não tem weather
  // system: quem manda em sol/hemisférica/fog/fundo é este driver, lendo
  // o relógio compartilhado (hora + clima do hub, ou clima próprio do
  // Fogo). Antes, entrar no Doce congelava as luzes no estado em que
  // estavam (noite eterna se teleportasse à noite) e o F10 não mudava
  // nada, porque o weather do hub só atualiza no continente.
  const REGION_ATMO = {
    reino_doce: { fogDay: '#f2d7e4', fogNight: '#2c2648', skyDay: '#7db8dd', skyNight: '#141c38', near: 200, far: 1180, sunDay: '#fff0dd' },
    reino_fogo: { fogDay: '#d8a078', fogNight: '#381e22', skyDay: '#d9b08a', skyNight: '#241418', near: 170, far: 1280, sunDay: '#ffb37a' },
  };
  const _atmoFog = new T.Color(), _atmoTmp = new T.Color();
  function applyRegionAtmosphere(controller) {
    const adapter = activePortalAdapter;
    if (!adapter?.usesSharedAtmosphere) return;
    const cfg = REGION_ATMO[activePortal] || REGION_ATMO.reino_doce;
    const hour = clockHour ?? hub?.weather?.hour ?? 12;
    const a = (hour / 24 - 0.25) * Math.PI * 2;
    const sa = Math.sin(a);
    const day = clamp(sa * 3 + 0.35, 0, 1);
    const cloud = adapter.weatherCloud?.() ?? casaArvoreConfig.weather.states[sharedWeather]?.cloud ?? 0;
    const tint = adapter.atmosphereTint?.() || null;
    lights.sun.visible = true;
    lights.hemi.visible = true;
    lights.sun.intensity = (sa > 0 ? 2.2 * sa * (1 - 0.7 * cloud) + 0.15 : 0.35) * (tint?.sunMul ?? 1);
    lights.sun.color.set(sa > 0 ? cfg.sunDay : '#6f8fff');
    if (sa > 0) lights.sun.color.lerp(_atmoTmp.set('#ff9a55'), 1 - clamp(sa * 4, 0, 1));
    lights.sun.position.set(controller.x + Math.cos(a) * 300, Math.max(36, Math.abs(sa) * 300), controller.z + 80);
    lights.sun.target.position.set(controller.x, 0, controller.z);
    lights.hemi.intensity = 0.36 + 1.15 * day * (1 - 0.35 * cloud);
    _atmoFog.set(cfg.fogNight).lerp(_atmoTmp.set(cfg.fogDay), day);
    if (tint?.fog) _atmoFog.lerp(_atmoTmp.set(tint.fog), (tint.amount ?? 0.5) * (0.35 + 0.65 * day));
    lights.hemi.color.copy(_atmoFog);
    if (!scene.fog || scene.fog.isFogExp2) scene.fog = new T.Fog(_atmoFog.clone(), cfg.near, cfg.far);
    scene.fog.color.copy(_atmoFog);
    scene.fog.near = tint?.near ?? cfg.near;
    scene.fog.far = (tint?.far ?? cfg.far) * (1 - cloud * 0.35);
    _atmoTmp.set(cfg.skyNight).lerp(new T.Color(cfg.skyDay), day);
    if (tint?.fog) _atmoTmp.lerp(new T.Color(tint.fog), (tint.amount ?? 0.5) * 0.35 * day);
    if (scene.background?.isColor) scene.background.copy(_atmoTmp);
    else scene.background = _atmoTmp.clone();
  }

  // ---- anel de horizonte (dentro das regiões) ----
  // Sem isto, olhar para fora de um reino era void: continente e hub
  // escondidos, céu desligado. O anel é leve (silhuetas reaproveitadas,
  // sem carregar pacote): chão ao redor, montanhas e as silhuetas dos
  // outros reinos + Casa na Árvore nas direções reais do continente.
  const HORIZON = {
    reino_doce:   { r: 660, ground: '#9fd47e', y: -3, hill: '#7ab86a' },
    reino_gelado: { r: 500, ground: '#dceef6', y: -4, hill: '#b8d4e8' },
    reino_geleca: { r: 840, ground: '#d8c08a', y: -3, hill: '#c0a068' },
    marceline:    { r: 720, ground: '#4a4258', y: -6, hill: '#3a3448' },
    reino_fogo:   { r: 640, ground: '#5a4030', y: -3, hill: '#4a3428' },
  };
  function makeHorizonRing(def) {
    const cfg = HORIZON[def.id] || HORIZON.reino_doce;
    const g = new T.Group();
    g.name = `horizon-${def.id}`;
    const disc = new T.Mesh(
      new T.CircleGeometry(cfg.r * 1.3, 48).rotateX(-Math.PI / 2),
      new T.MeshLambertMaterial({ color: cfg.ground }));
    disc.position.y = cfg.y;
    g.add(disc);
    const hillMat = new T.MeshLambertMaterial({ color: cfg.hill });
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2 + hashRing(i) * 0.16;
      const r = cfg.r * (0.94 + hashRing(i + 50) * 0.22);
      const h = 46 + hashRing(i + 90) * 96;
      const hill = new T.Mesh(new T.ConeGeometry(h * 0.85, h, 6), hillMat);
      hill.position.set(Math.cos(a) * r, cfg.y + h / 2 - 4, Math.sin(a) * r);
      g.add(hill);
    }
    // silhuetas dos outros reinos nas direções reais (a partir do centro
    // desta região no continente) + Casa na Árvore
    for (const other of defs) {
      if (other.id === def.id) continue;
      const dx = (other.center?.x ?? 0) - def.center.x;
      const dz = (other.center?.z ?? 0) - def.center.z;
      const d = Math.hypot(dx, dz) || 1;
      const px = (dx / d) * cfg.r * 0.98, pz = (dz / d) * cfg.r * 0.98;
      if (other.kind === 'hub') {
        const tree = new T.Group();
        const trunk = new T.Mesh(new T.CylinderGeometry(7, 13, 74, 7), new T.MeshLambertMaterial({ color: '#6a4a30' }));
        trunk.position.y = 37; tree.add(trunk);
        const canopyMat = new T.MeshLambertMaterial({ color: '#4a8a3a' });
        for (const [ox, oy, oz, s] of [[0, 96, 0, 34], [-24, 78, 8, 24], [25, 80, -6, 25], [0, 70, 22, 21]]) {
          const c = new T.Mesh(new T.SphereGeometry(s, 9, 7), canopyMat);
          c.position.set(ox, oy, oz); tree.add(c);
        }
        tree.position.set(px, cfg.y, pz);
        g.add(tree);
      } else {
        const sil = makeSimpleSilhouette({ ...other, center: { x: 0, z: 0 } });
        sil.position.set(px, cfg.y, pz);
        sil.scale.setScalar(0.62);
        sil.rotation.y = Math.atan2(-px, -pz);
        g.add(sil);
      }
    }
    return g;
  }
  function hashRing(i) { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); }
  function disposeHorizonRing() {
    if (!horizonRing) return;
    scene.remove(horizonRing);
    disposeObject3D(horizonRing);
    horizonRing = null;
  }

  async function mountPortalRegion(def, controller) {
    if (busy) return null;
    if (def.placeholder) {
      reportFn(`${def.name}: região ainda não extraída. Slot reservado no oeste do continente.`);
      log(`Slot reservado: ${def.id} (${def.name}) @ (${def.center.x}, ${def.center.z})`);
      return null;
    }
    busy = true;
    activePortal = def.id;
    log(`Entrando na região: ${def.id} (${def.name})`);
    try {
      await fadeTo(1, 400);

      // salva estado das luzes/fog do continente
      saveLights();

      // esconde continente + hub
      hideContinentAndHub(true);
      // esconde LOD da própria região
      const lod = lods.get(def.id);
      if (lod?.obj) lod.obj.visible = false;

      // desmonta região portal anterior (segurança)
      if (activePortalAdapter) {
        try { activePortalAdapter.dispose?.(); } catch (e) { warn('dispose anterior:', e); }
        activePortalAdapter = null;
      }

      // monta
      let adapter = null;
      if (def.id === 'marceline') adapter = await mountMarceline(def, controller);
      else if (def.id === 'reino_gelado') adapter = await mountIceKingdom(def, controller);
      else if (def.id === 'reino_geleca') adapter = await mountGelecaRegion(def, controller);
      else if (def.id === 'reino_doce') adapter = await mountCandyKingdom(def, controller, { scene, loader, log });
      else if (def.id === 'reino_fogo') adapter = await mountReinoFogoPacote({
        scene, def, lights, log, reportFn,
        playerRef: makeRegionPlayerRef(controller),
        getHour: () => clockHour ?? hub?.weather?.hour ?? 12,
      });
      else throw new Error(`Região sem montador: ${def.id}`);

      activePortalAdapter = adapter;
      activePortal = def.id;
      // relógio compartilhado: continua de onde o hub estava
      clockHour = hub?.weather?.hour ?? 12;
      sharedWeather = hub?.weather?.state ?? 'ensolarado';
      // horizonte ao redor da região (sem void ao olhar para fora)
      disposeHorizonRing();
      horizonRing = makeHorizonRing(def);
      scene.add(horizonRing);
      applyRegionAtmosphere(controller);

      // posiciona o operador na âncora de entrada
      placeControllerAtEntry(adapter, controller, def);
      exitGrace = 4; // evita saída acidental logo após entrar

      log(`Região montada: ${def.id}`, {
        files: adapter?.files || [],
        anchors: Object.keys(adapter?.anchors || {}).length,
        spawn: adapter?.spawn ? { x: adapter.spawn.x, y: adapter.spawn.y, z: adapter.spawn.z } : null,
      });

      await fadeTo(0, 450);
      reportFn(`Você entrou em: ${def.name}`);
      return adapter;
    } catch (err) {
      warn(`Erro ao montar ${def.id}:`, err);
      // tenta restaurar
      try { if (activePortalAdapter) activePortalAdapter.dispose?.(); } catch {}
      activePortalAdapter = null;
      activePortal = null;
      restoreLights();
      hideContinentAndHub(false);
      const lod = lods.get(def.id);
      if (lod?.obj) lod.obj.visible = true;
      await fadeTo(0, 300);
      reportFn(`Não foi possível entrar em ${def.name}. Veja o console.`);
      return null;
    } finally {
      busy = false;
    }
  }

  async function exitPortalRegion(controller) {
    if (busy || !activePortal) return;
    const def = getRegionDef(activePortal);
    busy = true;
    log(`Saindo da região: ${activePortal}`);
    try {
      await fadeTo(1, 350);
      if (activePortalAdapter) {
        try { activePortalAdapter.dispose?.(); } catch (e) { warn('dispose:', e); }
      }
      activePortalAdapter = null;
      disposeHorizonRing();
      const prevId = activePortal;
      activePortal = null;

      // restaura luzes/fog do continente
      restoreLights();

      // restaura continente + hub
      hideContinentAndHub(false);
      const lod = lods.get(prevId);
      if (lod?.obj) lod.obj.visible = true;

      // retorna o operador ao ponto de saída no continente
      const def = getRegionDef(prevId);
      const exitPos = def?.exit || def?.entry || (def?.center ? { x: def.center.x, z: def.center.z, yaw: 0 } : { x: 0, z: 40, yaw: 0 });
      controller.x = exitPos.x;
      controller.z = exitPos.z;
      controller.y = continentTerrainHeight(exitPos.x, exitPos.z) + 2;
      controller.yaw = exitPos.yaw ?? 0;
      controller.vx = controller.vy = controller.vz = 0;
      syncPlayerProxy(controller);
      if (prevId) entryCooldown.set(prevId, 4); // evita reentrar imediatamente

      await fadeTo(0, 400);
      reportFn(`Você voltou às Terras de Ooo.`);
    } catch (err) {
      warn('Erro ao sair da região:', err);
      activePortal = null;
      activePortalAdapter = null;
      hideContinentAndHub(false);
      await fadeTo(0, 300);
    } finally {
      busy = false;
    }
  }

  async function mountMarceline(def, controller) {
    const url = assetUrl(def.glb);
    const playerRef = makeRegionPlayerRef(controller);
    const region = await mountNinhoDoEco({
      scene,
      glbUrl: url,
      playerRef,
      lights,
      onInteract: (creature) => { reportFn(`Você interagiu com: ${creature?.species || 'criatura'}.`); },
      onEventTrigger: (id, anchor, info) => { reportFn(info?.message || `Evento: ${id}`); },
      hooks: {
        onAttack: (a) => { log('Marceline ataque:', a?.type, a?.damage); },
        onVillainSay: (texto, nome) => { reportFn(`${nome || '???'}: ${texto}`); },
        onPlayerDown: () => {
          const sp = region?.anchors?.ancora_spawn;
          if (sp) {
            playerProxy.position.copy(sp.position);
            syncControllerFromProxy(controller);
            reportFn('Você acorda na entrada da caverna...');
          }
        },
        onCollect: (nome, n, total) => { reportFn(`Coletou ${nome} (${n}/${total}).`); },
        onSecret: (titulo) => { reportFn(`Segredo: ${titulo}`); },
        onMessage: (texto) => { reportFn(texto); },
        onRestore: (o) => { log('Marceline restore:', o); },
        onLore: (entry) => { reportFn(`Lore: ${entry?.title || entry?.id || 'descoberta'}`); },
        onLoreComplete: () => { reportFn('Você encontrou todas as pistas do Ninho do Eco.'); },
      },
    });

    return {
      def, sea: -999, extent: 460, ceiling: 220, minY: -160,
      region,
      anchors: region.anchors || {},
      files: [def.glb, def.lodGlb].filter(Boolean),
      spawn: region.anchors?.ancora_spawn?.position?.clone?.() || new T.Vector3(0, 1, 132),
      groundAt(x, z, feet = 100) {
        if (region.collider?.groundAt) {
          const fromY = Number.isFinite(feet) ? feet + 4 : 200;
          return region.collider.groundAt(x, z, fromY);
        }
        return null;
      },
      terrainHeight(x, z) {
        const g = this.groundAt(x, z, 200);
        return g != null ? g : 0;
      },
      blocked(x, y, z, r = 0.38) {
        if (!region.collider?.pushOut) return false;
        const p = { x, y, z };
        region.collider.pushOut(p, r);
        return Math.hypot(p.x - x, p.z - z) > 0.01;
      },
      update(dt, ctx) {
        syncPlayerProxy(ctx.controller);
        // marceline usa playerRef.position diretamente
        region.update(dt);
        // sincroniza de volta se o pacote teletransportou o jogador
        const dx = playerProxy.position.x - ctx.controller.x;
        const dy = playerProxy.position.y - ctx.controller.y;
        const dz = playerProxy.position.z - ctx.controller.z;
        if (Math.hypot(dx, dy, dz) > 2) syncControllerFromProxy(ctx.controller);
      },
      interact() {
        // O pacote já escuta KeyE internamente; retornamos null para evitar double-trigger.
        return null;
      },
      prompt() {
        const near = region.life?.nearby;
        if (near) return `E · ${near.label || near.kind || 'Interagir'}`;
        return null;
      },
      dispose() { try { region.dispose(); } catch (e) { warn('dispose marceline:', e); } },
    };
  }

  async function mountIceKingdom(def, controller) {
    const url = assetUrl(def.glb);
    const playerRef = makeRegionPlayerRef(controller);

    // O vale aurora adiciona as próprias luzes e altera fog/background.
    // Escondemos as luzes globais enquanto estiver montado.
    const prevSunVis = lights.sun.visible;
    const prevHemiVis = lights.hemi.visible;
    lights.sun.visible = false;
    lights.hemi.visible = false;

    let region;
    try {
      region = await mountValeAurora({
        scene,
        glbUrl: url,
        config: valeAuroraConfig,
        playerRef,
        onMessage: (texto) => { reportFn(texto); },
      });
    } catch (err) {
      lights.sun.visible = prevSunVis;
      lights.hemi.visible = prevHemiVis;
      throw err;
    }

    return {
      def, sea: -999, extent: 220, ceiling: 180, minY: -120,
      region,
      anchors: region.anchors || {},
      files: [def.glb],
      spawn: region.spawn ? region.spawn.clone() : new T.Vector3(0, 2, 0),
      groundAt(x, z, feet = 50) {
        // walkHeight considera gelo/passadiços/escadas
        const fromY = Number.isFinite(feet) ? feet : 50;
        return region.walkHeight(x, z, fromY);
      },
      terrainHeight(x, z) {
        return region.groundY(x, z);
      },
      blocked(x, y, z, r = 0.38) {
        // collide muta pos; testa em cópia
        const p = { x, y, z };
        region.collide(p, r);
        return Math.hypot(p.x - x, p.z - z) > 0.01;
      },
      update(dt, ctx) {
        syncPlayerProxy(ctx.controller);
        region.update(dt);
        // teleporte interno (passagens secretas)
        if (region.life?.takeTeleport) {
          const tp = region.life.takeTeleport();
          if (tp) {
            playerProxy.position.copy(tp);
            syncControllerFromProxy(ctx.controller);
            reportFn('Você atravessou uma passagem secreta.');
          }
        }
        // respawn
        if (region.status?.consumeRespawn?.()) {
          const sp = region.spawn || new T.Vector3(0, 2, 0);
          playerProxy.position.copy(sp);
          syncControllerFromProxy(ctx.controller);
          reportFn('Você voltou ao acampamento.');
        }
        // sync de volta se posição mudou
        const dx = playerProxy.position.x - ctx.controller.x;
        const dz = playerProxy.position.z - ctx.controller.z;
        const dy = playerProxy.position.y - ctx.controller.y;
        if (Math.hypot(dx, dy, dz) > 2) syncControllerFromProxy(ctx.controller);
      },
      interact() {
        if (region.life?.interact) {
          const res = region.life.interact(playerProxy);
          // interact pode retornar void; reportFn já é chamado por onMessage
          if (typeof res === 'string' && res) return res;
          return '...';
        }
        return null;
      },
      prompt() {
        const near = region.life?.nearest?.(playerProxy);
        if (near) return `E · ${near.label || 'Interagir'}`;
        return null;
      },
      dispose() {
        try { region.dispose(); } catch (e) { warn('dispose vale_aurora:', e); }
        lights.sun.visible = prevSunVis;
        lights.hemi.visible = prevHemiVis;
      },
    };
  }

  async function mountGelecaRegion(def, controller) {
    const urlSup = assetUrl(def.glbSuperficie);
    const urlSub = assetUrl(def.glbSubterraneo);
    const playerRef = makeRegionPlayerRef(controller);
    const glbUrl = { superficie: urlSup, subterraneo: urlSub };

    const region = await mountReinoGeleca({
      scene,
      glbUrl,
      config: reinoGelecaConfig,
      playerRef,
      lights,
    });
    await region.ready;

    // conecta eventos do bus ao sistema de report/log
    try {
      region.bus?.on?.('evento', (d) => { log('[Geleca] evento:', d?.id); reportFn(`Evento: ${d?.id || 'desconhecido'}`); });
      region.bus?.on?.('lore', (d) => { log('[Geleca] lore:', d?.id || d); });
      region.bus?.on?.('fim_evento', (d) => { log('[Geleca] fim evento:', d?.id); });
    } catch (e) { warn('geleca bus hook:', e); }

    return {
      def, sea: -999, extent: 560, ceiling: 220, minY: -220,
      region,
      anchors: region.anchors?.[region.layer] || region.anchors?.superficie || {},
      files: [def.glbSuperficie, def.glbSubterraneo, def.lodGlb].filter(Boolean),
      spawn: (() => {
        const s = region.anchors?.superficie?.ancora_spawn?.position;
        return s ? s.clone() : new T.Vector3(0, 2, 0);
      })(),
      groundAt(x, z, feet = 50) {
        // pacote: groundAt(x, y, z, l = layer) onde y é a altura de busca
        const fromY = Number.isFinite(feet) ? feet + 6 : 200;
        const gy = region.groundAt(x, fromY, z, region.layer);
        return gy;
      },
      terrainHeight(x, z) {
        const gy = region.groundAt(x, 200, z, region.layer);
        return gy != null ? gy : 0;
      },
      blocked(x, y, z, r = 0.38) {
        // usa os meshes de parede da camada ativa
        const L = region.layers?.[region.layer];
        const walls = L?.walls;
        if (!walls || !walls.length) return false;
        // raycast simples em 8 direções, 2 alturas
        return blockedByMeshes(x, y, z, r, 1.8, walls);
      },
      update(dt, ctx) {
        syncPlayerProxy(ctx.controller);
        // pacote lê yaw
        playerProxy.yaw = ctx.controller.yaw || 0;
        // pacote atualiza internamente e pode transicionar superfície/subterrâneo
        region.update(dt);
        // sync de volta (spawn/transition/respawn movem o playerRef)
        const dx = playerProxy.position.x - ctx.controller.x;
        const dy = playerProxy.position.y - ctx.controller.y;
        const dz = playerProxy.position.z - ctx.controller.z;
        if (Math.hypot(dx, dy, dz) > 0.5) syncControllerFromProxy(ctx.controller);
      },
      interact() {
        try {
          const msg = region.interact?.();
          if (msg && typeof msg === 'string') { reportFn(msg); return msg; }
          return msg ? 'interacted' : null;
        } catch (e) { warn('geleca interact:', e); return null; }
      },
      prompt() {
        try {
          const s = region.life?.state;
          if (s?.prompt) return `E · ${s.prompt}`;
          if (s?.near) {
            const label = s.near.userData?.label || s.near.userData?.id || s.near.name?.replace(/^ancora_evento_/, '').replace(/_/g, ' ') || 'Interagir';
            return `E · ${label}`;
          }
          if (s?.nearCreature) {
            const label = s.nearCreature.def?.label || s.nearCreature.sp || 'Falar';
            return `E · ${label}`;
          }
          return null;
        } catch { return null; }
      },
      dispose() {
        try { region.dispose(); } catch (e) { warn('dispose geleca:', e); }
      },
    };
  }

  function blockedByMeshes(x, y, z, r, height, meshes) {
    if (!meshes || !meshes.length) return false;
    // raycasts horizontais em 8 direções e 2 alturas
    const origin = new T.Vector3();
    const dir = new T.Vector3();
    const ray = new T.Raycaster();
    const heights = [y + 0.4, y + Math.min(1.5, (height || 1.8) - 0.2)];
    for (let hi = 0; hi < heights.length; hi++) {
      origin.y = heights[hi];
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        dir.set(Math.cos(a), 0, Math.sin(a));
        origin.x = x; origin.z = z;
        ray.set(origin, dir);
        ray.far = r + 0.05;
        const hits = ray.intersectObjects(meshes, false);
        if (hits.length > 0) return true;
      }
    }
    return false;
  }

  function placeControllerAtEntry(adapter, controller, def) {
    // prioridade: ancora_spawn > ancora_transicao_* > spawn calculado
    let spawnPos = null;
    const anchors = adapter?.anchors || adapter?.region?.anchors || {};
    const anchorSpawn = anchors.ancora_spawn?.position;
    if (anchorSpawn) spawnPos = anchorSpawn.clone ? anchorSpawn.clone() : new T.Vector3(anchorSpawn.x, anchorSpawn.y, anchorSpawn.z);
    if (!spawnPos && adapter?.spawn) spawnPos = adapter.spawn.clone ? adapter.spawn.clone() : new T.Vector3(adapter.spawn.x, adapter.spawn.y, adapter.spawn.z);

    if (spawnPos) {
      controller.x = spawnPos.x;
      controller.z = spawnPos.z;
      // coloca um pouco acima e deixa a física assentar
      const gy = adapter?.groundAt?.(spawnPos.x, spawnPos.z, 500);
      controller.y = (gy != null ? gy : (spawnPos.y ?? 2)) + 0.5;
      controller.vx = controller.vy = controller.vz = 0;
      // yaw de entrada (olhando para dentro da região)
      if (def?.entry?.yaw != null) controller.yaw = def.entry.yaw;
    } else {
      controller.x = 0; controller.y = 5; controller.z = 0;
      controller.vx = controller.vy = controller.vz = 0;
    }
    syncPlayerProxy(controller);
  }

  // ---- API pública ----

  const entryCooldown = new Map(); // id -> time remaining
  let exitGrace = 0;
  let lastTime = 0;

  function getActivePhysicsAdapter() {
    if (activePortal && activePortalAdapter) return activePortalAdapter;
    // no continente: hub governa física na área central
    return null; // continent+hub resolvidos no space.js
  }

  function nearPortal(controller) {
    if (busy) return null;
    if (activePortal) {
      // dentro de região portal: oferece saída perto do spawn
      if (exitGrace > 0) return null;
      const adapter = activePortalAdapter;
      if (!adapter) return null;
      const sp = adapter.spawn;
      if (sp) {
        const d = Math.hypot(controller.x - sp.x, controller.z - sp.z);
        if (d < 14) {
          const def = getRegionDef(activePortal);
          return { type: 'exit', id: activePortal, name: def?.name || activePortal, distance: d };
        }
      }
      return null;
    }
    // no continente: procura portal próximo
    let best = null;
    for (const def of defs) {
      if (def.kind !== 'portal') continue;
      const ex = def.entry?.x ?? def.center.x;
      const ez = def.entry?.z ?? def.center.z;
      const d = Math.hypot(controller.x - ex, controller.z - ez);
      if (d > (def.triggerRadius || 120)) continue;
      if (!best || d < best.distance) {
        best = { type: def.placeholder ? 'slot' : 'portal', id: def.id, name: def.name, distance: d, def };
      }
    }
    return best;
  }

  function requestEnter(id, controller) {
    const def = getRegionDef(id);
    if (!def || def.kind !== 'portal') return;
    if (activePortal || busy) return;
    void mountPortalRegion(def, controller);
  }

  function requestExit(controller) {
    if (!activePortal || busy) return;
    void exitPortalRegion(controller);
  }

  function prompt(controller) {
    const near = nearPortal(controller);
    if (near) {
      if (near.type === 'portal') return `E · Entrar em ${near.name}`;
      if (near.type === 'exit') return `E · Voltar às Terras de Ooo`;
      if (near.type === 'slot') return `${near.name} (slot reservado — em breve)`;
    }
    // prompt da região ativa (eventos internos)
    if (activePortal && activePortalAdapter?.prompt) {
      return activePortalAdapter.prompt(controller);
    }
    // hub events
    if (!activePortal && hub) {
      // casa-arvore não expõe prompt estruturado simples; retornamos null
      return null;
    }
    return null;
  }

  function interact(controller) {
    const near = nearPortal(controller);
    if (near) {
      if (near.type === 'portal') { requestEnter(near.id, controller); return `Entrando em ${near.name}...`; }
      if (near.type === 'exit') { requestExit(controller); return 'Voltando às Terras de Ooo...'; }
      if (near.type === 'slot') { return `${near.name}: slot reservado. Quando o ZIP for extraído, aponte o mount aqui.`; }
    }
    if (activePortal && activePortalAdapter?.interact) {
      return activePortalAdapter.interact(controller);
    }
    return null;
  }

  let hubAdapter = null;

  function buildHubAdapter(hubRegion) {
    if (!hubRegion) return null;
    return {
      region: hubRegion,
      anchors: hubRegion.anchors || {},
      groundAt(x, z, feet = 50) {
        // usa o groundAt do pacote (raycast nos meshes de chão)
        const fromY = Number.isFinite(feet) ? feet + 6 : 220;
        try {
          const g = hubRegion.groundAt(x, z, fromY);
          if (g != null) return g;
        } catch {}
        // fallback: terreno da colina
        try { if (hubRegion.terrainAt) { const t = hubRegion.terrainAt(x, z); if (t != null) return t; } } catch {}
        return null;
      },
      terrainHeight(x, z) {
        const g = hubRegion.terrainAt ? hubRegion.terrainAt(x, z) : null;
        if (g != null) return g;
        return hubRegion.groundAt ? hubRegion.groundAt(x, z, 200) : null;
      },
      blocked(x, y, z, r = 0.38) {
        // usa moveXZ como teste? não (mutaria). Usa raycast nas walls.
        const walls = hubRegion.walls;
        if (!walls || !walls.length) return false;
        return blockedByMeshes(x, y, z, r, 1.8, walls);
      },
      update(dt) {
        try { hubRegion.update(dt); } catch (e) { warn('hub update:', e); }
      },
      dispose() {
        try { hubRegion.dispose(); } catch (e) { warn('hub dispose:', e); }
      },
    };
  }

  // ---- update principal ----
  let beaconT = 0;
  function update(dt, ctx) {
    const { controller } = ctx;
    beaconT += dt;
    const pulse = 0.72 + Math.sin(beaconT * 2.2) * 0.28;
    lodGroup.traverse((o) => {
      if (o.name === 'beacon' && o.material) {
        if (o.material.transparent) o.material.opacity = 0.35 + pulse * 0.45;
        else o.scale.setScalar(0.96 + pulse * 0.07);
      }
    });
    syncPlayerProxy(controller);
    if (exitGrace > 0) exitGrace -= dt;

    // atualiza hub quando no continente
    if (!activePortal && hubAdapter) {
      hubAdapter.update(dt);
    }

    // atualiza região portal ativa
    if (activePortal && activePortalAdapter) {
      // o relógio anda dentro da região (antes congelava: hora/clima do
      // F10 não faziam efeito e o Doce ficava preso no estado da entrada)
      if (clockHour != null) {
        const dh = dt * 24 / 300; // dayDuration do hub: 300 s por dia
        clockHour = (clockHour + dh) % 24;
        try { hub?.weather?.advance?.(dh); } catch {}
      }
      activePortalAdapter.update(dt, ctx);
      applyRegionAtmosphere(controller);
      // Geleca subterrâneo: sem horizonte de superfície
      if (horizonRing && activePortal === 'reino_geleca') {
        horizonRing.visible = activePortalAdapter.region?.layer !== 'subterraneo';
      }
    }

    // auto-trigger: cruzar o perímetro do reino (a pé, pelo portão ou
    // voando baixo) carrega a região; o LOD/fachada é só a vista de longe.
    if (!activePortal && !busy) {
      for (const def of defs) {
        if (def.kind !== 'portal' || def.placeholder) continue;
        const cd = entryCooldown.get(def.id) || 0;
        if (cd > 0) { entryCooldown.set(def.id, cd - dt); continue; }
        const ex = def.entry?.x ?? def.center.x;
        const ez = def.entry?.z ?? def.center.z;
        const dGate = Math.hypot(controller.x - ex, controller.z - ez);
        const dCenter = Math.hypot(controller.x - def.center.x, controller.z - def.center.z);
        const crossed = dGate < 22 || (dCenter < (def.enterRadius || 160) && controller.y < 230);
        if (crossed) {
          entryCooldown.set(def.id, 6); // evita reentrar imediatamente
          requestEnter(def.id, controller);
          break;
        }
      }
    }

    // auto-saída: voar/andar para fora do mapa da região volta ao continente
    if (activePortal && !busy && exitGrace <= 0) {
      const def = getRegionDef(activePortal);
      const r = def?.exitRadius || 520;
      if (Math.hypot(controller.x, controller.z) > r) requestExit(controller);
    }

    // cooldown de saída (quando volta ao continente)
    if (!activePortal) {
      for (const [k,v] of entryCooldown) { if (v > 0) entryCooldown.set(k, v - dt); }
    }
  }

  // ---- teleport de teste ----
  async function teleportTo(name, controller) {
    const key = String(name || '').toLowerCase().trim();
    const aliases = {
      hub: 'casa_arvore', casa: 'casa_arvore', casa_arvore: 'casa_arvore', arvore: 'casa_arvore',
      doce: 'reino_doce', reino_doce: 'reino_doce', candy: 'reino_doce',
      gelo: 'reino_gelado', reino_gelado: 'reino_gelado', ice: 'reino_gelado', gelado: 'reino_gelado',
      geleca: 'reino_geleca', reino_geleca: 'reino_geleca', slime: 'reino_geleca', deserto: 'reino_geleca',
      marceline: 'marceline', caverna: 'marceline', ninho: 'marceline',
      fogo: 'reino_fogo', reino_fogo: 'reino_fogo', fire: 'reino_fogo',
      continente: 'continente', ooo: 'continente',
    };
    const resolved = aliases[key] || key;
    log(`tpRegiao("${name}") -> "${resolved}"`);

    if (resolved === 'continente' || resolved === 'casa_arvore' || resolved === 'hub') {
      // sair de portal se estiver em um
      if (activePortal) {
        await exitPortalRegion(controller);
      }
      // teleporta para o hub
      if (resolved === 'casa_arvore' || resolved === 'hub' || key === 'hub' || key === 'casa_arvore' || key === 'arvore' || key === 'casa') {
        const spawn = (hubAdapter?.anchors?.ancora_spawn?.position) || new T.Vector3(34, 3, 2);
        controller.x = spawn.x; controller.y = (spawn.y ?? 2) + 1; controller.z = spawn.z;
        controller.vx = controller.vy = controller.vz = 0; controller.yaw = Math.PI * 0.5;
        syncPlayerProxy(controller);
        log(`Teleportado para Casa na Árvore @ (${controller.x.toFixed(1)}, ${controller.y.toFixed(1)}, ${controller.z.toFixed(1)})`);
        return { ok: true, region: 'casa_arvore' };
      }
      // continente genérico
      controller.x = 0; controller.y = 5; controller.z = 120;
      controller.vx = controller.vy = controller.vz = 0;
      syncPlayerProxy(controller);
      return { ok: true, region: 'continente' };
    }

    const def = getRegionDef(resolved);
    if (!def) {
      warn(`tpRegiao: região desconhecida "${name}". Use: casa_arvore, reino_doce, reino_gelado, reino_geleca, marceline, reino_fogo, continente`);
      return { ok: false, error: 'unknown' };
    }

    // se já está na região, só reposiciona
    if (activePortal === def.id && activePortalAdapter) {
      placeControllerAtEntry(activePortalAdapter, controller, def);
      return { ok: true, region: def.id, alreadyMounted: true };
    }

    // se está em outra região portal, sai primeiro
    if (activePortal) {
      await exitPortalRegion(controller);
    }

    // para portais: move o controller para perto da entrada no continente e monta
    if (def.kind === 'portal') {
      // posiciona no ponto de entrada do continente e dispara a montagem
      const ex = def.entry?.x ?? def.center.x;
      const ez = def.entry?.z ?? def.center.z;
      controller.x = ex; controller.z = ez;
      controller.y = continentTerrainHeight(ex, ez) + 2;
      controller.vx = controller.vy = controller.vz = 0;
      syncPlayerProxy(controller);
      const adapter = await mountPortalRegion(def, controller);
      const files = adapter?.files || [];
      const anchors = adapter?.anchors || {};
      log(`tpRegiao: ${def.id} montada.`, { files, coords: { x: controller.x, y: controller.y, z: controller.z }, anchors: Object.keys(anchors).slice(0,12) });
      if (!files.length) warn(`tpRegiao: ${def.id} sem lista de arquivos.`);
      return { ok: true, region: def.id, files, coords: { x: controller.x, y: controller.y, z: controller.z } };
    }

    return { ok: false, error: 'unhandled' };
  }

  function dispose() {
    disposeHorizonRing();
    try { if (activePortalAdapter) activePortalAdapter.dispose?.(); } catch {}
    activePortalAdapter = null;
    activePortal = null;
    try { restoreLights(); } catch {}
    try { hideContinentAndHub(false); } catch {}

    try { hubAdapter?.dispose?.(); } catch {}
    hubAdapter = null;
    hub = null;
    hubObjects.length = 0;

    for (const [, lod] of lods) {
      try { if (lod?.dispose) lod.dispose(); } catch {}
      if (lod?.obj) {
        lodGroup.remove(lod.obj);
        if (!lod?.dispose) disposeObject3D(lod.obj);
      }
    }
    lods.clear();

    if (fade && fade.parentNode) fade.parentNode.removeChild(fade);
    try { scene.remove(lodGroup); } catch {}
    try { scene.remove(markerGroup); } catch {}
    disposeObject3D(markerGroup);
  }

  // ---- inicialização assíncrona ----
  const ready = (async () => {
    log('Inicializando RegionManager...');
    // monta hub (Casa na Árvore) — sempre montada no centro
    await mountHub();
    hubAdapter = buildHubAdapter(hub);

    // posiciona o spawn do hub se o controller estiver na posição padrão
    // (o runtime já posicionou pelo OOO_SPACE.spawn; não sobrescrevemos aqui)

    // marcadores de portal no continente
    for (const def of defs) {
      if (def.kind !== 'portal') continue;
      const marker = makePortalMarker(def);
      const ex = def.entry?.x ?? def.center.x;
      const ez = def.entry?.z ?? def.center.z;
      const ey = continentTerrainHeight(ex, ez);
      marker.position.set(ex, ey, ez);
    }

    // carrega LODs em background (não bloqueia o jogo)
    for (const def of defs) {
      if (def.kind !== 'portal') continue;
      if (def.lodGlb) {
        void loadLod(def).catch((e) => warn('LOD background:', def.id, e));
      } else if (def.hasFacade && def.id === 'reino_doce') {
        try {
          const y = continentTerrainHeight(def.center.x, def.center.z);
          const facade = createReinoDoceFacade({ x: def.center.x, y, z: def.center.z });
          facade.group.name = `lod-facade-${def.id}`;
          lodGroup.add(facade.group);
          // fosso de chocolate ao redor do Reino Doce (chocolate é daqui,
          // não das Terras Gramadas)
          const moat = new T.Mesh(
            new T.RingGeometry(326, 358, 48).rotateX(-Math.PI / 2),
            new T.MeshLambertMaterial({ color: 0x6a3d2c }));
          moat.name = 'fosso-de-chocolate';
          moat.position.set(def.center.x, y + 0.45, def.center.z);
          lodGroup.add(moat);
          lods.set(def.id, { obj: facade.group, url: null, defId: def.id, facade: true, dispose: () => facade.dispose() });
          log(`Fachada leve criada: ${def.id} @ (${def.center.x}, ${y.toFixed(1)}, ${def.center.z})`);
        } catch (e) {
          warn('Falha fachada doce:', e);
        }
      } else if (def.hasSilhouette || def.placeholder) {
        const s = makeSimpleSilhouette(def);
        lodGroup.add(s);
        lods.set(def.id, { obj: s, url: null, defId: def.id, silhouette: true });
        log(`Silhueta leve criada: ${def.id} @ (${def.center.x}, ${def.center.z})`);
      }
    }

    // props de reconhecimento ao redor de cada reino (antes da transição)
    for (const def of defs) {
      if (def.kind !== 'portal' || def.hasSilhouette || def.placeholder) continue;
      const ring = makeSimpleSilhouette({ ...def, id: def.id });
      // só os detalhes (beacons/props), sem duplicar a massa principal:
      ring.children = ring.children.filter(c => c.name === 'beacon' || c.geometry?.type === 'CylinderGeometry');
      if (ring.children.length) { lodGroup.add(ring); }
    }
    log('RegionManager pronto. Regiões: ' + defs.map(d => `${d.id}${d.kind==='hub'?'(hub)':d.placeholder?'(slot)':''}`).join(', '));
  })().catch((e) => warn('RegionManager init error:', e));

  return {
    ready,
    get hub() { return hub; },
    get hubAdapter() { return hubAdapter; },
    get activePortal() { return activePortal; },
    get activePortalDef() { return activePortal ? getRegionDef(activePortal) : null; },
    get activePortalAdapter() { return activePortalAdapter; },
    defs,
    setContinentGroup,
    getActivePhysicsAdapter,
    nearPortal,
    requestEnter,
    requestExit,
    prompt,
    interact,
    update,
    teleportTo,
    // --- painel mestre (F10) ---
    teleportPoints() {
      const pts = defs.map(d => ({ id: d.id, label: d.name }));
      pts.push(
        { id: 'continente', label: 'Continente (centro)' },
        { id: 'ponto:planicie_sul', label: 'Planície Sul (cauda)' },
        { id: 'ponto:asa_leste', label: 'Asa Leste' },
        { id: 'ponto:asa_oeste', label: 'Asa Oeste' },
        { id: 'ponto:costa_norte', label: 'Costa Norte' },
        { id: 'ponto:mirante_hub', label: 'Mirante do Hub (alto)' },
      );
      return pts;
    },
    async teleportPoint(id, controller) {
      const spots = {
        planicie_sul: [0, 1150], asa_leste: [1050, 40], asa_oeste: [-1050, 40],
        costa_norte: [0, -1050], mirante_hub: [0, 520],
      };
      const key = String(id).replace('ponto:', '');
      if (!spots[key]) return teleportTo(id, controller);
      if (activePortal) await exitPortalRegion(controller);
      const [x, z] = spots[key];
      controller.x = x; controller.z = z;
      controller.y = key === 'mirante_hub' ? 190 : continentTerrainHeight(x, z) + 3;
      controller.vx = controller.vy = controller.vz = 0;
      syncPlayerProxy(controller);
      return { ok: true, region: key };
    },
    randomEvents() {
      return {
        hub: ['revoada','estrela_cadente','peixe_dourado','festa_geleia','enxame_vagalumes','chuva_de_petalas','vagalume_dourado','tempestade_subita','neblina_misteriosa','chuva_torrencial','cometa_verde','banda_dos_sapos','ventania_repentina','eclipse','chuva_meteoros','migracao_aves','chuva_de_sapos','cardume_pulando','travessia_de_veados','coro_noturno','raposa_curiosa'],
        continente: ['revoada','chuva_de_petalas','estrela_cadente','ventania','vagalumes','travessia'],
        regiao: activePortalAdapter?.randomEvents?.() || [],
      };
    },
    triggerRandomEvent(scope, id) {
      if (scope === 'continente') return window.__oooContinent?.triggerEvent(id) || null;
      if (scope === 'regiao') return activePortalAdapter?.triggerEvent?.(id) || null;
      const life = hub?.life || hubAdapter?.region?.life;
      if (life?.triggerRandom) { life.triggerRandom(id); return { id }; }
      return null;
    },
    weatherStates() {
      // dentro de região com clima próprio (Reino de Fogo), os estados dela
      return activePortalAdapter?.weatherStates?.()
        || ['ensolarado','calor','brisa','ventania','nublado','neblina','garoa','chuva','tempestade'];
    },
    setWeather(stateId) {
      if (activePortalAdapter?.setWeather) return activePortalAdapter.setWeather(stateId);
      const w = hub?.weather || hubAdapter?.region?.weather;
      if (w?.setState) { w.setState(stateId); sharedWeather = stateId; return true; }
      return false;
    },
    setHour(hour) {
      clockHour = ((hour % 24) + 24) % 24;
      activePortalAdapter?.setHour?.(clockHour);
      const w = hub?.weather || hubAdapter?.region?.weather;
      if (w?.setHour) { w.setHour(hour); return true; }
      return false;
    },
    get clockHour() { return clockHour ?? hub?.weather?.hour ?? null; },
    dispose,
    // compat
    getRegionDef,
  };
}

  // ---- Reino Doce (GLB + fachada) ----
  async function mountCandyKingdom(def, controller, { scene, loader, log }) {
    // Importa dados do reino (já copiados para world/reino-doce/)
    const data = await import('./reino-doce/reinoDoceData.js');
    const { REINO_DOCE_SITE, REINO_DOCE_META, REINO_DOCE_GATE, REINO_DOCE_FLOOR, REINO_DOCE_SOLIDS } = data;
    const S = REINO_DOCE_SITE.escala;
    // Origem local da região (centrada em 0,0 no espaço da região portal)
    const OX = 0;
    const OZ = 0;
    const OY = 0;

    const url = assetUrl(def.glb);
    const gltf = await loader.loadAsync(url);

    const root = new T.Group();
    root.name = 'reino-doce-root';
    root.position.set(OX, OY, OZ);
    root.scale.setScalar(S);

    const model = gltf.scene;
    model.name = 'reino-doce-modelo';

    // materiais
    const matDoce = new T.MeshLambertMaterial({ vertexColors: true });
    const matVidro = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false });
    const matBrilho = new T.MeshBasicMaterial({ vertexColors: true });

    const stats = { colisao_chao: 0, colisao_parede: 0, decoracao_visual: 0, decoracao_visual_vidro: 0 };
    function nomeDoGrupo(o) {
      let n = o;
      while (n) {
        if (n.name === 'colisao_chao') return 'colisao_chao';
        if (n.name === 'colisao_parede') return 'colisao_parede';
        if (n.name === 'decoracao_visual') return 'decoracao_visual';
        if (n.name === 'decoracao_visual_vidro') return 'decoracao_visual_vidro';
        n = n.parent;
      }
      return null;
    }

    model.traverse((o) => {
      if (!o.isMesh) return;
      const grupo = nomeDoGrupo(o);
      if (!grupo) return;
      stats[grupo] = (stats[grupo] || 0) + 1;
      o.castShadow = false;
      o.receiveShadow = false;
      o.frustumCulled = true;
      if (grupo === 'colisao_parede') {
        o.visible = false;
        return;
      }
      // colisao_chao é também o terreno visual do reino (vertex colors
      // verdes/rosa, ±440 m): escondê-lo deixava casas e jogador
      // flutuando sobre o fundo. Só a parede de colisão é invisível.
      if (grupo === 'colisao_chao') o.material = matDoce;
      o.material = grupo === 'decoracao_visual_vidro' ? matVidro : matDoce;
      o.updateMatrix();
      o.updateMatrixWorld(true);
      o.matrixAutoUpdate = false;
      o.matrixWorldAutoUpdate = false;
    });
    // emissivos (lampadas/janelas/orbes)
    model.traverse((o) => {
      if (!o.isMesh) return;
      if (/lampadas_emissivas|janelas_castelo|orbes_ficha/.test(o.name)) {
        o.material = matBrilho;
        o.visible = true;
      }
    });

    root.add(model);
    root.updateMatrixWorld(true);
    scene.add(root);

    // sólidos de parede (caixas em coords de mundo local do reino)
    // REINO_DOCE_SOLIDS: [x,z,w,d,bottom,top] em unidades do modelo
    const solidBoxes = (REINO_DOCE_SOLIDS || []).map(([x, z, w, d, b, t]) => ({
      x: OX + x * S,
      z: OZ + z * S,
      w: w * S,
      d: d * S,
      bottom: OY + b * S - 0.2,
      top: OY + t * S,
    }));

    // índice espacial simples por grid
    const cell = 24;
    const bins = new Map();
    const key = (x,z) => ((Math.floor(x/cell)) & 0xffff) * 65536 + ((Math.floor(z/cell)) & 0xffff);
    for (const b of solidBoxes) {
      const x0 = Math.floor((b.x - b.w/2) / cell), x1 = Math.floor((b.x + b.w/2) / cell);
      const z0 = Math.floor((b.z - b.d/2) / cell), z1 = Math.floor((b.z + b.d/2) / cell);
      for (let ix=x0; ix<=x1; ix++) for (let iz=z0; iz<=z1; iz++) {
        const k = ix+','+iz;
        if (!bins.has(k)) bins.set(k, []);
        bins.get(k).push(b);
      }
    }
    const qBins = (x,z) => bins.get(Math.floor(x/cell)+','+Math.floor(z/cell)) || [];

    function insideBox(b, x, z, r) {
      return Math.abs(x - b.x) <= b.w/2 + r && Math.abs(z - b.z) <= b.d/2 + r;
    }

    // amostra bilinear do floor
    const floorHalf = 448;
    const floorGrid = 127; // 128 amostras -> 127 intervalos
    function floorSample(x, z) {
      // x,z em coords mundo; converte para local do modelo
      const mx = (x - OX) / S;
      const mz = (z - OZ) / S;
      const u = ((mx + floorHalf) / (floorHalf * 2)) * floorGrid;
      const v = ((mz + floorHalf) / (floorHalf * 2)) * floorGrid;
      const i = Math.max(0, Math.min(floorGrid - 1, Math.floor(u)));
      const j = Math.max(0, Math.min(floorGrid - 1, Math.floor(v)));
      const fx = Math.max(0, Math.min(1, u - i));
      const fz = Math.max(0, Math.min(1, v - j));
      const a = j * 128 + i;
      const h00 = REINO_DOCE_FLOOR[a];
      const h10 = REINO_DOCE_FLOOR[a + 1];
      const h01 = REINO_DOCE_FLOOR[a + 128];
      const h11 = REINO_DOCE_FLOOR[a + 129];
      const h = (h00 * (1 - fx) + h10 * fx) * (1 - fz) + (h01 * (1 - fx) + h11 * fx) * fz;
      return h * S + OY;
    }

    // âncora de spawn: portão (entrada sul)
    const gateWorldX = OX + REINO_DOCE_GATE.x * S;
    const gateWorldZ = OZ + REINO_DOCE_GATE.z * S;
    // Spawn DENTRO do portão (norte dele, rumo ao castelo): +14 ao sul
    // caía fora da malha do terreno (z local 442 > 440) e de frente
    // para o muro, flutuando sobre o fundo.
    const spawnZ = gateWorldZ - 16;
    const spawnPos = new T.Vector3(gateWorldX, floorSample(gateWorldX, spawnZ) + 0.5, spawnZ);

    const anchors = {
      ancora_spawn: { position: spawnPos.clone() },
      ancora_entrada_reino_doce: { position: spawnPos.clone() },
      ancora_portao_reino_doce: { position: new T.Vector3(gateWorldX, floorSample(gateWorldX, gateWorldZ) + 0.5, gateWorldZ) },
    };

    // criar fachada/LOD local? não (já mostramos no continente)
    log(`Reino Doce montado: ${Object.values(stats).join('/')} meshes por grupo, ${solidBoxes.length} sólidos`);

    return {
      def, sea: -999, extent: 500, ceiling: 240, minY: -80,
      usesSharedAtmosphere: true, // sem weather próprio: driver do manager
      region: { root, model },
      anchors,
      files: [def.glb],
      spawn: spawnPos,
      groundAt(x, z, feet = 100) {
        // amostra o piso do reino (conformado)
        const hFloor = floorSample(x, z);
        // também considera topo de sólidos (para subir em muros/plataformas se necessário)
        let h = hFloor;
        for (const b of qBins(x, z)) {
          if (b.top > h && b.top <= feet + 1.2 && insideBox(b, x, z, 0.15)) h = b.top;
        }
        return h;
      },
      terrainHeight(x, z) {
        return floorSample(x, z);
      },
      blocked(x, y, z, r = 0.38, height = 1.8) {
        for (const b of qBins(x, z)) {
          if (y < b.top - 0.05 && y + height > b.bottom + 0.05 && insideBox(b, x, z, r)) return true;
        }
        return false;
      },
      update(_dt, _ctx) {
        // reino doce estático por enquanto (sem rotina própria)
      },
      interact(_controller) { return null; },
      prompt(_controller) { return null; },
      dispose() {
        try { scene.remove(root); } catch {}
        root.traverse((o) => { if (o.isMesh) o.geometry?.dispose?.(); });
        matDoce.dispose(); matVidro.dispose(); matBrilho.dispose();
      },
    };
  }
