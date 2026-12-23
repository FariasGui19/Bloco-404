import * as T from '../../vendor/three.module.js';

/**
 * Continente base da Terra de Ooo (formato de Fênix).
 * 1 unidade = 1 metro. Terreno leve (cores por vértice) + oceano + vegetação instanciada.
 *
 * Convenção: +X = Leste, -X = Oeste, -Z = Norte (frente/yaw=0), +Z = Sul.
 * Centro (0,0) = coração / hub da Casa na Árvore.
 */
export const CONTINENT = Object.freeze({
  HALF: 2400,          // mundo total 4800 x 4800 m
  GRID: 240,           // 241x241 vértices (~20 m por célula)
  SEA: 0,
  SPAWN: Object.freeze({ x: 34, z: 2, yaw: Math.PI * 0.5 }),
  // posições dos portais/regiões no continente (coordenadas de mundo)
  REGIONS: Object.freeze({
    casa_arvore:  Object.freeze({ x: 0,     z: 0,     radius: 420, label: 'Casa na Árvore' }),
    reino_gelado: Object.freeze({ x: 0,     z: -1350, radius: 220, label: 'Reino Gelado' }),
    reino_doce:   Object.freeze({ x: 700,   z: -780,  radius: 320, label: 'Reino Doce' }),
    marceline:    Object.freeze({ x: 1150,  z: -320,  radius: 260, label: 'Caverna da Marceline' }),
    reino_geleca: Object.freeze({ x: 1350,  z: 260,   radius: 280, label: 'Deserto da Morte' }),
    reino_fogo:   Object.freeze({ x: -1300, z: 180,   radius: 260, label: 'Reino de Fogo' }),
  }),
});

const { HALF, GRID, SEA } = CONTINENT;
const CELL = (HALF * 2) / GRID;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a || 1), 0, 1); return t * t * (3 - 2 * t); };
// ruído determinístico barato
const hash2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, z) => {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
};
const fbm = (x, z, oct = 4) => {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, z * f); n += a; f *= 2.03; a *= 0.52; }
  return s / n;
};

function ellipseNorm(x, z, cx, cz, rx, rz) {
  return Math.hypot((x - cx) / rx, (z - cz) / rz);
}
function softEllipse(x, z, cx, cz, rx, rz, edge = 0.18) {
  const d = ellipseNorm(x, z, cx, cz, rx, rz);
  return 1 - smooth(1 - edge, 1 + edge, d);
}

/**
 * Máscara do continente em forma de Fênix.
 * Corpo central + cabeça/crista ao norte (-z) + asas leste/oeste + cauda ao sul (+z).
 * Retorna 0..1 (1 = terra firme).
 */
export function phoenixMask(x, z) {
  const parts = [
    // corpo
    [0,     120,  560,  860, 0.16],
    // peito / pescoço
    [0,    -420,  420,  420, 0.16],
    // ombros (conectam pescoço às asas)
    [ 340, -420,  420,  360, 0.18],
    [-340, -420,  420,  360, 0.18],
    // cabeça
    [0,    -820,  300,  340, 0.16],
    // crista / bico (norte)
    [0,   -1120,  190,  240, 0.20],
    [0,   -1340,  120,  180, 0.24],
    // asa direita (leste, +x)
    [ 620,  -40,  560,  320, 0.18],
    [1050,   40,  460,  260, 0.20],
    [1420,  140,  340,  200, 0.22],
    [1680,  220,  220,  150, 0.26],
    // asa esquerda (oeste, -x)
    [-620,  -40,  560,  320, 0.18],
    [-1050,  40,  460,  260, 0.20],
    [-1420, 140,  340,  200, 0.22],
    [-1680, 220,  220,  150, 0.26],
    // penas traseiras das asas
    [ 900,  280,  380,  200, 0.22],
    [-900,  280,  380,  200, 0.22],
    // cauda (sul, +z)
    [0,    760,  320,  420, 0.18],
    [0,   1120,  220,  340, 0.20],
    [0,   1420,  140,  260, 0.24],
    [0,   1660,   90,  180, 0.28],
    // plumas da cauda
    [-200, 1180,  170,  300, 0.22],
    [ 200, 1180,  170,  300, 0.22],
  ];
  let v = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const m = softEllipse(x, z, p[0], p[1], p[2], p[3], p[4]);
    if (m > v) v = m;
  }
  // reforço do miolo para garantir corpo contínuo
  const core = 1 - smooth(0.65, 1.15, ellipseNorm(x, z, 0, 40, 680, 980));
  return clamp(Math.max(v, core), 0, 1);
}

// área do hub onde a Casa na Árvore (GLB) já tem terreno próprio
function hubBlend(x, z) {
  const d = Math.hypot(x, z);
  // 0 dentro do hub, 1 fora (faixa de transição suave)
  return smooth(280, 460, d);
}

const R = CONTINENT.REGIONS;

function biomeWeights(x, z) {
  // pesos 0..1 para cada bioma regional
  const north = smooth(-200, -1400, -z) * smooth(900, 100, Math.abs(x) + Math.max(0, -z) * 0.15);
  const ice = Math.exp(-((x*x + (z - R.reino_gelado.z)*(z - R.reino_gelado.z)) / (2 * 520 * 520)));
  const candy = Math.exp(-(( (x-R.reino_doce.x)*(x-R.reino_doce.x) + (z-R.reino_doce.z)*(z-R.reino_doce.z) ) / (2 * 420 * 420)));
  const marceline = Math.exp(-(( (x-R.marceline.x)*(x-R.marceline.x) + (z-R.marceline.z)*(z-R.marceline.z) ) / (2 * 360 * 360)));
  const desert = smooth(200, 1200, x) * smooth(-500, 500, z) * smooth(1800, 600, Math.abs(z));
  const geleca = Math.exp(-(( (x-R.reino_geleca.x)*(x-R.reino_geleca.x) + (z-R.reino_geleca.z)*(z-R.reino_geleca.z) ) / (2 * 420 * 420)));
  const fire = smooth(-200, -1200, -x) * smooth(-500, 500, z) * smooth(1800, 600, Math.abs(z));
  const fireSlot = Math.exp(-(( (x-R.reino_fogo.x)*(x-R.reino_fogo.x) + (z-R.reino_fogo.z)*(z-R.reino_fogo.z) ) / (2 * 420 * 420)));
  const plains = clamp(1 - Math.max(north * 0.8, desert * 0.7, fire * 0.7, ice * 0.8), 0, 1);
  return { north, ice, candy, marceline, desert, geleca, fire, fireSlot, plains };
}

export function biomeAt(x, z) {
  const b = biomeWeights(x, z);
  const entries = [
    ['gelado', Math.max(b.ice, b.north * 0.85)], ['doce', b.candy],
    ['marceline', b.marceline], ['geleca', Math.max(b.geleca, b.desert * 0.8)],
    ['fogo', Math.max(b.fireSlot, b.fire * 0.8)], ['planicie', b.plains],
  ];
  const total = entries.reduce((a, [, w]) => a + w, 0) || 1;
  const weights = Object.fromEntries(entries.map(([k, w]) => [k, w / total]));
  const dominant = entries.reduce((a, e) => (e[1] > a[1] ? e : a), entries[0])[0];
  return { dominant, weights };
}
// Atmosfera por bioma: a cena mistura estes valores pelos pesos (sem corte seco).
export const BIOME_ATMOSPHERE = Object.freeze({
  planicie:  { fog: '#c6e3da', fogNear: 260, fogFar: 1900, sun: '#ffefd7', sunI: 1.55, hemiI: 1.25, skyTop: '#4f9ec7', skyMid: '#8ecfda' },
  gelado:    { fog: '#dceef6', fogNear: 140, fogFar: 1250, sun: '#eaf6ff', sunI: 1.35, hemiI: 1.35, skyTop: '#6fb3d8', skyMid: '#cfe9f4' },
  doce:      { fog: '#f6dbe8', fogNear: 240, fogFar: 1750, sun: '#fff0dd', sunI: 1.6,  hemiI: 1.3,  skyTop: '#7db8dd', skyMid: '#f2cfe0' },
  marceline: { fog: '#8d84b8', fogNear: 110, fogFar: 1050, sun: '#cfc4ee', sunI: 1.05, hemiI: 0.95, skyTop: '#4a4a86', skyMid: '#8d84b8' },
  geleca:    { fog: '#e8d9a8', fogNear: 170, fogFar: 1350, sun: '#ffe9b8', sunI: 1.75, hemiI: 1.2,  skyTop: '#6fb6cf', skyMid: '#e8d9a8' },
  fogo:      { fog: '#c98a6a', fogNear: 130, fogFar: 1150, sun: '#ffb37a', sunI: 1.45, hemiI: 1.0,  skyTop: '#7a5a6a', skyMid: '#c98a6a' },
});

function roadFactor(x, z) {
  // trilhas leves do centro para os portais
  let road = 0;
  const addRoad = (tx, tz, width) => {
    // distância do ponto ao segmento (0,0)-(tx,tz)
    const len = Math.hypot(tx, tz) || 1;
    const t = clamp((x * tx + z * tz) / (len * len), 0, 1);
    const px = tx * t, pz = tz * t;
    const d = Math.hypot(x - px, z - pz);
    // não desenhar dentro do hub hole nem muito perto do destino
    const fromCenter = Math.hypot(px, pz);
    if (fromCenter < 320 || fromCenter > len - 120) return;
    road = Math.max(road, 1 - smooth(width * 0.4, width, d));
  };
  addRoad(R.reino_gelado.x, R.reino_gelado.z, 18);
  addRoad(R.reino_doce.x, R.reino_doce.z, 16);
  addRoad(R.marceline.x, R.marceline.z, 14);
  addRoad(R.reino_geleca.x, R.reino_geleca.z, 16);
  addRoad(R.reino_fogo.x, R.reino_fogo.z, 14);
  // anel suave ao redor do hub
  const dHub = Math.hypot(x, z);
  road = Math.max(road, (1 - smooth(18, 32, Math.abs(dHub - 360))) * 0.7);
  return road;
}

export function terrainHeight(x, z) {
  const mask = phoenixMask(x, z);
  if (mask <= 0.001) return -8; // fundo do mar

  const b = biomeWeights(x, z);
  const n1 = fbm(x * 0.008, z * 0.008, 4);
  const n2 = fbm(x * 0.025 + 30, z * 0.025 - 10, 3);
  const n3 = fbm(x * 0.06 - 70, z * 0.06 + 50, 2);

  // base continental: sobe suavemente a partir da costa
  const coast = smooth(0.0, 0.35, mask);
  let h = lerp(-2.5, 2.2, coast);

  // planícies centrais (gramadas)
  h += (n1 - 0.5) * 3.5 * b.plains;
  h += (n2 - 0.5) * 1.2 * b.plains;

  // norte: montanhas nevadas
  const mtn = b.north * smooth(-500, -1400, -z);
  const peak = Math.max(0, fbm(x * 0.012 + 5, z * 0.012 + 5, 5) - 0.35);
  h += mtn * (8 + peak * 90);
  // crista da cabeça mais dramática
  h += smooth(-900, -1400, -z) * smooth(400, 0, Math.abs(x)) * peak * 55;

  // colinas nordeste (doces/marceline)
  const hills = Math.max(b.candy, b.marceline) * smooth(250, 700, Math.hypot(x, z));
  h += hills * ((n1 - 0.35) * 22 + (n2 - 0.5) * 6);
  // área da marceline um pouco mais escura/irregular
  h += b.marceline * (n2 - 0.5) * 10;

  // deserto leste (árido, dunas suaves)
  const d = Math.max(b.desert, b.geleca * 0.9);
  h += d * (1.5 + (n1 - 0.5) * 5 + Math.sin(x * 0.035 + n2 * 3) * 1.8);
  // leve depressão na zona do deserto da morte
  h -= b.geleca * 1.2;

  // oeste vulcânico / rochoso (slot reino de fogo)
  const f = Math.max(b.fire, b.fireSlot);
  h += f * (4 + (n1 - 0.5) * 10 + peak * 18);
  // pequeno platô vulcânico no slot do fogo
  h += b.fireSlot * 3.5;

  // platôs suaves nos pontos de portal para os LODs pousarem bem
  for (const k of ['reino_gelado','reino_doce','marceline','reino_geleca','reino_fogo']) {
    const p = R[k];
    const d = Math.hypot(x - p.x, z - p.z);
    const flat = 1 - smooth(p.radius * 0.25, p.radius * 0.85, d);
    if (flat > 0) {
      const target = k === 'reino_gelado' ? 18 : k === 'reino_fogo' ? 8 : k === 'reino_doce' ? 6 : 4;
      h = lerp(h, target + (n2 - 0.5) * 1.5, flat * 0.85);
    }
  }

  // estradas/trilhas levemente aplainadas
  const road = roadFactor(x, z);
  if (road > 0) h = lerp(h, Math.max(h, 2.0) * 0.9 + 1.0, road * 0.6);

  // hub: mantém levemente abaixo do terreno da casa na árvore para evitar z-fighting
  const hb = hubBlend(x, z);
  if (hb < 1) {
    h = lerp(-0.2, h, hb);
  }

  // costa/praia
  const shore = smooth(0.0, 0.12, mask) * (1 - smooth(0.12, 0.28, mask));
  h = lerp(h, Math.max(h, 0.4 + n2 * 0.6), shore * 0.6);

  // limite de mar
  if (mask < 0.05) h = lerp(-8, h, smooth(0.0, 0.05, mask));

  return h;
}

function colorAt(x, z, h) {
  // fronteira de bioma orgânica: deforma a amostra com ruído de baixa
  // frequência para a mistura não seguir círculos perfeitos.
  const wx = x + (fbm(x * 0.004 + 40, z * 0.004, 3) - 0.5) * 260;
  const wz = z + (fbm(x * 0.004, z * 0.004 - 40, 3) - 0.5) * 260;
  const b = biomeWeights(wx, wz);
  const n = fbm(x * 0.04, z * 0.04, 2);
  const n2 = fbm(x * 0.12 + 11, z * 0.12 - 7, 2);

  // base: planície verde
  let r = 0.36 + n * 0.10;
  let g = 0.56 + n * 0.12;
  let bl = 0.24 + n * 0.04;

  // variação de gramado
  const grassVar = (n2 - 0.5) * 0.08;
  r += grassVar * 0.4; g += grassVar; bl += grassVar * 0.2;

  // norte nevado
  const snow = clamp(b.north * smooth(-500, -1200, -z) * smooth(30, 90, h) + smooth(70, 120, h), 0, 1);
  if (b.north > 0.05) {
    const rock = b.north * (1 - snow) * smooth(10, 45, h);
    r = lerp(r, 0.50 + n * 0.06, rock);
    g = lerp(g, 0.50 + n * 0.05, rock);
    bl = lerp(bl, 0.52 + n * 0.06, rock);
  }
  if (snow > 0) {
    r = lerp(r, 0.92 + n * 0.04, snow);
    g = lerp(g, 0.95 + n * 0.03, snow);
    bl = lerp(bl, 0.98, snow);
  }

  // nordeste doce (tons mais quentes/pastel)
  if (b.candy > 0.05) {
    const t = b.candy * 0.55;
    r = lerp(r, 0.72 + n * 0.06, t);
    g = lerp(g, 0.66 + n * 0.08, t);
    bl = lerp(bl, 0.52 + n * 0.05, t);
  }

  // marceline (escuro, roxo/cinza)
  if (b.marceline > 0.05) {
    const t = b.marceline * 0.75;
    r = lerp(r, 0.28 + n * 0.04, t);
    g = lerp(g, 0.26 + n * 0.04, t);
    bl = lerp(bl, 0.32 + n * 0.06, t);
  }

  // deserto leste (areia/ocre)
  const desertW = Math.max(b.desert, b.geleca * 0.8);
  if (desertW > 0.05) {
    const t = desertW * 0.85;
    r = lerp(r, 0.82 + n * 0.08, t);
    g = lerp(g, 0.72 + n * 0.07, t);
    bl = lerp(bl, 0.42 + n * 0.05, t);
  }
  // geleca (pântano/verde-limão tóxico sutil no subsolo visual de superfície)
  if (b.geleca > 0.1) {
    const t = b.geleca * 0.35;
    r = lerp(r, 0.48, t);
    g = lerp(g, 0.62, t);
    bl = lerp(bl, 0.28, t);
  }

  // oeste vulcânico (rocha escura/vermelha)
  const fireW = Math.max(b.fire, b.fireSlot);
  if (fireW > 0.05) {
    const t = fireW * 0.85;
    r = lerp(r, 0.30 + n * 0.05, t);
    g = lerp(g, 0.22 + n * 0.03, t);
    bl = lerp(bl, 0.20 + n * 0.03, t);
    // veios de brasa sutil
    const ember = fireW * smooth(0.62, 0.78, n2) * 0.35;
    r = lerp(r, 0.75, ember);
    g = lerp(g, 0.28, ember);
    bl = lerp(bl, 0.12, ember);
  }

  // estradas
  const road = roadFactor(x, z);
  if (road > 0.05) {
    r = lerp(r, 0.62, road * 0.75);
    g = lerp(g, 0.56, road * 0.75);
    bl = lerp(bl, 0.42, road * 0.75);
  }

  // praia
  if (h < 3 && h > -1) {
    const shore = 1 - smooth(1.2, 3.0, h);
    r = lerp(r, 0.86, shore * 0.7);
    g = lerp(g, 0.80, shore * 0.7);
    bl = lerp(bl, 0.58, shore * 0.7);
  }

  // dentro do hub o continente é só preenchimento sob o terreno da Casa
  // na Árvore: verde-grama, nunca areia/lago nas depressões
  const hb = hubBlend(x, z);
  if (hb < 1) {
    const t = (1 - hb) * 0.92;
    r = lerp(r, 0.34, t); g = lerp(g, 0.58, t); bl = lerp(bl, 0.22, t);
  }
  // sombra por inclinação simples (aproximada depois na malha; aqui só variação)
  return [clamp(r,0,1), clamp(g,0,1), clamp(bl,0,1)];
}

function buildTerrainMesh() {
  const verts = (GRID + 1) * (GRID + 1);
  const pos = new Float32Array(verts * 3);
  const col = new Float32Array(verts * 3);
  // reuse a color object? no, just write arrays
  for (let j = 0; j <= GRID; j++) {
    for (let i = 0; i <= GRID; i++) {
      const idx = j * (GRID + 1) + i;
      const x = -HALF + i * CELL;
      const z = -HALF + j * CELL;
      const h = terrainHeight(x, z);
      pos[idx * 3] = x;
      pos[idx * 3 + 1] = h;
      pos[idx * 3 + 2] = z;
      const c = colorAt(x, z, h);
      col[idx * 3] = c[0];
      col[idx * 3 + 1] = c[1];
      col[idx * 3 + 2] = c[2];
    }
  }

  // indices (two triangles per cell), skip fully-underwater cells far away? no need
  const indices = [];
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const a = j * (GRID + 1) + i;
      const b = a + 1;
      const c = a + (GRID + 1);
      const d = c + 1;
      // skip triangles that are entirely in the deep ocean and far from coast
      const ax = -HALF + i * CELL, az = -HALF + j * CELL;
      const maskA = phoenixMask(ax, az);
      const maskD = phoenixMask(ax + CELL, az + CELL);
      if (maskA < 0.001 && maskD < 0.001) {
        // likely fully ocean; still include to avoid holes at coast edge
        // but we can skip deep ocean far from any land
        const cxp = ax + CELL * 0.5, czp = az + CELL * 0.5;
        if (phoenixMask(cxp, czp) < 0.001) continue;
      }
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // apply simple slope shading into vertex colors (bake once)
  const normals = geo.getAttribute('normal');
  const colors = geo.getAttribute('color');
  for (let i = 0; i < colors.count; i++) {
    const ny = normals.getY(i); // 1 = flat up
    const shade = 0.82 + 0.28 * clamp(ny, 0, 1);
    colors.setXYZ(i, colors.getX(i) * shade, colors.getY(i) * shade, colors.getZ(i) * shade);
  }
  colors.needsUpdate = true;

  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'continent-terrain';
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return { mesh, geo, mat };
}

function buildOcean() {
  // oceano grande e simples
  const geo = new T.PlaneGeometry(HALF * 2.2, HALF * 2.2);
  geo.rotateX(-Math.PI / 2);
  const mat = new T.MeshLambertMaterial({ color: 0x3a9db5, transparent: true, opacity: 0.92 });
  const mesh = new T.Mesh(geo, mat);
  mesh.position.y = SEA - 1.2;
  mesh.name = 'ocean';
  mesh.receiveShadow = false;
  return { mesh, geo, mat };
}

function buildOceanFloor() {
  // fundo escuro abaixo do oceano para dar profundidade
  const geo = new T.PlaneGeometry(HALF * 2.2, HALF * 2.2);
  geo.rotateX(-Math.PI / 2);
  const mat = new T.MeshBasicMaterial({ color: 0x163a46 });
  const mesh = new T.Mesh(geo, mat);
  mesh.position.y = SEA - 18;
  mesh.name = 'ocean-floor';
  return { mesh, geo, mat };
}

function mergedTreeGeometry() {
  // tronco + copa simples (baixo poli) com cores de vértice
  const trunk = new T.CylinderGeometry(0.35, 0.55, 2.8, 5);
  trunk.translate(0, 1.4, 0);
  const canopy = new T.ConeGeometry(2.2, 5.2, 6);
  canopy.translate(0, 4.8, 0);
  const posA = trunk.getAttribute('position');
  const norA = trunk.getAttribute('normal');
  const posB = canopy.getAttribute('position');
  const norB = canopy.getAttribute('normal');
  const idxA = trunk.getIndex();
  const idxB = canopy.getIndex();
  const vc = posA.count + posB.count;
  const pos = new Float32Array(vc * 3);
  const nor = new Float32Array(vc * 3);
  const col = new Float32Array(vc * 3);
  pos.set(posA.array, 0); pos.set(posB.array, posA.count * 3);
  nor.set(norA.array, 0); nor.set(norB.array, posA.count * 3);
  // trunk brown, canopy green (base; instance color will tint)
  for (let i = 0; i < posA.count; i++) { col[i*3] = 0.45; col[i*3+1] = 0.30; col[i*3+2] = 0.18; }
  for (let i = 0; i < posB.count; i++) { const k = posA.count + i; col[k*3] = 0.30; col[k*3+1] = 0.55; col[k*3+2] = 0.26; }
  const index = [];
  for (let i = 0; i < idxA.count; i++) index.push(idxA.getX(i));
  for (let i = 0; i < idxB.count; i++) index.push(idxB.getX(i) + posA.count);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.BufferAttribute(nor, 3));
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  g.setIndex(index);
  return g;
}

function mergedRockGeometry() {
  const g = new T.DodecahedronGeometry(1.4, 0);
  g.translate(0, 0.6, 0);
  return g;
}

function buildVegetation() {
  const group = new T.Group();
  group.name = 'continent-vegetation';
  const treeGeo = mergedTreeGeometry();
  const rockGeo = mergedRockGeometry();
  const treeMat = new T.MeshLambertMaterial({ vertexColors: true });
  const rockMat = new T.MeshLambertMaterial({ color: 0x7a7a72 });

  const MAX_TREES = 900;
  const MAX_ROCKS = 260;
  const tree = new T.InstancedMesh(treeGeo, treeMat, MAX_TREES);
  const rock = new T.InstancedMesh(rockGeo, rockMat, MAX_ROCKS);
  tree.instanceMatrix.setUsage(T.DynamicDrawUsage);
  rock.instanceMatrix.setUsage(T.DynamicDrawUsage);

  // cores por instância das árvores
  const treeColor = new T.Color();
  const dummy = new T.Object3D();
  let ti = 0, ri = 0;

  // grid de amostragem esparso
  const step = 90;
  for (let z = -HALF + 120; z <= HALF - 120; z += step) {
    for (let x = -HALF + 120; x <= HALF - 120; x += step) {
      // jitter determinístico
      const jx = (hash2(x * 0.1, z * 0.1) - 0.5) * step * 0.8;
      const jz = (hash2(x * 0.1 + 9, z * 0.1 - 9) - 0.5) * step * 0.8;
      const px = x + jx;
      const pz = z + jz;
      const mask = phoenixMask(px, pz);
      if (mask < 0.35) continue;
      if (hubBlend(px, pz) < 0.85) continue; // fora do hub
      const h = terrainHeight(px, pz);
      if (h < 1.2 || h > 95) continue;
      // evitar portais
      let nearPortal = false;
      for (const k of Object.keys(R)) {
        if (k === 'casa_arvore') continue;
        const p = R[k];
        if (Math.hypot(px - p.x, pz - p.z) < p.radius * 0.7) { nearPortal = true; break; }
      }
      if (nearPortal) continue;
      if (roadFactor(px, pz) > 0.25) continue;

      const b = biomeWeights(px, pz);
      // escolher tipo por bioma
      const roll = hash2(px * 0.37, pz * 0.73);
      const placeRock = (b.desert > 0.45 || b.fire > 0.45 || b.north > 0.45) ? roll < 0.35 : roll < 0.08;

      if (placeRock && ri < MAX_ROCKS) {
        const s = 0.6 + hash2(px, pz) * 1.4;
        dummy.position.set(px, h, pz);
        dummy.rotation.set(0, hash2(px * 3, pz) * Math.PI * 2, 0);
        dummy.scale.set(s * (0.8 + hash2(px, pz*2) * 0.5), s * (0.5 + hash2(px*2, pz) * 0.6), s);
        dummy.updateMatrix();
        rock.setMatrixAt(ri++, dummy.matrix);
      } else if (!placeRock && ti < MAX_TREES) {
        // não colocar árvores no deserto puro nem no topo nevado
        if (b.desert > 0.65 || b.fireSlot > 0.5 || (b.north > 0.6 && h > 40)) continue;
        const s = 0.7 + hash2(px * 1.7, pz * 2.3) * 0.9;
        dummy.position.set(px, h, pz);
        dummy.rotation.set(0, hash2(px * 5, pz * 3) * Math.PI * 2, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        tree.setMatrixAt(ti, dummy.matrix);

        // cor por bioma
        if (b.marceline > 0.4) treeColor.setRGB(0.18, 0.28, 0.20);
        else if (b.fire > 0.35) treeColor.setRGB(0.28, 0.20, 0.16);
        else if (b.north > 0.35) treeColor.setRGB(0.22, 0.38, 0.26);
        else if (b.candy > 0.35) treeColor.setRGB(0.42, 0.62, 0.34);
        else treeColor.setRGB(0.26 + hash2(px, pz) * 0.1, 0.50 + hash2(px*2, pz) * 0.12, 0.24);
        tree.setColorAt(ti, treeColor);
        ti++;
      }
    }
  }

  tree.count = ti;
  rock.count = ri;
  tree.instanceMatrix.needsUpdate = true;
  if (tree.instanceColor) tree.instanceColor.needsUpdate = true;
  rock.instanceMatrix.needsUpdate = true;
  tree.frustumCulled = true;
  rock.frustumCulled = true;
  tree.castShadow = false;
  tree.receiveShadow = false;
  rock.castShadow = false;
  rock.receiveShadow = true;

  group.add(tree);
  group.add(rock);

  return {
    group,
    tree, rock, treeGeo, rockGeo, treeMat, rockMat,
    dispose() {
      group.remove(tree); group.remove(rock);
      tree.dispose(); rock.dispose();
      treeGeo.dispose(); rockGeo.dispose();
      treeMat.dispose(); rockMat.dispose();
    }
  };
}


// ---- Fauna do continente + eventos aleatórios ----
// Rotinas leves e visíveis fora do hub: pastar/vagar/fugir, bandos em
// círculo, borboletas. Eventos disparam sozinhos (45–100 s) e também via
// triggerEvent(id) pelo painel mestre.
export const CONTINENT_EVENTS = Object.freeze({
  revoada: 'Revoada sobre o continente',
  chuva_de_petalas: 'Chuva de pétalas',
  estrela_cadente: 'Estrela cadente',
  ventania: 'Ventania repentina',
  vagalumes: 'Enxame de vagalumes',
  travessia: 'Travessia de veados',
});
function buildContinentLife() {
  const group = new T.Group(); group.name = 'continent-fauna';
  const mats = [];
  const mat = (c, o = {}) => { const m = new T.MeshLambertMaterial({ color: c, ...o }); mats.push(m); return m; };
  const sph = new T.SphereGeometry(1, 8, 6), box = new T.BoxGeometry(1, 1, 1);
  const part = (g, geo, m, pos, sc) => { const o = new T.Mesh(geo, m); o.position.set(...pos); if (sc) o.scale.set(...sc); g.add(o); return o; };
  const rng = (() => { let seed = 404; return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; })();
  const agents = [];
  const spots = [];
  for (let i = 0; i < 220 && spots.length < 46; i++) {
    const a = rng() * Math.PI * 2, d = 380 + rng() * 1250;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (phoenixMask(x, z) < 0.45) continue;
    const h = terrainHeight(x, z); if (h < 1.5 || h > 60) continue;
    if (Object.values(R).some(r => Math.hypot(x - r.x, z - r.z) < r.radius * 0.75)) continue;
    spots.push({ x, z, h, biome: biomeAt(x, z).dominant });
  }
  const bodyMats = { planicie: mat(0xb07a48), doce: mat(0xf2a8c8), gelado: mat(0xeef4f8), geleca: mat(0x9ac35a), marceline: mat(0x5b4a7a), fogo: mat(0x8a4a2a) };
  spots.forEach((sp, i) => {
    const kind = i % 5 === 4 ? 'borboleta' : i % 3 === 2 ? 'coelho' : 'veado';
    const g = new T.Group();
    if (kind === 'veado') {
      const m = bodyMats[sp.biome] || bodyMats.planicie;
      part(g, sph, m, [0, 1.0, 0], [0.5, 0.42, 0.85]);
      g.userData.head = part(g, sph, m, [0, 1.75, 1.0], [0.2, 0.18, 0.3]);
      for (const sx of [-1, 1]) part(g, box, mat(0xd8c8a0), [sx * 0.14, 2.05, 0.95], [0.04, 0.5, 0.04]).rotation.z = -sx * 0.4;
      g.userData.legs = [[0.2, 0.5], [-0.2, 0.5], [0.2, -0.5], [-0.2, -0.5]].map(([x, z]) => part(g, box, m, [x, 0.4, z], [0.09, 0.8, 0.09]));
    } else if (kind === 'coelho') {
      const m = mat(0xefe6d2);
      part(g, sph, m, [0, 0.35, 0], [0.35, 0.3, 0.5]);
      g.userData.head = part(g, sph, m, [0, 0.55, 0.45], [0.2, 0.2, 0.2]);
      part(g, box, mat(0xffb0b8), [0.08, 0.9, 0.42], [0.06, 0.34, 0.08]);
      part(g, box, mat(0xffb0b8), [-0.08, 0.9, 0.42], [0.06, 0.34, 0.08]);
    } else {
      const m = mat([0xff9ad5, 0xffd84a, 0x8ad0ff][i % 3], { side: T.DoubleSide });
      g.userData.wings = [1, -1].map(k => { const q = new T.Group(); part(q, box, m, [0.16 * k, 0, 0], [0.3, 0.02, 0.24]); g.add(q); return q; });
      g.scale.setScalar(1.6);
    }
    g.position.set(sp.x, sp.h, sp.z);
    group.add(g);
    agents.push({ kind, o: g, home: sp, tx: sp.x, tz: sp.z, t: rng() * 6, ph: rng() * 6, speed: kind === 'veado' ? 2.4 : kind === 'coelho' ? 2.8 : 3 });
  });
  // bando de pássaros (revoada permanente leve + evento intensifica)
  const flock = new T.Group();
  const birdMat = mat(0x3a5a8a);
  for (let i = 0; i < 11; i++) {
    const b = new T.Group();
    part(b, sph, birdMat, [0, 0, 0], [0.22, 0.18, 0.36]);
    b.userData.wings = [1, -1].map(k => { const q = new T.Group(); part(q, box, birdMat, [0.35 * k, 0, 0], [0.7, 0.03, 0.3]); b.add(q); return q; });
    const k = (i + 1) >> 1, sg = i % 2 ? 1 : -1;
    b.position.set(i ? sg * k * 4.5 : 0, (i % 3) * 1.2, -k * 5.5);
    flock.add(b);
  }
  group.add(flock);
  // partículas de evento (pétalas / folhas / vagalumes reutilizam o mesmo pool)
  const P = 240, pPos = new Float32Array(P * 3);
  const pGeo = new T.BufferGeometry(); pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
  const pMat = new T.PointsMaterial({ color: 0xffb6d5, size: 1.1, transparent: true, opacity: 0.9, depthWrite: false });
  const points = new T.Points(pGeo, pMat); points.frustumCulled = false; points.visible = false; group.add(points);
  const star = new T.Mesh(new T.BoxGeometry(0.6, 0.6, 42), new T.MeshBasicMaterial({ color: 0xffffff, fog: false }));
  star.visible = false; group.add(star);

  let ev = null, evTimer = 35 + Math.random() * 40, clock = 0;
  const listeners = new Set();
  function triggerEvent(id) {
    if (!CONTINENT_EVENTS[id]) id = Object.keys(CONTINENT_EVENTS)[(Math.random() * 6) | 0];
    ev = { id, label: CONTINENT_EVENTS[id], t: 0, dur: id === 'estrela_cadente' ? 5 : 26 };
    points.visible = ['chuva_de_petalas', 'ventania', 'vagalumes'].includes(id);
    pMat.color.set(id === 'vagalumes' ? 0xd8ff5a : id === 'ventania' ? 0xa8d88a : 0xffb6d5);
    pMat.size = id === 'vagalumes' ? 0.8 : 1.1;
    if (id === 'estrela_cadente') { star.position.set(-420, 320, -380); star.lookAt(420, 180, 200); star.visible = true; }
    for (const fn of listeners) { try { fn(ev); } catch {} }
    return ev;
  }
  function update(dt, time, player) {
    clock += dt;
    evTimer -= dt;
    if (!ev && evTimer <= 0) { triggerEvent(); evTimer = 45 + Math.random() * 55; }
    if (ev) { ev.t += dt; if (ev.t > ev.dur) { ev = null; points.visible = false; star.visible = false; } }
    const px = player?.x ?? 0, pz = player?.z ?? 0, py = player?.y ?? 0;
    // bando circula o jogador de longe (mais baixo/rápido na revoada)
    const revoada = ev?.id === 'revoada';
    const fa = clock * (revoada ? 0.16 : 0.05);
    flock.position.set(px + Math.cos(fa) * (revoada ? 90 : 260), py + (revoada ? 42 : 95) + Math.sin(clock * 0.7) * 6, pz + Math.sin(fa) * (revoada ? 90 : 260));
    flock.rotation.y = -fa;
    flock.children.forEach((b, i) => b.userData.wings.forEach((w, k) => { w.rotation.z = (k ? -1 : 1) * Math.sin(clock * 9 + i) * 0.7; }));
    if (star.visible) { star.position.x += dt * 190; star.position.y -= dt * 32; star.position.z += dt * 130; if (star.position.x > 520) star.visible = false; }
    if (points.visible) {
      const wind = ev?.id === 'ventania' ? 26 : 4;
      for (let i = 0; i < P; i++) {
        if (pPos[i * 3 + 1] === 0 || pPos[i * 3 + 1] < py - 4) {
          pPos[i * 3] = px + (Math.random() - 0.5) * 130;
          pPos[i * 3 + 1] = py + 14 + Math.random() * 30;
          pPos[i * 3 + 2] = pz + (Math.random() - 0.5) * 130;
        }
        pPos[i * 3] += (wind + Math.sin(clock * 2 + i)) * dt;
        pPos[i * 3 + 1] -= (ev?.id === 'vagalumes' ? Math.sin(clock * 3 + i) * 1.4 : 3.2) * dt;
        pPos[i * 3 + 2] += Math.cos(clock * 1.6 + i) * dt * 2;
      }
      pGeo.attributes.position.needsUpdate = true;
    }
    for (const a of agents) {
      const o = a.o; a.ph += dt; a.t -= dt;
      const dP = Math.hypot(o.position.x - px, o.position.z - pz);
      if (a.t <= 0) {
        a.t = 4 + Math.random() * 7;
        const trav = ev?.id === 'travessia' && a.kind === 'veado';
        a.tx = trav ? -a.home.x * 0.85 : a.home.x + (Math.random() - 0.5) * 70;
        a.tz = trav ? -a.home.z * 0.85 : a.home.z + (Math.random() - 0.5) * 70;
      }
      let tx = a.tx, tz = a.tz, sp = a.speed;
      if (dP < (a.kind === 'veado' ? 16 : 8) && a.kind !== 'borboleta') { tx = o.position.x + (o.position.x - px); tz = o.position.z + (o.position.z - pz); sp *= 3.2; }
      const dx = tx - o.position.x, dz = tz - o.position.z, d = Math.hypot(dx, dz);
      const moving = d > 1.2;
      if (moving) {
        const step = Math.min(d, sp * dt) / d;
        o.position.x += dx * step; o.position.z += dz * step;
        o.rotation.y = Math.atan2(dx, dz);
      }
      const ground = terrainHeight(o.position.x, o.position.z);
      if (a.kind === 'borboleta') {
        o.position.y = ground + 1.6 + Math.sin(a.ph * 3) * 0.7;
        o.userData.wings.forEach((w, k) => { w.rotation.z = (k ? -1 : 1) * Math.sin(a.ph * 24) * 0.9; });
      } else {
        o.position.y = ground + (a.kind === 'coelho' && moving ? Math.abs(Math.sin(a.ph * 11)) * 0.32 : 0);
        if (o.userData.head) o.userData.head.position.y = (a.kind === 'veado' ? 1.75 : 0.55) - (moving ? 0 : 0.34 * Math.max(0, Math.sin(a.ph * 0.8)));
        if (o.userData.legs) o.userData.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(a.ph * 7 + (i % 2) * Math.PI) * 0.55 : 0; });
      }
      o.visible = dP < 620;
    }
  }
  return {
    group, agents, update, triggerEvent,
    get currentEvent() { return ev; },
    onEvent(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    dispose() { mats.forEach(m => m.dispose()); sph.dispose(); box.dispose(); pGeo.dispose(); pMat.dispose(); star.geometry.dispose(); star.material.dispose(); },
  };
}

/**
 * Cria o continente-base (terreno + oceano + vegetação).
 * @param {{ scene: T.Scene }} opts
 */
export function createContinentTerrain({ scene }) {
  const terrain = buildTerrainMesh();
  const ocean = buildOcean();
  const floor = buildOceanFloor();
  const veg = buildVegetation();
  const life = buildContinentLife();

  const group = new T.Group();
  group.name = 'continent';
  group.add(terrain.mesh);
  group.add(floor.mesh);
  group.add(ocean.mesh);
  group.add(veg.group);
  group.add(life.group);
  scene.add(group);

  // colisores estáticos simples (pedras grandes podem virar bloqueio opcional; por ora nenhum)
  const solids = [];

  function groundAt(x, z, _feet = Infinity) {
    // dentro do hub, a Casa na Árvore (GLB) define o terreno real quando montada.
    // Fallback físico: plano seguro para não derrubar o jogador antes do hub carregar.
    if (hubBlend(x, z) < 0.99) {
      const hb = hubBlend(x, z);
      if (hb < 0.05) return 0; // fallback seguro no núcleo do hub
      return terrainHeight(x, z);
    }
    return terrainHeight(x, z);
  }

  function blocked(_x, _y, _z, _r = 0.38, _height = 1.8) {
    // continente base aberto (sem paredes); colisões específicas ficam nos pacotes das regiões
    return false;
  }

  function update(dt, time, player) {
    life.update(Math.min(dt || 0, 0.05), time, player);
  }

  function dispose() {
    scene.remove(group);
    terrain.geo.dispose(); terrain.mat.dispose();
    ocean.geo.dispose(); ocean.mat.dispose();
    floor.geo.dispose(); floor.mat.dispose();
    veg.dispose();
    life.dispose();
  }

  return {
    group,
    terrainMesh: terrain.mesh,
    oceanMesh: ocean.mesh,
    terrainHeight,
    groundAt,
    blocked,
    update,
    dispose,
    solids,
    life,
    triggerEvent: (id) => life.triggerEvent(id),
    get currentEvent() { return life.currentEvent; },
  };
}
