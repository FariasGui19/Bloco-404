// Carta em metros. +X = leste, -Z = norte; o mar é a cota zero.
// A grade é a fonte única da malha, da física, da batimetria e do atlas M.
// As listas abaixo são escritas na PLANTA da carta original (296 × 256) e
// ampliadas por PLAN no export: reinos, enseadas e trilhas ganham distância
// real, enquanto portas, janelas e degraus continuam em escala de pessoa.
// Etapa Casa na Árvore: 3× (888 × 768 m de continente) — as Terras Gramadas
// sozinhas têm agora a área que antes cabia a vários reinos.
// ESCALA ÉPICA: 1 unidade de planta = 5,42 m (era 3). O vizinho mais
// próximo do fort (Ilha do Gelo, 102,7 unidades) fica a 557 m — a MESMA
// distância que antes separava a casa do Templo. O grid do terreno
// (±576 m) continua cobrindo o mundo inteiro, sem custo de malha.
import {
  REINO_DOCE_FLOOR,
  REINO_DOCE_SITE,
  REINO_DOCE_GATE,
  REINO_DOCE_META,
} from "./reino-doce-data.js";

export const PLAN = 5.42;
export const P = (x, z) => [x * PLAN, z * PLAN];
const at = ([x, z, ...rest]) => [x * PLAN, z * PLAN, ...rest];
// r16: mundo 2500×2500 m (HALF 1250) — escala real de exploração entre os
// biomas e setor PRÓPRIO para o Reino Doce (península NE, SHORE até ±1203 m,
// dentro da folga do teste extent > SHORE_max + 30). GRID 640 mantém a célula
// em 3,9 m (a resolução fina que o estilo flat/toon e a conformação do GLB
// exigem); a malha cresce 2,2× em vértices, estática e sem custo por frame.
export const HALF = 1250,
  GRID = 640,
  CELL = (2 * HALF) / GRID;
// Nove células do CONTINENTE (não do retângulo de oceano). As seis faixas
// externas incluem também suas águas costeiras, até os extremos da grade.
export const CUT_X = [0, 283, 358, GRID],
  // corte z do "centro" entre o pântano (173 m) e a geleca (249 m)
  CUT_Z = [0, 286, 370, GRID];
// Spawn defronte ao fort em GLB (gerado pelo otimizador, sobre o platô):
// clareira a oeste do tronco, defronte à porta e à escadaria da rampa.
// SPAWN = casa[0] da rede de trilhas ((-6.881,-1.2456)·PLAN) — MESMA
// expressão para os floats baterem bit a bit (o grafo do teste 3 usa strings).
export const SPAWN = Object.freeze({ x: -6.881 * PLAN, z: -1.2456 * PLAN, yaw: 1.3067 });
export const CLOUD = Object.freeze({
  x: -62 * PLAN,
  z: -27 * PLAN,
  y: 65,
  rx: 16 * PLAN,
  rz: 11 * PLAN,
});
const PLAN_SHORE = [
  [-147, -64],
  [-139, -82],
  [-117, -92],
  [-98, -86],
  [-82, -72],
  [-66, -70],
  [-58, -80],
  [-80, -91],
  [-88, -105],
  [-67, -118],
  [-37, -116],
  [-20, -125],
  [-3, -128],
  [19, -121],
  // r16 PENÍNSULA DO REINO DOCE: lobo nordeste que abriga a cidadela
  // (pegada 448·0,72 = 323 m → planta [22..142] × [−98..−218]) com praia
  // própria; a fortaleza fica de costas para o mar ao norte/leste e ladeada
  // pelos foothills do gelo a oeste. SHORE_max 1203 m < extent − 30.
  [8, -126],
  [-6, -132],
  [-10, -152],
  [-8, -178],
  [-4, -200],
  [6, -218],
  [22, -222],
  [44, -222],
  [68, -222],
  [92, -221],
  [116, -219],
  [136, -216],
  [148, -210],
  [154, -197],
  [155, -176],
  [153, -152],
  [151, -128],
  [150, -106],
  [150, -97],
  [142, -89],
  [132, -84],
  [121, -84],
  [112, -85],
  [124, -64],
  [120, -49],
  [108, -42],
  [113, -32],
  [135, -32],
  [148, -17],
  [143, 1],
  [149, 18],
  [140, 33],
  [145, 48],
  [131, 61],
  [135, 75],
  [118, 88],
  [104, 88],
  [97, 105],
  [81, 113],
  [57, 112],
  [44, 103],
  [30, 105],
  [23, 118],
  [6, 126],
  [-13, 128],
  [-26, 116],
  [-21, 101],
  [-29, 95],
  [-39, 103],
  [-46, 119],
  [-68, 126],
  [-94, 119],
  [-107, 104],
  [-99, 85],
  [-90, 72],
  [-91, 60],
  [-109, 54],
  [-103, 42],
  [-88, 37],
  [-77, 26],
  [-84, 18],
  [-105, 22],
  [-122, 13],
  [-140, 9],
  [-147, -4],
  [-131, -18],
  [-108, -20],
  [-100, -29],
  [-111, -38],
  [-137, -42],
  [-143, -51],
];
export const SHORE = PLAN_SHORE.map(at);
// Ilha mediana, ilhotes costeiros e baixios, independentes do retângulo continental.
// Ilhas Brilhantes (arquipélago de cristais, NO), depois as duas de alto-mar:
// Ilha do Vapor (NE, chaminés) e Ilha do Templo (L, pirâmide em degraus).
const PLAN_ISLANDS = [
  [-152, 29, 13, 9, 6],
  [-162, 47, 8, 6, 5],
  [-132, 38, 6, 4, 3],
  [-170, -22, 7, 13, 6],
  [-117, 78, 7, 4, 3],
  [135, 100, 5, 4, 3],
  [24, 146, 11, 5, 4],
  // [106,-118] removido (r16): viraria terra interior da península do doce
  [163, 116, 10, 8, 5],
  [-165, -86, 8, 6, 5],
  [-176, -70, 5, 4, 4],
  [-154, -101, 6, 5, 4],
  [166, -98, 11, 9, 7],
  [176, 28, 10, 8, 6],
];
export const ISLANDS = PLAN_ISLANDS.map(([x, z, rx, rz, peak]) => [
  x * PLAN,
  z * PLAN,
  rx * PLAN,
  rz * PLAN,
  peak * 1.3,
]);
export const TEMPLE = ISLANDS.at(-1),
  STEAM = ISLANDS.at(-2),
  SHINY = ISLANDS.slice(-5, -2);
// Cones 45% mais altos sobre bases 50% mais largas: o Reino de Fogo domina o sul.
export const VOLCANOES = [
  [-76, 87, 19, 25],
  [-58, 108, 13, 17],
  [-95, 104, 9, 13],
].map(([x, z, r, h]) => [x * PLAN, z * PLAN, r * PLAN, h * 1.45]);
export const LAGOON = {
  x: 27 * PLAN,
  z: 12 * PLAN,
  rx: 13.5 * PLAN,
  rz: 8.7 * PLAN,
};
export const MARSH = [
  [-59, 39, 14, 6],
  [-77, 48, 9, 6],
  [-46, 53, 7, 5],
].map(([x, z, rx, rz]) => [x * PLAN, z * PLAN, rx * PLAN, rz * PLAN]);
// Riachos rasos (vadeáveis, sem modo de nado): leito escavado + lâmina própria.
// Rio Gelado desce da cordilheira ao lago; o Sangradouro leva o lago ao sul;
// o Corgo das Amoras nasce na Floresta Negra e deságua na enseada ocidental.
export const STREAMS = [
  [
    [50, -90],
    [53, -76],
    [47, -62],
    [45, -46],
    [43, -30],
    [38, -12],
    [33, 2],
    [30, 7],
  ],
  [
    [35, 18],
    [40, 33],
    [37, 47],
    [43, 63],
    [41, 80],
    [45, 94],
    [44, 106],
  ],
  [
    [-86, -78],
    [-79, -60],
    [-71, -46],
    [-83, -33],
    [-99, -28],
    [-104, -26],
  ],
].map((line) => line.map(at));
// Fosso de lava: arco ao norte do Reino de Fogo, isolando-o do Pântano e das
// Terras Gramadas. A trilha do fogo o cruza por uma ponte de basalto.
export const LAVA = [
  [-104, 74],
  [-92, 70],
  [-80, 72],
  [-68, 72.5],
  [-56, 71],
  [-44, 76],
  [-36, 86],
].map(at);
// Passagem da Rocha Vermelha: desfiladeiro a oeste do eixo central, com a
// boca da caverna voltada para a trilha do fogo.
export const RED_ROCK = Object.freeze({ x: -40 * PLAN, z: 18 * PLAN });
// Cânion seco das Terras Baldias: corte profundo entre as mesas do arenito.
const CANYON = [
  [113, -46],
  [124, -38],
  [131, -27],
  [137, -10],
].map(at);
// Poça dos lírios: espelho pequeno e raso no quintal da Casa na Árvore.
// Afastada da base do fort: margem gramada de 8–14 m entre a árvore e a água.
// Quintal SUDOESTE do fort (73 m do tronco): longe da cabana/galpão e do
// pé da rampa (face oeste do pad) e a 17 m da trilha da casa — a poça em
// (−42,9) colidia com essas estruturas e afundava suas bases no GLB.
export const POND = { x: -90, z: 25, rx: 10, rz: 6.6, depth: 2.2 };
const BASINS = [
  [LAGOON.x, LAGOON.z, LAGOON.rx, LAGOON.rz, 8],
  [POND.x, POND.z, POND.rx, POND.rz, POND.depth],
  ...MARSH.map((p) => [...p, 3.6]),
];
export const ICE = { x: -3 * PLAN, z: -103 * PLAN };
// Picos da Cordilheira Gelada na planta: [x, z, raio, altura em metros].
// Perfis suaves (sem dobras de valor absoluto): encostas íngremes, mas sem
// lâminas que abrem frestas entre células vizinhas da malha.
export const PEAKS = [
  [-40, -104, 18, 44],
  [-26, -112, 15, 52],
  [-13, -114, 13, 48],
  [13, -112, 15, 50],
  // r16: [27,-109] fundida no maciço; [43,-106]→[43,-118] e [58,-100]→
  // [58,-112] deslIZadas para dentro da pegada do doce (a conformação
  // apaga) — as encostas não cruzam mais a banda oeste da cidadela
  [43, -118, 17, 44],
  [58, -112, 14, 34],
  [-53, -97, 13, 30],
  [70, -95, 12, 24],
  [1, -115, 14, 51],
  [-30, -118, 12, 34],
  [32, -118, 12, 38],
];
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export function smooth(a, b, v) {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export function random(seed) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
function shoreDistance(x, z) {
  let inside = false,
    min = Infinity;
  for (let i = 0, j = SHORE.length - 1; i < SHORE.length; j = i++) {
    const [a, b] = SHORE[j],
      [c, d] = SHORE[i],
      dx = c - a,
      dz = d - b;
    if (b > z !== d > z && x < a + (dx * (z - b)) / dz) inside = !inside;
    const t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz));
    min = Math.min(min, (x - a - dx * t) ** 2 + (z - b - dz * t) ** 2);
  }
  return (
    Math.sqrt(min) * (inside ? 1 : -1) +
    0.8 * Math.sin(0.33 * x + 0.12 * z) * Math.cos(0.23 * z) +
    // Recorte de baías e pontas em escala de enseada.
    2.1 *
      Math.sin(0.061 * x + Math.cos(0.043 * z) * 1.9) *
      Math.sin(0.052 * z + 0.7)
  );
}
function lineDistance(line, x, z) {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = line[i - 1],
      [u, v] = line[i],
      dx = u - a,
      dz = v - b;
    const t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz));
    best = Math.min(best, (x - a - dx * t) ** 2 + (z - b - dz * t) ** 2);
  }
  return Math.sqrt(best);
}
export const streamDistance = (x, z) =>
  Math.min(...STREAMS.map((line) => lineDistance(line, x, z)));
export const lavaDistance = (x, z) => lineDistance(LAVA, x, z);
function relief(x, z) {
  // Colinas e manchas são autoradas na planta (u, v); costa, bacias e
  // riachos usam metros reais, então praias e margens não esticam.
  const u = x / PLAN,
    v = z / PLAN,
    coast = shoreDistance(x, z),
    hill = (cx, cz, rx, rz) =>
      Math.exp(-(((u - cx) / rx) ** 2 + ((v - cz) / rz) ** 2));
  let land =
    4.2 +
    1.8 * Math.sin(u * 0.062 + v * 0.043) +
    1.5 * Math.cos(v * 0.084 - u * 0.021) +
    1.3 * hill(-16, 9, 14, 22) +
    // Ondulação fina em metros: a planície rola sem virar colina única.
    0.75 * Math.sin(x * 0.071 + Math.cos(z * 0.05) * 1.7) * Math.cos(z * 0.063);
  land +=
    41 * hill(ICE.x / PLAN, ICE.z / PLAN, 40, 28) + // r16: mais estreito
    12 * hill(-35, -91, 18, 16) +
    15 * hill(43, -97, 32, 18) +
    11 * hill(-96, -68, 33, 24) +
    // r16: prados da península do doce (a conformação apaga sob a pegada)
    7 * hill(24, -140, 26, 18) +
    9 * hill(60, -150, 30, 16) +
    6 * hill(110, -160, 26, 20) +
    5 * hill(90, -195, 22, 14) +
    4 * hill(30, -190, 20, 12) +
    10 * hill(109, -18, 35, 32) +
    7 * hill(121, 54, 28, 13) +
    // Colinas do pomar e dorso da Floresta Negra a oeste.
    5 * hill(-118, -2, 14, 10) +
    4 * hill(-92, -12, 12, 9);
  // Ombro de chegada e rebaixo da margem: a água aparece entre a trilha e a Casa.
  land += 2.2 * hill(4, 42, 14, 10) - 3.8 * hill(18, 27, 12, 10);
  // Colina larga da Casa na Árvore: o fort nasce num montinho gramado, com
  //pastos suaves descendo para o sul (chegada) e para a poça a sudoeste.
  land +=
    3.4 * hill(-8, -1, 7.5, 6) +
    1.6 * hill(-4, 12, 9, 7) +
    1.4 * hill(-16, 6, 8, 6);
  // CORTINA DAS GRAMADAS: anel de morros (150–210 m do fort) que fecha o
  // horizonte de chão — do mirante a névoa recua e o mundo aparece. Morros
  // separados por vales (modulação angular), rotas atravessam por vales
  // (keep da distância de rota) e NADA muda na costa nem nas bacias de água
  // (smooth da costa: morros só no interior; BASINS cortam por cima).
  {
    const dxf = x - FORT_PAD.x,
      dzf = z - FORT_PAD.z,
      rC = Math.hypot(dxf, dzf),
      anel = Math.exp(-(((rC - 180) / 30) ** 2));
    if (anel > 0.02) {
      const th = Math.atan2(dzf, dxf),
        modul =
          0.55 +
          0.45 * Math.sin(th * 3 + 1.3) * Math.cos(th * 1.7 - 0.4);
      land +=
        12 *
        anel *
        modul *
        smooth(24, 64, routeDistance(x, z)) *
        smooth(20, 34, shoreDistance(x, z));
    }
  }
  // Bancos de arenito e um dorso serrilhado quebram a forma de colina única.
  land +=
    9 * hill(121, 14, 14, 40) +
    6.5 * hill(74, -20, 13, 18) +
    5 * hill(88, 38, 17, 10);
  land +=
    (5.5 + 4 * Math.sin(0.19 * u)) * hill(-14, -109, 46, 9) +
    5.5 * hill(35, -101, 22, 9);
  // Cordilheira: picos autorais com perfil suave e cristas onduladas. Nada de
  // |sin| (dobra em V que vira lâmina e fresta); o colo e a trilha ficam livres.
  const alpine = hill(-3, -110, 70, 26);
  if (alpine > 0.03) {
    const keep =
      smooth(8, 30, routeDistance(x, z)) *
      smooth(16, 44, Math.hypot(x - ICE.x, z - ICE.z)) *
      // A cordilheira desce até a costa em encosta, não em paredão.
      smooth(4, 48, coast);
    if (keep > 0) {
      let rise = 0;
      for (const [px, pz, r, h] of PEAKS) {
        const d = Math.hypot(u - px, v - pz) / r;
        if (d < 1) {
          const t = 1 - d ** 0.9;
          rise = Math.max(rise, h * t * t * (3 - 2 * t));
        }
      }
      const crest =
        0.5 +
        0.5 *
          Math.sin(u * 0.21 + Math.sin(v * 0.16) * 1.6) *
          Math.cos(v * 0.27 - u * 0.05);
      land += keep * (rise + alpine * 5.2 * crest * crest);
    }
  }
  // Passagem da Rocha Vermelha: duas paredes de arenito vermelho e um platô
  // com a caverna; a trilha do fogo corre pelo fundo do desfiladeiro.
  land +=
    9 * hill(-44, 15, 9, 6) + 6 * hill(-31, 18, 6, 5) + 5 * hill(-52, 22, 6, 7);
  // Mesas escalonadas das Terras Baldias (estratos de 3 m, bordas suaves).
  const mesa = hill(112, -2, 30, 46);
  if (mesa > 0.05) {
    const step = Math.floor(land / 3) * 3,
      f = land / 3 - Math.floor(land / 3);
    const terraced = step + 3 * smooth(0.62, 0.95, f);
    land += (terraced - land) * mesa * smooth(5, 14, routeDistance(x, z));
  }
  for (const [cx, cz, r, h] of VOLCANOES) {
    const d = Math.hypot(x - cx, z - cz) / r;
    land +=
      h * clamp(1 - d) * smooth(0, 0.25, d) +
      h * 0.58 * (1 - smooth(0, 0.25, d));
  }
  // Riachos e cânion: leito relativo ao relevo, vadeável na travessia.
  const brook = streamDistance(x, z);
  if (brook < 9) land -= 1.25 * (1 - smooth(1.4, 6.5, brook));
  // Fosso de lava: vala rasa (seca para a física, incandescente na lâmina).
  const moat = lavaDistance(x, z);
  // Onde a trilha cruza, o leito fica em nível: a ponte assenta em chão firme.
  if (moat < 10)
    land -=
      1.1 * (1 - smooth(2, 7.5, moat)) * smooth(3, 9, routeDistance(x, z));
  const gorge = lineDistance(CANYON, x, z);
  if (gorge < 16) land -= 7 * (1 - smooth(3, 13, gorge));
  // Duas bacias escavadas no relevo, com a mesma lâmina contínua que o oceano.
  for (const [cx, cz, rx, rz, depth] of BASINS) {
    const d = Math.hypot((x - cx) / rx, (z - cz) / rz);
    land = Math.min(land, Math.max(-depth, (d - 1) * depth * 1.8));
  }
  const seaBed =
    Math.max(-17, coast * 0.72) +
    (1 - smooth(-20, -4, coast)) * 1.3 * Math.sin(x * 0.093 + z * 0.11);
  let h =
    coast < 0
      ? seaBed
      : // Terra alta precisa de mais costa para descer: sem paredões no mar.
        coast * 0.54 +
        (land - coast * 0.54) * smooth(0, Math.max(19, land * 0.62), coast);
  for (const [cx, cz, rx, rz, peak] of ISLANDS)
    h = Math.max(
      h,
      Math.max(-20, peak * (1 - ((x - cx) / rx) ** 2 - ((z - cz) / rz) ** 2)),
    );
  // Plataforma do recife: o arco fica a ~12 m, ao alcance de um mergulho.
  const reef = Math.hypot(x + 144.1 * PLAN, z - 54 * PLAN);
  if (reef < 26) h = Math.max(h, -13.4 - 3.6 * smooth(9, 26, reef));
  return h;
}
const trails = [
  [
    "casa",
    "walk",
    [
      [-6.881, -1.2456],
      [-13.2, -1.5],
      [-13.5, 1.5],
      [-12.6, 4.5],
      [-10.5, 8],
      [-7, 10],
      [-5, 9],
      [-4, 18],
      [-1.5, 8.5],
      [1.5, 6],
      [2.5, 2],
      [2.5, -2],
      [2.5, -7],
      [4, -11],
      [5, -13],
      [14, -26],
      [22, -34],
      [22, -48],
    ],
  ],
  [
    "gelo",
    "walk",
    [
      [22, -48],
      [32, -53],
      [31, -59],
      [22, -66],
      [21, -74],
      [13, -81],
      [-1, -84],
      [-9, -90],
      [0, -97],
    ],
  ],
  [
    // r16: a estrada REAL até a cidadela — sobe o istmo entre as árvores
    // densas e cruza o arco do portão pelo centro do vão (82,49 = gate.x)
    "doce",
    "walk",
    [
      [21, -74],
      [32, -77],
      [44, -80],
      [56, -83],
      [68, -87],
      [78, -91],
      [82.49, -95.5],
      [82.49, -101.81],
    ],
  ],
  [
    "lago",
    "walk",
    [
      [3, 25],
      [12, 26],
      [19, 25],
      [26, 25],
      [41, 21],
      [50, 16],
      [62, 8],
      [75, 3],
      [87, -2],
      [99, -5],
    ],
  ],
  [
    "oeste",
    "walk",
    [
      [-5, 9],
      [-17, 9],
      [-33, -1],
      [-51, -11],
      [-70, -9],
      [-85, -14],
      [-95, -12],
      [-105, -10],
    ],
  ],
  [
    "negra",
    "walk",
    [
      [-70, -9],
      [-77, -21],
      [-83, -33],
      [-88, -43],
      [-96, -50],
      [-101, -60],
    ],
  ],
  [
    "fogo",
    "walk",
    [
      [-4, 18],
      [-18, 28],
      [-31, 31],
      [-47, 30],
      [-65, 32],
      [-74, 35],
      [-83, 37],
      [-90, 43],
      [-91, 50],
      [-77, 60],
      [-66, 68],
      [-62, 75],
      [-62, 82],
      [-54, 84],
    ],
  ],
  [
    "sul",
    "walk",
    [
      [5, 40],
      [13, 43],
      [28, 51],
      [43, 62],
      [53, 70],
      [65, 77],
      [73, 81],
    ],
  ],
  [
    "gruta",
    "walk",
    [
      [73, 81],
      [85, 82],
      [93, 67],
      [102, 58],
      [104, 52],
      [104, 46],
    ],
  ],
  [
    "baldias",
    "walk",
    [
      [99, -5],
      [111, 1],
      [118, 17],
      [123, 32],
      [118, 46],
      [112, 56],
      [102, 58],
    ],
  ],
  [
    "passo",
    "walk",
    [
      [21, -74],
      [38, -74],
      [52, -70],
      [69, -65],
      [82, -58],
      [94, -48],
      [102, -38],
      [108, -25],
      [112, -15],
      [111, 1],
    ],
  ],
  [
    "enseada",
    "walk",
    [
      [28, 51],
      [22, 65],
      [17, 80],
      [6, 92],
      [1, 105],
      [-5, 117],
    ],
  ],
  [
    "cais",
    "walk",
    [
      [-105, -10],
      [-117, -6],
      [-125, 2],
      [-134, 4],
      [-145, 4],
    ],
  ],
  // Desembarque oeste: a faixa de areia onde a rota de água devolve o
  // operador à terra (teste 6 caminha de volta ao gramado). Como trilha —
  // ligada à rede pelo nó do cais —, as portas de flora (routeDistance)
  // mantêm a areia livre de troncos para sempre.
  [
    "desembarque",
    "walk",
    [
      [-141.5, 0],
      [-140, 0.1],
      [-138.5, 0.5],
      [-138, 1.5],
      [-135.5, 2.5],
      [-134, 4],
    ],
  ],
  [
    "ilhas",
    "water",
    [
      [-145.3, 4],
      [-144, 17],
      [-139, 23],
      [-137, 31],
      [-141, 39],
      [-145, 45],
      [-144.1, 54],
    ],
  ],
  [
    "vento",
    "air",
    [
      [-5, 9],
      [-24, 0],
      [-45, -11],
      [CLOUD.x + 3, CLOUD.z + 5],
    ],
  ],
];
export const ROUTES = trails.map(([id, mode, points]) => ({
  id,
  mode,
  points: points.map(at),
}));
export function routeDistance(x, z) {
  let best = Infinity;
  for (const { points, mode } of ROUTES)
    if (mode === "walk")
      for (let i = 1; i < points.length; i++) {
        const [a, b] = points[i - 1],
          [u, v] = points[i],
          dx = u - a,
          dz = v - b;
        // blindagem r15: segmento degenerado (ponto duplicado) viraria 0/0
        // = NaN e Math.min espalharia NaN p/ TODO o mapa — pula o segmento.
        const den = dx * dx + dz * dz;
        if (den <= 0) continue;
        const t = clamp(((x - a) * dx + (z - b) * dz) / den);
        best = Math.min(best, (x - a - dx * t) ** 2 + (z - b - dz * t) ** 2);
      }
  return Math.sqrt(best);
}
const ROW = GRID + 1;
// Platô da Casa da Árvore: o fort em GLB (cenario-otimizado.glb) conforma a
// própria base ao terreno, mas o relevo natural varia de −2,2 m (bacia seca
// da poça procedural antiga) a +8,9 m dentro da pegada dele — o gramado
// exportado vira uma folha enrugada que engole telhados e faz raízes
// mergulharem. Um platô suave (elipse interna achatada + falloff de 16 m)
// dá chão contínuo para o fort inteiro: base, raízes, rampa e lagoa
// assentam num gramado plano que desce devagar para as dunas vizinhas.
// Aplicado no HEIGHTS (fonte única): malha, colisão, ocean() e trilhas
// enxergam o mesmo assentamento. O otimizador do GLB conforma a base a
// este mesmo valor via terrainHeight().
export const FORT_PAD = Object.freeze({
  x: -22,
  z: -1,
  // Terras Gramadas BEM generosas: no desenho, Finn e Jake não enxergam
  // outros reinos da clareira — o horizonte é todo grama. Elipse de 96 m +
  // falloff de 36 m (~260 m de clareira): Reino Doce (159 m → 1,66 da
  // elipse), lagoa do jogo (186 m) e o deserto continuam fora; o bioma
  // rocha (−126, 51 → 1,31) fica só na franja do falloff, sem achatar.
  rx: 96,
  rz: 96,
  band: 36, // largura da transição para o relevo natural (m)
  y: 6.2, // mediana do relevo na pegada do fort (6,15) arredondada
});
// Lagoa do fort (espelho do export, com folga de banco): centro/raios
// vêm do otimizador via TREEFORT_GLB… mas geography não importa o data
// (dependência circular com landmarks). Constante espelhada do GLB.
const LG_FT = { x: -7.31, z: 9.69, rx: 9.43, rz: 7.6 };
// Parâmetros da névoa por altura (usados em scene.js): do chão o horizonte
// fecha (0,4× near / 0,55× far), no mirante recua (1,0× / 1,2×) e os marcos
// distantes do ambiente.js despontam. yMin/yMax = faixa de transição (m).
export const PARAMS_NEOUA = Object.freeze({
  yMin: 11,
  yMax: 28,
  chaoNear: 0.34,
  chaoFar: 0.47,
  altoNear: 1.1,
  altoFar: 1.75,
});
// REINO DOCE (r15 — GLB models/reino_doce.glb): o sítio vive no data-module
// (gerado pelo extrator tools/otimizar-reino-doce-glb.mjs). Escala 0,42
// uniforme: 1:1 (914 m) NÃO cabe no continente sem destruir 6 reinos
// (varredura com terrainHeight real); as proporções internas ficam intactas.
export const DOCE = {
  escala: REINO_DOCE_SITE.escala,
  x: REINO_DOCE_SITE.x0,
  z: REINO_DOCE_SITE.z0,
  raiz: REINO_DOCE_SITE.raiz,
  banda: REINO_DOCE_SITE.banda,
  meiaPiso: 448 * REINO_DOCE_SITE.escala, // pegada do piso amostrado
  gate: {
    x: REINO_DOCE_SITE.x0 + REINO_DOCE_GATE.x * REINO_DOCE_SITE.escala,
    z: REINO_DOCE_SITE.z0 + REINO_DOCE_GATE.z * REINO_DOCE_SITE.escala,
    yaw: REINO_DOCE_GATE.yaw,
    largura: REINO_DOCE_GATE.largura * REINO_DOCE_SITE.escala,
  },
  castelo: {
    x: REINO_DOCE_SITE.x0 + REINO_DOCE_META.castelo.x * REINO_DOCE_SITE.escala,
    z: REINO_DOCE_SITE.z0 + REINO_DOCE_META.castelo.z * REINO_DOCE_SITE.escala,
    y: REINO_DOCE_SITE.raiz + REINO_DOCE_META.castelo.y * REINO_DOCE_SITE.escala,
  },
  tris: REINO_DOCE_META.grupos,
};
// dentro da pegada do reino (quadrado do piso + folga) — usado pela vida/
// vegetação para não nascer dentro dos muros e pelo streaming.
export function dentroDoReino(x, z, folga = 0) {
  const e = DOCE.meiaPiso + folga;
  return Math.abs(x - DOCE.x) < e && Math.abs(z - DOCE.z) < e;
}
// amostra bilinear da grade de alturas do piso do GLB (unidades de mundo)
function pisoReino(x, z) {
  const mx = (x - DOCE.x) / DOCE.escala,
    mz = (z - DOCE.z) / DOCE.escala,
    u = ((mx + 448) / 896) * 127,
    v = ((mz + 448) / 896) * 127;
  const i = Math.max(0, Math.min(126, Math.floor(u))),
    j = Math.max(0, Math.min(126, Math.floor(v))),
    fx = Math.max(0, Math.min(1, u - i)),
    fz = Math.max(0, Math.min(1, v - j)),
    a = j * 128 + i;
  const h00 = REINO_DOCE_FLOOR[a],
    h10 = REINO_DOCE_FLOOR[a + 1],
    h01 = REINO_DOCE_FLOOR[a + 128],
    h11 = REINO_DOCE_FLOOR[a + 129];
  return (
    (h00 * (1 - fx) + h10 * fx) * (1 - fz) +
    (h01 * (1 - fx) + h11 * fx) * fz
  ) * DOCE.escala + DOCE.raiz;
}
export const HEIGHTS = new Float32Array(ROW * ROW);
for (let z = 0; z < ROW; z++)
  for (let x = 0; x < ROW; x++) {
    const wx = x * CELL - HALF,
      wz = z * CELL - HALF,
      d =
        Math.hypot(
          (wx - FORT_PAD.x) / FORT_PAD.rx,
          (wz - FORT_PAD.z) / FORT_PAD.rz,
        ),
      // 1 dentro da elipse, 0 além da banda — smoothstep sem degrau.
      k0 =
        d <= 1
          ? 1
          : d >= 1 + FORT_PAD.band / FORT_PAD.rz
            ? 0
            : 1 - smooth(1, 1 + FORT_PAD.band / FORT_PAD.rz, d),
      // A lagoa do jogo (LAGOON) fica na franja do platô: o pad desliga
      // ali para a bacia e a praia manterem a batimetria original.
      kl = Math.hypot(
        (wx - LAGOON.x) / LAGOON.rx,
        (wz - LAGOON.z) / LAGOON.rz,
      ),
      k = k0 * smooth(1.0, 1.22, kl);
    let h = relief(wx, wz) * (1 - k) + FORT_PAD.y * k;
    // Bacia da lagoa do fort: escava até 2,2 m abaixo do pad com bancos
    // suaves — o GLB conforma o gramado a este terreno (o leito é a
    // própria grama do disco) e a lâmina nativa fica a pad − 0,55 m:
    // margem, praia e fundo de verdade, não uma mancha azul no chão.
    const dl = Math.hypot((wx - LG_FT.x) / LG_FT.rx, (wz - LG_FT.z) / LG_FT.rz);
    if (dl < 1.2)
      h -= (1 - smooth(0.3, 1.08, dl)) * 2.2;
    // Poça dos lírios: o pad achatou a bacia escavada em relief() (a poça
    // ficou DRY — só grama a 6,2). Re-escava DEPOIS do pad: prato de −2,2 m
    // no centro subindo a +1,2 na borda (praia acima da lâmina global em 0),
    // fundido de volta ao gramado do pad entre 1,0 e 1,35 do raio.
    const dp = Math.hypot(
      (wx - POND.x) / POND.rx,
      (wz - POND.z) / POND.rz,
    );
    if (dp < 1.35) {
      const prato = -2.2 + 3.4 * smooth(0, 1, dp),
        tp = 1 - smooth(1, 1.35, dp);
      h = h * (1 - tp) + prato * tp;
    }
    // REINO DOCE: conforma o relevo à grade de alturas do colisao_chao do
    // GLB (mesma fonte para malha, colisão e trilhas — o jogador anda no
    // chão do reino via terrainHeight, sem raycast por frame). Quadrado com
    // banda suave (distância Chebyshev normalizada), como o pad do fort.
    const dq = Math.max(
      Math.abs(wx - DOCE.x) / DOCE.meiaPiso,
      Math.abs(wz - DOCE.z) / DOCE.meiaPiso,
    );
    if (dq < 1 + DOCE.banda / DOCE.meiaPiso) {
      const kd =
        dq <= 1
          ? 1
          : 1 - smooth(1, 1 + DOCE.banda / DOCE.meiaPiso, dq);
      h = h * (1 - kd) + pisoReino(wx, wz) * kd;
    }
    // Praia da poça: tom de areia úmido no vértice (lê a mesma distância).
    HEIGHTS[z * ROW + x] = h;
  }
export function terrainHeight(x, z) {
  const u = clamp((x + HALF) / CELL, 0, GRID - 1e-7),
    v = clamp((z + HALF) / CELL, 0, GRID - 1e-7);
  const i = Math.floor(u),
    j = Math.floor(v),
    a = j * ROW + i,
    fx = u - i,
    fz = v - j;
  // Mesma diagonal NE–SO dos índices da malha, sem aproximação bilinear.
  return fx + fz <= 1
    ? HEIGHTS[a] +
        fx * (HEIGHTS[a + 1] - HEIGHTS[a]) +
        fz * (HEIGHTS[a + ROW] - HEIGHTS[a])
    : HEIGHTS[a + ROW + 1] +
        (1 - fx) * (HEIGHTS[a + ROW] - HEIGHTS[a + ROW + 1]) +
        (1 - fz) * (HEIGHTS[a + 1] - HEIGHTS[a + ROW + 1]);
}
// Biomas têm franjas, não fronteiras retas de célula. Ordem resolve transições.
export const HABITATS = [
  ["fruit", -104, -14, 38, 35],
  ["wood", -107, -64, 58, 39],
  ["mire", -61, 44, 43, 26],
  ["ember", -68, 93, 47, 38],
  ["waste", 102, -6, 60, 60],
  ["thieves", 75, 80, 44, 34],
  ["slime", 104, 47, 25, 22],
  ["candy", 81, -90, 44, 26], // r16: encosta sul do portão, fora da pegada
  ["ice", -1, -107, 80, 35],
  ["rock", -42, 17, 16, 9],
].map(([id, x, z, rx, rz]) => [id, x * PLAN, z * PLAN, rx * PLAN, rz * PLAN]);
export function habitatWeight(x, z, def) {
  const [, cx, cz, rx, rz] = def;
  return (
    1 -
    smooth(
      0.8,
      1.14,
      Math.hypot((x - cx) / rx, (z - cz) / rz) +
        0.035 * Math.sin(x * 0.087 + z * 0.06),
    )
  );
}
export function habitatAt(x, z) {
  let id = "grass";
  for (const def of HABITATS) if (habitatWeight(x, z, def) > 0.5) id = def[0];
  return id;
}
export const BIOMES = {
  grass: "Terras Gramadas",
  fruit: "Bosque das Amoras",
  wood: "Floresta Negra",
  mire: "Pântano",
  ember: "Reino de Fogo",
  waste: "Terras Baldias",
  thieves: "Baía dos Ladrões",
  slime: "Grutas de Geleca",
  candy: "Floresta de Algodão Doce",
  ice: "Cordilheira Gelada",
  rock: "Passagem da Rocha Vermelha",
};
// Posição do selo é um ponto visitável, não o centro sólido do monumento.
const places = [
  [
    "casa",
    "Casa na Árvore",
    "Casa",
    "01",
    -5,
    9,
    "#f8d275",
    "Colinas · ponto de encontro",
  ],
  [
    "lago",
    "Lago das Terras Gramadas",
    "Lago",
    "02",
    26,
    25,
    "#89dfd6",
    "Margem sul · água doce",
  ],
  [
    "doce",
    "Reino Doce",
    "Doce",
    "03",
    82.49,
    -101.81,
    "#ffafcc",
    "Portão principal do GLB · spawn",
  ],
  [
    "gelo",
    "Reino Gelado",
    "Gelo",
    "04",
    0,
    -97,
    "#aee7ff",
    "Colo da geleira · castelo do cume",
  ],
  [
    "negra",
    "Floresta Negra",
    "Bosque",
    "05",
    -101,
    -60,
    "#ccaee0",
    "Clareira das raízes torcidas",
  ],
  [
    "fruta",
    "Reino Fruta Silvestre",
    "Fruta",
    "06",
    -105,
    -10,
    "#f6a3bc",
    "Pomar da enseada ocidental",
  ],
  [
    "pantano",
    "Pântano das Lanternas",
    "Brejo",
    "07",
    -65,
    32,
    "#b3d58d",
    "Terra firme entre as poças",
  ],
  [
    "fogo",
    "Reino de Fogo",
    "Fogo",
    "08",
    -54,
    84,
    "#ffb084",
    "Caldeira · cidadela de basalto",
  ],
  [
    "limao",
    "Condado Limão",
    "Limão",
    "09",
    99,
    -5,
    "#ffdd80",
    "Estrada do arenito",
  ],
  [
    "ladroes",
    "Cidade dos Ladrões",
    "Cidade",
    "10",
    73,
    81,
    "#e9b391",
    "Praça dos toldos · costa sul",
  ],
  [
    "geleca",
    "Reino Geleca",
    "Gruta",
    "11",
    104,
    46,
    "#86eed0",
    "Galeria de limo · entrada pelo sul",
  ],
  [
    "nuvem",
    "Reino Nuvem",
    "Nuvem",
    "12",
    -59,
    -22,
    "#f0d7ff",
    "Terraço suspenso · 65 m",
  ],
  [
    "recife",
    "Arco do Recife",
    "Recife",
    "13",
    -144.1,
    54,
    "#87e4ea",
    "Enseada das velas · selo submerso",
  ],
];
export const POIS = places.map(
  ([id, name, short, code, x, z, color, note]) => ({
    id: "ooo." + id,
    name,
    short,
    code,
    x: x * PLAN,
    z: z * PLAN,
    color,
    note,
    y:
      id === "nuvem"
        ? CLOUD.y
        : id === "recife"
          ? terrainHeight(x * PLAN, z * PLAN) + 1
          : terrainHeight(x * PLAN, z * PLAN),
  }),
);
export function regionAt(x, y, z) {
  if (
    Math.hypot((x - CLOUD.x) / (25 * PLAN), (z - CLOUD.z) / (20 * PLAN)) < 1 &&
    y > CLOUD.y - 8
  )
    return "Reino Nuvem";
  for (const [isle, name] of [
    [TEMPLE, "Ilha do Templo"],
    [STEAM, "Ilha do Vapor"],
    ...SHINY.map((isle) => [isle, "Ilhas Brilhantes"]),
  ])
    if (Math.hypot((x - isle[0]) / isle[2], (z - isle[1]) / isle[3]) < 1.35)
      return name;
  if (
    terrainHeight(x, z) < -0.7 &&
    Math.hypot(x - LAGOON.x, z - LAGOON.z) > 17 * PLAN &&
    // a poça dos lírios é quintal, não mar
    Math.hypot(x - POND.x, z - POND.z) > POND.rx + 8 &&
    habitatAt(x, z) !== "mire"
  )
    return y < -1.5 ? "Recifes de Ooo" : "Mar de Ooo";
  return BIOMES[habitatAt(x, z)];
}
