// Ciclo dia/tarde/noite, anomalia do Operador Nulo e clima no player —
// sem GL, direto na matemática dos módulos (mesmo padrão da suíte do
// ecossistema). Em node não há document: a lua cai no material simples e o
// sprite do NEXO não nasce — os caminhos de fallback são exatamente o que
// os testes cobrem.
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

const T = await import("../js/vendor/three.module.js");
const { criarTempo, TEMPO, PARAMS_TEMPO } = await import(
  "../js/dimension/sectors/ooo/tempo.js"
);
const { criarAnomalia, PARAMS_ANOMALIA } = await import(
  "../js/dimension/sectors/ooo/anomalia.js"
);
const { aplicarClimaNoPlayer, PARAMS_CLIMA_PLAYER } = await import(
  "../js/dimension/sectors/ooo/clima-player.js"
);
const { criarEcossistema, ECOS } = await import(
  "../js/dimension/sectors/ooo/ecossistema.js"
);

const cena = () => ({ add() {}, remove() {} });
const fogU = { uFogNear: { value: 271 }, uFogFar: { value: 940 } };
const uniformsMar = {
  uTime: { value: 0 },
  mist: { value: { r: 0.8, g: 0.9, b: 0.85, copy() {}, lerp() {} } },
  uChuva: { value: 0 },
  uVento: { value: 0.22 },
};
const cam = { x: -37, y: 6.5, z: -7 };

// Céu stub: uniforms reais crescem no criar; estrelas/lua são filhos.
function ceuStub() {
  const filhos = [];
  return {
    material: { uniforms: {} },
    add(o) {
      filhos.push(o);
    },
    remove(o) {
      const i = filhos.indexOf(o);
      if (i >= 0) filhos.splice(i, 1);
    },
    filhos,
  };
}
const luzStub = () => ({ sun: { position: new T.Vector3() } });

test("tempo: o ciclo gira dia→tarde→noite com transições suaves", () => {
  const sky = ceuStub();
  const tempo = criarTempo(sky, luzStub());
  const antes = TEMPO.frac;
  tempo.update(2);
  assert.ok(TEMPO.frac > antes, "frac avança com dt");
  assert.ok(TEMPO.frac < 1, "frac fica no domínio 0..1");
  // manhã → dia
  tempo.forcarFase("dia");
  tempo.update(0.016);
  let e = tempo.estado();
  assert.equal(e.fase, "dia");
  assert.ok(e.noiteM < 0.01, "noite fechada de dia");
  assert.equal(e.solInt, 1, "disco solar presente");
  assert.equal(e.estrelasM, 0, "estrelas apagadas");
  // tarde: céu quente, sol ainda de pé
  tempo.forcarFase("tarde");
  tempo.update(0.016);
  e = tempo.estado();
  assert.equal(e.fase, "tarde");
  assert.ok(e.tardeM > 0.9, "peso da tarde quase total");
  assert.ok(e.solInt > 0.9, "sol ainda visível na tarde");
  // noite: sol some, estrelas/lua abrem, luz cai ao piso noturno
  tempo.forcarFase("noite");
  tempo.update(0.016);
  e = tempo.estado();
  assert.equal(e.fase, "noite");
  assert.ok(e.noiteM > 0.9, "peso da noite quase total");
  assert.equal(e.solInt, 0, "sol se põe");
  assert.ok(e.estrelasM > 0.99, "estrelas abertas");
  assert.ok(Math.abs(e.luxMul - (1 - PARAMS_TEMPO.lux.noite)) < 0.02, "luz cai ao piso da noite");
  // objetos do céu criados uma vez (estrelas + lua)
  assert.equal(sky.filhos.length, 2, "estrelas + lua viram filhos da cúpula");
  // wrap: avançar 0,2 do ciclo a partir da noite cruza 1→0 sem quebrar
  TEMPO.frac = 0.95;
  tempo.update(PARAMS_TEMPO.ciclo * 0.1);
  e = tempo.estado();
  assert.ok(e.frac < 0.5, "frac volta ao dia após o wrap");
  assert.ok(e.noiteM < 0.1, "noite fecha no amanhecer");
});

test("tempo: cores e sol reagem (nada é constante entre fases)", () => {
  const sky = ceuStub();
  const tempo = criarTempo(sky, luzStub());
  tempo.forcarFase("dia");
  tempo.update(0.016);
  const fogDia = { r: TEMPO.fogCor.r, g: TEMPO.fogCor.g, b: TEMPO.fogCor.b };
  const luzDia = TEMPO.luzCor.getHex();
  const solDiaY = TEMPO.solDir.y;
  const zenDia = TEMPO.zenCor.getHex();
  tempo.forcarFase("noite");
  tempo.update(0.016);
  const dNoite = Math.hypot(
    TEMPO.fogCor.r - fogDia.r,
    TEMPO.fogCor.g - fogDia.g,
    TEMPO.fogCor.b - fogDia.b,
  );
  assert.ok(dNoite > 0.3, "névoa da noite é visivelmente diferente do dia");
  assert.notEqual(TEMPO.luzCor.getHex(), luzDia, "cor da luz muda à noite");
  assert.notEqual(TEMPO.zenCor.getHex(), zenDia, "zênite muda à noite");
  assert.ok(TEMPO.solDir.y < solDiaY - 0.5, "sol desce no arco");
  // uniforms do céu recebem a direção e a presença do sol
  const U = sky.material.uniforms;
  assert.ok(Math.abs(U.uSolInt.value - TEMPO.solInt) < 1e-6);
  assert.ok(Math.abs(U.uSolDir.value.x - TEMPO.solDir.x) < 1e-6);
  // direção da luz segue o sol (nascimento/poente), não fica fixa
  const luz = luzStub();
  const t2 = criarTempo(ceuStub(), luz);
  t2.forcarFase("dia");
  t2.update(0.016);
  assert.ok(Math.abs(luz.sun.position.x - TEMPO.solDir.x * 120) < 1e-4);
});

test("anomalia: evento raro abre só de noite e some ao amanhecer", () => {
  const a = criarAnomalia(cena());
  const tempo = criarTempo(ceuStub(), luzStub());
  // dia inteiro simulado: nada nasce com noiteM=0 (determinístico)
  TEMPO.frac = 0.2;
  tempo.update(0.016);
  for (let i = 0; i < 3000; i++) a.update(i / 60, 1 / 60, TEMPO);
  assert.equal(a.estado().ativo, false, "nunca abre de dia");
  assert.ok(a.estado().forca < 0.01, "força zero fora da noite");
  // noite forçada + evento forçado: fade in
  tempo.forcarFase("noite");
  tempo.update(0.016);
  a.forcar(60);
  for (let i = 0; i < 240; i++) a.update(i / 60, 1 / 60, TEMPO);
  const e = a.estado();
  assert.ok(e.forca > 0.9, "força sobe no evento");
  assert.ok(e.ativo, "evento ativo");
  // amanhecer corta o evento
  tempo.forcarFase("dia");
  tempo.update(0.016);
  for (let i = 0; i < 400; i++) a.update(i / 60, 1 / 60, TEMPO);
  const fim = a.estado();
  assert.equal(fim.ativo, false, "amanhecer encerra");
  assert.ok(fim.forca < 0.02, "força desce ao apagar");
});

test("clima no player: vento empurra aberto/alto, copa e chão firme protegem", async () => {
  const e = criarEcossistema(cena(), uniformsMar, fogU);
  e.api.forcarClima(3); // tempestade
  // avança o clima até chuvaReg>0.5 (resposta suave do ecossistema)
  let t = 0;
  for (let i = 0; i < 600; i++) {
    t += 1 / 60;
    e.update(cam, t, false, 1 / 60, null);
  }
  assert.ok(ECOS.chuvaReg > 0.5, "tempestade assumiu");
  // ABERTO + ALTO: empuxo visível
  const c = {
    flying: true,
    grounded: false,
    boating: false,
    vx: 0,
    vz: 0,
    y: 30,
  };
  for (let i = 0; i < 120; i++) aplicarClimaNoPlayer(c, 1 / 60, false, t + i / 60);
  const empuxo = Math.hypot(c.vx, c.vz);
  assert.ok(empuxo > 0.15, `vento empurra em voo aberto (got ${empuxo.toFixed(3)})`);
  // SOB ABRIGO: zero empuxo — a copa protege de verdade
  const c2 = { flying: true, grounded: false, boating: false, vx: 0, vz: 0, y: 30 };
  for (let i = 0; i < 120; i++) aplicarClimaNoPlayer(c2, 1 / 60, true, t + i / 60);
  assert.equal(Math.hypot(c2.vx, c2.vz), 0, "copa cancela o vento");
  // CHÃO ENCHARCADO: arrasto viscoso cai na velocidade resolvida (janela de
  // 0,5 s — no jogo real o controlador re-acelera a ~12/s, então a lama custa
  // ~5% de velocidade alvo, sentida mas sem travar).
  const c3 = { flying: false, grounded: true, boating: false, vx: 5, vz: 0, y: 6.4 };
  for (let i = 0; i < 30; i++) aplicarClimaNoPlayer(c3, 1 / 60, true, t + i / 60);
  assert.ok(c3.vx < 4.5, "lama freia o passo");
  assert.ok(c3.vx > 3, "mas não trava o jogador");
  // céu limpo (chuvaReg baixa): função sai cedo — nada muda
  ECOS.chuvaReg = 0;
  const c4 = { flying: true, grounded: false, boating: false, vx: 3, vz: 4, y: 30 };
  aplicarClimaNoPlayer(c4, 1 / 60, false, t);
  assert.equal(c4.vx, 3, "sem chuva não há vento no player");
  assert.equal(c4.vz, 4, "sem chuva não há vento no player");
});

test("custo: tempo + anomalia + clima do player são leves", () => {
  const sky = ceuStub();
  const tempo = criarTempo(sky, luzStub());
  const a = criarAnomalia(cena());
  tempo.forcarFase("noite");
  a.forcar(600);
  const c = { flying: true, grounded: false, boating: false, vx: 0, vz: 0, y: 30 };
  const t0 = performance.now();
  for (let i = 0; i < 3000; i++) {
    tempo.update(1 / 60);
    a.update(i / 60, 1 / 60, TEMPO);
    aplicarClimaNoPlayer(c, 1 / 60, false, i / 60);
  }
  const ms = performance.now() - t0;
  assert.ok(ms < 400, `3000 frames em ${ms.toFixed(0)} ms (<400)`);
});
