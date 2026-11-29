// Carta em metros. +X = leste, -Z = norte; o mar é a cota zero.
// A grade é a fonte única da malha, da física, da batimetria e do atlas M.
export const HALF = 192,
  GRID = 160,
  CELL = (2 * HALF) / GRID;
// Nove células do CONTINENTE (não do retângulo de oceano). As seis faixas
// externas incluem também suas águas costeiras, até os extremos da grade.
export const CUT_X = [0, 60, 100, GRID],
  CUT_Z = [0, 62, 98, GRID];
export const SPAWN = Object.freeze({ x: 5, z: 40, yaw: Math.PI });
export const CLOUD = Object.freeze({ x: -62, z: -27, y: 65, rx: 16, rz: 11 });
export const SHORE = [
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
  [37, -126],
  [57, -117],
  [71, -103],
  [94, -99],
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
// Ilha mediana, ilhotes costeiros e baixios, independentes do retângulo continental.
export const ISLANDS = [
  [-152, 29, 13, 9, 6],
  [-162, 47, 8, 6, 5],
  [-132, 38, 6, 4, 3],
  [-170, -22, 7, 13, 6],
  [-117, 78, 7, 4, 3],
  [135, 100, 5, 4, 3],
  [24, 146, 11, 5, 4],
  [106, -118, 6, 5, 4],
];
export const VOLCANOES = [
  [-76, 87, 19, 25],
  [-58, 108, 13, 17],
  [-95, 104, 9, 13],
];
export const LAGOON = { x: 27, z: 12, rx: 13.5, rz: 8.7 };
export const MARSH = [
  [-59, 39, 14, 6],
  [-77, 48, 9, 6],
  [-46, 53, 7, 5],
];
const BASINS = [
  [LAGOON.x, LAGOON.z, LAGOON.rx, LAGOON.rz, 8],
  ...MARSH.map((p) => [...p, 3.6]),
];
export const ICE = { x: -3, z: -103 };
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
    0.8 * Math.sin(0.33 * x + 0.12 * z) * Math.cos(0.23 * z)
  );
}
function relief(x, z) {
  const coast = shoreDistance(x, z),
    hill = (cx, cz, rx, rz) =>
      Math.exp(-(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2));
  let land =
    4.2 +
    1.8 * Math.sin(x * 0.062 + z * 0.043) +
    1.5 * Math.cos(z * 0.084 - x * 0.021) +
    1.3 * hill(-16, 9, 14, 22);
  land +=
    32 * hill(ICE.x, ICE.z, 48, 33) +
    9 * hill(-35, -91, 18, 16) +
    11 * hill(43, -97, 32, 18) +
    8 * hill(-96, -68, 33, 24) +
    8 * hill(109, -18, 35, 32) +
    5 * hill(121, 54, 28, 13);
  // Ombro de chegada e rebaixo da margem: a água aparece entre a trilha e a Casa.
  land += 2.2 * hill(4, 42, 14, 10) - 3.8 * hill(18, 27, 12, 10);
  // Bancos de arenito e um dorso serrilhado quebram a forma de colina única.
  land +=
    7.5 * hill(121, 14, 14, 40) +
    5 * hill(74, -20, 13, 18) +
    4 * hill(88, 38, 17, 10);
  land +=
    (4 + 3 * Math.sin(0.19 * x)) * hill(-14, -109, 46, 9) +
    4 * hill(35, -101, 22, 9);
  for (const [cx, cz, r, h] of VOLCANOES) {
    const d = Math.hypot(x - cx, z - cz) / r;
    land +=
      h * clamp(1 - d) * smooth(0, 0.25, d) +
      h * 0.58 * (1 - smooth(0, 0.25, d));
  }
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
      : coast * 0.54 + (land - coast * 0.54) * smooth(0, 19, coast);
  for (const [cx, cz, rx, rz, peak] of ISLANDS)
    h = Math.max(
      h,
      Math.max(-20, peak * (1 - ((x - cx) / rx) ** 2 - ((z - cz) / rz) ** 2)),
    );
  return h;
}
const ROW = GRID + 1;
export const HEIGHTS = new Float32Array(ROW * ROW);
for (let z = 0; z < ROW; z++)
  for (let x = 0; x < ROW; x++)
    HEIGHTS[z * ROW + x] = relief(x * CELL - HALF, z * CELL - HALF);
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
  ["candy", 22, -53, 49, 31],
  ["ice", -1, -107, 80, 35],
];
export function habitatWeight(x, z, def) {
  const [, cx, cz, rx, rz] = def;
  return (
    1 -
    smooth(
      0.8,
      1.14,
      Math.hypot((x - cx) / rx, (z - cz) / rz) +
        0.035 * Math.sin(x * 0.13 + z * 0.09),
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
    22,
    -48,
    "#ffafcc",
    "Pátio de açúcar · duas portas",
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
    CLOUD.x + 3,
    CLOUD.z + 5,
    "#f0d7ff",
    "Terraço suspenso · 65 m",
  ],
  [
    "recife",
    "Arco do Recife",
    "Recife",
    "13",
    -150,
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
    x,
    z,
    color,
    note,
    y:
      id === "nuvem"
        ? CLOUD.y
        : id === "recife"
          ? terrainHeight(x, z) + 1
          : terrainHeight(x, z),
  }),
);
const trails = [
  [
    "casa",
    "walk",
    [
      [5, 40],
      [3, 25],
      [-4, 18],
      [-5, 9],
      [0, 1],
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
      [-146, 4],
    ],
  ],
  [
    "ilhas",
    "water",
    [
      [-148, 4],
      [-144, 17],
      [-139, 23],
      [-137, 31],
      [-141, 39],
      [-145, 45],
      [-150, 54],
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
  points,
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
        const t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz));
        best = Math.min(best, (x - a - dx * t) ** 2 + (z - b - dz * t) ** 2);
      }
  return Math.sqrt(best);
}
export function regionAt(x, y, z) {
  if (Math.hypot((x - CLOUD.x) / 25, (z - CLOUD.z) / 20) < 1 && y > CLOUD.y - 8)
    return "Reino Nuvem";
  if (
    terrainHeight(x, z) < -0.7 &&
    Math.hypot(x - LAGOON.x, z - LAGOON.z) > 17 &&
    habitatAt(x, z) !== "mire"
  )
    return y < -1.5 ? "Recifes de Ooo" : "Mar de Ooo";
  return BIOMES[habitatAt(x, z)];
}
