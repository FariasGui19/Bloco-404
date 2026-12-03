// CADEIA ALIMENTAR (Prioridade 4): coruja caçadora ↔ coelho caçado.
// De dia a coruja dorme no anel de ramos; à noite (céu aberto) caça em
// órbita baixa e MERGULHA no ciclo — coelhos no raio de pavor fogem para a
// copa. Tempestade manda a coruja de volta ao galho (sistema, não script).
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
// document falso: canvas com contexto 2d no-op (a lua do tempo.js é
// procedural); texturas de folha usam o Image stub acima.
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

const { criarFauna, PARAMS_ANIM } = await import(
  "../js/dimension/sectors/ooo/anim.js"
);
const { criarTempo, TEMPO } = await import(
  "../js/dimension/sectors/ooo/tempo.js"
);
const { criarEcossistema, ECOS } = await import(
  "../js/dimension/sectors/ooo/ecossistema.js"
);
const { criarRotina } = await import(
  "../js/dimension/sectors/ooo/fauna-rotina.js"
);
const { criarCoelhos3D } = await import(
  "../js/dimension/sectors/ooo/coelhos3d.js"
);
const { TREEFORT_GLB } = await import(
  "../js/dimension/sectors/ooo/treefort-glb-data.js"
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
const TK = TREEFORT_GLB.trunk;

// ECOS é singleton: testes isolam o clima (tempestade de um teste não
// pode contaminar o bucket de ação do seguinte)
function resetEco() {
  Object.assign(ECOS, {
    estado: 0,
    intensidade: 0,
    chuvaReg: 0,
    vento: 0.22,
    predadorM: 0,
    predadorX: 0,
    predadorZ: 0,
  });
}

// monta o mundo mínimo: tempo + eco + fauna + rotina compartilhando ECOS/TEMPO
function mundo() {
  const sky = {
    material: { uniforms: {} },
    add() {},
    remove() {},
  };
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
  const fauna = criarFauna(cena(), uniformsMar, fogU);
  const rotina = criarRotina(cena(), uniformsMar, fogU);
  const coelhos = criarCoelhos3D(cena()); // lote 3D (r14) — cérebro do coelho
  return {
    tempo, eco, fauna, rotina, coelhos,
    dispose() { fauna.dispose(); rotina.dispose(); coelhos.dispose(); },
  };
}

test("coruja: dorme de dia, caça em órbita baixa de noite, dorme na tempestade", () => {
  const m = mundo();
  const coruja = m.fauna.qa().find((f) => f.folha === "anim-coruja.png");
  // leitura dos uniforms reais da malha: qa não expõe material — aferimos
  // pelos efeitos: ECOS.predadorM e a altura no quadro (qa fica p/ âncoras).
  // DIA: dorme — sem predador
  m.tempo.forcarFase("dia");
  m.tempo.update(0.016);
  for (let i = 0; i < 30; i++) {
    uniformsMar.uTime.value = i / 60;
    m.fauna.update(cam);
  }
  assert.equal(ECOS.predadorM, 0, "coruja pousada de dia");
  // NOITE limpa: caça ativa em órbita baixa
  m.tempo.forcarFase("noite");
  m.tempo.update(0.016);
  for (let i = 0; i < 600; i++) {
    uniformsMar.uTime.value = i / 60;
    m.fauna.update(cam);
  }
  // fora da janela de mergulho (t mod ciclo ≥ 5 s): caça sem pavor
  assert.equal(ECOS.predadorM, 0, "fora do mergulho o pavor dorme");
  // DENTRO da janela de mergulho: pavor ligado e posição no círculo de caça
  uniformsMar.uTime.value = 1.5; // 1,5 s do ciclo → mergulho
  m.fauna.update(cam);
  assert.equal(ECOS.predadorM, 1, "mergulho liga o predador");
  const dTronco = Math.hypot(ECOS.predadorX - TK.x, ECOS.predadorZ - TK.z);
  assert.ok(
    dTronco < PARAMS_ANIM.corujaMergulhoRaio + 2 &&
      dTronco > PARAMS_ANIM.corujaMergulhoRaio * 0.5,
    `mergulho no círculo de caça (d=${dTronco.toFixed(1)} m)`,
  );
  // TEMPESTADE noturna: céu fechado manda a coruja de volta ao galho
  m.eco.api.forcarClima(3);
  let chuva = 0;
  for (let i = 0; i < 900; i++) {
    chuva += 1 / 60;
    m.eco.update(cam, chuva, false, 1 / 60, null);
    uniformsMar.uTime.value = 12 + i / 60; // fora da janela de mergulho
    m.fauna.update(cam);
  }
  assert.ok(ECOS.chuvaReg > 0.5, "tempestade assumiu");
  uniformsMar.uTime.value = 1.5; // janela de mergulho, mas com chuva
  m.fauna.update(cam);
  assert.equal(ECOS.predadorM, 0, "tempestade cancela a caçada");
  m.dispose();
});

test("coelho 3D: foge para a copa quando a coruja mergulha perto", () => {
  resetEco();
  const m = mundo();
  m.tempo.forcarFase("noite");
  m.tempo.update(0.016);
  // noite estável + coruja mergulhando em cima do primeiro coelho
  const alvo = m.coelhos.amostra()[0];
  let t = 0,
    time = 0;
  for (let i = 0; i < 240; i++) {
    t += 1 / 60;
    time += 0.2;
    uniformsMar.uTime.value = t;
    m.fauna.update(cam); // liga predador no mergulho (t < 5 s)
    // coloca o mergulho em cima do coelho escolhido (teste de reação)
    if (i === 30) {
      ECOS.predadorX = alvo.x + 2;
      ECOS.predadorZ = alvo.z + 2;
      ECOS.predadorM = 1; // garantido: simulação determinística do mergulho
    }
    m.eco.update(cam, t, false, 1 / 60, null);
    m.rotina.update(cam, 0.2, time);
    m.coelhos.update(cam, 0.2, time);
  }
  const assustado = m.coelhos
    .amostra()
    .some((a) => a.acao === 2);
  assert.ok(assustado, "coelho no raio de pavor troca para abrigo (2)");
  // sem predador: ninguém preso em abrigo por fuga (volta à rotina normal)
  ECOS.predadorM = 0;
  for (let i = 0; i < 900; i++) {
    time += 0.2;
    m.rotina.update(cam, 0.2, time);
    m.coelhos.update(cam, 0.2, time);
  }
  const presos = m.coelhos.amostra().filter((a) => a.acao === 2).length;
  assert.ok(presos < 9, `fuga não vira prisão perpétua (presos ${presos}/9)`);
  m.dispose();
});

test("custo: caçada + rotina somam pouco (6 mil quadros)", () => {
  resetEco();
  const m = mundo();
  m.tempo.forcarFase("noite");
  m.tempo.update(0.016);
  const t0 = performance.now();
  let t = 0,
    time = 0;
  for (let i = 0; i < 6000; i++) {
    t += 1 / 60;
    uniformsMar.uTime.value = t;
    m.fauna.update(cam);
    m.rotina.update(cam, 1 / 60, time);
    m.coelhos.update(cam, 1 / 60, time);
    time += 1 / 60;
  }
  const ms = performance.now() - t0;
  assert.ok(ms < 1200, `6000 quadros em ${ms.toFixed(0)} ms (<1200)`);
  m.dispose();
});
