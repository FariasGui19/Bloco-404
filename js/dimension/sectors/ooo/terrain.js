import * as T from "../../../vendor/three.module.js";
import {
  HALF,
  GRID,
  CELL,
  CUT_X,
  CUT_Z,
  HEIGHTS,
  HABITATS,
  habitatWeight,
  ROUTES,
  LAGOON,
  VOLCANOES,
  STREAMS,
  LAVA,
  PLAN,
  P,
  clamp,
  smooth,
  routeDistance,
  terrainHeight as H,
  FORT_PAD,
} from "./geography.js";
const C = (s) => new T.Color(s),
  // Tom médio do gramado do disco em GLB (textura da base, medida do
  // arquivo): a malha do jogo funde para ele dentro do platô — a borda do
  // disco não contrasta com a grama vizinha (sem recorte circular de tons).
  fortGrass = C("#839644"),
  low = C("#95be61"),
  high = C("#bfd574"),
  sand = C("#e8d69b"),
  shelf = C("#a0c5a1"),
  deep = C("#598f90"),
  snow = C("#f4fbff");
const palette = Object.fromEntries(
  Object.entries({
    fruit: "#85a75d",
    wood: "#5c7566",
    mire: "#697e5b",
    ember: "#7a4c4c",
    waste: "#e2bb77",
    thieves: "#aeb675",
    slime: "#79aa89",
    candy: "#d9b49c",
    ice: "#daeef2",
    rock: "#c26a4f",
  }).map(([k, v]) => [k, C(v)]),
);
const hue = new T.Color(),
  chartDeep = C("#367b83"),
  bare = new Set(["ice", "ember", "waste", "slime", "rock"]);
// Cache cartográfico RGB: abrir a carta não reavalia polígonos nem biomas.
const inks = new Uint8Array(HEIGHTS.length * 3),
  colors = new Float32Array(HEIGHTS.length * 3),
  blades = new Float32Array(HEIGHTS.length);
const linearByte = (v) =>
  Math.round(
    255 * clamp(v < 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055),
  );
for (let j = 0; j <= GRID; j++)
  for (let i = 0; i <= GRID; i++) {
    const n = j * (GRID + 1) + i,
      h = HEIGHTS[n],
      x = i * CELL - HALF,
      z = j * CELL - HALF;
    const patches =
      (Math.sin(x * 0.14 + z * 0.1) +
        Math.cos(z * 0.25 - x * 0.08) +
        Math.sin(x * 0.43 + Math.cos(z * 0.12))) /
      3;
    hue.copy(low).lerp(high, clamp(0.48 + 0.49 * patches));
    let meadow = smooth(0.9, 2.5, h);
    for (const def of HABITATS) {
      const w = habitatWeight(x, z, def);
      if (w > 0) hue.lerp(palette[def[0]], w * 0.97);
      if (bare.has(def[0])) meadow *= 1 - w;
    }
    blades[n] = meadow;
    // Estratos do arenito e basalto: faixas por cota nas regiões nuas.
    const strata = 0.5 + 0.5 * Math.sin(h * 2.3 + Math.sin(x * 0.05) * 0.8);
    for (const def of HABITATS)
      if (def[0] === "waste" || def[0] === "ember" || def[0] === "rock") {
        const w = habitatWeight(x, z, def) * smooth(3, 7, h);
        if (w > 0) hue.multiplyScalar(1 + (strata - 0.5) * 0.16 * w);
      }
    // Neve só no alto: os picos ganham calota branca acima de 30 m.
    if (h > 28) hue.lerp(snow, smooth(28, 40, h) * 0.85);
    if (h < 2.1) hue.lerp(sand, 1 - smooth(0.6, 2.1, h));
    if (h < 0)
      hue.lerp(shelf, smooth(-0.1, 5, -h)).lerp(deep, smooth(4, 16, -h));
    // Anel das Terras Gramadas: o terreno acompanha o tom do disco do fort
    // (mesma elipse/falloff do HEIGHTS), desaparecendo no relevo natural.
    {
      const fd = Math.hypot(
        (x - FORT_PAD.x) / FORT_PAD.rx,
        (z - FORT_PAD.z) / FORT_PAD.rz,
      );
      const fk =
        fd <= 1
          ? 1
          : fd >= 1 + FORT_PAD.band / FORT_PAD.rx
            ? 0
            : 1 - smooth(1, 1 + FORT_PAD.band / FORT_PAD.rx, fd);
      if (fk > 0 && h > 2.1) hue.lerp(fortGrass, fk * 0.8);
    }
    const gx = (H(x + 1, z) - H(x - 1, z)) * 0.5,
      gz = (H(x, z + 1) - H(x, z - 1)) * 0.5;
    hue.multiplyScalar(
      clamp(1 + 0.12 * gx + 0.18 * gz + 0.07 * patches, 0.7, 1.19),
    );
    hue.toArray(colors, n * 3);
    if (h < 0) hue.set("#6ea8a2").lerp(chartDeep, smooth(0, 13, -h));
    inks[n * 3] = linearByte(hue.r);
    inks[n * 3 + 1] = linearByte(hue.g);
    inks[n * 3 + 2] = linearByte(hue.b);
  }
export function mapInk(x, z) {
  return (
    3 *
    (Math.round(clamp((z + HALF) / CELL, 0, GRID)) * (GRID + 1) +
      Math.round(clamp((x + HALF) / CELL, 0, GRID)))
  );
}
export const mapPalette = { inks, index: mapInk };

// Cada célula usa a diagonal de terrainHeight(), inclusive sob a água.
export function landscape(chunks, shadows) {
  const col = colors.slice();
  for (const [cx, cz, w, d] of shadows) {
    const ox = cx + 0.18 * w,
      oz = cz - 0.14 * d;
    for (
      let j = Math.max(0, Math.floor((oz - d + HALF) / CELL));
      j <= Math.min(GRID, Math.ceil((oz + d + HALF) / CELL));
      j++
    )
      for (
        let i = Math.max(0, Math.floor((ox - w + HALF) / CELL));
        i <= Math.min(GRID, Math.ceil((ox + w + HALF) / CELL));
        i++
      ) {
        const r = Math.hypot(
            (i * CELL - HALF - ox) / w,
            (j * CELL - HALF - oz) / d,
          ),
          k = (j * (GRID + 1) + i) * 3,
          t = 0.82 + 0.18 * smooth(0.04, 0.93, r);
        col[k] *= t;
        col[k + 1] *= t;
        col[k + 2] *= t;
      }
  }
  const mat = new T.MeshBasicMaterial({ vertexColors: true });
  const grass = new T.TextureLoader().load(
    new URL(
      "../../../../assets/sprites/terra-de-ooo/grama-de-ooo.png",
      import.meta.url,
    ).href,
    undefined,
    undefined,
    () => {
      mat.map = null;
      mat.needsUpdate = true;
    },
  );
  grass.wrapS = grass.wrapT = T.RepeatWrapping;
  grass.magFilter = T.NearestFilter;
  mat.map = grass;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute float meadow; varying float grassWeight;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ngrassWeight=meadow;",
      );
    shader.fragmentShader =
      "varying float grassWeight;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP\nfloat marks=texture2D(map,vMapUv).r;diffuseColor.rgb*=mix(1.,.68+.47*marks,grassWeight);\n#endif`,
      );
  };
  for (let rz = 0; rz < 3; rz++)
    for (let rx = 0; rx < 3; rx++) {
      const pos = [],
        tints = [],
        uv = [],
        meadow = [],
        idx = [],
        x0 = CUT_X[rx],
        z0 = CUT_Z[rz],
        row = CUT_X[rx + 1] - x0 + 1;
      for (let j = z0; j <= CUT_Z[rz + 1]; j++)
        for (let i = x0; i <= CUT_X[rx + 1]; i++) {
          const n = j * (GRID + 1) + i;
          pos.push(i * CELL - HALF, HEIGHTS[n], j * CELL - HALF);
          uv.push((i * CELL) / 7, (j * CELL) / 7);
          meadow.push(blades[n]);
          tints.push(col[3 * n], col[3 * n + 1], col[3 * n + 2]);
          if (j < CUT_Z[rz + 1] && i < CUT_X[rx + 1]) {
            const a = (j - z0) * row + i - x0;
            idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
          }
        }
      const g = surface(pos, tints, idx);
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.setAttribute("meadow", new T.Float32BufferAttribute(meadow, 1));
      const ch = chunks[rz * 3 + rx];
      ch.ground = new T.Mesh(g, mat);
      ch.group.add(ch.ground);
      // Duas indexações sobre os mesmos atributos. A malha distante conserva
      // TODOS os vértices externos; trocar LOD de um quadrante não abre fendas.
      // Blocos 4×4 cujo leque erraria mais de 0,6 m (picos, cristas, falésias)
      // ficam em resolução cheia; o leque vizinho inclui os vértices da aresta
      // compartilhada, então não há junções em T nem frestas nas encostas.
      const far = [],
        W = row - 1,
        D = CUT_Z[rz + 1] - z0,
        at = (x, z) => z * row + x,
        B = 8,
        bw = Math.ceil(W / B),
        bd = Math.ceil(D / B),
        fine = new Uint8Array(bw * bd),
        hy = (v) => pos[v * 3 + 1];
      for (let bj = 0; bj < bd; bj++)
        for (let bi = 0; bi < bw; bi++) {
          const i = bi * B,
            j = bj * B,
            xe = Math.min(W, i + B),
            ze = Math.min(D, j + B);
          if (xe - i < 2 || ze - j < 2) {
            fine[bj * bw + bi] = 1;
            continue;
          }
          // Erro do leque: bilinear dos cantos e do centro contra cada vértice.
          const h00 = hy(at(i, j)),
            h10 = hy(at(xe, j)),
            h01 = hy(at(i, ze)),
            h11 = hy(at(xe, ze));
          let err = 0;
          for (let b = j; b <= ze && err <= 2; b++)
            for (let a = i; a <= xe; a++) {
              const u = (a - i) / (xe - i),
                v = (b - j) / (ze - j),
                bil =
                  h00 * (1 - u) * (1 - v) +
                  h10 * u * (1 - v) +
                  h01 * (1 - u) * v +
                  h11 * u * v;
              err = Math.max(err, Math.abs(hy(at(a, b)) - bil));
            }
          if (err > 2) fine[bj * bw + bi] = 1;
        }
      const isFine = (bi, bj) =>
        bi >= 0 && bj >= 0 && bi < bw && bj < bd && fine[bj * bw + bi] === 1;
      for (let bj = 0; bj < bd; bj++)
        for (let bi = 0; bi < bw; bi++) {
          const i = bi * B,
            j = bj * B,
            xe = Math.min(W, i + B),
            ze = Math.min(D, j + B);
          if (isFine(bi, bj)) {
            for (let b = j; b < ze; b++)
              for (let a = i; a < xe; a++) {
                const v = at(a, b);
                far.push(v, v + row, v + 1, v + 1, v + row, v + row + 1);
              }
            continue;
          }
          const ring = [],
            west = i === 0 || isFine(bi - 1, bj),
            south = ze === D || isFine(bi, bj + 1),
            east = xe === W || isFine(bi + 1, bj),
            north = j === 0 || isFine(bi, bj - 1);
          ring.push(at(i, j));
          if (west) for (let z = j + 1; z < ze; z++) ring.push(at(i, z));
          ring.push(at(i, ze));
          if (south) for (let x = i + 1; x < xe; x++) ring.push(at(x, ze));
          ring.push(at(xe, ze));
          if (east) for (let z = ze - 1; z > j; z--) ring.push(at(xe, z));
          ring.push(at(xe, j));
          if (north) for (let x = xe - 1; x > i; x--) ring.push(at(x, j));
          const mid = at((i + xe) >> 1, (j + ze) >> 1);
          for (let k = 0; k < ring.length; k++)
            far.push(mid, ring[k], ring[(k + 1) % ring.length]);
        }
      ch.farTriangles = far.length / 3;
      const fg = new T.BufferGeometry();
      for (const [name, attr] of Object.entries(g.attributes))
        fg.setAttribute(name, attr);
      fg.setIndex(far);
      ch.distantGround = new T.Mesh(fg, mat);
      ch.distantGround.visible = false;
      ch.group.add(ch.distantGround);
      ch.landBounds = {
        x: x0 * CELL - HALF,
        z: z0 * CELL - HALF,
        x2: CUT_X[rx + 1] * CELL - HALF,
        z2: CUT_Z[rz + 1] * CELL - HALF,
      };
    }
}
function surface(pos, col, idx) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
export function paths() {
  // A rede vira nove malhas (uma por quadrante): o frustum culling do render
  // descarta os trechos fora da vista em vez de desenhar o mapa inteiro.
  const bags = Array.from({ length: 9 }, () => ({ pos: [], col: [], idx: [] })),
    slot = (x, z) =>
      3 * (z < -96 ? 0 : z < 96 ? 1 : 2) + (x < -108 ? 0 : x < 108 ? 1 : 2);
  // Interior do platô das Terras Gramadas: as estradas de terra do mapa
  // NÃO entram — o disco do GLB já tem os próprios caminhos (pedras) e a
  // faixa cortava a Casa na Árvore e a lagoa. A rota continua caminhável
  // (lógica/testes); só a pintura desce do gramado.
  const foraDoPlato = (x, z) =>
    Math.hypot((x - FORT_PAD.x) / FORT_PAD.rx, (z - FORT_PAD.z) / FORT_PAD.rz) >=
    0.94;
  function strip(points, width, color, rim, offset = 0) {
    const samples = [];
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1],
        [x, z] = points[i],
        n = Math.ceil(Math.hypot(x - a, z - b) / 2);
      for (let k = 0; k < n; k++)
        samples.push([a + ((x - a) * k) / n, b + ((z - b) * k) / n]);
    }
    samples.push(points.at(-1));
    let last = null,
      prev = samples[0],
      cur = slot(prev[0], prev[1]);
    const edge = C(rim),
      fill = C(color),
      tmp = C(color);
    for (let i = 0; i < samples.length; i++) {
      const [x, z] = samples[i];
      // Rompe a cadeia dentro do platô: sem vértices, sem triângulos — a
      // faixa retoma exatamente onde o platô termina.
      if (!foraDoPlato(x, z)) {
        last = null;
        prev = samples[i];
        continue;
      }
      const [ax, az] = samples[Math.max(0, i - 1)],
        [bx, bz] = samples[Math.min(i + 1, samples.length - 1)],
        d = Math.hypot(bx - ax, bz - az) || 1;
      const dx = (bz - az) / d,
        dz = (ax - bx) / d,
        w = width * (1 + 0.09 * Math.sin(0.43 * x + 0.21 * z));
      // Costura a fronteira entre quadrantes: semeia o novo saco com o par
      // do exemplo anterior, para a faixa cruzar a emenda sem falha.
      const next = slot(x, z);
      if (next !== cur) {
        const bag = bags[next],
          [px, pz] = prev,
          pd = Math.hypot(x - px, z - pz) || 1,
          pdx = (z - pz) / pd,
          pdz = (px - x) / pd;
        last = bag.pos.length / 3;
        for (const f of [-1, 1]) {
          bag.pos.push(
            px + pdx * width * f,
            H(px, pz) + 0.065 + offset,
            pz + pdz * width * f,
          );
          bag.col.push(fill.r, fill.g, fill.b);
        }
        cur = next;
      }
      const bag = bags[cur],
        base = bag.pos.length / 3;
      for (const f of [-1, 0, 1]) {
        const X = x + dx * w * f,
          Z = z + dz * w * f;
        bag.pos.push(X, H(X, Z) + 0.065 + offset, Z);
        tmp
          .copy(Math.abs(f) === 1 ? edge : fill)
          .multiplyScalar(0.98 + 0.04 * Math.cos(x * 0.54 + z * 0.23));
        bag.col.push(tmp.r, tmp.g, tmp.b);
      }
      if (last !== null)
        for (let k = 0; k < 2; k++)
          bag.idx.push(
            last + k,
            base + k,
            last + k + 1,
            last + k + 1,
            base + k,
            base + k + 1,
          );
      last = base;
      prev = samples[i];
      if (offset === 0 && i % 7 === 2) {
        const side = Math.sin(i * 7.2 + x * 0.91) * 0.76,
          X = x + side * w * dx,
          Z = z + side * w * dz;
        const start = bag.pos.length / 3;
        tmp.copy(fill).multiplyScalar(i % 3 ? 0.89 : 1.07);
        for (const [u, v] of [
          [-0.17, -0.04],
          [0.09, -0.09],
          [0.24, 0.025],
          [-0.04, 0.07],
        ]) {
          bag.pos.push(X + u, H(X + u, Z + v) + 0.092, Z + v);
          bag.col.push(tmp.r, tmp.g, tmp.b);
        }
        bag.idx.push(start, start + 2, start + 1, start, start + 3, start + 2);
      }
    }
  }
  for (const r of ROUTES)
    if (r.mode === "walk") {
      const [tone, rim] =
        r.id === "gelo"
          ? ["#c0cbaf", "#a4bbad"]
          : r.id === "baldias" || r.id === "gruta"
            ? ["#e3bb86", "#c69c6b"]
            : ["#ddbd7c", "#b6a365"];
      strip(r.points, r.id === "casa" ? 1.68 : 1.24, tone, rim);
    }
  strip(
    [
      [17, -107],
      [17, -101],
      [20, -96],
      [21, -90],
      [25, -86],
      [26, -83],
    ].map(([x, z]) => P(x, z)),
    3.2,
    "#b4dde0",
    "#cdded9",
    0.065,
  );
  for (const [x, z, r] of VOLCANOES) {
    const p = [
      [x, z],
      [x + 2, z + 3],
      [x + 4, z + 5],
      [x + 3, z + 8],
      [x + 5, z + 10],
      [x + 6, z + r * 0.9],
      [x + 8, z + r * 1.02],
    ];
    strip(p, 0.9, "#ed6a34", "#704843", 0.055);
    strip(p, 0.3, "#ffc653", "#f39337", 0.13);
  }
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  return bags
    .filter((b) => b.idx.length)
    .map((b) => new T.Mesh(surface(b.pos, b.col, b.idx), mat));
}
export function ocean() {
  // Só submete células que podem conter água. A profundidade por vértice gera
  // a linha de arrebentação também nas praias, no lago e nos pequenos brejos.
  const pos = [],
    depth = [],
    wetland = [],
    idx = [];
  for (let j = 0; j <= GRID; j++)
    for (let i = 0; i <= GRID; i++) {
      const a = j * (GRID + 1) + i;
      pos.push(i * CELL - HALF, 0.014, j * CELL - HALF);
      depth.push(-HEIGHTS[a]);
      wetland.push(
        1 -
          smooth(
            0.72,
            1,
            Math.hypot(
              (i * CELL - HALF + 61 * PLAN) / (37 * PLAN),
              (j * CELL - HALF - 44 * PLAN) / (21 * PLAN),
            ),
          ),
      );
    }
  // Blocos profundos são coplanares. Quatro cantos bastam; a costa mantém a
  // grade fina. Nove malhas (uma por quadrante) compartilham os atributos: o
  // frustum culling descarta o mar fora da vista em vez de desenhar a costa
  // inteira do continente a cada quadro.
  const row = GRID + 1,
    sea = Array.from({ length: 9 }, () => []),
    bucket = (i, j) =>
      3 * (j < 140 ? 0 : j < 220 ? 1 : 2) + (i < 135 ? 0 : i < 225 ? 1 : 2);
  for (let j = 0; j < GRID; j += 4)
    for (let i = 0; i < GRID; i += 4) {
      let hi = -Infinity;
      for (let z = j; z <= j + 4; z++)
        for (let x = i; x <= i + 4; x++)
          hi = Math.max(hi, HEIGHTS[z * row + x]);
      const idx = sea[bucket(i, j)];
      // O mar profundo é coplanaar: blocos 8×8 sem perda visual. A faixa de
      // gradiente (4×4) e a espuma (grade fina) conservam a resolução.
      // Bacias INTERIORES (lagoa) ficam FORA do merge: a batimetria
      // interpolada em triângulos de 16–31 m criava facetas retas claras
      // sobre a água (as "formas geométricas" vistas de cima).
      const bx = (i + 4) * CELL - HALF,
        bz = (j + 4) * CELL - HALF,
        emLagoa =
          Math.hypot(
            (bx - LAGOON.x) / (LAGOON.rx + 14),
            (bz - LAGOON.z) / (LAGOON.rz + 14),
          ) < 1.25;
      if (!emLagoa && hi < -4) {
        const a = j * row + i,
          e = Math.min(i + 8, GRID),
          f = Math.min(j + 8, GRID),
          k = f * row + e;
        idx.push(a, k, a + (e - i), a + (e - i), k, k - (e - i));
        i = Math.min(i + 8, GRID) - 1;
        continue;
      }
      // A espuma vive onde a profundidade fica entre ~0,3 e 0,5 m; abaixo
      // disso a cor já é gradiente — blocos podem ser mesclados (exceto na
      // lagoa, pelos mesmos motivos do bloco 8×8 acima).
      if (!emLagoa && hi < -0.35) {
        const a = j * row + i;
        idx.push(a, a + 4 * row, a + 4, a + 4, a + 4 * row, a + 4 * row + 4);
        continue;
      }
      for (let z = j; z < j + 4; z++)
        for (let x = i; x < i + 4; x++) {
          const a = z * row + x;
          if (
            Math.min(
              HEIGHTS[a],
              HEIGHTS[a + 1],
              HEIGHTS[a + row],
              HEIGHTS[a + row + 1],
            ) <= 0.1
          )
            idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
        }
    }
  const g = (idx) => {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("wetland", new T.Float32BufferAttribute(wetland, 1));
    geo.setAttribute("bathymetry", new T.Float32BufferAttribute(depth, 1));
    geo.setIndex(idx);
    return geo;
  };
  const uniforms = {
    uTime: { value: 0 },
    sub: { value: 0 },
    mist: { value: C("#c9e4d8") },
    shallow: { value: C("#73d5ba") },
    deep: { value: C("#329aa7") },
    foam: { value: C("#e0f5d9") },
    // clima do ecossistema (preenchidos por criarEcossistema)
    uChuva: { value: 0 },
    uVento: { value: 0.22 },
    uDiaLuz: { value: 1 }, // luz do mundo (noite escurece a água)
    uAguaLuz: { value: 1 }, // piso extra da água (noite afunda mais — colorspace realça escuros)
  };
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `attribute float wetland,bathymetry; varying float marsh,dep; varying vec2 loc; varying float dist; void main(){marsh=wetland;dep=bathymetry;loc=position.xz;vec4 mv=modelViewMatrix*vec4(position,1.);dist=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uTime,sub,uChuva,uDiaLuz,uAguaLuz;uniform vec3 mist,shallow,deep,foam;varying float marsh,dep;varying vec2 loc;varying float dist;void main(){float t=uTime*.70;float s=sin(loc.y*1.24+sin(loc.x*.49+t)*.8+t);float w=sin(loc.y*3.8+sin(loc.x*.93-t)*.7+t+sin(loc.x*2.1)*.9);float ripple=smoothstep(.94,.998,w)*smoothstep(.48,.98,sin(loc.x*1.07+loc.y*.39+sin(loc.y*1.9)*1.3+t))*(1.-smoothstep(38.,95.,dist));float edge=(1.-smoothstep(.08,.26,abs(dep-.46-.18*s)))*.78;float gotas=uChuva*smoothstep(.86,1.,sin(loc.x*9.7+sin(loc.y*7.3+uTime*11.)*1.2)*sin(loc.x*13.1-loc.y*8.9-uTime*13.))*(1.-smoothstep(26.,70.,dist));vec3 c=mix(shallow,deep,smoothstep(.2,13.,dep));c=mix(c,vec3(.095,.17,.117),marsh*.88);c=mix(c,foam,clamp(edge+ripple*.57+gotas*.4,0.,1.)*(1.-marsh*.85));c*=uDiaLuz*uAguaLuz;c=mix(c,mist,smoothstep(140.,500.,dist)*.89);c=mix(c,shallow,.18*sub);gl_FragColor=vec4(c,mix(.74,.96,smoothstep(.4,6.,dep))-.15*sub);\n#include <colorspace_fragment>\n}`,
  });
  // Continuação até o horizonte, sem plano translúcido sobreposto no continente.
  const hpos = [],
    hdep = [],
    hwet = [],
    hidx = [];
  for (const [a, b, c, d] of [
    [-900, -900, -HALF, 900],
    [HALF, -900, 900, 900],
    [-HALF, -900, HALF, -HALF],
    [-HALF, HALF, HALF, 900],
  ]) {
    const n = hpos.length / 3;
    hpos.push(a, 0, b, c, 0, b, a, 0, d, c, 0, d);
    hdep.push(22, 22, 22, 22);
    hwet.push(0, 0, 0, 0);
    hidx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
  }
  const hg = new T.BufferGeometry();
  hg.setAttribute("position", new T.Float32BufferAttribute(hpos, 3));
  hg.setAttribute("wetland", new T.Float32BufferAttribute(hwet, 1));
  hg.setAttribute("bathymetry", new T.Float32BufferAttribute(hdep, 1));
  hg.setIndex(hidx);
  return {
    meshes: sea
      .map((idx) => idx.length && new T.Mesh(g(idx), mat))
      .filter(Boolean),
    horizon: new T.Mesh(hg, mat),
    uniforms,
  };
}

// Lâmina dos riachos: fita rasa sobre o leito escavado, sempre abaixo da
// margem mais baixa. Não é água de nado (o modo NADO pertence ao mar).
export function streams() {
  return ribbon(
    STREAMS,
    2.5,
    `float edge=abs(vFlow.x-.5)*2.;float s=sin(vFlow.y*.9-uTime*3.2+sin(vFlow.x*7.)*1.4);float streak=smoothstep(.86,.99,s)*(1.-edge);vec3 c=mix(vec3(.36,.78,.76),vec3(.22,.6,.66),1.-edge);c=mix(c,vec3(.9,.98,.95),streak*.7+smoothstep(.72,1.,edge)*.55);gl_FragColor=vec4(c,.82-.2*edge);`,
  );
}
// Fosso de lava do Reino de Fogo: a mesma fita, em magma pulsante com crosta
// escura nas margens. Só visual (a vala é seca para a física).
export function lava() {
  return ribbon(
    [LAVA],
    3.3,
    `float edge=abs(vFlow.x-.5)*2.;float s=sin(vFlow.y*.35-uTime*.9+sin(vFlow.x*6.+vFlow.y*.2)*1.6);float crust=smoothstep(.35,.95,sin(vFlow.y*1.7+vFlow.x*9.)*.5+.5)*.55+smoothstep(.62,.95,edge);vec3 hot=mix(vec3(1.,.42,.08),vec3(1.,.86,.3),smoothstep(.2,1.,s)*(1.-edge));vec3 c=mix(hot,vec3(.22,.1,.12),clamp(crust,0.,.85));gl_FragColor=vec4(c,.97);`,
    5.5,
  );
}
function ribbon(lines, width, shade, gap = 0) {
  const pos = [],
    flow = [],
    idx = [];
  for (const line of lines) {
    const samples = [];
    for (let i = 1; i < line.length; i++) {
      const [a, b] = line[i - 1],
        [x, z] = line[i],
        n = Math.ceil(Math.hypot(x - a, z - b) / 1.4);
      for (let k = 0; k < n; k++)
        samples.push([a + ((x - a) * k) / n, b + ((z - b) * k) / n]);
    }
    samples.push(line.at(-1));
    let last = -1,
      run = 0;
    for (let i = 0; i < samples.length; i++) {
      const [x, z] = samples[i],
        [ax, az] = samples[Math.max(0, i - 1)],
        [bx, bz] = samples[Math.min(i + 1, samples.length - 1)],
        d = Math.hypot(bx - ax, bz - az) || 1,
        nx = (bz - az) / d,
        nz = (ax - bx) / d,
        w = width + 0.35 * Math.sin(i * 0.37);
      if (i) run += Math.hypot(x - samples[i - 1][0], z - samples[i - 1][1]);
      const y =
        Math.min(
          H(x, z) + 0.62,
          H(x + nx * w, z + nz * w),
          H(x - nx * w, z - nz * w),
        ) - 0.08;
      if (H(x, z) < 0.15 || y < 0.12 || (gap && routeDistance(x, z) < gap)) {
        last = -1;
        continue;
      }
      const base = pos.length / 3;
      pos.push(x + nx * w, y, z + nz * w, x - nx * w, y, z - nz * w);
      flow.push(0, run, 1, run);
      if (last >= 0) idx.push(last, base, last + 1, last + 1, base, base + 1);
      last = base;
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("flow", new T.Float32BufferAttribute(flow, 2));
  g.setIndex(idx);
  const uniforms = T.UniformsUtils.merge([
    T.UniformsLib.fog,
    { uTime: { value: 0 } },
  ]);
  const mat = new T.ShaderMaterial({
    uniforms,
    fog: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    vertexShader: `attribute vec2 flow;varying vec2 vFlow;\n#include <fog_pars_vertex>\nvoid main(){vFlow=flow;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `uniform float uTime;varying vec2 vFlow;\n#include <fog_pars_fragment>\nvoid main(){${shade}\n#include <colorspace_fragment>\n#include <fog_fragment>\n}`,
  });
  return { mesh: new T.Mesh(g, mat), uniforms };
}
