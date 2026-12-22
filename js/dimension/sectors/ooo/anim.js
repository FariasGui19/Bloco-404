// Fauna e vida animada das Terras Gramadas (18 folhas de sprite, 4 quadros) —
// e a camada de VENTO: balanço dos tufos, órbita dos pássaros, vagar das
// borboletas e deslize das nuvens, tudo calculado NO SHADER (uTime + fase por
// instância). Billboards INSTANCIADOS: um draw call por folha, zero custo de
// CPU por frame, zero alocação no loop, dispose completo ao sair.
//
// Parâmetros de intensidade: veja PARAMS_ANIM abaixo (ajustáveis em runtime
// — os uniforms refletem os valores na criação; mutate os uniforms para
// mudança imediata).
import * as T from "../../../vendor/three.module.js";
import { TREEFORT_GLB } from "./treefort-glb-data.js";
import { FORT_PAD, terrainHeight as H } from "./geography.js";
import { blocked } from "./space.js";
import { NIVEL_AGUA, ECOS } from "./ecossistema.js";
import { TEMPO } from "./tempo.js";

// PRNG determinístico próprio: a distribuição da fauna não desloca o fluxo
// global (seed do continente posiciona vilas/flora de rotas testáveis).
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ===== PARÂMETROS DE VENTO/MOVIMENTO (ajuste aqui) =====
export const PARAMS_ANIM = {
  ventoFreq: 1.5, // Hz do balanço dos tufos (quanto maior, mais nervoso)
  rajadaFreq: 0.45, // lentidão da rajada global (respiração do vento)
  rajadaWob: 0.2, // irregularidade da rajada
  orbitaOmega: 0.32, // rad/s dos pássaros em órbita (~20 s por volta)
  orbitaRaio: 34, // raio médio da órbita ao redor da copa (m)
  orbitaY: 34, // altura média da órbita (m)
  vooErrante: 0.85, // freq do vagar das borboletas
  vooAmp: 2.2, // amplitude do vagar (m)
  nuvensVel: 2.6, // m/s do deslize das nuvens
  nuvensJanela: 360, // largura da janela de deriva (m)
  // CAÇADA DA CORUJA (cadeia alimentar): de dia dorme no anel de ramos;
  // à noite caça em órbita baixa sobre o gramado e MERGULHA no ciclo —
  // o mergulho espanta coelhos próximos (fauna-rotina lê ECOS.predadorM).
  corujaDormeRaio: 6.5, corujaDormeY: 25, corujaDormeOmega: 0.004,
  corujaCacaRaio: 17, corujaCacaY: 9, corujaCacaOmega: 0.26,
  corujaMergulhoRaio: 15, corujaMergulhoY: 4.5, corujaMergulhoOmega: 0.55,
  corujaCiclo: 40, corujaMergulhoS: 5, corujaPavor: 18, // raio do susto (m)
};
// BASE DE CONTATO (medida da arte, r12): fração do quadro onde a linha
// mais baixa de pixels opacos fica em cada folha (peor quadro = o de
// contato com o chão). A âncora raiz usa isto — a arte toca o chão
// EXATAMENTE, sem a regra antiga (0,52·s) que flutuava tudo.
export const BASE_FOLHA = {
  "anim-abelha.png": 0.75,
  "anim-arbusto.png": 0.906,
  "anim-bandeirinha.png": 0.969,
  "anim-beija-flor.png": 0.688,
  "anim-borboletas.png": 0.719,
  "anim-capim-alto.png": 0.984,
  "anim-caracois.png": 0.906,
  "anim-caranguejo.png": 0.938,
  "anim-coelhos.png": 0.984,
  "anim-cogumelos.png": 0.938,
  "anim-coruja.png": 0.781,
  "anim-esquilo.png": 0.969,
  "anim-flores.png": 0.938,
  "anim-flores2.png": 0.969,
  "anim-folhas.png": 0.984,
  "anim-fumaca.png": 0.984,
  "anim-gatinho.png": 0.969,
  "anim-girassol.png": 0.969,
  "anim-grama.png": 0.938,
  "anim-grama2.png": 0.984,
  "anim-joaninhas.png": 0.922,
  "anim-lagarto.png": 0.922,
  "anim-libelula.png": 0.578,
  "anim-lirios-ondas.png": 0.719,
  "anim-neblina.png": 0.656,
  "anim-nuvens.png": 0.609,
  "anim-ovelha.png": 0.984,
  "anim-passaros-parados.png": 0.938,
  "anim-passaros-rampa.png": 0.953,
  "anim-passaros-voo.png": 0.688,
  "anim-patos.png": 0.875,
  "anim-pedra-dormindo.png": 0.984,
  "anim-peixes.png": 0.781,
  "anim-perereca.png": 0.719,
  "anim-pica-pau.png": 0.938,
  "anim-polen.png": 0.641,
  "anim-porquinho.png": 0.953,
  "anim-sapo.png": 0.984,
  "anim-splash.png": 0.75,
  "anim-tartaruga.png": 0.812,
  "anim-vagalumes.png": 0.594,
};

// Raio de submissão da vida (compartilhado com ambiente.js)
// Fauna visível num raio que acompanha o mundo ampliado (95 → 172 m,
// ×PLAN/3): as aproximações longas mantêm os bichos vivos até mais perto.
export const RAIO_VIDA = 172;

const VS = `
attribute vec3 aOffset;
attribute float aScale;
attribute float aPhase;
attribute float aRate;
attribute float aSway;
uniform float uTime;
uniform float uNivel; // enchente do ecossistema: sobe a fauna d'água estática
uniform float uQuadros;
uniform vec4 uMovA; // orbita: cx, cz, raio, ecc | drift: span em w
uniform vec4 uMovB; // orbita: y, omega | errante: amp em z, freq em w
uniform vec4 uVento; // freq, _, rajadaFreq, rajadaWob
varying vec2 vUv;
varying float vDist;
void main() {
  float frame = floor(mod(uTime * aRate + aPhase * uQuadros, uQuadros));
  vUv = vec2((uv.x + frame) / uQuadros, uv.y);
  vec3 base = aOffset;
  if (uMovB.y != 0.0) {
    // ÓRBITA (pássaros em voo): centro/r/ecc em uMovA, y/omega em uMovB
    float ang = aPhase * 6.2832 + uTime * uMovB.y;
    float rr = uMovA.z * (0.7 + 0.6 * fract(aPhase * 13.7));
    base = vec3(
      uMovA.x + cos(ang) * rr,
      uMovB.x + fract(aPhase * 7.3) * 7.0 + sin(uTime * 0.8 + aPhase * 23.0) * 1.3,
      uMovA.y + sin(ang) * rr * uMovA.w
    );
  } else {
    if (uMovB.w != 0.0) {
      // VOO ERRANTE (borboletas): vagueia em torno da base
      base += vec3(
        sin(uTime * uMovB.w + aPhase * 31.0) * uMovB.z,
        sin(uTime * uMovB.w * 1.7 + aPhase * 47.0) * 0.5,
        cos(uTime * uMovB.w * 0.83 + aPhase * 53.0) * uMovB.z
      );
    }
    if (uMovA.w != 0.0) {
      // DERIVA (nuvens): x percorre a janela e volta (span |w|, sinal marca esférico)
      float span = abs(uMovA.w);
      base.x += mod(uTime * uMovB.z + aPhase * span, span) - span * 0.5;
    }
    base.y += uNivel; // 0 fora d'água; a enchente só move quem flutua
  }
  vec2 q = position.xy * aScale;
  if (aSway > 0.001) {
    // VENTO: dobra o topo do quadro (h² = raiz presa ao chão), com rajada
    float h = position.y + 0.5;
    float rajada =
      0.3 + 0.7 * (0.5 + 0.5 * sin(uTime * uVento.z + sin(uTime * uVento.w) * 1.7));
    q.x += sin(uTime * uVento.x + aPhase * 6.2832 + base.x * 0.37 + base.z * 0.29) *
      aSway * h * h * rajada * aScale;
  }
  // BILLBOARD CILÍNDRICO: o quadro gira só no eixo Y para encarar a câmera
  // e fica DE PÉ no mundo — de cima (voo) os sprites ficam finos como
  // plantas de verdade; andando no chão a arte continua de frente.
  // Nuvens (uMovA.w<0) continuam billboards esféricos (céu não tem "pé").
  vec4 mv;
  if (uMovB.x < 0.0) {
    // DEITADA (fauna aquática): quadro HORIZONTAL na lâmina — voando sobre
    // a água a arte top-down lê como bicho nadando de verdade
    vec3 mundo = base + vec3(q.x, 0.0, q.y);
    mv = viewMatrix * vec4(mundo, 1.0);
  } else if (uMovA.w < 0.0) {
    mv = modelViewMatrix * vec4(base, 1.0);
    mv.xy += q;
  } else {
    vec3 dir = cameraPosition - base;
    vec3 right = normalize(vec3(dir.z, 0.0, -dir.x) + vec3(1e-5, 0.0, 0.0));
    vec3 mundo = base + right * q.x + vec3(0.0, 1.0, 0.0) * (q.y + 0.5 * aScale);
    mv = viewMatrix * vec4(mundo, 1.0);
  }
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FS = `
uniform sampler2D map;
uniform float uAlpha;
uniform float uDiaLuz; // luz do mundo (noite/tempestade escurecem a flora)
uniform vec3 mist;
uniform float uFogNear, uFogFar;
varying vec2 vUv;
varying float vDist;
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a < 0.5) discard;
  c = mix(c, vec4(mist, 1.0), smoothstep(uFogNear, uFogFar, vDist) * 0.89);
  gl_FragColor = vec4(c.rgb * uDiaLuz, c.a * uAlpha);
#include <colorspace_fragment>
}`;

const frame = new T.PlaneGeometry(1, 1);

// Um bando por folha: N instâncias posicionadas por place(i, rng), animação
// só no shader. Falha de textura ⇒ folha omitida sem derrubar a dimensão.
function bando(def, uniformsMar, rng, fogU) {
  const tex = new T.TextureLoader().load(
    new URL(
      "../../../../assets/sprites/terra-de-ooo/anim/" + def.folha,
      import.meta.url,
    ).href,
    undefined,
    undefined,
    () => {},
  );
  tex.colorSpace = T.SRGBColorSpace;
  tex.magFilter = T.NearestFilter;
  tex.minFilter = T.NearestFilter;
  tex.generateMipmaps = false; // bordas sem sangramento entre quadros
  const geo = new T.InstancedBufferGeometry();
  geo.index = frame.index;
  geo.attributes.position = frame.attributes.position;
  geo.attributes.uv = frame.attributes.uv;
  const offsets = new Float32Array(def.n * 3),
    scales = new Float32Array(def.n),
    phases = new Float32Array(def.n),
    rates = new Float32Array(def.n),
    sways = new Float32Array(def.n);
  const quadros = def.quadros ?? 4;
  for (let i = 0; i < def.n; i++) {
    const [x, y, z, s] = def.place(i, rng);
    // raiz: a base do quadro assenta no chão pela base de contato MEDIDA
    // da folha (o fundo do quadro pode ter vazio transparente — enterra só
    // o vazio; a arte toca o terreno exato)
    offsets.set(
      [
        x,
        def.raiz
          ? H(x, z) - (1 - (BASE_FOLHA[def.folha] ?? 0.94)) * s
          : y,
        z,
      ],
      i * 3,
    );
    scales[i] = s;
    phases[i] = rng();
    rates[i] = def.rate * (0.85 + rng() * 0.3);
    sways[i] = (def.vento ?? 0) * (0.6 + rng() * 0.8);
  }
  geo.setAttribute("aOffset", new T.InstancedBufferAttribute(offsets, 3));
  geo.setAttribute("aScale", new T.InstancedBufferAttribute(scales, 1));
  geo.setAttribute("aPhase", new T.InstancedBufferAttribute(phases, 1));
  geo.setAttribute("aRate", new T.InstancedBufferAttribute(rates, 1));
  geo.setAttribute("aSway", new T.InstancedBufferAttribute(sways, 1));
  geo.instanceCount = def.n;
  const suave = (def.alpha ?? 1) < 1;
  const P = PARAMS_ANIM;
  const mat = new T.ShaderMaterial({
    vertexShader: VS,
    fragmentShader: FS,
    transparent: suave,
    depthWrite: !suave,
    uniforms: {
      uTime: uniformsMar.uTime, // referência compartilhada com o oceano
      mist: uniformsMar.mist,
      map: { value: tex },
      uAlpha: { value: def.alpha ?? 1 },
      // folhas que BRILHAM à noite (vagalumes) têm luz própria
      uDiaLuz: def.brilha ? { value: 1 } : (uniformsMar.uDiaLuz ?? { value: 1 }),
      uQuadros: { value: quadros },
      uNivel: def.aguaNivel ? NIVEL_AGUA : { value: 0 },
      uFogNear: fogU.uFogNear,
      uFogFar: fogU.uFogFar,
      uMovA: { value: new T.Vector4(...(def.movA ?? [0, 0, 0, 0])) },
      uMovB: { value: new T.Vector4(...(def.movB ?? [0, 0, 0, 0])) },
      uVento: {
        value: new T.Vector4(P.ventoFreq, 0, P.rajadaFreq, P.rajadaWob),
      },
    },
  });
  const malha = new T.Mesh(geo, mat);
  malha.frustumCulled = false; // instâncias espalhadas pelo platô
  malha.visible = false; // o update liga por proximidade do fort
  malha.renderOrder = def.renderOrder ?? 2; // sobre o gramado
  malha.name = "anim-" + def.folha;
  return { malha, tex, def };
}

export function criarFauna(scene, uniformsMar, fogU) {
  const LG = TREEFORT_GLB.lagoon,
    TK = TREEFORT_GLB.trunk,
    rng = mulberry32(404043),
    tau = Math.PI * 2,
    P = PARAMS_ANIM;
  fogU =
    fogU ??
    (uniformsMar.uFogNear ?? {
      uFogNear: { value: 140 },
      uFogFar: { value: 500 },
    });
  // ponto aleatório dentro da elipse do platô, com exclusões opcionais
  const noPlato = (rMin, rMax, excl) => {
    for (let tent = 0; tent < 40; tent++) {
      const a = rng() * tau,
        r = rMin + Math.sqrt(rng()) * (rMax - rMin),
        x = FORT_PAD.x + Math.cos(a) * FORT_PAD.rx * r,
        z = FORT_PAD.z + Math.sin(a) * FORT_PAD.rz * r;
      const dl = Math.hypot(
        (x - LG.x) / (LG.rx + 1.6),
        (z - LG.z) / (LG.rz + 1.6),
      );
      if (dl < 1) continue;
      if (excl && excl(x, z)) continue;
      if (!livre(x, z, 0.9)) continue;
      return [x, z];
    }
    return null;
  };
  const tronco = (x, z) => Math.hypot(x - TK.x, z - TK.z) < 9.5;
  const naRampa = (x, z) => {
    for (let k = 0; k < TREEFORT_GLB.rampCells.length; k += 3)
      if (
        Math.abs(x - TREEFORT_GLB.rampCells[k]) < 1.6 &&
        Math.abs(z - TREEFORT_GLB.rampCells[k + 2]) < 1.6
      )
        return true;
    return false;
  };
  const chao = (x, z) => H(x, z) + 0.04;
  // Setor em ângulos (rad, 0 = +x): fauna regional — porcos a oeste, etc.
  const noSetor = (a0, a1, rMin, rMax, excl) => {
    for (let tent = 0; tent < 40; tent++) {
      const a = a0 + rng() * (a1 - a0),
        r = rMin + Math.sqrt(rng()) * (rMax - rMin),
        x = FORT_PAD.x + Math.cos(a) * FORT_PAD.rx * r,
        z = FORT_PAD.z + Math.sin(a) * FORT_PAD.rz * r;
      const dl = Math.hypot((x - LG.x) / (LG.rx + 1.6), (z - LG.z) / (LG.rz + 1.6));
      if (dl < 1) continue;
      if (excl && excl(x, z)) continue;
      if (!livre(x, z, 0.9)) continue;
      return [x, z];
    }
    return null;
  };
  // Livre de colisão (pedras, corpos, casas) e de encosta: se um dos 4
  // pontos cardeais do raio do quadro difere > 0,8 m do centro, é beira
  // de bacia/muro — o quadro ficaria flutuando apoiado numa aresta só.
  const livre = (x, z, raio) => {
    const gy = H(x, z);
    // terra firme: fora do mar e da bacia da poça dos lírios
    if (gy < 0.5) return false;
    if (gy < FORT_PAD.y - 1.2 || gy > FORT_PAD.y + 2.5) return false;
    if (
      Math.abs(H(x + raio, z) - gy) > 0.8 ||
      Math.abs(H(x - raio, z) - gy) > 0.8 ||
      Math.abs(H(x, z + raio) - gy) > 0.8 ||
      Math.abs(H(x, z - raio) - gy) > 0.8
    )
      return false;
    return !blocked(x, gy + 0.45, z, 0.3, 0.6);
  };
  const defFolhas = [
    {
      folha: "anim-grama.png",
      n: 120, // clareira mais limpa (−20%): leitura da cena acima do ruído
      rate: 5.5,
      vento: 0.55,
      raiz: 1,
      place() {
        const p = noPlato(0.12, 0.92, tronco);
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 0.75, p[1], 1.5 + rng() * 0.9];
      },
    },
    {
      folha: "anim-flores.png",
      n: 48,
      rate: 3.4,
      vento: 0.35,
      raiz: 1,
      place() {
        const p = noPlato(0.18, 0.88, (x, z) => tronco(x, z) || naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 0.8, p[1], 1.3 + rng() * 0.6];
      },
    },
    {
      folha: "anim-passaros-parados.png",
      n: 16,
      rate: 1.6,
      raiz: 1,
      sombra: 1,
      place() {
        const p = noPlato(0.22, 0.85, (x, z) => tronco(x, z) || naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 0.55, p[1], 1.1 + rng() * 0.4];
      },
    },
    {
      folha: "anim-passaros-voo.png",
      n: 12,
      rate: 9,
      // ÓRBITA AMPLA ao redor da copa: posição vem do shader (uMovA/uMovB)
      movA: [TK.x, TK.z, P.orbitaRaio, 0.92],
      movB: [P.orbitaY, P.orbitaOmega, 0, 0],
      place() {
        return [0, -999, 0, 1.3 + rng() * 0.5];
      },
    },
    {
      folha: "anim-borboletas.png",
      n: 24,
      rate: 7.5,
      // VOO ERRANTE em torno das flores/lago
      movB: [0, 0, P.vooAmp, P.vooErrante],
      place() {
        const p = noPlato(0.15, 0.9, (x, z) => tronco(x, z) || naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 1 + rng() * 1.6, p[1], 0.9 + rng() * 0.5];
      },
    },
    // coelhos/sapos/patos agora têm ROTINA (fauna-rotina.js): habitat, fome,
    // sede e abrigo reagem ao clima — não são mais folhas estáticas.
    {
      folha: "anim-caracois.png",
      n: 10,
      rate: 1.1,
      raiz: 1,
      sombra: 1,
      place() {
        const p = noPlato(0.25, 0.9, (x, z) => tronco(x, z) || naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 0.42, p[1], 0.8 + rng() * 0.4];
      },
    },
    {
      folha: "anim-peixes.png",
      n: 8,
      rate: 3.1,
      movB: [-1, 0, 0, 0],
      aguaNivel: 1,
      place() {
        // saltando dentro da lâmina da lagoa (visível acima da água)
        const a = rng() * tau,
          r = Math.sqrt(rng()) * 0.62;
        const x = LG.x + Math.cos(a) * LG.rx * r,
          z = LG.z + Math.sin(a) * LG.rz * r;
        return [x, LG.waterY + 0.34 + rng() * 0.3, z, 0.75 + rng() * 0.3];
      },
    },
    {
      folha: "anim-vagalumes.png",
      n: 28,
      rate: 3.8,
      brilha: 1,
      place() {
        const p = noPlato(0.12, 0.75, (x, z) => naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 0.8 + rng() * 4.5, p[1], 1.1 + rng() * 0.6];
      },
    },
    // ---- lote 2: detalhes e vida da casa e das Gramadas ----
    {
      folha: "anim-grama2.png",
      n: 72,
      rate: 4.2,
      vento: 0.7,
      raiz: 1,
      place() {
        const p = noPlato(0.12, 0.92, tronco);
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 1, p[1], 1.8 + rng() * 0.9];
      },
    },
    {
      folha: "anim-flores2.png",
      n: 44,
      rate: 3,
      vento: 0.4,
      raiz: 1,
      place() {
        const p = noPlato(0.18, 0.88, (x, z) => tronco(x, z) || naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 0.9, p[1], 1.2 + rng() * 0.7];
      },
    },
    {
      folha: "anim-cogumelos.png",
      n: 20,
      rate: 1.8,
      vento: 0.12,
      raiz: 1,
      sombra: 1,
      place() {
        // na sombra da copa: anel em volta do tronco (fora da colisão)
        const a = rng() * tau,
          r = 10.5 + rng() * 6.5;
        const x = TK.x + Math.cos(a) * r,
          z = TK.z + Math.sin(a) * r * 0.95;
        return [x, chao(x, z) + 0.5, z, 0.9 + rng() * 0.5];
      },
    },
    {
      folha: "anim-passaros-rampa.png",
      n: 12,
      rate: 1.4,
      place() {
        // pousados nas células-da-rampa: os corrimãos da casa
        const k = Math.floor(rng() * (TREEFORT_GLB.rampCells.length / 3)) * 3;
        const x = TREEFORT_GLB.rampCells[k],
          y = TREEFORT_GLB.rampCells[k + 1],
          z = TREEFORT_GLB.rampCells[k + 2];
        return [x, y + 0.45, z, 1 + rng() * 0.25];
      },
    },
    {
      folha: "anim-splash.png",
      n: 9,
      rate: 4.5,
      alpha: 0.85,
      movB: [-1, 0, 0, 0],
      aguaNivel: 1,
      place() {
        const a = rng() * tau,
          r = 0.25 + rng() * 0.5;
        return [
          LG.x + Math.cos(a) * LG.rx * r,
          LG.waterY + 0.08,
          LG.z + Math.sin(a) * LG.rz * r,
          0.55 + rng() * 0.3,
        ];
      },
    },
    {
      folha: "anim-lirios-ondas.png",
      n: 12,
      rate: 1.5,
      movB: [-1, 0, 0, 0],
      aguaNivel: 1,
      place() {
        const a = rng() * tau,
          r = 0.68 + rng() * 0.28;
        return [
          LG.x + Math.cos(a) * LG.rx * r,
          LG.waterY + 0.05,
          LG.z + Math.sin(a) * LG.rz * r,
          1.2 + rng() * 0.5,
        ];
      },
    },
    {
      folha: "anim-polen.png",
      n: 40,
      rate: 1.6,
      alpha: 0.75,
      place() {
        const p = noPlato(0.1, 0.8, tronco);
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 1 + rng() * 5.5, p[1], 0.34 + rng() * 0.22];
      },
    },
    {
      folha: "anim-neblina.png",
      n: 12,
      rate: 0.9,
      alpha: 0.4,
      vento: 0.24,
      place() {
        // véu de névoa na franja do platô (banda de falloff)
        const a = rng() * tau,
          r = 0.84 + rng() * 0.26;
        const x = FORT_PAD.x + Math.cos(a) * FORT_PAD.rx * r,
          z = FORT_PAD.z + Math.sin(a) * FORT_PAD.rz * r;
        return [x, chao(x, z) + 1.6, z, 4.5 + rng() * 2.2];
      },
    },
    {
      folha: "anim-joaninhas.png",
      n: 12,
      rate: 2.6,
      raiz: 1,
      sombra: 1,
      place() {
        const p = noPlato(0.15, 0.85, (x, z) => naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 0.24, p[1], 0.5 + rng() * 0.25];
      },
    },
    // ---- lote 4: fauna viva do dia a dia das Gramadas ----
    // (sapo/patos migraram para fauna-rotina.js)
    {
      folha: "anim-tartaruga.png",
      n: 6,
      rate: 0.7,
      movB: [-1, 0, 0, 0],
      aguaNivel: 1,
      place() {
        const a = rng() * tau,
          r = 0.55 + rng() * 0.3;
        return [
          LG.x + Math.cos(a) * LG.rx * r,
          LG.waterY + 0.22,
          LG.z + Math.sin(a) * LG.rz * r,
          0.9 + rng() * 0.3,
        ];
      },
    },
    {
      folha: "anim-libelula.png",
      n: 14,
      rate: 11,
      movB: [0, 0, 1.2, 1.5],
      place() {
        // voando rente à água
        const a = rng() * tau,
          r = 0.15 + rng() * 0.65;
        return [
          LG.x + Math.cos(a) * LG.rx * r,
          LG.waterY + 0.35 + rng() * 0.8,
          LG.z + Math.sin(a) * LG.rz * r,
          0.7 + rng() * 0.25,
        ];
      },
    },
    {
      folha: "anim-beija-flor.png",
      n: 10,
      rate: 14,
      movB: [0, 0, 1.1, 1.3],
      place() {
        const p = noPlato(0.15, 0.8, (x, z) => tronco(x, z) || naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 1.4 + rng() * 1.4, p[1], 0.75 + rng() * 0.25];
      },
    },
    {
      folha: "anim-abelha.png",
      n: 16,
      rate: 16,
      movB: [0, 0, 0.7, 1.8],
      place() {
        const p = noPlato(0.15, 0.85, (x, z) => tronco(x, z) || naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 0.8 + rng() * 1.2, p[1], 0.6 + rng() * 0.2];
      },
    },
    {
      folha: "anim-esquilo.png",
      n: 8,
      rate: 2.4,
      quadros: 8,
      raiz: 1,
      sombra: 1,
      place() {
        // na sombra do tronco, correndo entre as raízes
        const a = rng() * tau,
          r = 10 + rng() * 4;
        const x = TK.x + Math.cos(a) * r,
          z = TK.z + Math.sin(a) * r * 0.95;
        return [x, chao(x, z) + 0.55, z, 0.9 + rng() * 0.25];
      },
    },
    {
      folha: "anim-capim-alto.png",
      n: 70,
      rate: 4.6,
      vento: 0.85,
      raiz: 1,
      place() {
        const p = noPlato(0.14, 0.92, tronco);
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], 0, p[1], 1.7 + rng() * 1];
      },
    },
    {
      folha: "anim-arbusto.png",
      n: 34,
      rate: 3.2,
      vento: 0.35,
      raiz: 1,
      place() {
        const p = noPlato(0.22, 0.9, (x, z) => tronco(x, z) || naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], 0, p[1], 2 + rng() * 1.2];
      },
    },
    {
      folha: "anim-bandeirinha.png",
      n: 9,
      rate: 5,
      vento: 0.55,
      place() {
        // nos corrimãos da rampa (sempre numedos pelo vento da colina)
        const k = Math.floor(rng() * (TREEFORT_GLB.rampCells.length / 3)) * 3;
        const x = TREEFORT_GLB.rampCells[k],
          y = TREEFORT_GLB.rampCells[k + 1],
          z = TREEFORT_GLB.rampCells[k + 2];
        return [x + 0.4, y + 0.9, z, 1.15 + rng() * 0.25];
      },
    },
    // ---- lote 5: fauna encaixada por zona (estilo AT, sem poluir) ----
    {
      folha: "anim-coruja.png",
      n: 4,
      rate: 0.32,
      // ÓRBITA DINÂMICA: dorme no anel de ramos (raio pequeno, omega ~0) e
      // caça em círculo baixo à noite — o update do criador escreve estes
      // uniforms (2 Vector4 .set por frame, zero alocação).
      movA: [TK.x, TK.z, P.corujaDormeRaio, 0.92],
      movB: [P.corujaDormeY, P.corujaDormeOmega, 0, 0],
      place() {
        // pontos de sono (usados só como âncora de região no load)
        const a = rng() * tau,
          r = 5.5 + rng() * 3;
        const x = TK.x + Math.cos(a) * r,
          z = TK.z + Math.sin(a) * r;
        return [x, 23 + rng() * 5, z, 1 + rng() * 0.3];
      },
    },
    {
      folha: "anim-pica-pau.png",
      n: 3,
      rate: 5,
      place() {
        // martelando o tronco, meio da altura
        const a = rng() * tau,
          r = 4.6 + rng() * 0.6;
        const x = TK.x + Math.cos(a) * r,
          z = TK.z + Math.sin(a) * r;
        return [x, 14 + rng() * 6, z, 0.95 + rng() * 0.2];
      },
    },
    {
      folha: "anim-porquinho.png",
      n: 6,
      rate: 1.5,
      quadros: 8,
      raiz: 1, // AUDITORIA r11: y=0 sem raiz afundava o bicho sob o gramado
      sombra: 1,
      place() {
        // campo do desembarque (oeste da clareira)
        const p = noSetor(2.4, 4.1, 0.35, 0.78, (x, z) => naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], 0, p[1], 1.2 + rng() * 0.35];
      },
    },
    {
      folha: "anim-ovelha.png",
      n: 7,
      rate: 1.1,
      raiz: 1, // AUDITORIA r11: idem porquinho
      sombra: 1,
      place() {
        // pastando ao sul (campos da chegada)
        const p = noSetor(0.4, 2.3, 0.4, 0.85, (x, z) => naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], 0, p[1], 1.3 + rng() * 0.4];
      },
    },
    {
      folha: "anim-gatinho.png",
      n: 3,
      rate: 1.8,
      raiz: 1, // AUDITORIA r11: idem porquinho
      sombra: 1,
      place(i) {
        // ao redor do prédio oeste (a cabana), posições fixas curtas
        const dx = [-5, 4, -1][(i ?? 0) % 3],
          dz = [3, 5, -6][(i ?? 0) % 3];
        return [TREEFORT_GLB.entrances.cabana.x + dx, 0, TREEFORT_GLB.entrances.cabana.z + dz, 0.85 + rng() * 0.2];
      },
    },
    {
      folha: "anim-lagarto.png",
      n: 2,
      rate: 1.4,
      raiz: 1, // AUDITORIA r11: idem porquinho
      sombra: 1,
      place(i) {
        // tomando sol nas pedras do quintal e no poço
        const p = i === 0 ? [-25.4, -11] : [-34.2, -14.4];
        return [p[0], 0, p[1], 0.9];
      },
    },
    {
      folha: "anim-caranguejo.png",
      n: 6,
      rate: 2.8,
      raiz: 1, // r12: âncora pela base de contato (antes flutuava 0,4 m)
      sombra: 1,
      place() {
        // corre na margem arenosa da lagoa
        const a = rng() * tau,
          r = 1.01 + rng() * 0.1;
        const x = LG.x + Math.cos(a) * LG.rx * r,
          z = LG.z + Math.sin(a) * LG.rz * r;
        return [x, 0, z, 0.75 + rng() * 0.2];
      },
    },
    {
      folha: "anim-perereca.png",
      n: 5,
      rate: 0.6,
      movB: [-1, 0, 0, 0],
      aguaNivel: 1,
      place() {
        // na borda da lâmina, entre os juncos
        const a = rng() * tau,
          r = 0.98 + rng() * 0.07;
        return [
          LG.x + Math.cos(a) * LG.rx * r,
          LG.waterY + 0.1,
          LG.z + Math.sin(a) * LG.rz * r,
          0.7 + rng() * 0.15,
        ];
      },
    },
    {
      folha: "anim-girassol.png",
      n: 8,
      rate: 0.5,
      vento: 0.18,
      raiz: 1,
      sombra: 1,
      place() {
        // gigantes do campo sul: marcos vivos da clareira
        const p = noSetor(0.6, 2.2, 0.55, 0.85, (x, z) => naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], 0, p[1], 3 + rng() * 1];
      },
    },
    {
      folha: "anim-pedra-dormindo.png",
      n: 3,
      rate: 0.55,
      raiz: 1,
      sombra: 1,
      place() {
        const p = noPlato(0.35, 0.85, (x, z) => naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], 0, p[1], 1.7 + rng() * 0.5];
      },
    },
    // ---- nuvens: deslizam devagar sobre as Terras Gramadas ----
    {
      folha: "anim-nuvens.png",
      n: 9,
      rate: 0.12, // morfismo lentíssimo entre as 4 formas
      alpha: 0.92,
      renderOrder: 3,
      movA: [0, 0, 0, -P.nuvensJanela],
      movB: [0, 0, P.nuvensVel, 0],
      place() {
        // banda alta e escala contida: nuvem nunca cruza a frente do fort
        return [
          FORT_PAD.x + (rng() - 0.5) * 50,
          72 + rng() * 22,
          FORT_PAD.z + (rng() - 0.5) * 220,
          18 + rng() * 14,
        ];
      },
    },
  ];
  const bandos = defFolhas
    .map((d) => bando(d, uniformsMar, rng, fogU))
    .filter(Boolean);
  for (const b of bandos) scene.add(b.malha);
  // Âncora de cada bando (centro das instâncias, 1× no load): a vida liga
  // POR REGIÃO — patos acendem perto da poça, peixes perto da lagoa, os
  // bichos do fort perto do gramado. Sem alocação dentro do loop de frames.
  for (const b of bandos) {
    const off = b.malha.geometry.getAttribute("aOffset");
    let sx = 0,
      sz = 0,
      n = 0;
    for (let i = 0; i < off.count; i++) {
      const x = off.getX(i),
        z = off.getZ(i);
      if (x === 0 && z === 0) continue;
      sx += x;
      sz += z;
      n++;
    }
    b.ax = n ? sx / n : FORT_PAD.x;
    b.az = n ? sz / n : FORT_PAD.z;
  }

  // Sombra-projeção de cada bicho terrestre: um disco escuro plano no chão
  // "planta" o billboard na grama (fim da leitura 2D flutuante). Todas as
  // sombras num ÚNICO InstancedMesh (1 draw call), criadas no load — nada
  // por frame além do toggle de visibilidade da fauna.
  const sombras = bandos.filter((b) => b.def.sombra);
  let sombraMesh = null;
  {
    const total = sombras.reduce((a, b) => a + b.def.n, 0);
    if (total) {
      const geoS = new T.CircleGeometry(0.5, 10);
      geoS.rotateX(-Math.PI / 2);
      sombraMesh = new T.InstancedMesh(
        geoS,
        new T.MeshBasicMaterial({
          color: 0x1e2814,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        }),
        total,
      );
      const m = new T.Matrix4();
      let iS = 0;
      for (const b of sombras)
        for (let i = 0; i < b.def.n; i++) {
          const x = b.malha.geometry.getAttribute("aOffset").getX(i),
            z = b.malha.geometry.getAttribute("aOffset").getZ(i),
            s = b.malha.geometry.getAttribute("aScale").getX(i);
          if (x === 0 && z === 0) {
            m.makeScale(0.01, 0.01, 0.01); // instância nula (recusa do place)
            m.setPosition(0, -999, 0);
          } else {
            const e = 0.62 * s * (b.def.folha.includes("girassol") ? 0.5 : 1);
            m.makeScale(e * 2, 1, e * 1.5);
            m.setPosition(x, H(x, z) + 0.07, z);
          }
          sombraMesh.setMatrixAt(iS++, m);
        }
      sombraMesh.instanceMatrix.needsUpdate = true;
      sombraMesh.frustumCulled = false;
      sombraMesh.visible = false;
      sombraMesh.renderOrder = 1;
      sombraMesh.name = "anim-sombras";
      scene.add(sombraMesh);
    }
  }
  // Referência dos uniforms da coruja (caçada dinâmica) + estado do
  // mergulho (diveK suaviza a descida; sem alocação por frame).
  const corujaU = (bandos.find((b) => b.def.folha === "anim-coruja.png") ||
    {}).malha?.material?.uniforms;
  let diveK = 0;
  const { corujaDormeRaio: rD, corujaDormeY: yD, corujaDormeOmega: wD,
    corujaCacaRaio: rC, corujaCacaY: yC, corujaCacaOmega: wC,
    corujaMergulhoRaio: rM, corujaMergulhoY: yM, corujaMergulhoOmega: wM,
    corujaCiclo, corujaMergulhoS, corujaPavor } = P;
  return {
    // Fauna é das Terras Gramadas: só submete os draws com o operador perto
    // do fort (câmera de longe no mapa não paga o bando). Sem alocação:
    // um loop de flags de visibilidade.
    update(c) {
      // CAÇADA DA CORUJA: noite + céu aberto => caça; tempestade => dorme.
      // MERGULHO no ciclo (corujaCiclo s): espanta coelhos num raio de
      // corujaPavor via ECOS.predadorM (fauna-rotina lê e foge p/ copa).
      if (corujaU) {
        const caca = TEMPO.noiteM * (1 - Math.min(1, ECOS.chuvaReg * 1.6));
        const t = uniformsMar.uTime.value,
          dive = caca > 0.6 && t % corujaCiclo < corujaMergulhoS;
        diveK += ((dive ? 1 : 0) - diveK) * 0.12;
        const b = caca * (1 - diveK) + diveK,
          raio = rD + (rC - rD) * b + (rM - rC) * diveK,
          y = yD + (yC - yD) * b + (yM - yC) * diveK,
          omega = wD + (wC - wD) * b + (wM - wC) * diveK;
        corujaU.uMovA.value.set(TK.x, TK.z, raio, 0.92);
        corujaU.uMovB.value.set(y, omega, 0, 0);
        const ang = t * omega,
          pr = raio * 0.85;
        ECOS.predadorM = dive ? 1 : 0;
        ECOS.predadorX = TK.x + Math.cos(ang) * pr;
        ECOS.predadorZ = TK.z + Math.sin(ang) * pr * 0.92;
      }
      // Cada bando acende pela própria região (âncora calculada no load);
      // as sombras projetadas são do gramado e seguem o fort.
      for (const b of bandos)
        b.malha.visible =
          Math.hypot(c.x - b.ax, c.z - b.az) < RAIO_VIDA;
      if (sombraMesh)
        sombraMesh.visible =
          Math.hypot(c.x - TK.x, c.z - TK.z) < RAIO_VIDA;
    },
    // AUDITORIA ANTI-FLUTUANTE: amostras reais (x,y,z,escala) de cada
    // instância por folha — a suíte compara com o terreno do relevo.
    qa() {
      return bandos.map((b) => {
        const off = b.malha.geometry.getAttribute("aOffset"),
          esc = b.malha.geometry.getAttribute("aScale"),
          pts = [];
        for (let i = 0; i < off.count; i++)
          pts.push([off.getX(i), off.getY(i), off.getZ(i), esc.getX(i)]);
        return {
          folha: b.def.folha,
          raiz: !!b.def.raiz,
          aguaNivel: !!b.def.aguaNivel,
          mov: !!(b.def.movA || b.def.movB),
          sombra: !!b.def.sombra,
          pts,
        };
      });
    },
    dispose() {
      for (const b of bandos) {
        scene.remove(b.malha);
        b.malha.geometry.dispose();
        b.malha.material.dispose();
        b.tex.dispose();
      }
      if (sombraMesh) {
        scene.remove(sombraMesh);
        sombraMesh.geometry.dispose();
        sombraMesh.material.dispose();
      }
    },
  };
}
