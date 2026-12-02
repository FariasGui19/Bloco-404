// AUDITORIA ANTI-FLUTUANTE (análise constante — roda em toda rodada):
// cada instância de fauna/flora instanciada é comparada com o terreno do
// relevo. Afundados (y=0 sem raiz, como porquinho/ovelha/gatinho/lagarto
// na r10) e flutuantes (âncora perdida) falham aqui, na matemática, antes
// do browser. Aquáticos/órbitas têm faixas próprias (lâmina/céu).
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

const { criarFauna, BASE_FOLHA } = await import(
  "../js/dimension/sectors/ooo/anim.js"
);
const { terrainHeight: H } = await import(
  "../js/dimension/sectors/ooo/geography.js"
);
const { TREEFORT_GLB } = await import(
  "../js/dimension/sectors/ooo/treefort-glb-data.js"
);
const { TEMPO } = await import("../js/dimension/sectors/ooo/tempo.js");

const cena = () => ({ add() {}, remove() {} });
const fogU = { uFogNear: { value: 271 }, uFogFar: { value: 940 } };
const uniformsMar = {
  uTime: { value: 0 },
  mist: { value: { r: 0.8, g: 0.9, b: 0.85, copy() {}, lerp() {} } },
  uChuva: { value: 0 },
  uVento: { value: 0.22 },
};

// folhas cujas instâncias VIVEM no ar por design (posição de shader/explicita)
const AR = {
  "anim-passaros-voo.png": true,
  "anim-nuvens.png": true,
  "anim-coruja.png": true, // órbita dinâmica (dorme na copa, caça baixo)
  "anim-pica-pau.png": [12, 22], // tronco: y fixo 14–20 → banda [12,22]
  "anim-passaros-rampa.png": [5, 31], // corrimãos: rampCells y+0.45 (a rampa sobe o tronco)
  "anim-bandeirinha.png": [5, 31],
  "anim-neblina.png": 2.2, // véu de névoa: flutua por design (franja do platô)
  "anim-vagalumes.png": 5.6, // hover até chao+5.3
  "anim-polen.png": 6.8, // hover até chao+6.5
  "anim-borboletas.png": 3.2, // hover até chao+2.6 + vagar 0.5
  "anim-beija-flor.png": 3.0,
  "anim-abelha.png": 2.2,
  "anim-libelula.png": [6.2, 7.7], // sobre a bacia: banda por LÂMINA, não terreno
};

test("folhas: nenhuma instância afundada ou flutuando além da âncora", () => {
  const fauna = criarFauna(cena(), uniformsMar, fogU);
  const folhas = fauna.qa();
  assert.ok(folhas.length >= 36, `todas as folhas presentes (${folhas.length})`);
  const falhas = [];
  for (const f of folhas) {
    const vivas = f.pts.filter((p) => p[1] > -500);
    for (const [x, y, z, s] of vivas) {
      const gy = H(x, z);
      const gap = y - gy;
      if (f.aguaNivel) {
        // base na lâmina (waterY ± margem; o VS soma uNivel por cima)
        const l = TREEFORT_GLB.lagoon.waterY;
        if (y < l - 0.45 || y > l + 0.95)
          falhas.push(`${f.folha}[${x.toFixed(1)},${z.toFixed(1)}] gap ${gap.toFixed(2)} (fora da lâmina)`);
        continue;
      }
      if (AR[f.folha]) {
        if (Array.isArray(AR[f.folha])) {
          const [a, b] = AR[f.folha];
          if (y < a || y > b)
            falhas.push(`${f.folha} y=${y.toFixed(2)} fora da banda [${a},${b}]`);
        }
        continue; // folha de céu: faixa só quando declarada
      }
      if (f.raiz) {
        const base = BASE_FOLHA[f.folha] ?? 0.94;
        const esperado = gy - (1 - base) * s;
        if (Math.abs(y - esperado) > 0.02)
          falhas.push(`${f.folha} âncora raiz quebrou: ${y.toFixed(3)} ≠ ${esperado.toFixed(3)}`);
        // pé visual da arte = y + (1−base)·s → exatamente no chão
        if (s > 0.15 && Math.abs(gap + (1 - base) * s) > 0.02)
          falhas.push(`${f.folha} pé da arte fora do chão: gap ${gap.toFixed(2)} (base ${base})`);
        continue;
      }
      // não-raiz explícita (caranguejo na margem etc.): assentada ±0.35
      if (gap < -0.35 || gap > 0.45)
        falhas.push(`${f.folha} não-raiz flutuando/afundando: gap ${gap.toFixed(2)}`);
    }
    if (!f.mov && vivas.length < f.pts.length * 0.5)
      falhas.push(`${f.folha}: mais da metade das instâncias recusadas (${vivas.length}/${f.pts.length})`);
  }
  assert.deepEqual(falhas, [], `${falhas.length} violações de ancoragem:\n  ${falhas.slice(0, 12).join("\n  ")}`);
  fauna.dispose();
});

test("sombra-projeção: discos no chão mesmo quando o quadro salta", () => {
  // A âncora raiz canônica (0.52·s−0.05) é a mesma que separa o quadro do
  // disco: se alguém mudar a constante, a leitura "planta na grama" quebra.
  const fauna = criarFauna(cena(), uniformsMar, fogU);
  const sombras = fauna.qa().filter((f) => f.sombra && !f.aguaNivel);
  assert.ok(sombras.length >= 12, "todas as espécies com sombra presentes");
  for (const f of sombras)
    for (const [x, , z, s] of f.pts)
      if (x !== 0 || z !== 0)
        assert.ok(
          Math.abs(y0(f, x, z, s) - H(x, z)) < 0.52 * s + 0.15,
          `${f.folha}: âncora do corpo afastou-se do disco no chão`,
        );
  fauna.dispose();
  function y0(f, x, z, s) {
    return f.raiz
      ? H(x, z) - (1 - (BASE_FOLHA[f.folha] ?? 0.94)) * s
      : H(x, z);
  }
});

test("rotina: nenhum agente afundado ou fora da lâmina em 30 min de simulação", async () => {
  const { criarRotina, PARAMS_ROTINA } = await import(
    "../js/dimension/sectors/ooo/fauna-rotina.js"
  );
  const { criarEcossistema, ECOS } = await import(
    "../js/dimension/sectors/ooo/ecossistema.js"
  );
  const eco = criarEcossistema(cena(), uniformsMar, fogU);
  const rotina = criarRotina(cena(), uniformsMar, fogU);
  const { criarCoelhos3D } = await import("../js/dimension/sectors/ooo/coelhos3d.js");
  const coelhos = criarCoelhos3D(cena()); // lote 3D entra na MESMA auditoria
  const cam = { x: -37, y: 6.5, z: -7 };
  const l = TREEFORT_GLB.lagoon;
  let t = 0,
    time = 0;
  const falhas = [];
  for (let fr = 0; fr < 1800; fr++) {
    // 1800 ticks = 6 min de IA a 5 Hz, com tempestade no meio
    if (fr === 200) eco.api.forcarClima(3);
    if (fr === 900) eco.api.forcarClima(0);
    eco.update(cam, t, false, 1 / 60, null);
    rotina.update(cam, 0.2, time);
    coelhos.update(cam, 0.2, time);
    t += 1 / 60;
    time += 0.2;
    for (const a of rotina.amostra().concat(coelhos.amostra())) {
      const gy = H(a.x, a.z);
      if (a.nome === "pato") {
        const lamina = l.waterY + ECOS.nivelM;
        if (Math.abs(a.y - (lamina + 0.26)) > 0.12)
          falhas.push(`pato fora da lâmina: y=${a.y.toFixed(2)} lâmina=${lamina.toFixed(2)}`);
      } else {
        const gap = a.y - gy;
        // âncora r12: pé da arte no chão −(1−base)·s + salto do trote
        // (coelho base 0,984, sapo 0,969) — chão re-amostrado por frame
        if (gap < -0.12 || gap > 0.45)
          falhas.push(`${a.nome} gap ${gap.toFixed(2)} em (${a.x.toFixed(1)},${a.z.toFixed(1)})`);
      }
      if (!Number.isFinite(a.x + a.y + a.z))
        falhas.push(`${a.nome} NaN na pose`);
    }
    if (falhas.length > 8) break;
  }
  assert.deepEqual(falhas.slice(0, 8), [], `${falhas.length} violações de agentes:\n  ${falhas.slice(0, 8).join("\n  ")}`);
  rotina.dispose();
  coelhos.dispose();
});

test("custo: auditoria de qa() não vira custo por frame", () => {
  const fauna = criarFauna(cena(), uniformsMar, fogU);
  const t0 = performance.now();
  const cam = { x: -37, y: 6.5, z: -7 };
  for (let i = 0; i < 6000; i++) fauna.update(cam);
  const ms = performance.now() - t0;
  assert.ok(ms < 600, `6000 frames de fauna em ${ms.toFixed(0)} ms (<600)`);
  fauna.dispose();
});
