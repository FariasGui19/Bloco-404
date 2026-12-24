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

import { mountRegion as mountReinoDocePacote } from '../../../assets/regioes/reino-doce/reino-doce-pacote/modulos/sceneLoaderAndMount.js';
import reinoDoceConfig from '../../../assets/regioes/reino-doce/reino-doce-pacote/modulos/regionConfig.reinoDoce.js';
import { regionConfig as ninhoDoEcoConfig } from '../../../assets/regioes/marceline/ninho-do-eco-pacote/modulos/regionConfig.ninhoDoEco.js';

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
    enterRadius: 270, exitRadius: 700,
    glb: 'assets/regioes/reino-doce/reino-doce-pacote/reino_doce.glb',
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
  // reportFn é a voz das regiões para o jogador (eventos, falas, avisos).
  // Antes ele só escrevia no console: evento disparava e ninguém via nada
  // na tela — parecia que "evento/NPC não acontece". Agora vai para o
  // aviso do HUD (.dimension-notice), além do log e de um contador de QA.
  const reportLog = [];
  let noticeTimer = null;
  let reportFn = (msg) => {
    if (!msg) return;
    const text = String(msg);
    log(text);
    reportLog.push(text);
    if (reportLog.length > 200) reportLog.shift();
    try {
      const notice = document.querySelector('.dimension-notice');
      if (notice) {
        notice.textContent = text;
        if (noticeTimer) clearTimeout(noticeTimer);
        noticeTimer = setTimeout(() => { if (notice.textContent === text) notice.textContent = ''; }, 7000);
      }
    } catch {}
  };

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
    reino_doce:   { inner: 440, r: 1020, y: -3, dome: true, ground: ['#8fd16a', '#74bd57', '#5da34e'], hill: '#69a854', prop: '#f28ab8', sea: '#4f9ec4' },
    reino_gelado: { inner: 175, r: 820,  y: -4, ground: ['#e6f2f8', '#d4e8f2', '#b9d2e4'], hill: '#c3dcee', prop: '#3f6a5e', sea: '#7fb6d4' },
    reino_geleca: { inner: 475, r: 1180, y: -3, dome: true, ground: ['#e0c48e', '#d3b47c', '#bd9c66'], hill: '#c8a870', prop: '#8a9a4a', sea: '#5fa8c8' },
    marceline:    { inner: 390, r: 1020, y: -6, dome: true, ground: ['#554c66', '#49415c', '#3c3650'], hill: '#443c58', prop: '#2e5a4a', sea: '#3a5a78' },
    reino_fogo:   { inner: 455, r: 1040, y: -3, ground: ['#6a4a34', '#5c3e2c', '#4c3428'], hill: '#54382a', prop: '#2e201c', sea: '#7a4a3a' },
  };
  function makeHorizonRing(def) {
    const cfg = HORIZON[def.id] || HORIZON.reino_doce;
    const g = new T.Group();
    g.name = `horizon-${def.id}`;
    const mats = [];
    // Materiais do horizonte NÃO usam o fog da cena: o fog exponencial dos
    // pacotes (Marceline/Gelado) apagava o anel inteiro e o reino voltava a
    // parecer uma ilha no void. A perspectiva aérea é feita à mão em
    // updateHorizonTint(), misturando a cor base com a cor do fog vigente.
    const reg = (mat, k) => { mat.fog = false; mats.push({ mat, base: mat.color.clone(), k }); return mat; };
    const lam = (color, k, extra = {}) => reg(new T.MeshLambertMaterial({ color, ...extra }), k);

    // mar/oceano ao longe (o continente é cercado de água)
    const sea = new T.Mesh(new T.CircleGeometry(2400, 48).rotateX(-Math.PI / 2), lam(cfg.sea, 0.62));
    sea.position.y = cfg.y - 7;
    g.add(sea);

    // terreno em anel com relevo e cor por vértice: nasce encostado na
    // borda do reino (inner) e sobe em colinas até o horizonte, em vez do
    // disco chapado com cones soltos de antes.
    const SEG = 72;
    const rings = [
      { r: cfg.inner * 0.9, h: 0, c: 0 }, { r: cfg.inner + 70, h: 5, c: 0 },
      { r: cfg.inner + (cfg.r - cfg.inner) * 0.38, h: 16, c: 1 },
      { r: cfg.inner + (cfg.r - cfg.inner) * 0.68, h: 38, c: 1 },
      { r: cfg.r * 0.94, h: 64, c: 2 }, { r: cfg.r * 1.12, h: 18, c: 2 },
    ];
    const cols = cfg.ground.map((c) => new T.Color(c));
    const pos = [], col = [], idx = [];
    rings.forEach((ring, ri) => {
      for (let i = 0; i <= SEG; i++) {
        const a = (i / SEG) * Math.PI * 2;
        const n = hashRing(ri * 131 + (i % SEG) * 7) + hashRing((i % SEG) * 3 + ri) * 0.6;
        const rr = ring.r * (1 + (n - 0.8) * 0.05);
        pos.push(Math.cos(a) * rr, cfg.y + ring.h * (0.55 + n * 0.7) - (ri === 0 ? 2 : 0), Math.sin(a) * rr);
        const c = cols[ring.c].clone().offsetHSL(0, 0, (n - 0.8) * 0.035);
        col.push(c.r, c.g, c.b);
      }
    });
    for (let ri = 0; ri < rings.length - 1; ri++) for (let i = 0; i < SEG; i++) {
      const a = ri * (SEG + 1) + i, b = a + SEG + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const ringGeo = new T.BufferGeometry();
    ringGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    ringGeo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    ringGeo.setIndex(idx);
    ringGeo.computeVertexNormals();
    const ringMesh = new T.Mesh(ringGeo, reg(new T.MeshLambertMaterial({ vertexColors: true }), 0.22));
    g.add(ringMesh);

    // cordilheira de fundo
    const hillMat = lam(cfg.hill, 0.34);
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2 + hashRing(i) * 0.14;
      const r = cfg.r * (0.86 + hashRing(i + 50) * 0.2);
      const h = 42 + hashRing(i + 90) * 72;
      const hill = cfg.dome
        ? new T.Mesh(new T.SphereGeometry(h * 1.5, 10, 7), hillMat)
        : new T.Mesh(new T.ConeGeometry(h * 1.35, h, 7), hillMat);
      if (cfg.dome) hill.scale.y = 0.55;
      hill.position.set(Math.cos(a) * r, cfg.y + (cfg.dome ? 0 : h / 2 - 6), Math.sin(a) * r);
      hill.rotation.y = hashRing(i + 7) * Math.PI;
      g.add(hill);
    }

    // vegetação/props espalhados no anel (instanciado, 1 draw call):
    // pinheiros no gelo, árvores doces no Doce, espinhos no Fogo etc.
    const propGeo = new T.ConeGeometry(3.2, 11, 6);
    propGeo.translate(0, 5.5, 0);
    const props = new T.InstancedMesh(propGeo, lam(cfg.prop, 0.3), 280);
    const dummy = new T.Object3D();
    for (let i = 0; i < 280; i++) {
      const a = hashRing(i * 3 + 11) * Math.PI * 2;
      const rr = cfg.inner + 26 + Math.pow(hashRing(i * 5 + 23), 1.4) * (cfg.r * 0.78 - cfg.inner);
      const lift = 4 + Math.max(0, (rr - cfg.inner) / (cfg.r - cfg.inner)) * 34;
      dummy.position.set(Math.cos(a) * rr, cfg.y + lift * hashRing(i + 31), Math.sin(a) * rr);
      const s = 0.8 + hashRing(i + 41) * 1.9;
      dummy.scale.set(s, s * (0.9 + hashRing(i + 53) * 0.7), s);
      dummy.rotation.y = hashRing(i + 61) * Math.PI * 2;
      dummy.updateMatrix();
      props.setMatrixAt(i, dummy.matrix);
    }
    props.instanceMatrix.needsUpdate = true;
    g.add(props);

    // silhuetas dos outros reinos nas direções reais (a partir do centro
    // desta região no continente) + Casa na Árvore, maiores e assentadas
    // na cordilheira — dá para reconhecer para onde fica cada reino.
    for (const other of defs) {
      if (other.id === def.id) continue;
      const dx = (other.center?.x ?? 0) - def.center.x;
      const dz = (other.center?.z ?? 0) - def.center.z;
      const d = Math.hypot(dx, dz) || 1;
      const px = (dx / d) * cfg.r * 0.8, pz = (dz / d) * cfg.r * 0.8;
      if (other.kind === 'hub') {
        const tree = new T.Group();
        const trunk = new T.Mesh(new T.CylinderGeometry(9, 17, 96, 7), lam('#6a4a30', 0.5));
        trunk.position.y = 48; tree.add(trunk);
        const canopyMat = lam('#4a8a3a', 0.5);
        for (const [ox, oy, oz, s] of [[0, 126, 0, 46], [-32, 102, 10, 32], [34, 106, -8, 34], [0, 92, 30, 28]]) {
          const c = new T.Mesh(new T.SphereGeometry(s, 9, 7), canopyMat);
          c.position.set(ox, oy, oz); tree.add(c);
        }
        tree.position.set(px, cfg.y + 18, pz);
        g.add(tree);
      } else {
        const sil = makeSimpleSilhouette({ ...other, center: { x: 0, z: 0 } });
        sil.traverse((o) => {
          if (o.isMesh && o.material) {
            o.material = o.material.clone();
            reg(o.material, o.name === 'beacon' ? 0.14 : 0.38);
          }
        });
        sil.position.set(px, cfg.y + 14, pz);
        sil.scale.setScalar(1.05);
        sil.rotation.y = Math.atan2(-px, -pz);
        g.add(sil);
      }
    }
    g.userData.mats = mats;
    g.userData.r = cfg.r;
    return g;
  }
  function hashRing(i) { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); }
  const _horizonFog = new T.Color();
  function updateHorizonTint() {
    if (!horizonRing?.visible) return;
    const fog = scene.fog;
    const bg = scene.background?.isColor ? scene.background : null;
    if (!fog && !bg) return;
    _horizonFog.copy(fog?.color || bg);
    const d = (horizonRing.userData.r || 800) * 0.85;
    let strength = 0.35;
    if (fog?.isFogExp2) strength = clamp(1 - Math.exp(-Math.pow(d * fog.density, 2)), 0, 0.92);
    else if (fog) strength = clamp((d - fog.near) / Math.max(1, fog.far - fog.near), 0, 0.92);
    for (const { mat, base, k } of horizonRing.userData.mats || []) {
      mat.color.copy(base).lerp(_horizonFog, k * (0.4 + 0.6 * strength));
    }
    // beacons das silhuetas pulsando (aurora do Gelado, lava do Fogo...)
    const pulse = 0.72 + Math.sin(beaconT * 2.2) * 0.28;
    horizonRing.traverse((o) => {
      if (o.name === 'beacon' && o.material?.transparent) o.material.opacity = 0.35 + pulse * 0.45;
    });
  }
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
      else if (def.id === 'reino_doce') adapter = await mountCandyKingdom(def, controller, { scene, lights, log, reportFn, playerRef: makeRegionPlayerRef(controller), getHour: () => clockHour ?? hub?.weather?.hour ?? 12 });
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
      try { adapter?.setHour?.(clockHour); } catch (e) { warn('setHour inicial:', e); }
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
    const stats = { events: [], messages: 0 };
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
        onMessage: (texto) => { stats.messages++; reportFn(texto); },
        onRandomEvent: (id) => { stats.events.push(id); log('Marceline evento aleatório:', id); },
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
      stats,
      // painel mestre (F10): eventos/clima/hora do próprio pacote
      randomEvents() { return Object.keys(ninhoDoEcoConfig.director?.events || {}); },
      triggerEvent(id) {
        const r = region.director?.trigger(id || undefined);
        return r ? { id: r } : null;
      },
      weatherStates() { return ninhoDoEcoConfig.weather?.order || Object.keys(ninhoDoEcoConfig.weather?.states || {}); },
      setWeather(id) { if (!this.weatherStates().includes(id)) return false; region.weather?.setState(id); return true; },
      setHour(h) { region.weather?.setHour(h); return true; },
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
    const stats = { events: [], messages: 0 };
    try {
      region = await mountValeAurora({
        scene,
        glbUrl: url,
        config: valeAuroraConfig,
        playerRef,
        onMessage: (texto) => { stats.messages++; reportFn(texto); },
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
        const h = region.walkHeight(x, z, fromY);
        return Number.isFinite(h) ? h : 0;
      },
      terrainHeight(x, z) {
        const h = region.groundY(x, z);
        return Number.isFinite(h) ? h : 0;
      },
      blocked(x, y, z, r = 0.38) {
        // collide muta pos; testa em cópia. Fora dos limites do vale
        // (±140) o clamp do pacote marcava tudo como parede e o jogador
        // ficava preso voando na borda: lá fora quem manda é a auto-saída.
        if (Math.abs(x) > 141 || Math.abs(z) > 141) return false;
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
        try {
          const near = region.life?.nearest?.(playerProxy);
          if (near) return `E · ${near.label || 'Interagir'}`;
        } catch (e) { warn('gelado prompt:', e); }
        return null;
      },
      stats,
      randomEvents() { return region.life?.eventNames || []; },
      triggerEvent(id) {
        if (!id) return null;
        region.life?.trigger(id, playerProxy);
        stats.events.push(id);
        return { id };
      },
      weatherStates() { return Object.keys(valeAuroraConfig.clima?.estados || {}); },
      setWeather(id) { if (!this.weatherStates().includes(id)) return false; region.weather?.setWeather(id); return true; },
      setHour(h) { region.weather?.setTime(h); return true; },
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

    const stats = { events: [], messages: 0 };
    // conecta eventos do bus ao sistema de report/log
    try {
      region.bus?.on?.('evento', (d) => { stats.events.push(d?.id); log('[Geleca] evento:', d?.id); reportFn(`✦ Evento: ${d?.id || 'desconhecido'}`); });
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
      stats,
      randomEvents() {
        try { return (region.events?.list?.(region.layer) || []).map((e) => e.id); } catch { return []; }
      },
      triggerEvent(id) {
        if (!id) return null;
        const msg = region.events?.trigger(id);
        return msg !== '' && msg != null ? { id, label: msg } : { id };
      },
      weatherStates() { try { return region.weather?.names?.(region.layer) || []; } catch { return []; } },
      setWeather(id) {
        const names = this.weatherStates();
        const i = names.indexOf(id);
        if (i < 0) return false;
        region.weather?.setClimate(region.layer, i);
        return true;
      },
      setHour(h) {
        // weather do Geleca guarda o relógio em state.time (dayLength 300 s)
        const st = region.weather?.state;
        if (!st) return false;
        st.time = (((h % 24) + 24) % 24) / 24 * (reinoGelecaConfig.weather?.dayLength || 300);
        st.hour = ((h % 24) + 24) % 24;
        return true;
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
      // Um erro dentro do pacote de uma região NÃO pode derrubar o loop
      // do jogo inteiro (era o sintoma de "crash em alguns pontos" do
      // Gelado: exceção no update = tela congelada). Isola, loga uma vez
      // com a pilha e segue; posição não-finita respawna na entrada.
      try {
        activePortalAdapter.update(dt, ctx);
      } catch (e) {
        if (!activePortalAdapter._updateErrLogged) {
          activePortalAdapter._updateErrLogged = true;
          console.error(`[RegionManager] erro no update de ${activePortal} (isolado, jogo segue):`, e);
          reportFn(`Algo tropeçou em ${getRegionDef(activePortal)?.name || activePortal}, mas o mundo segue de pé.`);
        }
      }
      if (![controller.x, controller.y, controller.z].every(Number.isFinite)) {
        console.error('[RegionManager] posição não-finita em', activePortal, controller.x, controller.y, controller.z);
        placeControllerAtEntry(activePortalAdapter, controller, getRegionDef(activePortal));
      }
      applyRegionAtmosphere(controller);
      // sem horizonte de superfície no subterrâneo/interior fechado
      if (horizonRing) {
        horizonRing.visible = !(activePortalAdapter.region?.layer === 'subterraneo' || activePortalAdapter.insideInterior?.());
        updateHorizonTint();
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
    if (activePortal && !busy && exitGrace <= 0 && !activePortalAdapter?.insideInterior?.()) {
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
    get reportLog() { return reportLog; },
    get horizonRing() { return horizonRing; },
    dispose,
    // compat
    getRegionDef,
  };
}

  // ---- Reino Doce (pacote completo do Guilherme) ----
  // Antes isto montava SÓ o GLB (assets/models/reino_doce.glb, escala 0,72)
  // com update vazio: zero habitantes, zero fauna, zero eventos — os
  // "habitantes todos bugados" eram, na verdade, inexistentes. O pacote em
  // assets/regioes/reino-doce traz crowd (64 habitantes com rotina), fauna,
  // eventos de laboratório/mundo/social/lei, clima próprio, interiores,
  // gigantes, transporte e lore; agora ele é montado de verdade, na escala
  // nativa (1), sem editar nenhum arquivo do pacote. O portão do pacote
  // fica desligado porque quem manda na entrada/saída é o RegionManager.
  async function mountCandyKingdom(def, controller, { scene, lights, log, reportFn, playerRef, getHour }) {
    const stats = { events: [], messages: 0 };
    // o weather do pacote espera fog linear (near/far)
    if (!scene.fog || scene.fog.isFogExp2) scene.fog = new T.Fog(0x9bd3dc, 250, 1800);
    const config = {
      ...reinoDoceConfig,
      systems: { ...reinoDoceConfig.systems, gate: false },
      weather: { ...reinoDoceConfig.weather, startHour: getHour() },
    };
    const region = await mountReinoDocePacote({
      scene,
      glbUrl: assetUrl(def.glb),
      config,
      playerRef,
      lights,
    });
    // avisos do pacote (eventos, alarmes) chegam ao jogador pelo HUD
    region.bus?.on('announce', (e) => { if (e?.text) { stats.messages++; reportFn(`✦ ${e.text}`); } });
    region.bus?.on('lab_event', (e) => { stats.events.push(`lab_${e?.lab}:${e?.kind}`); log('[Doce] evento de laboratório:', e?.lab, e?.kind); });
    region.bus?.on('world_event', (e) => { stats.events.push(`mundo:${e?.kind}`); log('[Doce] evento do mundo:', e?.kind); });
    region.bus?.on('alarm', () => { stats.events.push('alarme'); });
    // áudio procedural do pacote: só depois de gesto do usuário
    const startAudio = () => { try { region.audio?.start(); } catch {} window.removeEventListener('pointerdown', startAudio); window.removeEventListener('keydown', startAudio); };
    window.addEventListener('pointerdown', startAudio);
    window.addEventListener('keydown', startAudio);

    const spawnPos = region.anchors.spawn.clone();
    const anchors = { ancora_spawn: { position: spawnPos.clone() } };
    for (const a of region.anchors.all || []) anchors[a.name] = { position: new T.Vector3(a.x, a.y, a.z), data: a.u };
    log(`Reino Doce (pacote) montado: ${region.crowd?.agents?.length || 0} habitantes, ` +
      `${region.law?.soldiers?.length || 0} soldados, ${(region.anchors.all || []).length} âncoras, spawn (${spawnPos.x.toFixed(1)}, ${spawnPos.y.toFixed(1)}, ${spawnPos.z.toFixed(1)})`);

    // chão: raycast na malha colisao_chao do pacote (com cache de 1 ponto)
    const ray = new T.Raycaster();
    const origin = new T.Vector3();
    const down = new T.Vector3(0, -1, 0);
    let cache = { x: 1e9, z: 1e9, h: null };
    function groundRay(x, z, feet) {
      if (Math.abs(x - cache.x) < 0.05 && Math.abs(z - cache.z) < 0.05 && cache.h != null) return cache.h;
      if (!region.ground) return null;
      const fromY = Number.isFinite(feet) ? Math.max(feet + 8, 80) : 300;
      origin.set(x, fromY, z);
      ray.set(origin, down);
      ray.far = fromY + 120;
      const hits = ray.intersectObject(region.ground, false);
      const h = hits.length ? hits[0].point.y : null;
      cache = { x, z, h };
      return h;
    }
    const insideInterior = () => !!region.interior?.state?.inside;

    return {
      def, sea: -999, extent: 470, ceiling: 280, minY: -80,
      region,
      anchors,
      files: [def.glb, 'assets/regioes/reino-doce/reino-doce-pacote/modulos/sceneLoaderAndMount.js'],
      spawn: spawnPos,
      stats,
      insideInterior,
      groundAt(x, z, feet = 100) {
        if (insideInterior()) return 0;
        const h = groundRay(x, z, feet);
        return h != null ? h : 0;
      },
      terrainHeight(x, z) {
        if (insideInterior()) return 0;
        const h = groundRay(x, z, 300);
        return h != null ? h : 0;
      },
      blocked(x, y, z, r = 0.38) {
        if (insideInterior()) return false; // o sistema de interiores limita a sala
        const circles = region.circles || [];
        for (let i = 0; i < circles.length; i += 3) {
          const dx = x - circles[i], dz = z - circles[i + 1], rr = circles[i + 2] + r;
          if (dx * dx + dz * dz < rr * rr) return true;
        }
        return false;
      },
      update(dt, ctx) {
        playerRef.position.set(ctx.controller.x, ctx.controller.y, ctx.controller.z);
        playerRef.yaw = ctx.controller.yaw || 0;
        region.update(dt);
        if (lights?.sun) { lights.sun.intensity *= 3; lights.sun.color.setHex(0xfff2dd); }
        if (lights?.hemi) { lights.hemi.intensity *= 1.7; lights.hemi.color.setHex(0xeaf6ff); lights.hemi.groundColor.setHex(0xf2c8d8); }
        // interior/porta pode ter movido o jogador (sala em x=4000+)
        const dx = playerRef.position.x - ctx.controller.x;
        const dz = playerRef.position.z - ctx.controller.z;
        if (Math.hypot(dx, dz) > 0.05) {
          ctx.controller.x = playerRef.position.x;
          ctx.controller.z = playerRef.position.z;
          ctx.controller.y = insideInterior() ? 0 : ctx.controller.y;
          ctx.controller.vx = ctx.controller.vz = 0;
        }
      },
      prompt(controller) {
        const st = region.interior?.state;
        if (st?.inside && st.nearHot) return `E · ${st.nearHot.name || 'Interagir'}`;
        if (st?.nearDoor) return `E · Entrar: ${st.nearDoor.name}`;
        const egg = region.events?.getNearEgg?.(controller.x, controller.z);
        if (egg) return 'E · Examinar';
        const near = region.crowd?.getNearest(controller.x, controller.z, 4.5);
        if (near) return `E · Falar com habitante${near.who?.name ? ' ' + near.who.name : ''}`;
        return null;
      },
      interact(controller) {
        const st = region.interior?.state;
        if (st?.inside && st.nearHot) {
          const res = region.interior.activate(st.nearHot);
          return res ? `${res.title}: ${res.text}` : '...';
        }
        if (st?.nearDoor) { region.interior.enter(st.nearDoor.id); return `Entrando: ${st.nearDoor.name}...`; }
        const egg = region.events?.getNearEgg?.(controller.x, controller.z);
        if (egg) { const res = region.events.collect(egg); return res ? `Segredo: ${res}` : '...'; }
        const near = region.crowd?.getNearest(controller.x, controller.z, 4.5);
        if (near) { const res = region.crowd.interact(near); return res ? `${res.title}: ${res.text}` : '...'; }
        return null;
      },
      randomEvents() {
        return [
          'mundo:fogos', 'mundo:balloons', 'mundo:confete', 'mundo:estrela', 'mundo:fantasma',
          'mundo:carrinho', 'mundo:feira', 'mundo:doces',
          'lab_castelo:boom', 'lab_castelo:alarm', 'lab_castelo:fog', 'lab_castelo:rainbow', 'lab_castelo:bubbles',
          'lab_praca:meteor', 'lab_praca:overflow', 'lab_praca:slime', 'lab_praca:boom',
          'social:protesto', 'social:ritual', 'social:concurso',
          'lei:ladrao', 'lei:briga', 'lei:sonambulo', 'lei:zumbis',
        ];
      },
      triggerEvent(id) {
        if (!id) return null;
        const [scope, kind] = String(id).split(':');
        let ok = true;
        if (scope === 'mundo') region.world?.trigger(kind, true);
        else if (scope === 'lab_castelo') region.events?.trigger('castelo', kind);
        else if (scope === 'lab_praca') region.events?.trigger('praca', kind);
        else if (scope === 'social') ok = region.social?.trigger(kind, true) !== false;
        else if (scope === 'lei') ok = region.law?.trigger(kind) !== false;
        else return null;
        stats.events.push(id);
        return ok ? { id } : null;
      },
      weatherStates() { return Object.keys(reinoDoceConfig.weather.states); },
      setWeather(id) { if (!this.weatherStates().includes(id)) return false; region.weather?.setWeather(id); return true; },
      setHour(h) { region.weather?.setTime(h); return true; },
      dispose() {
        window.removeEventListener('pointerdown', startAudio);
        window.removeEventListener('keydown', startAudio);
        try { region.dispose(); } catch (e) { log('dispose doce:', e); }
      },
    };
  }
