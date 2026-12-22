// Geografia da nova Terra de Ooo (continente fênix).
// Coordenadas em METROS. +X = leste, -Z = norte. Y = 0 no mar.
// PLAN é o fator usado apenas pela carta 2D (travel-folio) para caber no viewBox.
import { CONTINENT } from '../../world/continentTerrain.js';

export const PLAN = 12;
export const HALF = CONTINENT.HALF;
export const GRID = CONTINENT.GRID;
export const CELL = (HALF * 2) / GRID;
export const SEA = 0;

export const SPAWN = Object.freeze({ ...CONTINENT.SPAWN });

const R = CONTINENT.REGIONS;

export const POIS = Object.freeze([
  Object.freeze({ id: 'hub',        name: 'Casa na Árvore',            short: 'Hub',      code: 'HUB', note: 'Coração das Terras Gramadas. Ponto de partida da jornada.',                       x: R.casa_arvore.x,  y: 3,  z: R.casa_arvore.z }),
  Object.freeze({ id: 'ice',        name: 'Reino Gelado',              short: 'Gelo',     code: 'ICE', note: 'Montanhas nevadas ao norte. O frio aumenta conforme a trilha sobe.',             x: R.reino_gelado.x, y: 20, z: R.reino_gelado.z }),
  Object.freeze({ id: 'candy',      name: 'Reino Doce',                short: 'Doce',     code: 'DOC', note: 'Colinas açucaradas no nordeste. A cidadela rosa domina o vale.',                 x: R.reino_doce.x,   y: 8,  z: R.reino_doce.z }),
  Object.freeze({ id: 'marceline',  name: 'Caverna da Marceline',      short: 'Caverna',  code: 'MAR', note: 'Região sombria no nordeste. A boca da caverna ecoa sons estranhos.',             x: R.marceline.x,    y: 6,  z: R.marceline.z }),
  Object.freeze({ id: 'desert',     name: 'Deserto da Morte',          short: 'Deserto',  code: 'DES', note: 'Asa leste árida. Uma fenda no solo desce para o Reino Geleca.',                  x: R.reino_geleca.x, y: 4,  z: R.reino_geleca.z }),
  Object.freeze({ id: 'fire_slot',  name: 'Terras Vulcânicas',         short: 'Fogo',     code: 'FOG', note: 'Asa oeste rochosa e escura. O calor cresce perto das rochas negras.',            x: R.reino_fogo.x,   y: 8,  z: R.reino_fogo.z }),
]);

// Contorno simplificado do continente fênix (para a carta 2D).
// Polígono fechado em coordenadas de mundo (metros).
export const SHORE = Object.freeze([
  [-170, -1420], [0, -1540], [170, -1420],       // crista
  [260, -1180], [360, -940], [480, -760],          // pescoço/ombro NE
  [760, -620], [980, -420], [1260, -220],          // asa leste superior
  [1560, -40], [1780, 120], [1860, 280],           // ponta asa leste
  [1680, 420], [1320, 420], [980, 380],            // asa leste inferior
  [700, 480], [520, 700], [360, 980],              // volta corpo leste
  [260, 1240], [180, 1500], [80, 1740],            // cauda direita
  [0, 1840],                                        // ponta da cauda
  [-80, 1740], [-180, 1500], [-260, 1240],         // cauda esquerda
  [-360, 980], [-520, 700], [-700, 480],           // volta corpo oeste
  [-980, 380], [-1320, 420], [-1680, 420],         // asa oeste inferior
  [-1860, 280], [-1780, 120], [-1560, -40],        // ponta asa oeste
  [-1260, -220], [-980, -420], [-760, -620],       // asa oeste superior
  [-480, -760], [-360, -940], [-260, -1180],       // pescoço/ombro NO
].map(([x,z]) => [x,z]));

export const ROUTES = Object.freeze([
  Object.freeze({ id: 'rota_norte',  mode: 'walk', points: Object.freeze([[0,0],[0,-420],[0,-820],[0,-1200]]) }),
  Object.freeze({ id: 'rota_doce',   mode: 'walk', points: Object.freeze([[0,0],[220,-180],[450,-420],[650,-700]]) }),
  Object.freeze({ id: 'rota_mar',    mode: 'walk', points: Object.freeze([[0,0],[300,-120],[650,-200],[1000,-300]]) }),
  Object.freeze({ id: 'rota_leste',  mode: 'walk', points: Object.freeze([[0,0],[420,60],[820,120],[1200,220]]) }),
  Object.freeze({ id: 'rota_oeste',  mode: 'walk', points: Object.freeze([[0,0],[-420,40],[-820,90],[-1200,160]]) }),
]);

export const ISLANDS = Object.freeze([]);

export const HABITATS = Object.freeze([
  ['ice',    0,    -1150, 260, 320],
  ['candy',  700,   -760, 280, 240],
  ['wood',   1050,  -320, 260, 220],  // marceline / floresta escura
  ['waste',  1300,   260, 320, 260],  // deserto
  ['ember', -1300,   180, 300, 240],  // fogo (slot)
  ['fruit',  0,       80, 420, 520],  // planícies centrais
]);

export const LAGOON = Object.freeze({ x: -140, z: 180, rx: 70, rz: 45 });

// utilitário de região (nome amigável por posição)
export function regionAt(x, _y, z) {
  if (Math.hypot(x - R.casa_arvore.x, z - R.casa_arvore.z) < 480) return 'Terras Gramadas';
  if (z < -900 && Math.abs(x) < 650) return 'Montanhas do Norte';
  if (x > 350 && z < -450) {
    if (Math.hypot(x - R.marceline.x, z - R.marceline.z) < 420) return 'Bosque Sombrio';
    return 'Colinas Doces';
  }
  if (x > 850 && z > -200) return 'Deserto da Morte';
  if (x < -850) return 'Terras Vulcânicas';
  if (z > 700) return 'Cauda do Continente';
  return 'Terras de Ooo';
}

export function routeDistance(x, z) {
  let best = Infinity;
  for (const r of ROUTES) {
    const pts = r.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0], az = pts[i][1], bx = pts[i+1][0], bz = pts[i+1][1];
      const abx = bx-ax, abz = bz-az;
      const t = clamp(((x-ax)*abx + (z-az)*abz) / (abx*abx + abz*abz || 1), 0, 1);
      best = Math.min(best, Math.hypot(x - (ax + abx*t), z - (az + abz*t)));
    }
  }
  return best;
}

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
