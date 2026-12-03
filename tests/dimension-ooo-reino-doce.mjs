// REINO DOCE (r16) — mundo expandido 2500×2500 m, cidadela em península
// própria a ~970 m da Casa na Árvore, FACHADA externa leve (< 1.000 tris)
// no lugar do GLB no mundo aberto, troca por portão/voo e descarregamento
// real (colisores saem dos bins longe). Herda o contrato de r15: grupos do
// GLB, conformação do terreno ao colisao_chao e censo fora dos muros.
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
globalThis.document = {
  createElementNS: () => new globalThis.Image(),
  createElement: () => ({
    style: {},
    remove() {},
    appendChild() {},
  }),
  querySelector: () => null,
  body: { appendChild() {} },
};

const {
  terrainHeight: H,
  DOCE,
  dentroDoReino,
  POIS,
  ROUTES,
  PLAN,
  HALF,
  FORT_PAD,
  SHORE,
} = await import("../js/dimension/sectors/ooo/geography.js");
const {
  REINO_DOCE_SITE,
  REINO_DOCE_FLOOR,
  REINO_DOCE_META,
  REINO_DOCE_GATE,
  REINO_DOCE_SOLIDS,
} = await import("../js/dimension/sectors/ooo/reino-doce-data.js");
const space = await import("../js/dimension/sectors/ooo/space.js");
const { registrarSolidos, limparSolidosDoce } = space;

test("sítio r16: mundo 2500 m, cidadela a ~970 m da Casa, zero sobreposição", () => {
  // escala 0,72 uniforme no mundo novo (proporções internas intactas)
  assert.equal(REINO_DOCE_SITE.escala, 0.72);
  assert.ok(REINO_DOCE_SITE.escala < 1, "necessidade documentada");
  const [wlo, whi] = REINO_DOCE_META.wallBBox;
  const largura = (whi[0] - wlo[0]) * REINO_DOCE_SITE.escala;
  assert.ok(largura > 560 && largura < 650, `muros ${largura.toFixed(0)} m`);
  assert.equal(REINO_DOCE_META.grupos.colisao_chao.tris, 6512);
  assert.equal(REINO_DOCE_META.grupos.colisao_parede.tris, 1532);
  assert.equal(REINO_DOCE_META.grupos.decoracao_visual.tris, 97394);
  assert.equal(REINO_DOCE_META.grupos.decoracao_visual_vidro.tris, 1120);
  // portão no lado sul da pegada (z+ do modelo), virado para a casa
  assert.ok(DOCE.gate.z > DOCE.z + 150, "portão ao norte do centro");
  assert.ok(Math.abs(DOCE.gate.yaw) < 0.2, "normal ≈ +z");
  // DISTÂNCIAS DO CHECKLIST: Casa→centro entre 900 e 1200 m
  const dC = Math.hypot(FORT_PAD.x - DOCE.x, FORT_PAD.z - DOCE.z);
  assert.ok(dC > 900 && dC < 1200, `Casa→centro ${dC.toFixed(0)} m (900–1200)`);
  // zero sobreposição: a Casa inteira (pad + banda) fica fora da pegada
  const folga = Math.max(
    Math.abs(FORT_PAD.x - DOCE.x) - DOCE.meiaPiso,
    Math.abs(FORT_PAD.z - DOCE.z) - DOCE.meiaPiso,
  );
  assert.ok(folga > 300, `folga sem sobreposição ${folga.toFixed(0)} m`);
  // pegada + banda dentro do mundo expandido e do SHORE (teste extent)
  const limite = Math.max(
    Math.abs(DOCE.x) + DOCE.meiaPiso + DOCE.banda,
    Math.abs(DOCE.z) + DOCE.meiaPiso + DOCE.banda,
  );
  assert.ok(limite < HALF - 2, `pegada ${limite.toFixed(0)} m < ±${HALF}`);
  let shoreMax = 0;
  for (const [x, z] of SHORE)
    shoreMax = Math.max(shoreMax, Math.abs(x), Math.abs(z));
  assert.ok(HALF - 3 > shoreMax + 30, `extent > SHORE_max + 30 (${(HALF - 3 - shoreMax - 30).toFixed(0)} m de folga)`);
  // nenhum outro POI encosta na pegada (o doce É o portão)
  for (const p of POIS) {
    if (p.id === "ooo.doce") continue;
    const d = Math.max(
      Math.abs(p.x - DOCE.x) - DOCE.meiaPiso,
      Math.abs(p.z - DOCE.z) - DOCE.meiaPiso,
    );
    assert.ok(d > 30, `${p.id} a ${d.toFixed(0)} m dos muros`);
  }
});

test("terreno conformado: H = bilinear da grade do GLB × escala + raiz, banda caminhável", () => {
  const S = DOCE.escala;
  let maxErr = 0,
    nan = 0;
  for (let x = DOCE.x - DOCE.meiaPiso + 6; x < DOCE.x + DOCE.meiaPiso; x += 13)
    for (let z = DOCE.z - DOCE.meiaPiso + 6; z < DOCE.z + DOCE.meiaPiso; z += 13) {
      const mx = (x - DOCE.x) / S,
        mz = (z - DOCE.z) / S,
        u = Math.max(0, Math.min(126, Math.floor(((mx + 448) / 896) * 127))),
        v = Math.max(0, Math.min(126, Math.floor(((mz + 448) / 896) * 127))),
        fx = Math.max(0, Math.min(1, ((mx + 448) / 896) * 127 - u)),
        fz = Math.max(0, Math.min(1, ((mz + 448) / 896) * 127 - v)),
        a = v * 128 + u,
        esperado =
          ((REINO_DOCE_FLOOR[a] * (1 - fx) + REINO_DOCE_FLOOR[a + 1] * fx) *
            (1 - fz) +
            (REINO_DOCE_FLOOR[a + 128] * (1 - fx) + REINO_DOCE_FLOOR[a + 129] * fx) *
            fz) *
            S +
          DOCE.raiz,
        h = H(x, z);
      if (!Number.isFinite(h)) nan++;
      maxErr = Math.max(maxErr, Math.abs(h - esperado));
    }
  assert.equal(nan, 0, "sem NaN no relevo (nem no continente ampliado)");
  assert.ok(maxErr < 0.5, `H segue a grade do GLB (erro ${maxErr.toFixed(2)} m)`);
  // banda = encosta caminhável em TODO o anel (inclinação < 0,55 ≈ 29°)
  let maxSlope = 0;
  for (let a = 0; a < 360; a += 3) {
    const ca = Math.cos((a * Math.PI) / 180),
      sa = Math.sin((a * Math.PI) / 180),
      dist = DOCE.banda + 18;
    const hIn = H(DOCE.x + ca * (DOCE.meiaPiso - 4), DOCE.z + sa * (DOCE.meiaPiso - 4));
    const hOut = H(DOCE.x + ca * (DOCE.meiaPiso + dist), DOCE.z + sa * (DOCE.meiaPiso + dist));
    maxSlope = Math.max(maxSlope, Math.abs(hIn - hOut) / dist);
  }
  assert.ok(maxSlope < 0.55, `banda caminhável (incl. ${(maxSlope * 57.3).toFixed(0)}°)`);
  // a península é terra: a estrada e o pátio externo do portão são secos
  const doce = POIS.find((p) => p.id === "ooo.doce");
  assert.ok(H(doce.x, doce.z + 32) > 0.6, "pátio externo do portão em terra");
  assert.ok(H(doce.x - 40, doce.z + 12) > 0.6, "istmo da estrada em terra");
});

test("colisão dedicada: muros bloqueiam, monumentos bloqueiam, o portão fica livre", () => {
  const S = DOCE.escala;
  limparSolidosDoce();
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
  // muro: varre o anel sul (z máximo dos muros) até achar o sólido
  const zMuro = DOCE.z + REINO_DOCE_META.wallBBox[1][2] * S;
  let muroBloqueia = false;
  for (let x = DOCE.x - 130; x <= DOCE.x + 130 && !muroBloqueia; x += 3) {
    const g = H(x, zMuro - 2.5);
    if (space.blocked(x, g + 0.9, zMuro - 2.5, 0.38, 1.7)) muroBloqueia = true;
  }
  assert.ok(muroBloqueia, "muro bloqueia no anel sul");
  // castelo: o CENTRO é o pátio (livre por design); o monumento bloqueia
  // em anel em volta — sonda espiral até o primeiro sólido, 3 alturas
  let casteloBloqueia = false;
  busca: for (let r = 2; r <= 16 && !casteloBloqueia; r += 2)
    for (let a = 0; a < 12 && !casteloBloqueia; a++) {
      const x = DOCE.castelo.x + Math.cos((a / 12) * 6.283) * r,
        z = DOCE.castelo.z + Math.sin((a / 12) * 6.283) * r,
        g = H(x, z);
      for (const dy of [0.9, 4, 8])
        if (space.blocked(x, g + dy, z, 0.38, 1.7)) {
          casteloBloqueia = true;
          break busca;
        }
    }
  assert.ok(casteloBloqueia, "castelo bloqueia no anel do monumento");
});

test("fachada externa: < 1.000 tris, alinhada ao GLB e com os dois guardiões", async () => {
  const { criarFachadaDoce } = await import(
    "../js/dimension/sectors/ooo/reino-doce-fachada.js"
  );
  const f = criarFachadaDoce();
  assert.ok(f.tris < 1000, `fachada ${f.tris} tris (orçamento de LOD)`);
  assert.equal(f.group.visible, true, "a fachada é o reino do mundo aberto");
  // ALINHAMENTO EXATO: mesmo transform do GLB (posição/raiz/escala)
  assert.equal(f.group.position.x, DOCE.x);
  assert.equal(f.group.position.z, DOCE.z);
  assert.equal(f.group.position.y, DOCE.raiz);
  assert.equal(f.group.scale.x, DOCE.escala);
  // pilares do portão flanqueiam o vão real (gate ± largura/2 + portada)
  const pilares = f.group.children.filter((o) => o.name === "fachada-portao-pilar");
  assert.equal(pilares.length, 2, "dois pilares");
  for (const pl of pilares) {
    const dPilar = Math.abs(pl.position.x / f.group.scale.x - REINO_DOCE_GATE.x);
    assert.ok(
      dPilar > REINO_DOCE_GATE.largura / 2 &&
        dPilar < REINO_DOCE_GATE.largura / 2 + 15,
      "pilar flanqueia o vão (fora da passagem, junto à portada)",
    );
  }
  // GUARDIÕES GIGANTES: um a cada lado, fora da muralha, ~100 m de modelo
  const guardas = f.group.children.filter((o) => o.name.startsWith("fachada-guarda"));
  assert.ok(guardas.length >= 10, `guardas montados (${guardas.length} peças)`);
  const zGuarda = guardas[0].position.z / f.group.scale.x;
  assert.ok(zGuarda > REINO_DOCE_META.wallBBox[1][2], "guardas ABAIXO da muralha (lado de fora)");
  // silhueta do castelo ergue por cima das muralhas
  const agulhas = f.group.children.filter((o) => o.name.startsWith("fachada-castelo"));
  assert.ok(agulhas.length >= 6, "silhueta do castelo presente");
  const topoAgulha = Math.max(
    ...agulhas.map((o) => (o.position.y + o.geometry.parameters.height / 2)),
  );
  assert.ok(
    topoAgulha > REINO_DOCE_META.wallBBox[1][1],
    `agulha (${topoAgulha.toFixed(0)} m modelo) passa a muralha (${REINO_DOCE_META.wallBBox[1][1].toFixed(0)})`,
  );
  // estático: nada atualiza matriz por frame, nada projeta sombra
  for (const o of f.group.children) {
    assert.equal(o.matrixAutoUpdate, false, "matrizes congeladas");
    assert.equal(o.castShadow, false, "sem castShadow na fachada");
  }
  f.dispose();
});

test("rotas: rede da clareira, estrada nova até o portão e vão atravessado de frente", () => {
  const doce = POIS.find((p) => p.id === "ooo.doce");
  const casa = ROUTES.find((r) => r.id === "casa"),
    gelo = ROUTES.find((r) => r.id === "gelo"),
    doceR = ROUTES.find((r) => r.id === "doce"),
    passo = ROUTES.find((r) => r.id === "passo");
  // casa termina no nó histórico (22,-48) — a estrada do doce segue do gelo
  assert.ok(Math.hypot(casa.points.at(-1)[0] - 22 * PLAN, casa.points.at(-1)[1] + 48 * PLAN) < 0.01,
    "casa termina no nó (22,-48)");
  // a estrada nova termina NO PORTÃO (mesmo ponto do POI)
  const fim = doceR.points.at(-1);
  assert.ok(Math.abs(fim[0] - doce.x) < 0.01, "doce termina no portão (x)");
  assert.ok(Math.abs(fim[1] - doce.z) < 0.01, "doce termina no portão (z)");
  // o último trecho cruza a linha dos muros RETO pelo centro do vão
  const penult = doceR.points.at(-2),
    tCruza = (DOCE.z + DOCE.meiaPiso - penult[1]) / (fim[1] - penult[1]),
    xCruza = penult[0] + (fim[0] - penult[0]) * tCruza;
  assert.ok(
    Math.abs(xCruza - doce.x) < REINO_DOCE_GATE.largura / 2 - 0.4,
    `cruzamento no vão (Δ ${Math.abs(xCruza - doce.x).toFixed(2)} m)`,
  );
  // passo conectado à rede pelo nó do gelo
  const nosGelo = new Set(gelo.points.map((p) => p.join(",")));
  assert.ok(nosGelo.has(passo.points[0].join(",")), "passo conectado");
  assert.ok(nosGelo.has(doceR.points[0].join(",")), "doce conectado");
  // TODOS os pontos caminháveis de verdade (sólidos r16 já registrados)
  for (const r of [casa, gelo, doceR, passo])
    for (const [x, z] of r.points) {
      const g = H(x, z);
      assert.ok(
        !space.blocked(x, g + 0.9, z, 0.38, 1.7),
        `${r.id} (${x.toFixed(0)},${z.toFixed(0)}) livre de sólido`,
      );
    }
});

test("streaming r16: fachada fora, GLB dentro, pre-swap aéreo e descarte longe", async () => {
  const T = await import("../js/vendor/three.module.js");
  const { criarReinoDoce, PARAMS_REINO_DOCE } = await import(
    "../js/dimension/sectors/ooo/reino-doce.js"
  );
  assert.equal(PARAMS_REINO_DOCE.descarregaEm, 880);
  const cena = { add() {}, remove() {}, traverse() {} };
  const fogU = { uFogNear: { value: 271 }, uFogFar: { value: 940 } };
  const reino = criarReinoDoce(cena, fogU);
  const e = () => reino.estado();
  // longe: fachada no lugar, GLB não carrega (> carregaEm)
  reino.update({ x: -37, z: -7, y: 12, flying: false }, 1 / 60, 0, 0);
  assert.equal(e().carregado, false, "GLB lazy longe");
  assert.equal(e().fachada, true, "fachada representa o reino");
  assert.equal(e().dist > 900, true, "Casa a ~974 m");
  // perto: carrega (node: fetch falha — injeta o stub QA)
  reino.update({ x: DOCE.gate.x + 30, z: DOCE.gate.z + 30, y: 12, flying: false }, 1 / 60, 0, 0);
  reino.__injetarGLB(new T.Group());
  assert.equal(e().carregado, true, "carregado perto");
  assert.equal(e().fachada, true, "fachada ainda no lugar fora dos muros");
  // DENTRO: cruza a linha dos muros — GLB na cena, fachada some
  for (let i = 0; i < 40; i++)
    reino.update({ x: DOCE.gate.x, z: DOCE.gate.z + 5, y: 12, flying: false }, 1 / 60, 0, 0);
  assert.equal(e().dentro, true, "dentro pela linha dos muros");
  assert.equal(e().visivel, true, "GLB visível dentro");
  assert.equal(e().fachada, false, "fachada oculta dentro");
  assert.ok(e().fator > 0.9, "paleta doce suavizada");
  // VOO: pre-swap a 40 m fora da pegada, antes do topo da muralha
  reino.update(
    { x: DOCE.x - DOCE.meiaPiso - 40, z: DOCE.z, y: 90, flying: true },
    1 / 60, 0, 0,
  );
  assert.equal(e().voandoPerto, true, "pre-swap aéreo");
  assert.equal(e().visivel, true, "interior ativo antes do topo");
  assert.equal(e().fachada, false, "fachada trocada no ar");
  // sem voar, no mesmo ponto: fachada volta (o interior é só de dentro)
  reino.update(
    { x: DOCE.x - DOCE.meiaPiso - 40, z: DOCE.z, y: 90, flying: false },
    1 / 60, 0, 0,
  );
  assert.equal(e().fachada, true, "fachada restaura fora dos muros");
  // colisores ativos com o GLB carregado: um sólido real bloqueia
  const S = DOCE.escala;
  const b = REINO_DOCE_SOLIDS.find(([, , , , , t]) => t > 30);
  assert.ok(
    space.blocked(DOCE.x + b[0] * S, DOCE.raiz + b[5] * S - 1, DOCE.z + b[1] * S, 0.1, 0.5),
    "muro bloqueia com GLB ativo",
  );
  // LONGE DE NOVO: descarrega — GLB sai da memória e dos bins
  for (let i = 0; i < 3; i++)
    reino.update({ x: DOCE.gate.x, z: DOCE.gate.z + 120, y: 12, flying: false }, 1 / 60, 0, 0);
  for (let i = 0; i < 3; i++)
    reino.update({ x: -37, z: -7, y: 12, flying: false }, 1 / 60, 0, 0);
  assert.equal(e().carregado, false, "descarregou longe");
  assert.equal(e().fachada, true, "fachada permanece");
  assert.equal(
    space.blocked(DOCE.x + b[0] * S, DOCE.raiz + b[5] * S - 1, DOCE.z + b[1] * S, 0.1, 0.5),
    false,
    "colisores saem dos bins após o descarte",
  );
  reino.dispose();
  // âncoras seguem expostas para a população futura
  const a = reino.ancoras();
  assert.ok(Math.abs(a.portao.x - DOCE.gate.x) < 0.01);
  assert.match(a.nota, /InstancedMesh/);
});

test("censo da vida: doces fora dos muros, cidadãos cumprimentando no portão", async () => {
  const { spawnCreatures } = await import("../js/dimension/sectors/ooo/life.js");
  const bichos = spawnCreatures();
  const noPortao = (c) =>
    Math.hypot(c.x - DOCE.gate.x, c.z - DOCE.gate.z) <= 55;
  const doces = bichos.filter((c) => c.name === "doces");
  assert.ok(doces.length > 0, "censo tem doces");
  assert.equal(
    doces.filter((c) => dentroDoReino(c.x, c.z)).length,
    0,
    "nenhum doce dentro dos muros",
  );
  const gomas = bichos.filter((c) => c.name === "gomadinho");
  assert.ok(gomas.length > 0, "censo tem gomadinho");
  assert.equal(
    gomas.filter((c) => dentroDoReino(c.x, c.z)).length,
    0,
    "nenhum gomadinho dentro dos muros",
  );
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
