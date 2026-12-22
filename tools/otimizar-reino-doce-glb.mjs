// Extrator do Reino Doce (`assets/models/reino_doce.glb`, 7,9 MB, GLTFExporter
// r187, vertex colors, 1 unidade = 1 metro, Y-up) para o jogo, seguindo a
// convenção do otimizador do fort (`otimizar-cenario-glb.mjs`): lê o GLB no
// node (parse manual, sem loader async) e emite o módulo estático
// `js/dimension/sectors/ooo/reino-doce-data.js` com:
//
//   FLOOR  — grade de alturas amostrada do `colisao_chao` (o terreno do reino;
//            geography conforma o relevo do mundo a esta grade dentro da
//            pegada, como o fort conforma ao terreno).
//   SOLIDS — rasterização do `colisao_parede` em caixas {x,z,w,d,bottom,top}
//            nas células cobertas (o `space.js` binca caixas; o vão do portão
//            fica sem caixa = passagem livre).
//   GATE   — centro/largura/normal do maior vão do anel de muros (spawn e
//            gatilho da transição).
//   META   — contagens por grupo (validação no console do navegador) e
//            bounding boxes de referência (muro, castelo, lago).
//
// Uso: node tools/otimizar-reino-doce-glb.mjs
import { readFileSync, writeFileSync } from "node:fs";

const SRC = "assets/models/reino_doce.glb";
const OUT = "js/dimension/sectors/ooo/reino-doce-data.js";

// ---- 1. Parse do GLB (mesma rotina do otimizador do fort) ----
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
    if (type === 0x4e4f534a)
      json = JSON.parse(buf.slice(st, st + len).toString("utf8"));
    else if (type === 0x004e4942) binStart = st;
    off = st + len + (len % 4);
  }
  return { json, bin: buf.subarray(binStart) };
}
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
  return out;
}
// Triângulos de um nó (com TRS aplicado) — só o que este arquivo usa:
// translação/escala uniforme/rotação-Y nos nós de grupo.
function trisOfNode(json, bin, nodeIdx) {
  const n = json.nodes[nodeIdx];
  if (n.mesh === undefined) return null;
  const pos = new Float32Array(0);
  void pos;
  const out = [];
  const m = json.meshes[n.mesh];
  // TRS do nó (exporter fundiu transform nos vértices dos grupos; nós de
  // marcador podem ter translação própria — aplica se existir).
  const t = n.translation ?? [0, 0, 0],
    s = n.scale ?? [1, 1, 1];
  for (const p of m.primitives) {
    const P = readAccessor(json, bin, p.attributes.POSITION);
    const I = p.indices !== undefined ? readAccessor(json, bin, p.indices) : null;
    const cnt = I ? I.length : P.length / 3;
    out.push({ pos: P, idx: I, count: cnt, tr: t, sc: s });
  }
  return out;
}
function groupNodeIndex(json, name) {
  const root = json.scenes[0]["nodes"][0];
  for (const g of json.nodes[root].children) {
    if (json.nodes[g].name === name) return g;
  }
  return -1;
}
const { json, bin } = parseGlb(SRC);

// Coleta todos os prims (recursivo) de um grupo por ÍNDICE de nó.
function primsOfGroup(groupName) {
  const gi = groupNodeIndex(json, groupName);
  if (gi < 0) throw new Error("grupo não encontrado: " + groupName);
  const acc = [];
  const walk = (ni) => {
    const n = json.nodes[ni];
    if (n.mesh !== undefined) {
      const m = json.meshes[n.mesh];
      const t = n.translation ?? [0, 0, 0];
      const sc = n.scale ?? [1, 1, 1];
      for (const p of m.primitives) {
        const P = readAccessor(json, bin, p.attributes.POSITION);
        const I =
          p.indices !== undefined ? readAccessor(json, bin, p.indices) : null;
        acc.push({ P, I, count: I ? I.length : P.length / 3, tr: t, sc });
      }
    }
    for (const c of n.children ?? []) walk(c);
  };
  walk(gi);
  return acc;
}

function triList(prims, dropDegenerate = false) {
  const tris = [];
  for (const pr of prims) {
    let lo = [1e9, 1e9, 1e9],
      hi = [-1e9, -1e9, -1e9];
    for (let k = 0; k < pr.P.length; k += 3)
      for (let c = 0; c < 3; c++) {
        const v = pr.P[k + c] * pr.sc[c] + pr.tr[c];
        if (v < lo[c]) lo[c] = v;
        if (v > hi[c]) hi[c] = v;
      }
    if (
      dropDegenerate &&
      hi[0] - lo[0] < 0.05 &&
      hi[1] - lo[1] < 0.05 &&
      hi[2] - lo[2] < 0.05
    )
      continue; // marcador degenerado (placas fundidas na malha grande)
    for (let i = 0; i < pr.count; i += 3) {
      const a = (pr.I ? pr.I[i] : i) * 3,
        b = (pr.I ? pr.I[i + 1] : i + 1) * 3,
        c = (pr.I ? pr.I[i + 2] : i + 2) * 3;
      tris.push([
        pr.P[a] * pr.sc[0] + pr.tr[0],
        pr.P[a + 1] * pr.sc[1] + pr.tr[1],
        pr.P[a + 2] * pr.sc[2] + pr.tr[2],
        pr.P[b] * pr.sc[0] + pr.tr[0],
        pr.P[b + 1] * pr.sc[1] + pr.tr[1],
        pr.P[b + 2] * pr.sc[2] + pr.tr[2],
        pr.P[c] * pr.sc[0] + pr.tr[0],
        pr.P[c + 1] * pr.sc[1] + pr.tr[1],
        pr.P[c + 2] * pr.sc[2] + pr.tr[2],
      ]);
    }
  }
  return tris;
}

// ---- 2. FLOOR: grade de alturas do colisao_chao (raster por triângulo) ----
const FGRID = 128; // células por lado (≈ 6,9 m por célula em unidades do GLB)
const FHALF = 448; // meia- extensão amostrada (floor real ±440)
const floorTris = triList(primsOfGroup("colisao_chao"));
const floorH = new Float32Array(FGRID * FGRID).fill(NaN);
const floorN = new Uint16Array(FGRID * FGRID);
for (const t of floorTris) {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = t;
  const x0 = Math.max(-FHALF, Math.min(ax, bx, cx)),
    x1 = Math.min(FHALF - 1e-3, Math.max(ax, bx, cx)),
    z0 = Math.max(-FHALF, Math.min(az, bz, cz)),
    z1 = Math.min(FHALF - 1e-3, Math.max(az, bz, cz));
  const ci0 = Math.floor(((x0 + FHALF) / (2 * FHALF)) * FGRID),
    ci1 = Math.floor(((x1 + FHALF) / (2 * FHALF)) * FGRID),
    cj0 = Math.floor(((z0 + FHALF) / (2 * FHALF)) * FGRID),
    cj1 = Math.floor(((z1 + FHALF) / (2 * FHALF)) * FGRID);
  // área 2D com sinal (x,z) — den ≥ 0 normalizando a orientação
  const den = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  if (Math.abs(den) < 1e-9) continue;
  const inv = 1 / den;
  for (let cj = cj0; cj <= cj1; cj++)
    for (let ci = ci0; ci <= ci1; ci++) {
      const px = -FHALF + ((ci + 0.5) / FGRID) * 2 * FHALF,
        pz = -FHALF + ((cj + 0.5) / FGRID) * 2 * FHALF;
      const wB = ((px - ax) * (cz - az) - (pz - az) * (cx - ax)) * inv,
        wC = ((bx - ax) * (pz - az) - (bz - az) * (px - ax)) * inv,
        wA = 1 - wB - wC;
      if (wA < -0.001 || wB < -0.001 || wC < -0.001) continue;
      const y = wA * ay + wB * by + wC * cy;
      const k = cj * FGRID + ci;
      if (Number.isNaN(floorH[k]) || y > floorH[k]) floorH[k] = y;
      floorN[k]++;
    }
}
// células sem cobertura: BFS multi-fonte a partir das células cobertas
// (buracos isolados além da borda do disco herdam o vizinho mais próximo)
{
  const fila = [];
  for (let k = 0; k < FGRID * FGRID; k++)
    if (!Number.isNaN(floorH[k])) fila.push(k);
  while (fila.length) {
    const k = fila.pop(),
      i = k % FGRID,
      j = (k / FGRID) | 0;
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const ii = i + di,
        jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= FGRID || jj >= FGRID) continue;
      const kk = jj * FGRID + ii;
      if (!Number.isNaN(floorH[kk])) continue;
      floorH[kk] = floorH[k];
      fila.push(kk);
    }
  }
}

// ---- 3. SOLIDS: rasterização do colisao_parede (células de 2 m) ----
const WALL_CELL = 2; // m (unidades do GLB)
const wallTris = triList(primsOfGroup("colisao_parede"));
let wlo = [1e9, 1e9, 1e9],
  whi = [-1e9, -1e9, -1e9];
for (const t of wallTris)
  for (const [x, , z] of [t.slice(0, 3), t.slice(3, 6), t.slice(6, 9)]) {
    if (x < wlo[0]) wlo[0] = x;
    if (x > whi[0]) whi[0] = x;
    if (z < wlo[2]) wlo[2] = z;
    if (z > whi[2]) whi[2] = z;
  }
const WN = Math.ceil(((whi[0] - wlo[0]) | 0) / WALL_CELL) + 1;
const WGRID = WN; // quadrado (muros ±423)
const wallTop = new Float32Array(WGRID * WGRID).fill(-1e9);
const wallBot = new Float32Array(WGRID * WGRID).fill(1e9);
for (const t of wallTris) {
  const x0 = Math.min(t[0], t[3], t[6]),
    x1 = Math.max(t[0], t[3], t[6]),
    z0 = Math.min(t[2], t[5], t[8]),
    z1 = Math.max(t[2], t[5], t[8]),
    y0 = Math.min(t[1], t[4], t[7]),
    y1 = Math.max(t[1], t[4], t[7]);
  const ci0 = Math.max(0, Math.floor((x0 - wlo[0]) / WALL_CELL)),
    ci1 = Math.min(WGRID - 1, Math.floor((x1 - wlo[0]) / WALL_CELL)),
    cj0 = Math.max(0, Math.floor((z0 - wlo[2]) / WALL_CELL)),
    cj1 = Math.min(WGRID - 1, Math.floor((z1 - wlo[2]) / WALL_CELL));
  for (let cj = cj0; cj <= cj1; cj++)
    for (let ci = ci0; ci <= ci1; ci++) {
      const k = cj * WGRID + ci;
      if (y1 > wallTop[k]) wallTop[k] = y1;
      if (y0 < wallBot[k]) wallBot[k] = y0;
    }
}
// caixas: células cobertas por muro (top > bot)
const solids = [];
for (let j = 0; j < WGRID; j++)
  for (let i = 0; i < WGRID; i++) {
    const k = j * WGRID + i;
    if (wallTop[k] <= wallBot[k] + 0.4) continue;
    solids.push({
      x: wlo[0] + (i + 0.5) * WALL_CELL,
      z: wlo[2] + (j + 0.5) * WALL_CELL,
      w: WALL_CELL,
      d: WALL_CELL,
      bottom: wallBot[k],
      top: wallTop[k],
    });
  }
// funde células contíguas na MESMA linha (z igual, cotas iguais)
solids.sort((a, b) => a.z - b.z || a.x - b.x);
const merged = [];
for (const s2 of solids) {
  const last = merged[merged.length - 1];
  if (
    last &&
    last.z === s2.z &&
    last.top === s2.top &&
    last.bottom === s2.bottom &&
    Math.abs(last.x + last.w / 2 - (s2.x - s2.w / 2)) < 1e-3
  ) {
    last.w += s2.w;
    continue;
  }
  merged.push({ ...s2 });
}

// ---- 4. GATE: varredura radial (anel de qualquer forma) ----
// raio do anel por ângulo: primeiro material de muro na banda pedestre
// descendo de r=460 → 120. Portão = maior intervalo angular sem anel.
const gate = { x: 0, z: 0, yaw: 0, largura: 0 };
{
  const ABINS = 720; // 0,5° por bin
  const ringR = new Float32Array(ABINS).fill(NaN);
  const material = (x, z) => {
    const i = Math.floor((x - wlo[0]) / WALL_CELL),
      j = Math.floor((z - wlo[2]) / WALL_CELL);
    if (i < 0 || j < 0 || i >= WGRID || j >= WGRID) return false;
    const k = j * WGRID + i;
    return wallTop[k] > 0.5 && wallBot[k] < 3.5;
  };
  for (let b = 0; b < ABINS; b++) {
    const a = (b / ABINS) * Math.PI * 2;
    for (let r = 460; r > 120; r -= 1) {
      const x = Math.sin(a) * r,
        z = Math.cos(a) * r;
      if (material(x, z)) {
        ringR[b] = r;
        break;
      }
    }
  }
  // intervalos sem anel (>= 3 m de arco)
  const runs = [];
  let b0 = -1;
  for (let b = 0; b < ABINS; b++) {
    const vazio = Number.isNaN(ringR[b]);
    if (vazio && b0 < 0) b0 = b;
    if (!vazio && b0 >= 0) {
      runs.push([b0, b - 1]);
      b0 = -1;
    }
  }
  if (b0 >= 0) runs.push([b0, ABINS - 1]);
  const graus = (r) => ((r[1] - r[0] + 1) / ABINS) * 360;
  runs.sort((a, b) => graus(b) - graus(a));
  console.log("vãos radiais:", runs.slice(0, 5).map((r) => graus(r).toFixed(1) + "° @" + ((r[0] / ABINS) * 360).toFixed(0) + "°"));
  const g = runs[0];
  const meio = (g[0] + g[1] + 1) / 2;
  const a = (meio / ABINS) * Math.PI * 2;
  // raio do portão = média dos raios nas bordas do vão
  const r0 = ringR[(g[0] - 2 + ABINS) % ABINS],
    r1 = ringR[(g[1] + 2) % ABINS];
  const r = ((Number.isNaN(r0) ? r1 : r0) + (Number.isNaN(r1) ? r0 : r1)) / 2;
  gate.x = +(Math.sin(a) * r).toFixed(1);
  gate.z = +(Math.cos(a) * r).toFixed(1);
  gate.largura = +((graus(g) / 360) * 2 * Math.PI * r).toFixed(1);
  gate.yaw = +a.toFixed(3);
}

// ---- 5. META: contagens + referências ----
function groupInfo(name) {
  const prims = primsOfGroup(name);
  let tris = 0,
    meshes = 0;
  for (const pr of prims) {
    tris += pr.count / 3;
    meshes++;
  }
  return { tris: Math.round(tris), meshes };
}
const meta = {
  colisao_chao: groupInfo("colisao_chao"),
  colisao_parede: groupInfo("colisao_parede"),
  decoracao_visual: groupInfo("decoracao_visual"),
  decoracao_visual_vidro: groupInfo("decoracao_visual_vidro"),
};
// castelo = nó mais alto de decoracao; lago = depressão do piso
let castelo = { x: 0, y: 0, z: 0 };
{
  // topo do colisao_parede = torres do castelo
  let bk = -1;
  for (let k = 0; k < wallTop.length; k++)
    if (wallTop[k] > (bk < 0 ? -1e9 : wallTop[bk])) bk = k;
  castelo = {
    x: wlo[0] + ((bk % WGRID) + 0.5) * WALL_CELL,
    z: wlo[2] + (Math.floor(bk / WGRID) + 0.5) * WALL_CELL,
    y: wallTop[bk],
  };
}
let lago = { x: 0, z: 0, y: 1e9 };
for (let j = 2; j < FGRID - 2; j++)
  for (let i = 2; i < FGRID - 2; i++) {
    const k = j * FGRID + i;
    if (floorH[k] < lago.y) {
      lago = { x: -FHALF + ((i + 0.5) / FGRID) * 2 * FHALF, z: -FHALF + ((j + 0.5) / FGRID) * 2 * FHALF, y: floorH[k] };
    }
  }

// ---- 6. Emite o módulo ----
// SÍTIO (varredura com terrainHeight real — tools rodou a busca):
// escala máxima que o continente aceita sem tocar fort/gelo/negra/limão
// (1:1 = 914 m não cabe; escala uniforme preserva TODAS as proporções).
const SITE = {
  escala: 0.42, // 914×175×925 → 384×74×388 m; muros 169 m; castelo 46 m
  x0: 120, // centro do reino no mundo (world)
  z0: -240,
  raiz: 10.0, // Y da raiz do GLB (ruas ≈ 10 m, 1 m acima do entorno)
  banda: 45, // blend do pad para o relevo natural (m)
};

const floorRound = Array.from(floorH, (v) => +v.toFixed(2));
const coverRound = Array.from(floorN, (v) => (v > 0 ? 1 : 0));
const solidsOut = merged.map((s) => [
  +s.x.toFixed(1),
  +s.z.toFixed(1),
  +s.w.toFixed(1),
  +s.d.toFixed(1),
  +s.bottom.toFixed(1),
  +s.top.toFixed(1),
]);
const out = `// DADOS DO REINO DOCE (gerado por tools/otimizar-reino-doce-glb.mjs a partir
// de assets/models/reino_doce.glb — NÃO editar à mão; rodar o extrator).
// Unidades: METROS, coordenadas LOCAIS do GLB (centro do reino = 0,0).
// O jogo aplica ESCALA/ÂNCORA/PADRÃO do módulo reino-doce.js.
//   FLOOR  = grade ${FGRID}×${FGRID} de alturas do colisao_chao (${meta.colisao_chao.tris} tris),
//            amostrada em ±${FHALF} m (célula ≈ ${((2 * FHALF) / FGRID).toFixed(1)} m).
//   SOLIDS = ${solidsOut.length} caixas do colisao_parede (${meta.colisao_parede.tris} tris,
//            células de ${WALL_CELL} m fundidas) — muros + monumentos; o vão do
//            portão (${gate.largura} m) não recebe caixa.
//   GATE   = centro/normal do portão principal (spawn e gatilho de transição).
export const REINO_DOCE_SITE = ${JSON.stringify(SITE)};
export const REINO_DOCE_META = ${JSON.stringify({ grupos: meta, gate, castelo: { x: +castelo.x.toFixed(1), y: +castelo.y.toFixed(1), z: +castelo.z.toFixed(1) }, lago: { x: +lago.x.toFixed(1), y: +lago.y.toFixed(1), z: +lago.z.toFixed(1) }, floorHalf: FHALF, floorGrid: FGRID, wallCell: WALL_CELL, wallBBox: [wlo.map((v) => +v.toFixed(1)), whi.map((v) => +v.toFixed(1))], fonte: SRC }, null, 2)};
export const REINO_DOCE_FLOOR = new Float32Array([${floorRound.join(",")}]);
export const REINO_DOCE_COVER = new Uint8Array([${coverRound.join(",")}]);
export const REINO_DOCE_SOLIDS = [${solidsOut.map((s) => `[${s.join(",")}]`).join(",\n")}];
export const REINO_DOCE_GATE = ${JSON.stringify({ x: +gate.x.toFixed(1), z: +gate.z.toFixed(1), yaw: +gate.yaw.toFixed(3), largura: gate.largura })};
`;
writeFileSync(OUT, out);
console.log("FLOOR:", FGRID + "×" + FGRID, "células NaN restantes:", floorRound.filter((v) => Number.isNaN(v)).length);
console.log("SOLIDS:", solidsOut.length, "caixas (de", solids.length, "células)");
console.log("GATE:", JSON.stringify(gate));
console.log("META:", JSON.stringify(meta));
console.log("CASTELO:", JSON.stringify(castelo), "LAGO:", JSON.stringify(lago));
console.log("OK →", OUT);
