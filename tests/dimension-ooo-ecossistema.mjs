// Ecossistema das Gramadas: máquina de clima, nível do lago e rotina das
// espécies (coelhos/sapos/patos) — sem GL, direto na matemática dos módulos.
import assert from "node:assert/strict";
import test from "node:test";

// three.module.js precisa de <img> mesmo sem WebGL: stub mínimo (onerror
// assíncrono deixa a folha sem textura — o teste não renderiza).
globalThis.Image = class {
  addEventListener(t, fn) {
    if (t === "error") setTimeout(fn, 0); // a folha fica sem textura: ok no teste
  }
  removeEventListener() {}
  set src(v) {}
  set crossOrigin(v) {}
};
globalThis.document = {
  createElementNS: () => new globalThis.Image(),
};

const { criarEcossistema, ECOS, PARAMS_ECOS, NIVEL_AGUA, COR_CHUVA } =
  await import("../js/dimension/sectors/ooo/ecossistema.js");
const { criarRotina, PARAMS_ROTINA } = await import(
  "../js/dimension/sectors/ooo/fauna-rotina.js"
);

const cena = () => ({ add() {}, remove() {} });
const fogU = {
  uFogNear: { value: 271 },
  uFogFar: { value: 940 },
};
const uniformsMar = {
  uTime: { value: 0 },
  mist: { value: { r: 0.8, g: 0.9, b: 0.85, copy() {}, lerp() {} } },
  uChuva: { value: 0 },
  uVento: { value: 0.22 },
};
const cam = { x: -37, y: 6.5, z: -7 };

test("clima: a máquina de estados gira, suaviza e nunca sai da faixa", () => {
  const e = criarEcossistema(cena(), uniformsMar, fogU);
  const lagoa = { position: { y: 0 } };
  let estadosVistos = new Set(),
    chuvaAlta = 0;
  // 14 min simulados a dt 0,25
  for (let i = 0; i < 14 * 240; i++) {
    uniformsMar.uTime.value = i * 0.25;
    e.update(cam, i * 0.25, false, 0.25, lagoa);
    estadosVistos.add(ECOS.estado);
    assert(ECOS.intensidade >= -1e-9 && ECOS.intensidade <= 1.0001, "intensidade");
    assert(ECOS.nivel >= 0 && ECOS.nivel <= 1, "nivel");
    assert(Number.isFinite(ECOS.vento) && ECOS.vento >= 0, "vento");
    assert.equal(ECOS.nivelM, (ECOS.nivel - 1) * PARAMS_ECOS.alcanceNivel);
    if (ECOS.chuvaReg > 0.5) chuvaAlta++;
    assert(uniformsMar.uChuva.value === ECOS.chuvaReg);
  }
  assert(estadosVistos.size >= 2, "a frente avança e recua: " + estadosVistos.size);
  assert(chuvaAlta > 0, "houve chuva de verdade na janela");
  assert(Number.isFinite(ECOS.nevoaMul) && ECOS.nevoaMul <= 1.0001);
});

test("tempestade forçada enche o lago até o teto (lâmina e fauna sobem juntas)", () => {
  const e = criarEcossistema(cena(), uniformsMar, fogU);
  const lagoa = { position: { y: 0 } };
  e.api.forcarClima(3);
  e.api.forcarNivel(0.2);
  const inicio = ECOS.nivel;
  let subiu = 0,
    anterior = inicio,
    rampa = 0;
  for (let i = 0; i < 8 * 240; i++) {
    e.update(cam, i * 0.25, false, 0.25, lagoa);
    // durante a rampa da intensidade a evaporação ainda vence; depois só sobe
    if (ECOS.chuvaReg > 0.5) {
      assert(ECOS.nivel >= anterior - 1e-9, "chuva cheia só sobe");
      anterior = ECOS.nivel;
      rampa++;
    }
    if (ECOS.nivel > inicio + 0.5) subiu++;
  }
  assert(rampa > 100, "a tempestade ficou cheia por um tempo real");
  assert(subiu > 0, "nível subiu de verdade");
  assert(ECOS.nivelM > -0.2, "lago quase cheio: " + ECOS.nivelM.toFixed(2));
  assert.equal(NIVEL_AGUA.value, ECOS.nivelM, "fauna estática segue a enchente");
  assert.equal(lagoa.position.y, ECOS.nivelM, "malha da lagoa segue a enchente");
  // céu claro seca devagar
  e.api.forcarClima(0);
  const cheio = ECOS.nivel;
  for (let i = 0; i < 30 * 240; i++)
    e.update(cam, i * 0.25, false, 0.25, lagoa);
  assert(ECOS.nivel < cheio, "evaporação drena no tempo seco");
});

test("perfil regional: o mesmo clima não chove igual em cada bioma", async () => {
  const e = criarEcossistema(cena(), uniformsMar, fogU);
  e.api.forcarClima(3); // alvo 1
  for (let i = 0; i < 240; i++) e.update(cam, i * 0.25, false, 0.25, null);
  const int = ECOS.intensidade;
  ECOS.habitat = "ice";
  const { habitatAt } = await import("../js/dimension/sectors/ooo/geography.js");
  // o perfil é resolvido do habitat da CÂMERA: gelo não recebe frente húmida
  const noGelo = { x: -5.42, y: 20, z: -570 };
  assert.equal(habitatAt(noGelo.x, noGelo.z), "ice", "ponto de teste é o gelo");
  e.update(noGelo, 60, false, 0.25, null);
  assert.equal(ECOS.chuvaReg, 0, "no gelo a chuva global não cai como chuva");
  assert.equal(ECOS.habitat, "ice");
  assert(int > 0.9, "fora do gelo a mesma frente chove");
});

test("rotina+3D: coelhos correm para a copa na tempestade, sapos festejam na chuva", async () => {
  const r = criarRotina(cena(), uniformsMar, fogU);
  // lote 3D (r14): o cérebro do coelho agora vive em coelhos3d.js
  const { criarCoelhos3D } = await import("../js/dimension/sectors/ooo/coelhos3d.js");
  const coelhos = criarCoelhos3D(cena());
  assert(r.qa.margens >= 4 && r.qa.abrigos >= 3 && r.qa.aguas >= 10, "POIs gerados");
  const e = coelhos.qa.esp[0],
    sapo = r.qa.esp.find((e) => e.nome === "sapo"),
    pato = r.qa.esp.find((e) => e.nome === "pato");
  let tSim = 0;
  const passo = (dt) => {
    r.update(cam, dt, (tSim += dt)); // uTime avança de verdade
    coelhos.update(cam, dt, tSim);
  };
  // tempestade: coelhos vão para abrigo (nascem a até 60 m da copa)
  ECOS.intensidade = 1;
  for (let i = 0; i < 45 * 60; i++) passo(1 / 60);
  const nC = e.n;
  const contagem = [];
  for (let i = 0; i < nC; i++) contagem.push(e.d[i * 12 + 6]);
  assert(contagem.filter((s) => s === 2).length >= nC - 1, "quase todos abrigados: " + contagem);
  // e ficam PERTO dos abrigos
  const { TREEFORT_GLB } = await import("../js/dimension/sectors/ooo/treefort-glb-data.js");
  const TK = TREEFORT_GLB.trunk;
  let chegaram = 0;
  for (let i = 0; i < nC; i++) {
    const x = e.d[i * 12],
      z = e.d[i * 12 + 1],
      d = Math.hypot(x - TK.x, z - TK.z);
    assert(d < 22, "abrigo é a sombra da copa: d=" + d.toFixed(1));
    if (d < 16) chegaram++;
  }
  assert(chegaram >= nC - 2, "a maioria já está sob a copa: " + chegaram);
  // sapo na tempestade: ninguém forrageando (agachado ou na margem)
  const sapoMover = [];
  for (let i = 0; i < sapo.n; i++) sapoMover.push(sapo.d[i * 12 + 6]);
  assert(sapoMover.every((s) => s !== 0), "sapo também se recolhe na tempestade");
  // chuva forte: sapo ativo, coelho abrigado
  ECOS.intensidade = 0.62;
  for (let i = 0; i < 20 * 60; i++) passo(1 / 60);
  const sapoAtivo = [];
  for (let i = 0; i < sapo.n; i++) sapoAtivo.push(sapo.d[i * 12 + 6]);
  assert(sapoAtivo.filter((s) => s === 0).length >= 1, "sapo caça na chuva");
  // patos: sempre dentro da elipse da lagoa e na lâmina do nível atual
  const { TREEFORT_GLB: TG2 } = await import("../js/dimension/sectors/ooo/treefort-glb-data.js");
  const LG = TG2.lagoon;
  for (let i = 0; i < pato.n; i++) {
    const x = pato.d[i * 12],
      z = pato.d[i * 12 + 1],
      y = pato.d[i * 12 + 2];
    const dl = Math.hypot((x - LG.x) / LG.rx, (z - LG.z) / LG.rz);
    assert(dl < 1.02, "pato na água: dl=" + dl.toFixed(2));
    assert(Math.abs(y - (LG.waterY + ECOS.nivelM + 0.26)) < 0.12, "pato na lâmina");
  }
  // limpo: coelho volta a forragear (sai do abrigo)
  ECOS.intensidade = 0;
  for (let i = 0; i < 30 * 60; i++) passo(1 / 60);
  const fora = [];
  for (let i = 0; i < nC; i++) fora.push(e.d[i * 12 + 6]);
  assert(fora.filter((s) => s === 2).length < nC - 2, "sol devolve o gramado aos coelhos");
  // saneamento: nenhum agente terrestre dentro d'água, nada NaN
  for (const s of r.qa.esp.concat(coelhos.qa.esp)) {
    if (s.nome === "pato") continue;
    for (let i = 0; i < s.n; i++) {
      const o = i * 12;
      for (let k = 0; k < 12; k++) assert(Number.isFinite(s.d[o + k]), "sem NaN");
      const { terrainHeight: H } = await import("../js/dimension/sectors/ooo/geography.js");
      assert(H(s.d[o], s.d[o + 1]) > 0.45, "agente em terra firme");
    }
  }
});

test("custo: mil ticks de IA e 6 mil quadros de integração em < 2 s", () => {
  const e = criarEcossistema(cena(), uniformsMar, fogU);
  const r = criarRotina(cena(), uniformsMar, fogU);
  let t0 = performance.now();
  for (let i = 0; i < 1000; i++) e.update(cam, i * 0.25, false, 0.25, null);
  const tEco = performance.now() - t0;
  t0 = performance.now();
  for (let i = 0; i < 6000; i++) r.update(cam, 1 / 60, i / 60);
  const tRot = performance.now() - t0;
  assert(tEco < 800, "ecossistema 4 Hz barato: " + tEco.toFixed(0) + " ms");
  assert(tRot < 1200, "rotina por frame barata: " + tRot.toFixed(0) + " ms");
});
