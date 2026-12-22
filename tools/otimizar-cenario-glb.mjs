// Otimizador do diorama `assets/models/cenario.glb` (Sketchfab, 178k tris,
// 691 primitivas, 49,8 MB) para uso em jogo: reduz triângulos por classe de
// material, funde primitivas em poucos buckets de desenho (uma chamada por
// material texturizado + um bucket único com vertex colors para os cores
// sólidos), reempacota as texturas já redimensionadas (`.qa/glb-tex/`,
// gerado por Python/PIL) e ESCREVE A GEOMETRIA JÁ EM COORDENADAS DE JOGO:
// 1 unidade GLB vira SCALE metros, com o gramado (disco-base) conformado ao
// terreno real via terrainHeight() — a base acompanha a duna e mergulha na
// poça natural. Também rasteriza a rampa espiral em células-degrau de
// colisão, mede tronco/copa/altura para as metas de fidelidade e emite o
// módulo estático `js/dimension/sectors/ooo/treefort-glb-data.js` (usado
// pelo jogo em tempo de import — sem fetch, sem dependência assíncrona).
//
// Uso: node tools/otimizar-cenario-glb.mjs
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { NodeIO, Document, Accessor } from "./vendor/gt/core.js";
import { MeshoptSimplifier } from "../tools/vendor/meshopt_simplifier.js";
import * as T from "../js/vendor/three.module.js";
import {
  terrainHeight,
  FORT_PAD,
} from "../js/dimension/sectors/ooo/geography.js";

// ---- Parâmetros de fidelidade (faixas acordadas) ----
// Altura total 45–60 m, copa 30–40 m, tronco na base 10–15 m.
// O diorama tem 1,6 u de altura e ~1,15 u de folhagem → S = 34 crava
// 54,4 m / 39 m / ~10–11 m (faixa central das três).
const SCALE = 34;
// Ancoragem: mesma âncora do fort procedural (P(-8,-1)) — POIs, rotas,
// missão da Maré e gatilhos de névoa continuam válidos.
const ANCHOR = [-24, -3];
const LIFT = 0.12; // tapete de grama 12 cm acima do terreno
const CELL = 1.1; // célula-degrau da rampa (m) — vizinho a 0,38 do teste

const SRC = "assets/models/cenario.glb";
// Prims quebrados no export do Sketchfab (superfícies-fio esticadas para
// longe do diorama — invisíveis de perto, sujam a AABB e o frustum culling).
const DROP_MESHES = new Set([
  "extrudedSurface1_blinn16_0", // "cachoeira" esticada (jogo tem streams)
  "pCone1_blinn16_0", // chaminé antiga do diorama: flutua sobre a copa
  "pCylinder93_blinn16_0", // (corpo) — órfã da cachoeira dropada
  "pCylinder94_blinn16_0", // (aro) — idem
  "pCube227_blinn41_0",
  "pCube237_blinn25_0",
  "pCylinder245_BLACK_0",
]);
// Materiais dropados por inteiro: 8 = bridgeblinn (deck-ponte oeste a
// ~7,5 m) — corta a vista da casa desde a clareira e a borda do lago;
// a ponte de pedra/raiz e a rampa espiral ficam.
const DROP_MATS = new Set([8]);
const OUT_GLB = "assets/models/cenario-otimizado.glb";
const OUT_DATA = "js/dimension/sectors/ooo/treefort-glb-data.js";
const TEX_DIR = ".qa/glb-tex";

// Alvos de triângulos por material (index de material → tris finais).
// Estruturas próximas (tronco, rampa, copa) mantêm mais detalhe; props
// pequenos e arbustos (JakeBlinn = 54,7k tris!) caem agressivamente.
const TRI_TARGET = {
  0: 14000, // trunkblinn: tronco + rampa espiral
  1: 2600, // treeblinn: folhagem da copa
  6: 2000, // teleblinnn: torres/pods
  7: 3500, // blinn10
  13: 4500, // blinn51
  28: 8000, // JakeBlinn: 81 prims (arbustos + Jake) — maior peso
  29: 2500, // blinn31 (arbustos)
  16: 1800, // blinn16 (cachoeira)
  20: 1500, // blinn17
  33: 2000, // BLACK (postes)
  17: 1300, // blinn4
  30: 1200, // blinn30
};
const DEFAULT_RATIO = 0.6; // materiais pequenos: mantém 60%

// Matiz aproximada para fundir materiais sem textura num único bucket com
// vertex colors (uma chamada de desenho para ~19 materiais de cor sólida).
function hueBucket([r, g, b]) {
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min;
  if (d < 0.06) return max < 0.16 ? "dark" : max > 0.62 ? "white" : "gray";
  if (r >= g && r >= b) return g > r * 0.72 && max < 0.5 ? "brown" : "red";
  if (g >= r && g >= b) return "green";
  if (b >= r && b >= g) return "blue";
  return "yellow";
}

// ---- 1. Parse do GLB ----
function parseGlb(path) {
  const buf = readFileSync(path);
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error("não é GLB");
  const total = dv.getUint32(8, true);
  let off = 12,
    json = null,
    binStart = 0;
  while (off < total) {
    const len = dv.getUint32(off, true),
      type = dv.getUint32(off + 4, true),
      st = off + 8;
    if (type === 0x4e4f534a) json = JSON.parse(buf.slice(st, st + len).toString("utf8"));
    else if (type === 0x004e4942) binStart = st;
    off = st + len + (len % 4);
  }
  return { json, bin: buf.subarray(binStart, binStart + dv.getUint32(16 + 8, true) || buf.length - binStart) };
}

// Leitor de accessors (só os tipos presentes neste arquivo).
const COMPS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function readAccessor(json, bin, idx) {
  const a = json.accessors[idx];
  const bv = json.bufferViews[a.bufferView];
  const at = bin.byteOffset + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const n = a.count * COMPS[a.type];
  let out;
  if (a.componentType === 5126) out = new Float32Array(bin.buffer, at, n);
  else if (a.componentType === 5123) out = new Uint16Array(bin.buffer, at, n);
  else if (a.componentType === 5125) out = new Uint32Array(bin.buffer, at, n);
  else if (a.componentType === 5121) out = new Uint8Array(bin.buffer, at, n);
  else throw new Error("componentType " + a.componentType);
  return { data: out, min: a.min, max: a.max };
}

const { json } = parseGlb(SRC);
const binBuf = readFileSync(SRC);
// bin real: localizar chunk BIN de novo (parseGlb acima já guardou json)
let _off = 12,
  _bin = null;
{
  const dv = new DataView(binBuf.buffer, binBuf.byteOffset, binBuf.byteLength);
  const total = dv.getUint32(8, true);
  while (_off < total) {
    const len = dv.getUint32(_off, true),
      type = dv.getUint32(_off + 4, true),
      st = _off + 8;
    if (type === 0x004e4942) _bin = binBuf.subarray(st, st + len);
    _off = st + len + (len % 4);
  }
}
const acc = (i) => readAccessor(json, _bin, i);

// ---- 2. Caminhada dos nós: coleta primitivas com matriz de mundo ----
const V = T.Vector3,
  Q = T.Quaternion;
const mats = json.materials,
  meshes = json.meshes;
const prims = []; // {mat, tris, pos, nor, uv, idx, mat4}
{
  // NÃO há guard "seen" aqui: o export INSTÂNCIA meshes/nodes sob múltiplos
  // pais (ex.: o próprio tronco reaproveita o cilindro do disco com outra
  // escala). Cada caminho de pai tem matriz de mundo própria e precisa ser
  // coletado. Guard de ciclo por CAMINHO evita loops parentais malformados.
  const ancestry = new Set();
  const walk = (ni, parent) => {
    if (ancestry.has(ni)) return;
    ancestry.add(ni);
    const n = json.nodes[ni] ?? {};
    const L = new T.Matrix4();
    if (n.matrix) L.fromArray(n.matrix);
    else
      L.compose(
        new V().fromArray(n.translation ?? [0, 0, 0]),
        new Q().fromArray(n.rotation ?? [0, 0, 0, 1]),
        new V().fromArray(n.scale ?? [1, 1, 1]),
      );
    const world = new T.Matrix4().multiplyMatrices(parent, L);
    if (n.mesh !== undefined) {
      if (meshes[n.mesh].name === "pCylinder40_blinn9_0")
        console.log(`  MAT40 [${Array.from(world.elements).map((v) => +v.toFixed(4))}]`);
      if (DROP_MESHES.has(meshes[n.mesh].name)) return;

      for (const p of meshes[n.mesh].primitives) {
        if (DROP_MATS.has(p.material ?? 0)) continue;
        const P = acc(p.attributes.POSITION),
          N = acc(p.attributes.NORMAL),
          U = acc(p.attributes.TEXCOORD_0);
        const I = p.indices !== undefined ? acc(p.indices).data : null;
        prims.push({
          mat: p.material,
          meshName: meshes[n.mesh].name,
          tris: (I ? I.length : P.data.length / 3) / 3,
          pos: P.data,
          nor: N.data,
          uv: U.data,
          idx: I,
          mat4: world,
          decl: [P.min, P.max], // AABB declarado — exports trazem lixo além dele
        });
      }
    }
    for (const c of n.children ?? []) walk(c, world);
    ancestry.delete(ni);
  };
  for (const r of json.scenes[json.scene ?? 0].nodes) walk(r, new T.Matrix4());
}
console.log(`primitivas coletadas: ${prims.length}`);
// Distribui o alvo TOTAL do material entre suas primitivas, proporcional
// ao tamanho de cada uma (o alvo é por material, a simplificação é por prim).
const matRatio = {};
{
  const tot = {};
  for (const p of prims) tot[p.mat] = (tot[p.mat] ?? 0) + p.tris;
  for (const [k, total] of Object.entries(tot))
    matRatio[k] = TRI_TARGET[k] !== undefined ? Math.max(0.05, Math.min(1, TRI_TARGET[k] / total)) : DEFAULT_RATIO;
}

// AABB de cada primitiva em unidades GLB (mundo do nó).
for (const p of prims) {
  const mn = new V(1e9, 1e9, 1e9),
    mx = new V(-1e9, -1e9, -1e9);
  for (let i = 0; i < p.pos.length; i += 3) {
    const v = new V(p.pos[i], p.pos[i + 1], p.pos[i + 2]).applyMatrix4(p.mat4);
    mn.min(v);
    mx.max(v);
  }
  p.aabb = { mn, mx };
}

// ---- 3. Classificação ----
// Gramado = material 11 (blinn9, disco-base). O topo do tapete é o QUANTIL
// 97,5% dos y dos vértices (robusto: exports podem ter lixo acima do disco).
const lawnGroup = prims.filter((p) => p.mat === 11);
if (!lawnGroup.length) throw new Error("disco-base não encontrado (mat 11)");
let slabTop = 0.012; // substituído pelo quantil dos vértices abaixo
{
  const ys = [];
  for (const p of lawnGroup)
    for (const vi of p.idx ?? []) {
      const wy0 =
        p.pos[vi * 3] * p.mat4.elements[1] +
        p.pos[vi * 3 + 1] * p.mat4.elements[5] +
        p.pos[vi * 3 + 2] * p.mat4.elements[9] +
        p.mat4.elements[13];
      ys.push(wy0);
    }
  ys.sort((a, b) => a - b);
  slabTop = ys[Math.floor(ys.length * 0.975)];
}
console.log(`gramado: topo (q97.5) y=${slabTop.toFixed(3)} u`);

// Eixo do tronco: centro do maior prim trunkblinn (pDisc1, o cilindro alto).
const trunkPrims = prims.filter((p) => p.mat === 0);
let axis = [0, 0];
{
  let best = null,
    bestVol = 0;
  for (const p of trunkPrims) {
    const s = p.aabb.mx.clone().sub(p.aabb.mn);
    const vol = s.x * s.y * s.z;
    if (s.y > 0.25 && vol > bestVol) {
      bestVol = vol;
      best = p;
    }
  }
  if (best) {
    const c = best.aabb.mn.clone().add(best.aabb.mx).multiplyScalar(0.5);
    axis = [c.x, c.z];
  }
}
console.log(`eixo do tronco (u): ${axis.map((v) => v.toFixed(2))}`);

// Rampa: trunkblinn fora do eixo + passarelas (bridgeblinn).
const isRamp = (p) => p.mat === 8 || (p.mat === 0 && Math.hypot(
  (p.aabb.mn.x + p.aabb.mx.x) / 2 - axis[0],
  (p.aabb.mn.z + p.aabb.mx.z) / 2 - axis[1],
) > 0.14);
const rampPrims = prims.filter(isRamp);
console.log(`rampa: ${rampPrims.length} prims, ${Math.round(rampPrims.reduce((a, p) => a + p.tris, 0))} tris`);

// Galpão da base (para a entrada "cabana"): maior prim shedblinn/NewShed.
let shed = null,
  shedVol = 0;
for (const p of prims.filter((p) => p.mat === 14 || p.mat === 2)) {
  const s = p.aabb.mx.clone().sub(p.aabb.mn);
  if (s.y > 0.08 && s.x * s.y * s.z > shedVol) {
    shedVol = s.x * s.y * s.z;
    shed = p;
  }
}

// ---- 4. Conformação ao terreno + escala (aplicada por vértice) ----
// y_mundo = terreno(x, z) + LIFT + altura(origY), onde:
//  - origY ≥ slabTop (acima do tapete): altura = (origY − slabTop) · SCALE —
//    tronco, copa e props mantêm proporção; o terreno de cada coluna faz a
//    base acompanhar a duna e mergulhar na poça;
//  - origY < slabTop (saia/lateral do pedestal): altura = (origY − slabTop) ·
//    SKIRT — a saia do disco vira berço de ~0,6 m sob o gramado (×SCALE
//    viraria um pedestal de 13 m);
//  - sob a lâmina do mar o terreno se achata a −0,35 m (a água cobre).
// Elipse da lagoa do fort (espelho da constante LG_FT em geography.js —
// dependência circular impediria o import): usada para abrir o lago no
// gramado do export.
const LG_FT = { x: -7.31, z: 9.69, rx: 9.43, rz: 7.6 };
const SEA_FLOOR = -0.35;
// Saia/raízes mergulham 2,2× sob o gramado: no platô do fort (FORT_PAD em
// geography.js) a base fica uniformemente enterrada — sem fresta sob a copa
// nem raiz flutuando na transição do relevo.
const SKIRT = 2.2;
const groundAt = (x, z, yOrig) => {
      const h = Math.max(terrainHeight(x, z), SEA_FLOOR) + LIFT;
      return h + (yOrig >= slabTop ? (yOrig - slabTop) * SCALE : (yOrig - slabTop) * SKIRT);
    };

// ---- 5. Simplificação + transformação + fusão em buckets ----
await MeshoptSimplifier.ready;
const buckets = new Map(); // chave → {material, positions[], normals[], uvs[], colors?, indices[], tris}
const bucketOf = (p) => {
  const m = mats[p.mat];
  const hasTex = m.pbrMetallicRoughness?.baseColorTexture !== undefined;
  if (hasTex) return { key: `tex${p.mat}`, tex: p.mat, color: null };
  const bc = m.pbrMetallicRoughness?.baseColorFactor ?? [0.7, 0.7, 0.7, 1];
  return { key: `vc:${hueBucket(bc)}`, tex: null, color: [bc[0], bc[1], bc[2]] };
};
const targetTris = (p) => Math.max(24, Math.round(p.tris * matRatio[p.mat]));

let outTris = 0;
const perMat = {};
const lagoon = { min: [1e9, 1e9], max: [-1e9, -1e9] }; // AABB em mundo do espelho d'água (mat 16)
const bucketBox = new Map(); // key → {min:[x,z], max:[x,z]} AABB em mundo (estruturas de chão)
for (const p of prims) {
  // índices e posições locais da primitiva
  let idx = p.idx ? new Uint32Array(p.idx) : null;
  const pos = p.pos;
  if (!idx) {
    idx = new Uint32Array(pos.length / 3);
    for (let i = 0; i < idx.length; i++) idx[i] = i;
  }
  const tgt = Math.min(p.tris, Math.max(24, targetTris(p))) * 3;
  if (tgt < idx.length - 3) {
    // meshopt exige índices Uint32 — exports trazem Uint16 (5123)
    if (!(idx instanceof Uint32Array)) idx = new Uint32Array(idx);
    const [s, _err] = MeshoptSimplifier.simplify(
      idx,
      new Float32Array(pos.slice()),
      3,
      Math.floor(tgt / 3) * 3,
      0.02,
      ["LockBorder"],
    );
    if (s.length >= 12) idx = s;
  }
  // buckets
  const b = bucketOf(p);
  if (!buckets.has(b.key))
    buckets.set(b.key, { ...b, positions: [], normals: [], uvs: [], colors: [], indices: [], tris: 0, base: 0 });
  const B = buckets.get(b.key);
  B.base = B.positions.length / 3;
  {
    const c0 = new V(p.decl[0][0], p.decl[0][1], p.decl[0][2]).applyMatrix4(p.mat4),
      c1 = new V(p.decl[1][0], p.decl[1][1], p.decl[1][2]).applyMatrix4(p.mat4);
    const bb = bucketBox.get(b.key) ?? { min: [1e9, 1e9], max: [-1e9, -1e9] };
    for (const c of [c0, c1]) {
      const wx = ANCHOR[0] + c.x * SCALE,
        wz = ANCHOR[1] + c.z * SCALE;
      bb.min[0] = Math.min(bb.min[0], wx);
      bb.min[1] = Math.min(bb.min[1], wz);
      bb.max[0] = Math.max(bb.max[0], wx);
      bb.max[1] = Math.max(bb.max[1], wz);
    }
    bucketBox.set(b.key, bb);
  }
  const m3 = new T.Matrix3().setFromMatrix4(p.mat4);
  const v = new V();
  // Somente os vértices realmente referenciados pelos índices (exports de
  // Maya carregam lixo não-indexado) e somente triângulos compactos: tris
  // "fio" com arestas > 20 m são resíduos invisíveis do export e esticam a
  // bounding box (e o frustum culling) até alua do mapa.
  const fin = new Map(); // vi → [x, y, z]
  const pad = p.decl[0].map((mn, c) => (p.decl[1][c] - mn) * 0.03 + 1e-4);
  const inDecl = (vi) => {
    const t3 = vi * 3;
    for (let c = 0; c < 3; c++) {
      const val = pos[t3 + c];
      if (val < p.decl[0][c] - pad[c] || val > p.decl[1][c] + pad[c]) return false;
    }
    return true;
  };
  for (const vi of idx) {
    if (fin.has(vi)) continue;
    const t3 = vi * 3,
      ti = vi * 2;
    const wx = pos[t3] * p.mat4.elements[0] + pos[t3 + 1] * p.mat4.elements[4] + pos[t3 + 2] * p.mat4.elements[8] + p.mat4.elements[12];
    const wy0 = pos[t3] * p.mat4.elements[1] + pos[t3 + 1] * p.mat4.elements[5] + pos[t3 + 2] * p.mat4.elements[9] + p.mat4.elements[13];
    const wz = pos[t3] * p.mat4.elements[2] + pos[t3 + 1] * p.mat4.elements[6] + pos[t3 + 2] * p.mat4.elements[10] + p.mat4.elements[14];
    // Espelho do lago (pCylinder54/55, mat 16): AABB em mundo para o data —
    // o jogo esconde este bucket e desenha água nativa (shader do oceano,
    // espuma de margem) por cima do leito.
    if (p.mat === 16) {
      lagoon.min[0] = Math.min(lagoon.min[0], ANCHOR[0] + wx * SCALE);
      lagoon.min[1] = Math.min(lagoon.min[1], ANCHOR[1] + wz * SCALE);
      lagoon.max[0] = Math.max(lagoon.max[0], ANCHOR[0] + wx * SCALE);
      lagoon.max[1] = Math.max(lagoon.max[1], ANCHOR[1] + wz * SCALE);
    }
    fin.set(vi, [
      ANCHOR[0] + wx * SCALE,
      groundAt(ANCHOR[0] + wx * SCALE, ANCHOR[1] + wz * SCALE, wy0),
      ANCHOR[1] + wz * SCALE,
    ]);
  }
  // Limite de "fio": aresta maior que a diagonal do AABB da PRÓPRIA primitiva
  // (transformada × SCALE, margem 1,2×) não existe em superfície real — é o
  // lixo do export (vértices fora do range). Um valor FIXO mataria as laterais
  // do tronco (triângulos verticais legítimos de dezenas de metros).
  const corner = (mn, mx) =>
    new V(mn[0], mn[1], mn[2]).applyMatrix4(p.mat4);
  const b0c = corner(p.decl[0], p.decl[1]);
  const b1c = new V(p.decl[1][0], p.decl[1][1], p.decl[1][2]).applyMatrix4(p.mat4);
  const bdiag = b0c.distanceTo(b1c) * SCALE * 1.2;
  const wireLim2 = Math.max(49, bdiag * bdiag);
  const wire = (a, b, c) => {
    const A = fin.get(a),
      Bv = fin.get(b),
      C = fin.get(c);
    const d2 = (P, Qr) =>
      (P[0] - Qr[0]) ** 2 + (P[1] - Qr[1]) ** 2 + (P[2] - Qr[2]) ** 2;
    return (
      d2(A, Bv) > wireLim2 || d2(Bv, C) > wireLim2 || d2(A, C) > wireLim2
    );
  };
  // Abertura do lago: triângulos do gramado (tex11) inteiramente dentro da
  // elipse d'água saem — o fundo da lagoa é o terreno do jogo (com a bacia
  // escavada em geography.js), não o disco do export.
  const dentroDagua = (vi) => {
    const F = fin.get(vi);
    return (
      Math.hypot((F[0] - LG_FT.x) / (LG_FT.rx + 0.6), (F[2] - LG_FT.z) / (LG_FT.rz + 0.6)) <
      1.28
    );
  };
  const used = new Map();
  const remap = new Uint32Array(p.pos.length / 3);
  let nUsed = 0;
  const kept = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a0 = idx[t],
      b0 = idx[t + 1],
      c0 = idx[t + 2];
      if (wire(a0, b0, c0) || !inDecl(a0) || !inDecl(b0) || !inDecl(c0)) continue;
      // Centro do triângulo na água descarta o remanescente central do
      // gramado (o disco do export é grosseiro; juiz por centro).
      if (p.mat === 11) {
        const Fa = fin.get(a0),
          Fb = fin.get(b0),
          Fc = fin.get(c0);
        const cx3 = (Fa[0] + Fb[0] + Fc[0]) / 3,
          cz3 = (Fa[2] + Fb[2] + Fc[2]) / 3;
        const dE = Math.hypot((cx3 - LG_FT.x) / (LG_FT.rx + 0.6), (cz3 - LG_FT.z) / (LG_FT.rz + 0.6));
        if (dE < 1.05) continue;
      }
      // Mancha verde plana do export DENTRO da lagoa (vc:green a ~6 m):
      // é a "ilhota" que tapava a água — sai; folhagem aérea (y alto)
      // permanece.
      if (b.key === "vc:green") {
        const Fa = fin.get(a0),
          Fb = fin.get(b0),
          Fc = fin.get(c0);
        const baixo = (F) =>
          F[1] < 8 &&
          Math.hypot((F[0] - LG_FT.x) / (LG_FT.rx + 0.6), (F[2] - LG_FT.z) / (LG_FT.rz + 0.6)) < 1;
        if (baixo(Fa) && baixo(Fb) && baixo(Fc)) continue;
      }
    for (const vi of [a0, b0, c0])
      if (!used.has(vi)) {
        used.set(vi, nUsed);
        remap[vi] = nUsed++;
      }
    kept.push(a0, b0, c0);
  }
  for (const [vi] of used) {
    const [fx, fy, fz] = fin.get(vi);
    const t3 = vi * 3,
      ti = vi * 2;
    B.positions.push(fx, fy, fz);
    v.set(p.nor[t3], p.nor[t3 + 1], p.nor[t3 + 2]).applyMatrix3(m3).normalize();
    B.normals.push(v.x, v.y, v.z);
    B.uvs.push(p.uv[ti], p.uv[ti + 1]);
    if (b.color) B.colors.push(b.color[0], b.color[1], b.color[2]);
  }
  for (const i of kept) B.indices.push(B.base + remap[i]);
  B.tris += kept.length / 3;
  outTris += kept.length / 3;
  if (!perMat[p.mat]) perMat[p.mat] = [0, 0, 0];
  perMat[p.mat][0] += p.tris;
  perMat[p.mat][1] += kept.length / 3;
  perMat[p.mat][2]++;
}
console.log("tris por material (antes → depois × prims):");
for (const [k, v] of Object.entries(perMat))
  console.log(`  mat ${k} ${mats[k].name}: ${Math.round(v[0])} → ${Math.round(v[1])} ×${v[2]}`);
console.log(`tris: ${Math.round(prims.reduce((a, p) => a + p.tris, 0))} → ${Math.round(outTris)} em ${buckets.size} buckets`);

// ---- 6. Colisão: raster da rampa em células-degrau ----
// Eixo do tronco em metros de jogo: o pé da rampa abraça o tronco —
// prateleiras de raiz distantes (saia oeste, > 8 m do eixo) não são o pé.
const axisW = [ANCHOR[0] + axis[0] * SCALE, ANCHOR[1] + axis[1] * SCALE];
const fromAxis = (x, z) => Math.hypot(x - axisW[0], z - axisW[1]);
const cells = new Map(); // "i,j" → {top, min}
const cellKey = (x, z) => `${Math.round(x / CELL)},${Math.round(z / CELL)}`;
for (const p of rampPrims) {
  const idx = p.idx ?? null;
  const n = (idx ? idx.length : p.pos.length / 3);
  const pad = p.decl[0].map((mn, c) => (p.decl[1][c] - mn) * 0.03 + 1e-4);
  for (let i = 0; i < n; i++) {
    const ri = idx ? idx[i] : i;
    const vi = ri * 3;
    let bad = false;
    for (let c = 0; c < 3; c++) {
      const val = p.pos[vi + c];
      if (val < p.decl[0][c] - pad[c] || val > p.decl[1][c] + pad[c]) bad = true;
    }
    if (bad) continue;
    const wx = ANCHOR[0] + (p.pos[vi] * p.mat4.elements[0] + p.pos[vi + 1] * p.mat4.elements[4] + p.pos[vi + 2] * p.mat4.elements[8] + p.mat4.elements[12]) * SCALE;
    const wy0 = p.pos[vi] * p.mat4.elements[1] + p.pos[vi + 1] * p.mat4.elements[5] + p.pos[vi + 2] * p.mat4.elements[9] + p.mat4.elements[13];
    const wz = ANCHOR[1] + (p.pos[vi] * p.mat4.elements[2] + p.pos[vi + 1] * p.mat4.elements[6] + p.pos[vi + 2] * p.mat4.elements[10] + p.mat4.elements[14]) * SCALE;
    const wy = groundAt(wx, wz, wy0);
    const k = cellKey(wx, wz);
    const c = cells.get(k) ?? { top: -1e9, min: 1e9, x: 0, z: 0 };
    c.top = Math.max(c.top, wy);
    c.min = Math.min(c.min, wy);
    c.x = Math.round(wx / CELL) * CELL;
    c.z = Math.round(wz / CELL) * CELL;
    cells.set(k, c);
  }
}
// células planas o bastante para serem chão (descarta paredes verticais)
const flat = [...cells.values()].filter((c) => c.top - c.min < 0.8);
// Buracos da rampa: célula do enquadramento vazia cercada por células
// (≥ 4 vizinhos em 8 direções). O export tem arestas faltando no anel da
// rampa — o operador andaria no ar nesses vãos. Cada buraco vira um corpo
// de "ponte" no jogo (landmarks.js), com topo = máx(mediana dos vizinhos,
// mínimo − 0,5) para não criar degraus invertidos.
{
  const gx = (c) => Math.round(c.x / CELL),
    gz = (c) => Math.round(c.z / CELL);
  const xs = flat.map(gx),
    zs = flat.map(gz),
    ix0 = Math.min(...xs),
    ix1 = Math.max(...xs),
    iz0 = Math.min(...zs),
    iz1 = Math.max(...zs);
  const ocup = new Set(flat.map((c) => gx(c) + "," + gz(c)));
  const viz = (i, j) => {
    const t = [];
    for (let di = -1; di <= 1; di++)
      for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const c = flat.find((c) => gx(c) === i + di && gz(c) === j + dj);
        if (c) t.push(c.top);
      }
    return t;
  };
  var rampHoles = [];
  for (let i = ix0; i <= ix1; i++)
    for (let j = iz0; j <= iz1; j++) {
      if (ocup.has(i + "," + j)) continue;
      const t = viz(i, j);
      if (t.length < 4) continue;
      const med = t.slice().sort((a, b) => a - b)[Math.floor(t.length / 2)];
      const top = Math.round(Math.max(med, Math.min(...t) - 0.5) * 20) / 20;
      rampHoles.push({ x: i * CELL, top, z: j * CELL });
    }
  console.log(`buracos da rampa (vãos cercados): ${rampHoles.length}`);
}
// vizinhança: para as entradas, célula cujos vizinhos não sobem demais
const near = (x, z) => {
  const i = Math.round(x / CELL),
    j = Math.round(z / CELL);
  return flat.filter((c) => Math.abs(Math.round(c.x / CELL) - i) <= 1 && Math.abs(Math.round(c.z / CELL) - j) <= 1);
};
const sorted = [...flat].sort((a, b) => a.top - b.top);
let rampBase = null;
for (const c of sorted) {
  if (fromAxis(c.x, c.z) > 8) continue;
  const nb = near(c.x, c.z);
  if (nb.length >= 5 && nb.every((o) => o.top <= c.top + 0.15)) {
    rampBase = c;
    break;
  }
}
let rampTop = null;
for (const c of [...sorted].reverse()) {
  const nb = near(c.x, c.z);
  if (nb.length >= 4 && nb.every((o) => o.top <= c.top + 0.45)) {
    rampTop = c;
    break;
  }
}
if (!rampBase)
  rampBase = [...sorted].sort((a, b) => fromAxis(a.x, a.z) - fromAxis(b.x, b.z))[0];
if (!rampTop) rampTop = sorted[sorted.length - 1];
console.log(`células de rampa: ${flat.length} | base y=${rampBase.top.toFixed(1)} | topo y=${rampTop.top.toFixed(1)}`);

// Tronco: sólido elíptico — largura mediana dos prims altos do eixo, em jogo.
let trunkW = 10.4;
{
  const widths = trunkPrims
    .filter((p) => {
      const c = p.aabb.mn.clone().add(p.aabb.mx).multiplyScalar(0.5);
      return Math.hypot(c.x - axis[0], c.z - axis[1]) <= 0.14;
    })
    .map((p) => (p.aabb.mx.x - p.aabb.mn.x) * SCALE)
    .filter((w) => w > 3);
  if (widths.length) {
    widths.sort((a, b) => a - b);
    trunkW = Math.min(13, Math.max(9.5, widths[Math.floor(widths.length / 2)]));
  }
}
const trunkAxisW = [ANCHOR[0] + axis[0] * SCALE, ANCHOR[1] + axis[1] * SCALE];
const trunkTopW = groundAt(trunkAxisW[0], trunkAxisW[1], slabTop + 0.82);

// ---- 7. Entradas + spawn (coords de jogo) ----
const dirTo = (from, to) => {
  const dx = to[0] - from[0],
    dz = to[1] - from[1],
    d = Math.hypot(dx, dz) || 1;
  return [dx / d, dz / d];
};
const rampBaseW = [rampBase.x, rampBase.z],
  rampTopW = [rampTop.x, rampTop.z];
const away = dirTo(trunkAxisW, rampBaseW); // do tronco para o pé da rampa
const troncoPos = [
  trunkAxisW[0] + away[0] * (trunkW / 2 + 1.1),
  trunkAxisW[1] + away[1] * (trunkW / 2 + 1.1),
];
const shedC = shed ? [(shed.aabb.mn.x + shed.aabb.mx.x) / 2, (shed.aabb.mn.z + shed.aabb.mx.z) / 2] : trunkAxisW;
const shedTo = dirTo(shedC, trunkAxisW);
const shedHalf = shed
  ? Math.max(
      Math.abs(shed.aabb.mx.x - shed.aabb.mn.x) / 2,
      Math.abs(shed.aabb.mx.z - shed.aabb.mn.z) / 2,
    ) * SCALE
  : 4;
const cabanaPos = [
  ANCHOR[0] + (shedC[0] + shedTo[0] * 0.34) * SCALE + shedTo[0] * 1.2,
  ANCHOR[1] + (shedC[1] + shedTo[1] * 0.34) * SCALE + shedTo[1] * 1.2,
];
const spawnPos = [rampBaseW[0] + away[0] * 9, rampBaseW[1] + away[1] * 9];
// yaw olhando do spawn para o tronco (atan2 no plano x/z; ajustável)
const yawToFort = Math.atan2(trunkAxisW[0] - spawnPos[0], trunkAxisW[1] - spawnPos[1]);
const gy = (x, z) => terrainHeight(x, z) + LIFT;

// ---- 8. Empacotamento do GLB otimizado (gltf-transform) ----
// Serialização pela biblioteca da Khronos: o packer manual produzia GLB que o
// GLTFLoader estilhaçava em render (dados auditados eram sãos — bug binário).
mkdirSync("assets/models", { recursive: true });
const images = [];
for (let i = 0; i < 21; i++) {
  const jpg = `${TEX_DIR}/tex${i}.jpg`,
    png = `${TEX_DIR}/tex${i}.png`;
  const f = existsSync(jpg) ? jpg : png;
  images.push({ bytes: readFileSync(f), mime: f.endsWith(".png") ? "image/png" : "image/jpeg" });
}
const out = new Document();
const outBuffer = out.createBuffer();
const outScene = out.createScene("fort");
// sampler default (wrap repeat + filtro auto) é o comportamento glTF quando
// omitido — UVs do export esperam repeat.
const texCache = new Map(); // material de origem → Texture compartilhada
let texCount = 0;
const accOf = (arr, type) =>
  out.createAccessor().setArray(arr).setType(Accessor.Type[type]).setBuffer(outBuffer);
for (const b of buckets.values()) {
  const prim = out.createPrimitive();
  const posArr = new Float32Array(b.positions);
  // o writer da gltf-transform calcula min/max dos accessors automaticamente
  const posAcc = accOf(posArr, "VEC3");
  prim.setAttribute("POSITION", posAcc);
  prim.setAttribute("NORMAL", accOf(new Float32Array(b.normals), "VEC3"));
  prim.setAttribute("TEXCOORD_0", accOf(new Float32Array(b.uvs), "VEC2"));
  if (b.color) prim.setAttribute("COLOR_0", accOf(new Float32Array(b.colors), "VEC3"));
  prim.setIndices(accOf(new Uint32Array(b.indices), "SCALAR"));
  const mat = out.createMaterial(`fort-${b.key}`).setMetallicFactor(0).setRoughnessFactor(0.92);
  if (b.tex !== null) {
    // material → índice de TEXTURA → índice de IMAGEM no GLB original
    const ti = mats[b.tex].pbrMetallicRoughness?.baseColorTexture?.index;
    const imgIdx = json.textures[ti].source;
    let tex = texCache.get(imgIdx);
    if (!tex) {
      const im = images[imgIdx];
      tex = out.createTexture(`tex${b.tex}`).setImage(im.bytes, im.mime);
      texCache.set(imgIdx, tex);
      texCount++;
    }
    mat.setBaseColorTexture(tex);
    const bf = mats[b.tex].pbrMetallicRoughness?.baseColorFactor;
    if (bf) mat.setBaseColorFactor([bf[0], bf[1], bf[2], bf[3]]);
  }
  prim.setMaterial(mat);
  const mesh = out.createMesh(`fort-${b.key}`).addPrimitive(prim);
  outScene.addChild(out.createNode(`fort-${b.key}`).setMesh(mesh));
}
const io = new NodeIO().setVertexLayout("separate"); // interleave confunde o GLTFLoader vendado no render
await io.write(OUT_GLB, out);
const glbBytes = readFileSync(OUT_GLB);
console.log(`GLB: ${(glbBytes.length / 1024 / 1024).toFixed(2)} MB, ${outTris} tris, ${buckets.size} chamadas, ${texCount} texturas`);

// ---- 9. Módulo de dados do jogo ----
const meta = {
  scale: SCALE,
  anchor: ANCHOR,
  heightM: +(((1.237 - -0.363) * SCALE).toFixed(1)),
  canopyM: +((1.15 * SCALE).toFixed(1)),
  trunkM: +trunkW.toFixed(1),
  tris: Math.round(outTris),
  drawCalls: buckets.size,
  bytes: glbBytes.length,
  cells: flat.length,
};
const data = `// GERADO por tools/otimizar-cenario-glb.mjs — não editar à mão.
// Dados estáticos do Fort da Árvore em GLB: geometria já em coordenadas de
// jogo (escala ${SCALE}×, âncora ${ANCHOR}, gramado conformado ao terreno).
// A colisão da rampa (células-degrau) e do tronco entra no grid em tempo de
// import; o carregamento visual é assíncrono (treefort-glb.js).
export const TREEFORT_GLB = {
  replaceCore: true,
  url: "${OUT_GLB}",
  scale: ${SCALE},
  anchor: [${ANCHOR[0]}, ${ANCHOR[1]}],
  trunk: { x: ${trunkAxisW[0].toFixed(2)}, z: ${trunkAxisW[1].toFixed(2)}, w: ${trunkW.toFixed(2)}, d: ${trunkW.toFixed(2)}, top: ${trunkTopW.toFixed(2)} },
  rampCells: [${flat.map((c) => `${c.x.toFixed(2)},${c.top.toFixed(2)},${c.z.toFixed(2)}`).join(",")}],
  rampCellSize: ${CELL},
  rampHoles: [${rampHoles.map((c) => `${c.x.toFixed(2)},${c.top.toFixed(2)},${c.z.toFixed(2)}`).join(",")}],
  rampBase: { x: ${rampBase.x.toFixed(2)}, y: ${rampBase.top.toFixed(2)}, z: ${rampBase.z.toFixed(2)} },
  rampTop: { x: ${rampTop.x.toFixed(2)}, y: ${rampTop.top.toFixed(2)}, z: ${rampTop.z.toFixed(2)} },
  spawn: { x: ${spawnPos[0].toFixed(2)}, z: ${spawnPos[1].toFixed(2)}, yaw: ${yawToFort.toFixed(4)} },
  // Direção tronco→pé da rampa (normalizada) e yaw da porta do tronco:
  // a escadaria de acesso e a folha da porta se alinham por estes valores.
  away: [${away[0].toFixed(4)}, ${away[1].toFixed(4)}],
  entrances: {
    tronco: { x: ${troncoPos[0].toFixed(2)}, y: ${gy(troncoPos[0], troncoPos[1]).toFixed(2)}, z: ${troncoPos[1].toFixed(2)}, face: ${Math.atan2(away[0], away[1]).toFixed(4)} },
    cabana: { x: ${cabanaPos[0].toFixed(2)}, y: ${gy(cabanaPos[0], cabanaPos[1]).toFixed(2)}, z: ${cabanaPos[1].toFixed(2)} },
  },
  // Corpos de estruturas de chão (landmarks.js): máquina/caldeira a sudeste
  // (bucket tex43) e galpão a oeste (prim "shed" da entrada cabana) —
  // colisão de parede para o operador não atravessar. Larguras com folga
  // de 0,4 m; topo = groundAt do centro.
  machineBody: {
    x: ${(((bucketBox.get("tex43").min[0] + bucketBox.get("tex43").max[0]) / 2)).toFixed(2)},
    z: ${(((bucketBox.get("tex43").min[1] + bucketBox.get("tex43").max[1]) / 2)).toFixed(2)},
    w: ${(bucketBox.get("tex43").max[0] - bucketBox.get("tex43").min[0] + 0.4).toFixed(2)},
    d: ${(bucketBox.get("tex43").max[1] - bucketBox.get("tex43").min[1] + 0.4).toFixed(2)},
    top: ${(terrainHeight((bucketBox.get("tex43").min[0] + bucketBox.get("tex43").max[0]) / 2, (bucketBox.get("tex43").min[1] + bucketBox.get("tex43").max[1]) / 2) + LIFT + 6.2).toFixed(2)},
  },
  shedBody: {
    x: ${(ANCHOR[0] + (shed.aabb.mn.x + shed.aabb.mx.x) / 2 * SCALE).toFixed(2)},
    z: ${(ANCHOR[1] + (shed.aabb.mn.z + shed.aabb.mx.z) / 2 * SCALE).toFixed(2)},
    w: ${((shed.aabb.mx.x - shed.aabb.mn.x) * SCALE + 0.4).toFixed(2)},
    d: ${((shed.aabb.mx.z - shed.aabb.mn.z) * SCALE + 0.4).toFixed(2)},
    top: ${(groundAt(ANCHOR[0] + (shed.aabb.mn.x + shed.aabb.mx.x) / 2 * SCALE, ANCHOR[1] + (shed.aabb.mn.z + shed.aabb.mx.z) / 2 * SCALE, shed.aabb.mx.y)).toFixed(2)},
  },
  // Lagoa do fort: espelho d'água nativo (shader do oceano) substitui o
  // plano azul do export. O export NÃO tem buraco na base — o disco azul
  // cobre o gramado — então a lâmina nativa fica 5 cm ACIMA do gramado
  // (espelho raso; o fundo visível é a própria grama do disco).
  lagoon: {
    x: ${((lagoon.min[0] + lagoon.max[0]) / 2).toFixed(2)},
    z: ${((lagoon.min[1] + lagoon.max[1]) / 2).toFixed(2)},
    rx: ${((lagoon.max[0] - lagoon.min[0]) / 2 + 0.5).toFixed(2)},
    rz: ${((lagoon.max[1] - lagoon.min[1]) / 2 + 0.5).toFixed(2)},
    waterY: ${(FORT_PAD.y + 0.14).toFixed(2)},
  },
  meta: ${JSON.stringify(meta)},
};
`;
writeFileSync(OUT_DATA, data);
console.log(`data: ${OUT_DATA}`);
console.log("meta:", JSON.stringify(meta));
console.log(`rampBase (${rampBase.x.toFixed(1)}, ${rampBase.top.toFixed(1)}, ${rampBase.z.toFixed(1)}) rampTop (${rampTop.x.toFixed(1)}, ${rampTop.top.toFixed(1)}, ${rampTop.z.toFixed(1)})`);
console.log(`spawn (${spawnPos[0].toFixed(1)}, ${spawnPos[1].toFixed(1)}) yaw ${yawToFort.toFixed(2)}`);
