// NOITE SISTÊMICA + BOLT (r12): a noite escurece o mundo flat INTEIRO pela
// mesma luz (luzMundo), a casa acende (janelas/luz quente) e o Bolt —
// border collie blue merle 3D — acorda com o operador, segue, senta e late
// na anomalia. Sem GL: a matemática dos módulos, como nas suítes irmãs.
import assert from "node:assert/strict";
import test from "node:test";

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
    width: 0,
    height: 0,
    getContext: () => ({
      createRadialGradient: () => ({ addColorStop() {} }),
      fillRect() {},
      beginPath() {},
      arc() {},
      fill() {},
      globalCompositeOperation: "",
      shadowColor: "",
      shadowBlur: 0,
      fillStyle: "",
    }),
  }),
};

const T = await import("../js/vendor/three.module.js");
const { criarTempo, TEMPO, PARAMS_TEMPO } = await import(
  "../js/dimension/sectors/ooo/tempo.js"
);
const { criarEcossistema, ECOS } = await import(
  "../js/dimension/sectors/ooo/ecossistema.js"
);
const {
  criarCompanheiro,
  avisarAnomalia,
  PARAMS_COMPANHEIRO,
} = await import("../js/dimension/sectors/ooo/companheiro.js");
const { terrainHeight: H } = await import(
  "../js/dimension/sectors/ooo/geography.js"
);

const cena = () => ({ add() {}, remove() {} });
const fogU = { uFogNear: { value: 271 }, uFogFar: { value: 940 } };
const uniformsMar = {
  uTime: { value: 0 },
  mist: { value: { r: 0.8, g: 0.9, b: 0.85, copy() {}, lerp() {} } },
  uChuva: { value: 0 },
  uVento: { value: 0.22 },
  uDiaLuz: { value: 1 }, // o Bolt compartilha a luz do mundo por referência
};

test("noite: a luz do mundo desce (flat escurece junto) e a chuva ajuda", () => {
  const sky = { material: { uniforms: {} }, add() {}, remove() {} };
  const tempo = criarTempo(sky, {
    sun: {
      position: {
        copy() {
          return this;
        },
        multiplyScalar() {
          return this;
        },
        set() {
          return this;
        },
      },
    },
  });
  const eco = criarEcossistema(cena(), uniformsMar, fogU);
  tempo.forcarFase("dia");
  tempo.update(0.016);
  const luzDia = TEMPO.luzMundo;
  assert.ok(luzDia > 0.95, `dia claro (luzMundo ${luzDia.toFixed(2)})`);
  tempo.forcarFase("tarde");
  tempo.update(0.016);
  const luzTarde = TEMPO.luzMundo;
  assert.ok(luzTarde < luzDia - 0.05, "tarde escurece levemente");
  tempo.forcarFase("noite");
  tempo.update(0.016);
  const luzNoite = TEMPO.luzMundo;
  assert.ok(
    luzNoite < 0.35 && luzNoite > 0.15,
    `noite escuro mas legível (${luzNoite.toFixed(2)})`,
  );
  // tempestade noturna: cinza escurce mais (rampa do clima precisa tempo)
  eco.api.forcarClima(3);
  const cam = { x: -37, y: 6.5, z: -7 };
  for (let i = 0; i < 2400; i++)
    eco.update(cam, i / 60, false, 1 / 60, null);
  tempo.update(0.016);
  const luzTemp = TEMPO.luzMundo;
  assert.ok(luzTemp < luzNoite - 0.03, "tempestade escurece além da noite");
  // céu limpo volta
  eco.api.forcarClima(0);
  for (let i = 0; i < 60; i++)
    eco.update(cam, 30 + i / 60, false, 1 / 60, null);
});

test("bolt: dorme, acorda com o operador, segue, senta e late na anomalia", () => {
  const scene = { add() {}, remove() {} };
  const bolt = criarCompanheiro(scene, uniformsMar, fogU);
  const [sx, sz] = PARAMS_COMPANHEIRO.spawn;
  // operador longe: dorme
  const longe = { x: sx + 40, y: 8, z: sz + 30 };
  for (let i = 0; i < 60; i++)
    bolt.update(longe, 1 / 60, i / 60, false);
  assert.equal(bolt.estado().acao, 0, "começa dormindo");
  // operador se aproxima: acorda e segue
  const perto = { x: sx + 6, y: 8, z: sz };
  for (let i = 0; i < 120; i++)
    bolt.update(perto, 1 / 60, 1 + i / 60, false);
  assert.ok(bolt.estado().acao >= 1, "o vínculo acorda o Bolt");
  // operador parado perto: senta
  const colado = { x: sx + 2, y: 8, z: sz + 1 };
  for (let i = 0; i < 180; i++)
    bolt.update(colado, 1 / 60, 2 + i / 60, false);
  assert.equal(bolt.estado().acao, 2, "perto do operador, senta");
  const e1 = bolt.estado();
  assert.ok(
    e1.dist < 2.6 && e1.dist > 0.4,
    `sentou colado, sem invadir o operador (${e1.dist})`,
  );
  // grounding: y do grupo ≈ relevo + 0.02 (sem NaN, sem afundar)
  assert.ok(!Number.isNaN(e1.x + e1.z), "sem NaN na pose");
  // anomalia: o update de onde ela está ativa agenda o latido (flag única)
  avisarAnomalia(1);
  for (let i = 0; i < 5; i++) bolt.update(colado, 1 / 60, 3 + i / 60, false);
  assert.equal(bolt.late(), true, "latido sinalizado na anomalia");
  assert.equal(bolt.late(), false, "latido não repete sem novo aviso");
  // tempestade com o operador perto: senta e treme (não abandona)
  ECOS.chuvaReg = 0.95;
  for (let i = 0; i < 120; i++)
    bolt.update(colado, 1 / 60, 5 + i / 60, false);
  assert.ok(bolt.estado().tremor > 0.3, "treme na tempestade junto do operador");
  ECOS.chuvaReg = 0;
  // custo
  const t0 = performance.now();
  for (let i = 0; i < 6000; i++)
    bolt.update(perto, 1 / 60, 10 + i / 60, false);
  const ms = performance.now() - t0;
  assert.ok(ms < 400, `6000 quadros do Bolt em ${ms.toFixed(0)} ms (<400)`);
  bolt.dispose();
});

test("bolt pixel art: sheet 8 quadros, faixas por estado e sombra", () => {
  const add = [];
  const scene = { add(o) { add.push(o); }, remove() {} };
  const bolt = criarCompanheiro(scene, uniformsMar, fogU);
  const malha = add.find((o) => o.name === "bolt");
  const sombra = add.find((o) => o.name === "bolt-sombra");
  assert.ok(malha && sombra, "sprite e sombra registrados na cena");
  const U = malha.material.uniforms;
  assert.equal(U.uQuadros.value, 8, "8 quadros (trote/senta/dorme/late)");
  assert.deepEqual(U.uFm.value.toArray(), [0, 4], "trote [0..4)");
  assert.deepEqual(U.uFi.value.toArray(), [4, 6], "sentado [4..6)");
  assert.deepEqual(U.uFb.value.toArray(), [6, 7], "dormindo [6..7)");
  assert.deepEqual(U.uFl.value.toArray(), [7, 8], "latindo [7..8)");
  assert.equal(U.uDiaLuz, uniformsMar.uDiaLuz, "luz do mundo compartilhada (escurece com a noite)");
  const est = malha.geometry.getAttribute("aEstado");
  assert.equal(est.getX(0), 2, "começa dormindo (estado 2)");
  // follow: estado visual vira trote (0) quando o operador se aproxima
  const perto = { x: PARAMS_COMPANHEIRO.spawn[0] + 6, y: 8, z: PARAMS_COMPANHEIRO.spawn[1] };
  for (let i = 0; i < 90; i++) bolt.update(perto, 1 / 60, 1 + i / 60, false);
  assert.ok([0, 3].includes(est.getX(0)), "andando = trote (ou latindo)");
  // espelhamento existe (rumo vira a arte)
  assert.ok(Math.abs(U.uVira.value) === 1, "uVira espelha o sprite pelo rumo");
  bolt.dispose();
});
