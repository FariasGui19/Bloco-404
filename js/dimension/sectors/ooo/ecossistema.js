// Ecossistema das Terras Gramadas: estado de CLIMA com intensidade contínua,
// NÍVEL da lagoa do fort e CHUVA visual (Points com ciclo na GPU). O clima é
// REGIONAL — a mesma frente se comporta de forma diferente por bioma (neve no
// Gelado, cinzas no Fogo, encharcado no Brejo), porque cada região tem clima,
// fauna e regras próprias. Nada aloca no loop de frames: um acumulador de
// passo fixo (4 Hz) integra a máquina de estados; o resto é uniforme
// compartilhado lido pelos shaders (água, fauna, partículas).
//
// FUTURO (gancho já pronto): o operador passa a sentir o clima lendo o
// singleton ECOS (intensidade/vento/nivel) no controller — nada aqui escreve
// no save nem toca colisão.
import * as T from "../../../vendor/three.module.js";
import { habitatAt } from "./geography.js";

// ---- Parâmetros (runtime-editáveis) ----
export const PARAMS_ECOS = {
  // alvo de intensidade (0..1) e duração típica de cada estado (s)
  estados: [
    { nome: "limpo", alvo: 0, dwell: [90, 200] },
    { nome: "garoa", alvo: 0.32, dwell: [40, 90] },
    { nome: "chuva", alvo: 0.62, dwell: [50, 110] },
    { nome: "tempestade", alvo: 1, dwell: [25, 50] },
  ],
  // matriz de transição: de i → [prob de avançar, prob de recuar] (por tick de 0,25 s após o dwell)
  transicao: [
    [0.5, 0], // limpo → garoa
    [0.45, 0.35], // garoa → chuva / limpo
    [0.3, 0.5], // chuva → tempestade / garoa
    [0.6, 0.4], // tempestade → chuva / garoa (recua)
  ],
  resposta: 0.22, // suavização da intensidade (por segundo)
  // lagoa: faixa de nível em METROS abaixo do nível cheio (o visual de hoje)
  alcanceNivel: 0.59,
  entradaCheia: 1 / 360, // tempestade contínua enche o lago em ~6 min
  evaporacao: 0.0004, // céu limpo seca em ~40 min
  nivelInicial: 0.62, // o jogo nasce com o lago mareado, não cheio
  gotas: 420,
  caixa: 27, // meia-largura da caixa de chuva ao redor da câmera (m)
  passoTick: 0.25,
  // PERFIL REGIONAL: a mesma intensidade global vira fenômenos diferentes
  // por bioma (chuva 0 = a região não recebe frente húmida).
  perfis: {
    grass: { chuva: 1, cor: "#cfe0ea" },
    candy: { chuva: 1, cor: "#e7d5ea" },
    fruit: { chuva: 1, cor: "#cfe0ea" },
    wood: { chuva: 1.15, cor: "#b9c6cf" },
    slime: { chuva: 0.9, cor: "#c2e2d2" },
    thieves: { chuva: 1, cor: "#cfe0ea" },
    mire: { chuva: 1.35, cor: "#b9c9a8" },
    waste: { chuva: 0.45, cor: "#cfc3a8" },
    ice: { chuva: 0, cor: "#dfe9f2" }, // neve própria do bioma
    ember: { chuva: 0.12, cor: "#d8b9a8" }, // cinzas, não chuva
    rock: { chuva: 1, cor: "#cfe0ea" },
  },
};

const CINZA_CHUVA = new T.Color("#8fa3ad");

// Nível da lâmina do fort em METROS (≤ 0), compartilhado por referência com
// os shaders da fauna aquática estática (tartaruga, lírios, peixes, splash,
// perereca em anim.js) — a enchente sobe TODA a vida d'água junto.
export const NIVEL_AGUA = { value: 0 };

// Estado singleton (lido por scene.js/rotina/shaders — sem alocação).
export const ECOS = {
  estado: 0, // índice na PARAMS_ECOS.estados
  intensidade: 0, // suavizada 0..1
  alvo: 0,
  vento: 0.22, // 0..1.6 (multiplica rajadas de shaders e inclina a chuva)
  nivel: PARAMS_ECOS.nivelInicial, // 0 seco .. 1 cheio (visual de hoje)
  nivelM: 0, // metros aplicados na lâmina ((nivel−1)·alcance, ≤ 0)
  chuvaReg: 0, // intensidade regional atual (0..1.35)
  nevoaMul: 1, // multiplicador do alcance de névoa (scene.js)
  cinza: 0, // mistura do céu/fog para cinza de chuva (scene.js)
  // CAÇADOR (cadeia alimentar): anim.js escreve quando a coruja mergulha;
  // fauna-rotina lê para espantar coelhos próximos — 0 = caçador pousado.
  predadorM: 0,
  predadorX: 0,
  predadorZ: 0,
  habitat: "grass",
};

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Textura-procedural do fio de chuva (sem canvas): 1×16, traço claro no topo.
function texturaFio() {
  const d = new Uint8Array(16 * 4);
  for (let i = 0; i < 16; i++) {
    const f = i / 15,
      a = Math.round(255 * (1 - f) * (1 - f) * 0.85);
    d[i * 4] = 223;
    d[i * 4 + 1] = 232;
    d[i * 4 + 2] = 240;
    d[i * 4 + 3] = a;
  }
  const t = new T.DataTexture(d, 1, 16);
  t.colorSpace = T.SRGBColorSpace;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const VS_GOTAS = `
attribute float aSeed;
uniform float uTime, uChuva, uVento, uCaixa;
varying float vA;
void main() {
  vec3 p = position;
  float cyc = mod(uTime * 16.0 + aSeed * 97.0, 30.0);
  p.y = 30.0 - cyc;
  p.x += (30.0 - p.y) * uVento * 0.38; // vento carrega a chuva
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = clamp(300.0 / -mv.z, 5.0, 22.0);
  vA = uChuva * smoothstep(30.0, 24.0, p.y) * (1.0 - smoothstep(46.0, 60.0, -mv.z));
  gl_Position = projectionMatrix * mv;
}`;

const FS_GOTAS = `
uniform sampler2D map;
uniform vec3 uCor;
varying float vA;
void main() {
  vec4 c = texture2D(map, gl_PointCoord);
  gl_FragColor = vec4(uCor, c.a * vA * 0.55);
#include <colorspace_fragment>
}`;

export function criarEcossistema(scene, uniformsMar, fogU) {
  const P = PARAMS_ECOS,
    rng = mulberry32(808081);
  uniformsMar.uChuva ??= { value: 0 };
  uniformsMar.uVento ??= { value: 0.22 };

  // Chuva visual: um único Points, ciclo de queda inteiro na GPU (mod uTime).
  const n = P.gotas,
    pos = new Float32Array(n * 3),
    seeds = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (rng() * 2 - 1) * P.caixa;
    pos[i * 3 + 1] = rng() * 30;
    pos[i * 3 + 2] = (rng() * 2 - 1) * P.caixa;
    seeds[i] = rng();
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("aSeed", new T.Float32BufferAttribute(seeds, 1));
  const cores = {};
  for (const k in P.perfis) cores[k] = new T.Color(P.perfis[k].cor);
  const cor = new T.Color(P.perfis.grass.cor);
  const mat = new T.ShaderMaterial({
    vertexShader: VS_GOTAS,
    fragmentShader: FS_GOTAS,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: uniformsMar.uTime,
      uChuva: uniformsMar.uChuva,
      uVento: uniformsMar.uVento,
      uCaixa: { value: P.caixa },
      map: { value: texturaFio() },
      uCor: { value: cor },
    },
  });
  const chuva = new T.Points(geo, mat);
  chuva.frustumCulled = false;
  chuva.visible = false;
  chuva.renderOrder = 9;
  chuva.name = "ecos-chuva";
  scene.add(chuva);

  // Máquina de estados (passo fixo, sem alocação).
  let dwell = 0,
    acum = 0,
    momento = 0;
  const avancarEstado = () => {
    const [pAv, pRe] = P.transicao[ECOS.estado];
    if (ECOS.estado < 3 && rng() < pAv) ECOS.estado++;
    else if (ECOS.estado > 0 && rng() < pRe) ECOS.estado--;
    const [a, b] = P.estados[ECOS.estado].dwell;
    dwell = a + (b - a) * rng();
  };

  return {
    chuva,
    update(c, time, reduced, dt, lagoa) {
      momento = time;
      // A atmosfera nunca congela; com reduced-motion apenas não re-decide.
      acum += dt;
      chuva.position.set(c.x, Math.max(0, c.y - 6), c.z);
      chuva.visible = ECOS.chuvaReg > 0.14 && c.y > -0.3;
      while (acum >= P.passoTick) {
        acum -= P.passoTick;
        dwell -= P.passoTick;
        if (dwell <= 0 && !reduced) avancarEstado();
        ECOS.alvo = P.estados[ECOS.estado].alvo;
        ECOS.intensidade +=
          (ECOS.alvo - ECOS.intensidade) * Math.min(1, P.resposta * P.passoTick);
        // Perfil regional: a frente global vira fenômeno do bioma da câmera.
        ECOS.habitat = habitatAt(c.x, c.z);
        const perfil = P.perfis[ECOS.habitat] ?? P.perfis.grass;
        ECOS.chuvaReg = ECOS.intensidade * perfil.chuva;
        cor.copy(cores[ECOS.habitat] ?? cores.grass);
        // Vento com rajadas lentas (mesma leitura dos shaders de fauna).
        ECOS.vento = Math.min(
          1.6,
          0.22 +
            0.85 * ECOS.intensidade +
            0.12 * Math.sin(momento * 0.9) +
            0.08 * Math.sin(momento * 2.3),
        );
        // Nível do lago: chuva entra, sol evapora; limites seguros por clamp.
        ECOS.nivel = Math.min(
          1,
          Math.max(
            0,
            ECOS.nivel +
              (ECOS.chuvaReg * P.entradaCheia - P.evaporacao) * P.passoTick,
          ),
        );
        ECOS.nivelM = (ECOS.nivel - 1) * P.alcanceNivel;
        NIVEL_AGUA.value = ECOS.nivelM;
        if (lagoa) lagoa.position.y = ECOS.nivelM;
        uniformsMar.uChuva.value = ECOS.chuvaReg;
        uniformsMar.uVento.value = ECOS.vento;
        ECOS.nevoaMul = 1 - ECOS.chuvaReg * 0.38;
        ECOS.cinza = ECOS.chuvaReg * 0.5;
      }
    },
    // API de QA/debug (janela __ecossistema): forçar estados e níveis.
    api: {
      estado: () => ({
        ...ECOS,
        nome: P.estados[ECOS.estado].nome,
        lagoaM: +ECOS.nivelM.toFixed(2),
      }),
      forcarClima(i) {
        ECOS.estado = Math.max(0, Math.min(3, i | 0));
        dwell = 9999;
      },
      forcarNivel(v) {
        ECOS.nivel = Math.max(0, Math.min(1, v));
      },
      params: PARAMS_ECOS,
      ecos: ECOS,
    },
  };
}

// Cinza de chuva para céu/névoa (scene.js mistura com a cor do bioma).
export const COR_CHUVA = CINZA_CHUVA;
