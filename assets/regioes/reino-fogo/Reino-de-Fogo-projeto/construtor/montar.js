// Monta a região completa (THREE.Group com os grupos/âncoras exigidos) + o LOD externo ultra-leve.
import * as THREE from 'three';
import { makeTerrain, buildTerrain, buildFoundation, terrainColor, HALF, Y0 } from './terreno.js';
import { criarCtx } from './ctx.js';
import { Bag, hex, mul } from './geo.js';
import { construirCastelo } from './castelo.js';
import { construirMundo1 } from './mundo1.js';
import { construirMundo2 } from './mundo2.js';

const tick = () => new Promise((r) => setTimeout(r, 0));

export function contarTris(obj) {
  let n = 0;
  obj.traverse((o) => { if (o.isMesh && o.geometry) { const g = o.geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  return Math.round(n);
}
export function contarMateriais(obj) {
  const s = new Set(); obj.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => s.add(m)); });
  return s.size;
}

function criarMateriais() {
  return {
    basalto: new THREE.MeshStandardMaterial({ name: 'mat_basalto', vertexColors: true, roughness: 0.93, metalness: 0 }),
    brasa: new THREE.MeshBasicMaterial({ name: 'mat_brasa', vertexColors: true }),
    vidro: new THREE.MeshBasicMaterial({ name: 'mat_vidro', vertexColors: true, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false }),
    lava: new THREE.MeshBasicMaterial({ name: 'mat_lava', vertexColors: true }),
    proxy: new THREE.MeshBasicMaterial({ name: 'mat_proxy', color: 0xff00ff, side: THREE.DoubleSide, wireframe: true }),
  };
}

function meshDe(bag, mat, name, opts) {
  const m = new THREE.Mesh(bag.geometry(opts), mat); m.name = name; return m;
}

function lodTerreno(terr, N = 28) {
  const bag = new Bag(), step = (HALF * 2) / N, h = (i, j) => terr.height(-HALF + i * step, -HALF + j * step) - 2.5;
  const grid = [], col = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = -HALF + i * step, z = -HALF + j * step, y = terr.height(x, z);
    const hx = (terr.height(x + 6, z) - terr.height(x - 6, z)) / 12, hz = (terr.height(x, z + 6) - terr.height(x, z - 6)) / 12;
    terr.height(x, z);
    grid.push(y - 2.5); col.push(terrainColor(x, z, y, Math.hypot(hx, hz), terr.S));
  }
  const I = (i, j) => j * (N + 1) + i;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const P = (a, b) => [-HALF + a * step, grid[I(a, b)], -HALF + b * step];
    bag.tri(P(i, j), P(i, j + 1), P(i + 1, j), col[I(i, j)], col[I(i, j + 1)], col[I(i + 1, j)]);
    bag.tri(P(i + 1, j), P(i, j + 1), P(i + 1, j + 1), col[I(i + 1, j)], col[I(i, j + 1)], col[I(i + 1, j + 1)]);
  }
  return bag;
}

export async function construirRegiao(onProgress = () => {}) {
  const prog = async (f, t) => { onProgress(f, t); await tick(); };
  const M = criarMateriais();
  const terr = makeTerrain();
  const ctx = criarCtx(terr);

  await prog(0.04, 'Esculpindo o terreno vulcânico…');
  const N = 144, grid = buildTerrain(terr, N, 4);
  await prog(0.18, 'Erguendo a Cidadela Basáltica…');
  construirCastelo(ctx);
  await prog(0.34, 'Forjando a entrada, a ponte e as vilas…');
  construirMundo1(ctx);
  await prog(0.5, 'Derramando lava e plantando cristais…');
  construirMundo2(ctx);
  await prog(0.62, 'Soldando geometrias por material…');

  const root = new THREE.Group(); root.name = 'reino_fogo';
  const gChao = new THREE.Group(); gChao.name = 'colisao_chao';
  const gParede = new THREE.Group(); gParede.name = 'colisao_parede';
  const gDeco = new THREE.Group(); gDeco.name = 'decoracao_visual';
  const gVidro = new THREE.Group(); gVidro.name = 'decoracao_visual_vidro';
  const gAnc = new THREE.Group(); gAnc.name = 'ancoras';
  root.add(gChao, gParede, gDeco, gVidro, gAnc);

  for (const t of grid.tiles) gChao.add(meshDe(t.bag, M.basalto, `chao_terreno_${t.ti}_${t.tj}`));
  for (const [k, b] of ctx.chao.map) if (!b.empty) gChao.add(meshDe(b, M.basalto, `chao_estrutura_${k}`));
  for (const [k, b] of ctx.parede.map) if (!b.empty) gParede.add(meshDe(b, M.proxy, `parede_${k}`, { colors: false }));

  const fund = new Bag(); buildFoundation(fund, grid, -20);
  gDeco.add(meshDe(fund, M.basalto, 'fundacao_fechada'));
  for (const [k, b] of ctx.deco.map) if (!b.empty) gDeco.add(meshDe(b, M.basalto, `deco_basalto_${k}`));
  for (const [k, b] of ctx.brasa.map) if (!b.empty) gDeco.add(meshDe(b, M.brasa, `deco_brasa_${k}`));
  for (const d of ctx.dyn) {
    const p = d.bag.p; for (let i = 0; i < p.length; i += 3) { p[i] -= d.pos[0]; p[i + 1] -= d.pos[1]; p[i + 2] -= d.pos[2]; }
    const m = meshDe(d.bag, d.glow ? M.brasa : M.basalto, d.name); m.position.set(d.pos[0], d.pos[1], d.pos[2]); m.userData.sway = d.sway; gDeco.add(m);
  }
  if (!ctx.vidro.empty) gVidro.add(meshDe(ctx.vidro, M.vidro, 'vidro_janelas_cristais'));
  for (const L of ctx.lavaMeshes) { const m = meshDe(L.bag, M.lava, 'lava_' + L.id); m.userData = { kind: 'lava', lavaId: L.id, baseY: Math.round(L.baseY * 100) / 100 }; gVidro.add(m); }

  await prog(0.78, 'Posicionando âncoras e rotas…');
  const roundv = (v) => Math.round(v * 100) / 100;
  for (const a of ctx.anchors) {
    const o = new THREE.Object3D(); o.name = a.name; o.position.set(roundv(a.x), roundv(a.y), roundv(a.z));
    o.userData = { ...a.data }; if (o.userData.type === undefined) o.userData.type = 'generico';
    gAnc.add(o);
  }
  for (const n of ctx.rotas.values()) {
    const o = new THREE.Object3D(); o.name = 'ancora_rota_' + n.id; o.position.set(roundv(n.x), roundv(n.y), roundv(n.z));
    o.userData = { type: 'rota', rotaId: n.id, links: [...n.links] }; gAnc.add(o);
  }
  // mapa de alturas do terreno natural (para fauna e IA barata)
  const dados = new Array(grid.H.length); for (let i = 0; i < dados.length; i++) dados[i] = Math.round(grid.H[i] * 10) / 10;
  root.userData = {
    regiao: 'reino_fogo', versao: 1, unidade: 'metro', tamanho: [850, 220, 850], origem: [0, 0, 0],
    nota: 'colisao_chao fica visivel (e o piso real); colisao_parede deve ficar invisivel.',
    alturas: { n: N, metade: HALF, passo: grid.step, dados },
  };

  await prog(0.86, 'Gerando LOD externo ultra-leve…');
  const lod = new THREE.Group(); lod.name = 'reino_fogo_lod_externo';
  const Ms = new THREE.MeshStandardMaterial({ name: 'mat_lod_solido', vertexColors: true, roughness: 0.95, metalness: 0 });
  const Mb = new THREE.MeshBasicMaterial({ name: 'mat_lod_brilho', vertexColors: true });
  const lt = lodTerreno(terr, 28);
  const solid = ctx.lodSolid; solid.p.push(...lt.p); solid.c.push(...lt.c); solid.n += lt.n;
  lod.add(meshDe(solid, Ms, 'lod_solido', { weld: false }), meshDe(ctx.lodGlow, Mb, 'lod_brilho', { weld: false }));
  const aSp = new THREE.Object3D(); aSp.name = 'ancora_spawn'; aSp.position.set(0, 0.05, 398); lod.add(aSp);
  lod.userData = { regiao: 'reino_fogo', lod: 'externo', tamanho: [850, 220, 850] };

  const stats = { tris: contarTris(root), materiais: contarMateriais(root), lodTris: contarTris(lod), lodMateriais: contarMateriais(lod), ancoras: ctx.anchors.length, rotas: ctx.rotas.size, meshes: 0 };
  root.traverse((o) => { if (o.isMesh) stats.meshes++; });
  await prog(1, 'Pronto');
  return { root, lod, stats, ctx, terr };
}
