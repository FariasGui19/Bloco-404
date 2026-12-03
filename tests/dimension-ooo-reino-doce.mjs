// REINO DOCE (r15): suíte do GLB models/reino_doce.glb — sítio/geografia,
// conformação do terreno à grade do GLB, colisão dedicada com portão livre,
// rotas religadas ao portão e spawns do bioma candy fora dos muros.
import assert from "node:assert/strict";
import test from "node:test";

// three.module.js precisa de <img> mesmo sem WebGL: stub mínimo.
globalThis.Image = class {
  addEventListener(t, fn) {
    if (t === "error") setTimeout(fn, 0);
  }
  removeEventListener() {}
  set src(v) {}
  set crossOrigin(v) {}
};
globalThis.document = { createElementNS: () => new globalThis.Image() };

const {
  terrainHeight: H,
  DOCE,
  dentroDoReino,
  POIS,
  ROUTES,
  PLAN,
} = await import("../js/dimension/sectors/ooo/geography.js");
const {
  REINO_DOCE_SITE,
  REINO_DOCE_FLOOR,
  REINO_DOCE_META,
  REINO_DOCE_GATE,
  REINO_DOCE_SOLIDS,
} = await import("../js/dimension/sectors/ooo/reino-doce-data.js");
const space = await import("../js/dimension/sectors/ooo/space.js");
const { registrarSolidos } = space;

test("sítio do GLB: escala de necessidade, pegada dentro do continente e portão no norte", () => {
  // Escala 0,42 uniforme: 1:1 (914 m) não cabe no continente sem esmagar
  // fort/gelo/negra/limão (varredura com terrainHeight real no extrator).
  assert.equal(REINO_DOCE_SITE.escala, 0.42);
  assert.ok(REINO_DOCE_SITE.escala < 1, "necessidade documentada");
  // as proporções internas do modelo ficam IDÊNTICAS (escala única)
  const [wlo, whi] = REINO_DOCE_META.wallBBox;
  const largura = (whi[0] - wlo[0]) * REINO_DOCE_SITE.escala;
  assert.ok(largura > 340 && largura < 380, `muros ${largura.toFixed(0)} m`);
  assert.equal(REINO_DOCE_META.grupos.colisao_chao.tris, 6512);
  assert.equal(REINO_DOCE_META.grupos.colisao_parede.tris, 1532);
  assert.equal(REINO_DOCE_META.grupos.decoracao_visual.tris, 97394);
  assert.equal(REINO_DOCE_META.grupos.decoracao_visual_vidro.tris, 1120);
  // portão no lado norte (z+), virado para a casa
  assert.ok(DOCE.gate.z > DOCE.z + 150, "portão ao norte do centro");
  assert.ok(Math.abs(DOCE.gate.yaw) < 0.2, "normal ≈ +z");
  // pegada longe do fort e de todo POI (o doce é o próprio portão)
  for (const p of POIS) {
    if (p.id === "ooo.doce") continue;
    const d = Math.max(
      Math.abs(p.x - DOCE.x) - DOCE.meiaPiso,
      Math.abs(p.z - DOCE.z) - DOCE.meiaPiso,
    );
    assert.ok(d > 30, `${p.id} a ${d.toFixed(0)} m dos muros`);
  }
});

test("terreno conformado: H dentro da pegada = grade do GLB × escala + raiz", () => {
  const S = DOCE.escala;
  let maxErr = 0;
  for (let x = DOCE.x - DOCE.meiaPiso + 8; x < DOCE.x + DOCE.meiaPiso; x += 17)
    for (let z = DOCE.z - DOCE.meiaPiso + 8; z < DOCE.z + DOCE.meiaPiso; z += 17) {
      const mx = (x - DOCE.x) / S,
        mz = (z - DOCE.z) / S,
        u = Math.min(127, Math.max(0, Math.round(((mx + 448) / 896) * 127))),
        v = Math.min(127, Math.max(0, Math.round(((mz + 448) / 896) * 127))),
        esperado = REINO_DOCE_FLOOR[v * 128 + u] * S + DOCE.raiz,
        h = H(x, z);
      assert.ok(Number.isFinite(h), "sem NaN no relevo do reino");
      maxErr = Math.max(maxErr, Math.abs(h - esperado));
    }
  assert.ok(maxErr < 0.5, `H segue a grade do GLB (erro ${maxErr.toFixed(2)} m)`);
  // continuidade: a banda do pad é uma encosta caminhável (inclinação <
  // 0,55 ≈ 29°) — o reino fica de costas para os foothills do gelo no NE
  let maxSlope = 0;
  for (let a = 0; a < 360; a += 3) {
    const ca = Math.cos((a * Math.PI) / 180),
      sa = Math.sin((a * Math.PI) / 180),
      r0 = DOCE.meiaPiso,
      dist = DOCE.banda + 18;
    const hIn = H(DOCE.x + ca * (r0 - 4), DOCE.z + sa * (r0 - 4));
    const hOut = H(DOCE.x + ca * (r0 + dist), DOCE.z + sa * (r0 + dist));
    maxSlope = Math.max(maxSlope, Math.abs(hIn - hOut) / dist);
  }
  assert.ok(maxSlope < 0.55, `banda caminhável (incl. ${(maxSlope * 57.3).toFixed(0)}°)`);
});

test("colisão dedicada: muros bloqueiam, monumentos bloqueiam, o portão fica livre", () => {
  // Mesma matemática do reino-doce.js (solidosMundo) — registra 1×.
  const S = DOCE.escala;
  registrarSolidos(
    REINO_DOCE_SOLIDS.map(([x, z, w, d, b, t]) => ({
      x: DOCE.x + x * S,
      z: DOCE.z + z * S,
      w: w * S,
      d: d * S,
      bottom: DOCE.raiz + b * S - 0.15,
      top: DOCE.raiz + t * S,
      yaw: 0,
    })),
  );
  // portão: sem caixa na banda pedestre — o operador entra andando
  const gGate = H(DOCE.gate.x, DOCE.gate.z);
  assert.ok(
    !space.blocked(DOCE.gate.x, gGate + 0.9, DOCE.gate.z, 0.38, 1.7),
    "portão livre",
  );
  // muro: varre o anel sul (z mínimo dos muros) até achar o sólido —
  // o anel é arredondado, o ponto mais ao sul pode não estar em x = centro
  const zMuro = DOCE.z + REINO_DOCE_META.wallBBox[0][2] * S;
  let muroBloqueia = false;
  for (let x = DOCE.x - 120; x <= DOCE.x + 120 && !muroBloqueia; x += 3) {
    const g = H(x, zMuro + 2.5);
    if (space.blocked(x, g + 0.9, zMuro + 2.5, 0.38, 1.7)) muroBloqueia = true;
  }
  assert.ok(muroBloqueia, "muro bloqueia no anel sul");
  // castelo: o CENTRO é o pátio (livre por design); o monumento bloqueia
  // em anel em volta — sonda espiral até o primeiro sólido
  let casteloBloqueia = false;
  busca: for (let r = 2; r <= 16 && !casteloBloqueia; r += 2)
    for (let a = 0; a < 12 && !casteloBloqueia; a++) {
      const x = DOCE.castelo.x + Math.cos((a / 12) * 6.283) * r,
        z = DOCE.castelo.z + Math.sin((a / 12) * 6.283) * r,
        g = H(x, z);
      // torres/torres-ameias/passeios elevados: testa 3 alturas
      for (const dy of [0.9, 4, 8])
        if (space.blocked(x, g + dy, z, 0.38, 1.7)) {
          casteloBloqueia = true;
          break busca;
        }
    }
  assert.ok(casteloBloqueia, "castelo bloqueia no anel do monumento");
});

test("rotas religadas: casa termina no portão; gelo e passo partem de nós da rede", () => {
  const doce = POIS.find((p) => p.id === "ooo.doce");
  const casa = ROUTES.find((r) => r.id === "casa"),
    gelo = ROUTES.find((r) => r.id === "gelo"),
    passo = ROUTES.find((r) => r.id === "passo");
  // ROUTES já é em METROS (×PLAN no map da geografia): o endpoint da casa
  // é o portão — POI e rota compartilham o MESMO ponto do mundo
  const fim = casa.points[casa.points.length - 1];
  assert.ok(Math.abs(fim[0] - doce.x) < 0.01, "casa termina no portão");
  assert.ok(Math.abs(fim[1] - doce.z) < 0.01);
  // gelo parte do portão; passo parte de um ponto do desvio do gelo
  assert.equal(gelo.points[0][0], fim[0]);
  assert.equal(gelo.points[0][1], fim[1]);
  const nosGelo = new Set(gelo.points.map((p) => p.join(",")));
  assert.ok(nosGelo.has(passo.points[0].join(",")), "passo conectado à rede");
  // TODOS os pontos das rotas são caminháveis de verdade (sem sólido) —
  // o portão É dentro da pegada do piso (o vão fica livre por construção)
  for (const r of [casa, gelo, passo])
    for (const [x, z] of r.points) {
      const g = H(x, z);
      assert.ok(
        !space.blocked(x, g + 0.9, z, 0.38, 1.7),
        `${r.id} (${x.toFixed(0)},${z.toFixed(0)}) livre de sólido`,
      );
    }
});

test("streaming: nada carrega longe e o módulo expõe estado/âncoras para a população", async () => {
  const { criarReinoDoce, PARAMS_REINO_DOCE } = await import(
    "../js/dimension/sectors/ooo/reino-doce.js"
  );
  const cena = { add() {}, remove() {}, traverse() {} };
  const fogU = { uFogNear: { value: 271 }, uFogFar: { value: 940 } };
  const reino = criarReinoDoce(cena, fogU);
  // longe: nada carrega (GLB lazy só dispara a < carregaEm)
  reino.update({ x: DOCE.x + 1200, z: DOCE.z, y: 12 }, 1 / 60, 0, 0);
  assert.equal(reino.estado().carregado, false);
  assert.equal(reino.fator(), 0);
  // perto: o carregamento é tentado (falha no node sem fetch — estado segue)
  reino.update({ x: DOCE.gate.x + 30, z: DOCE.gate.z + 30, y: 12 }, 1 / 60, 0, 0);
  // âncoras para população futura (habitantes/trem/tortas ficaram de fora)
  const a = reino.ancoras();
  assert.ok(Math.abs(a.portao.x - DOCE.gate.x) < 0.01);
  assert.ok(Math.abs(a.praca.x - DOCE.x) < 0.01);
  assert.match(a.nota, /InstancedMesh/);
  assert.ok(reino.estado().dist < 700, "distância lida no update");
});

test("censo da vida: doces fora dos muros, cidadãos cumprimentando no portão", async () => {
  const { spawnCreatures } = await import("../js/dimension/sectors/ooo/life.js");
  const bichos = spawnCreatures();
  const noPortao = (c) =>
    Math.hypot(c.x - DOCE.gate.x, c.z - DOCE.gate.z) <= 55;
  // doces (props do habitat candy): NENHUM dentro da pegada do GLB —
  // o habitat candy engloba o reino; o wrapper foraDoReino re-sorteia.
  const doces = bichos.filter((c) => c.name === "doces");
  assert.ok(doces.length > 0, "censo tem doces");
  assert.equal(
    doces.filter((c) => dentroDoReino(c.x, c.z)).length,
    0,
    "nenhum doce dentro dos muros",
  );
  // gomadinhos: idem (yard fica na aproximação, fora da pegada)
  const gomas = bichos.filter((c) => c.name === "gomadinho");
  assert.ok(gomas.length > 0, "censo tem gomadinho");
  assert.equal(
    gomas.filter((c) => dentroDoReino(c.x, c.z)).length,
    0,
    "nenhum gomadinho dentro dos muros",
  );
  // cidadãos: a corte de boas-vindas está no pátio do portão (não dentro)
  const cidadaos = bichos.filter((c) => c.name === "cidadao");
  const naCorte = cidadaos.filter(noPortao).length;
  assert.ok(
    naCorte >= 20,
    `corte de boas-vindas junto ao portão (got ${naCorte}/${cidadaos.length})`,
  );
  const gomasPortao = gomas.filter(noPortao).length;
  assert.ok(
    gomasPortao >= 16,
    `gomadinhos recebendo na aproximação (got ${gomasPortao}/${gomas.length})`,
  );
  assert.equal(
    cidadaos.filter((c) => dentroDoReino(c.x, c.z)).length,
    0,
    "nenhum cidadão dentro dos muros",
  );
});
