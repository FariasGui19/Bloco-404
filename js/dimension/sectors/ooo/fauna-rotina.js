// Fauna com ROTINA de verdade (não bichos avulsos balançando): três espécies
// das Terras Gramadas com habitat, necessidades e reação ao clima do
// ecossistema. Coelhos forrageiam, bebem na margem e correm para a sombra da
// copa na chuva; sapos esquentam NA chuva e se achatam na margem na
// tempestade; patos vivem na lagoa e se recolhem a ela sotavento. A IA decide
// em passo fixo (5 Hz, sem alocação); o movimento integra por frame em
// Float32Array; a arte é um InstancedBufferGeometry por espécie (1 draw cada)
// cujo quadro vem da FAIXA do estado (andar/descansar/abrigo) — animação
// coerente com o comportamento, não linear.
import * as T from "../../../vendor/three.module.js";
import {
  terrainHeight as H,
  FORT_PAD,
  POND,
} from "./geography.js";
import { blocked } from "./space.js";
import { TREEFORT_GLB } from "./treefort-glb-data.js";
import { ECOS } from "./ecossistema.js";
import { BASE_FOLHA } from "./anim.js";

export const PARAMS_ROTINA = {
  // faixas de quadros por estado dentro da folha 8-quadros (fim exclusivo)
  especies: {
    coelho: {
      folha: "anim-coelhos.png",
      quadros: 8,
      n: 9,
      plano: 0, // billboard cilíndrico (de pé)
      rate: 2.6,
      faixas: { mover: [0, 4], idle: [4, 6], abrigo: [6, 8] },
      // janela de impulso dentro do ciclo do passo (sincroniza com a arte)
      janela: 2.4, salto: 0.34,
      velocidade: 4.2,
      // pesos por clima: [limpo/garoa, chuva, tempestade]
      tabela: [
        { forragear: 0.5, idle: 0.3, beber: 0.2 },
        { abrigo: 0.55, idle: 0.25, forragear: 0.2 },
        { abrigo: 1 },
      ],
      duracao: { forragear: [4, 9], idle: [2, 5], beber: [3, 6], abrigo: [9, 22] },
    },
    sapo: {
      folha: "anim-sapo.png",
      quadros: 8,
      n: 7,
      plano: 0,
      rate: 1.7,
      faixas: { mover: [0, 3], idle: [3, 6], abrigo: [6, 8] },
      janela: 1.5, salto: 0.2,
      velocidade: 2.6,
      // SAPO INVERTE: chuva é festa, tempestade é agachar na margem
      tabela: [
        { idle: 0.45, forragear: 0.35, beber: 0.2 },
        { forragear: 0.75, idle: 0.25 },
        { abrigo: 0.8, idle: 0.2 },
      ],
      duracao: { forragear: [3, 7], idle: [2, 6], beber: [4, 8], abrigo: [10, 26] },
    },
    pato: {
      folha: "anim-patos.png",
      quadros: 4,
      n: 6,
      plano: 1, // DEITADA (top-down sobre a lâmina)
      rate: 1.1,
      faixas: { mover: [0, 4], idle: [0, 4] },
      janela: 4, salto: 0,
      velocidade: 1.35,
      tabela: [
        { forragear: 0.7, idle: 0.3 },
        { forragear: 0.5, idle: 0.5 },
        { idle: 0.75, forragear: 0.25 }, // recolhe à margem sotavento
      ],
      duracao: { forragear: [5, 11], idle: [4, 9], abrigo: [6, 12], beber: [4, 8] },
    },
  },
  tick: 0.2,
  chegada: 0.75,
  raioVida: 172,
  corujaPavor: 18, // raio do susto da coruja (m) — casado com anim.js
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

PARAMS_ROTINA.corujaPavor2 = PARAMS_ROTINA.corujaPavor * PARAMS_ROTINA.corujaPavor;

// BASE DE CONTATO da arte (r12): pé visual da folha na âncora — fim da
// flutuação dos agentes (a regra antiga somava 0,52·s ao chão).
for (const def of Object.values(PARAMS_ROTINA.especies))
  def.base = BASE_FOLHA[def.folha] ?? 0.94;

const VS = `
attribute vec3 aOffset;
attribute float aScale;
attribute float aFase;
attribute float aRate;
attribute float aEstado;
uniform float uTime, uQuadros, uPlan;
uniform vec2 uFm, uFi, uFb;
varying vec2 vUv;
varying float vDist;
void main() {
  vec2 faixa = aEstado < 0.5 ? uFm : aEstado < 1.5 ? uFi : uFb;
  float len = max(faixa.y - faixa.x, 1.0);
  float t = mod(uTime * aRate * (len / 4.0) + aFase * len, len);
  float fr = faixa.x + floor(t);
  vUv = vec2((uv.x + fr) / uQuadros, uv.y);
  vec3 base = aOffset;
  vec2 q = position.xy * aScale;
  if (uPlan > 0.5) {
    // DEITADA (pato top-down nadando)
    vec3 mundo = base + vec3(q.x, 0.0, q.y);
    mv = viewMatrix * vec4(mundo, 1.0);
  } else {
    // CILÍNDRICA (de pé no mundo)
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
uniform float uDiaLuz;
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

// declaração única de `mv` usada pelos dois ramos do VS
const VS_FIXADA = VS.replace("vec3 base = aOffset;", "vec4 mv;\n  vec3 base = aOffset;");

export function criarRotina(scene, uniformsMar, fogU) {
  const P = PARAMS_ROTINA,
    rng = mulberry32(909082),
    tau = Math.PI * 2,
    LG = TREEFORT_GLB.lagoon,
    TK = TREEFORT_GLB.trunk;

  const inclinaOk = (x, z, raio) => {
    const gy = H(x, z);
    return (
      Math.abs(H(x + raio, z) - gy) < 0.8 &&
      Math.abs(H(x - raio, z) - gy) < 0.8 &&
      Math.abs(H(x, z + raio) - gy) < 0.8 &&
      Math.abs(H(x, z - raio) - gy) < 0.8
    );
  };
  const seco = (x, z) => H(x, z) > 0.5;
  const noPad = (rMin, rMax, teste) => {
    for (let t = 0; t < 30; t++) {
      const a = rng() * tau,
        r = rMin + Math.sqrt(rng()) * (rMax - rMin),
        x = FORT_PAD.x + Math.cos(a) * FORT_PAD.rx * r,
        z = FORT_PAD.z + Math.sin(a) * FORT_PAD.rz * r;
      if (teste(x, z)) return [x, z];
    }
    return null;
  };
  const livreTerra = (x, z) =>
    seco(x, z) &&
    Math.hypot((x - LG.x) / (LG.rx + 1.5), (z - LG.z) / (LG.rz + 1.5)) > 1.15 &&
    Math.hypot((x - POND.x) / (POND.rx + 1.5), (z - POND.z) / (POND.rz + 1.5)) > 1.15 &&
    inclinaOk(x, z, 1.1) &&
    !blocked(x, H(x, z) + 0.45, z, 0.3, 0.6);

  // Pontos de interesse (uma única vez no load): margens secas para beber,
  // abrigos sob a copa e pontos de água para os patos.
  const margens = [];
  for (const [cx, cz, rx, rz, dlMin, dlMax, minH] of [
    // lagoa: fora do disco d'água (rim 1.06), sobre o gramado do pad
    [LG.x, LG.z, LG.rx, LG.rz, 1.14, 1.24, LG.waterY - 1.5],
    // poça: na praia alta acima da lâmina do mar
    [POND.x, POND.z, POND.rx, POND.rz, 1.1, 1.28, 1.3],
  ])
    for (let k = 0; k < 30; k++) {
      const a = (k / 30) * tau,
        dl = dlMin + (dlMax - dlMin) * ((k * 7) % 10) / 9,
        x = cx + Math.cos(a) * rx * dl,
        z = cz + Math.sin(a) * rz * dl;
      if (H(x, z) > minH && !blocked(x, H(x, z) + 0.45, z, 0.3, 0.6))
        margens.push([x, z]);
    }
  const abrigos = [];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * tau + 0.2,
      r = 9.5 + (k % 3) * 2.3,
      x = TK.x + Math.cos(a) * r,
      z = TK.z + Math.sin(a) * r;
    if (livreTerra(x, z)) abrigos.push([x, z]);
  }
  const margemAbrigos = margens.concat(abrigos); // pré-computado: decisão não aloca
  const aguas = [];
  for (let k = 0; k < 22; k++) {
    const a = rng() * tau,
      r = 0.16 + Math.sqrt(rng()) * 0.56,
      x = LG.x + Math.cos(a) * LG.rx * r,
      z = LG.z + Math.sin(a) * LG.rz * r;
    aguas.push([x, z]);
  }

  // Coleta dos agentes em arrays planos (nada de objetos por frame).
  const defs = Object.entries(P.especies);
  const esp = [];
  let total = 0;
  for (const [nome, def] of defs) {
    const n = def.n;
    esp.push({
      nome,
      def,
      base: total,
      n,
      // SOA: x,z, y, alvoX, alvoZ, estado(0 mover/1 idle/2 abrigo), acao
      // (0 forragear/1 idle/2 abrigo/3 beber), timer, fase, rate, escala,
      // gy (chão do tick), vivo
      d: new Float32Array(n * 12),
    });
    total += n;
  }
  const idx = { forragear: 0, idle: 1, abrigo: 2, beber: 3 };
  const estadoVisual = { forragear: 0, idle: 1, abrigo: 2, beber: 1 };

  // Malhas: um InstancedBufferGeometry por espécie + sombras em 1 draw.
  const frame = new T.PlaneGeometry(1, 1);
  const malhas = [];
  for (const e of esp) {
    const def = e.def;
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
    tex.generateMipmaps = false;
    const geo = new T.InstancedBufferGeometry();
    geo.index = frame.index;
    geo.attributes.position = frame.attributes.position;
    geo.attributes.uv = frame.attributes.uv;
    const off = new Float32Array(e.n * 3),
      esc = new Float32Array(e.n),
      fas = new Float32Array(e.n),
      rat = new Float32Array(e.n),
      est = new Float32Array(e.n);
    for (let i = 0; i < e.n; i++) {
      // habitat de nascimento: pato na lâmina, coelho/sapo em terra firme
      let x, z;
      if (e.nome === "pato") {
        const p = aguas[(rng() * aguas.length) | 0];
        x = p[0];
        z = p[1];
      } else {
        const p = noPad(0.14, 0.62, livreTerra) ?? [FORT_PAD.x, FORT_PAD.z];
        x = p[0];
        z = p[1];
      }
      off[i * 3] = x;
      esc[i] = 1 + rng() * 0.4;
      off[i * 3 + 1] =
        e.nome === "pato"
          ? LG.waterY + 0.26
          : H(x, z) - (1 - def.base) * esc[i];
      off[i * 3 + 2] = z;
      fas[i] = rng();
      rat[i] = def.rate * (0.85 + rng() * 0.3);
      est[i] = 1;
    }
    const aOff = new T.InstancedBufferAttribute(off, 3);
    aOff.setUsage(T.DynamicDrawUsage);
    geo.setAttribute("aOffset", aOff);
    geo.setAttribute("aScale", new T.InstancedBufferAttribute(esc, 1));
    geo.setAttribute("aFase", new T.InstancedBufferAttribute(fas, 1));
    geo.setAttribute("aRate", new T.InstancedBufferAttribute(rat, 1));
    const aEst = new T.InstancedBufferAttribute(est, 1);
    aEst.setUsage(T.DynamicDrawUsage);
    geo.setAttribute("aEstado", aEst);
    geo.instanceCount = e.n;
    const mat = new T.ShaderMaterial({
      vertexShader: VS_FIXADA,
      fragmentShader: FS,
      transparent: false,
      depthWrite: true,
      uniforms: {
        uTime: uniformsMar.uTime,
        mist: uniformsMar.mist,
        map: { value: tex },
        uAlpha: { value: 1 },
        uDiaLuz: uniformsMar.uDiaLuz ?? { value: 1 },
        uQuadros: { value: def.quadros },
        uPlan: { value: def.plano },
        uFm: { value: new T.Vector2(...def.faixas.mover) },
        uFi: { value: new T.Vector2(...def.faixas.idle) },
        uFb: { value: new T.Vector2(...(def.faixas.abrigo ?? def.faixas.idle)) },
        uFogNear: fogU.uFogNear,
        uFogFar: fogU.uFogFar,
      },
    });
    const malha = new T.Mesh(geo, mat);
    malha.frustumCulled = false;
    malha.renderOrder = 2;
    malha.name = "rotina-" + e.nome;
    scene.add(malha);
    malhas.push({ e, malha, aOff, aEst, esc, fas, rat });
  }

  // Sombra-projeção de todos os agentes de terra num único InstancedMesh.
  const sombras = new T.InstancedMesh(
    (() => {
      const g = new T.CircleGeometry(0.5, 10);
      g.rotateX(-Math.PI / 2);
      return g;
    })(),
    new T.MeshBasicMaterial({ color: 0x1e2814, transparent: true, opacity: 0.24, depthWrite: false }),
    total,
  );
  sombras.instanceMatrix.setUsage(T.DynamicDrawUsage);
  sombras.frustumCulled = false;
  sombras.renderOrder = 1;
  sombras.name = "rotina-sombras";
  scene.add(sombras);
  const m4 = new T.Matrix4(),
    zero = new T.Matrix4().makeScale(0.01, 0.01, 0.01).setPosition(0, -999, 0);

  // Alvo por ação (decisão): habitat de cada espécie.
  function escolherAlvo(e, i, acao) {
    const d = e.d,
      o = i * 12;
    if (e.nome === "pato") {
      // sempre na lagoa; tempestade recolhe à margem sotavento (vento +x)
      let melhor = null,
        bx = -1;
      for (let k = 0; k < 6; k++) {
        const p = aguas[(rng() * aguas.length) | 0];
        const ponto = ECOS.intensidade > 0.85 ? [LG.x + Math.abs(p[0] - LG.x) + LG.rx * 0.18, p[1]] : p;
        const score = rng();
        if (score > bx) { bx = score; melhor = ponto; }
      }
      d[o + 3] = melhor[0];
      d[o + 4] = melhor[1];
      return;
    }
    if (acao === 2) {
      // abrigo: o ponto seco mais próximo (copa para o coelho; margem p/ sapo)
      let melhor = null,
        bd = 1e9;
      const pool = e.nome === "sapo" ? margemAbrigos : abrigos;
      for (let k = 0; k < pool.length; k++) {
        const dx = pool[k][0] - d[o],
          dz = pool[k][1] - d[o + 1],
          q = dx * dx + dz * dz;
        if (q < bd) { bd = q; melhor = pool[k]; }
      }
      d[o + 3] = melhor[0] + (rng() - 0.5) * 1.4;
      d[o + 4] = melhor[1] + (rng() - 0.5) * 1.4;
      return;
    }
    if (acao === 3) {
      const p = margens[(rng() * margens.length) | 0];
      d[o + 3] = p[0] + (rng() - 0.5) * 1.6;
      d[o + 4] = p[1] + (rng() - 0.5) * 1.6;
      return;
    }
    const p = noPad(0.12, 0.66, (x, z) => {
      const meioX = (d[o] + x) / 2,
        meioZ = (d[o + 1] + z) / 2;
      return !livreTerra(x, z) || !seco(meioX, meioZ) || !inclinaOk(x, z, 1.1);
    });
    if (p) {
      d[o + 3] = p[0];
      d[o + 4] = p[1];
    } else {
      d[o + 3] = d[o];
      d[o + 4] = d[o + 1];
    }
  }

  function decidir(e, i) {
    const d = e.d,
      o = i * 12,
      def = e.def,
      bucket = ECOS.intensidade < 0.5 ? 0 : ECOS.intensidade < 0.85 ? 1 : 2,
      tab = def.tabela[bucket];
    let r = rng(),
      acao = "idle";
    for (const k in tab) {
      r -= tab[k];
      if (r <= 0) { acao = k; break; }
    }
    d[o + 6] = idx[acao];
    d[o + 7] = estadoVisual[acao];
    d[o + 5] = def.duracao[acao]
      ? def.duracao[acao][0] + rng() * (def.duracao[acao][1] - def.duracao[acao][0])
      : 5;
    if (acao !== "idle") escolherAlvo(e, i, idx[acao]); // numérico!
    d[o + 11] = 1; // decisão precisa regravar atributos
  }

  // inicializa agentes: posição do atributo, fase/rate JS = cópia do shader
  for (const { e, aOff, fas, rat } of malhas)
    for (let i = 0; i < e.n; i++) {
      const o = i * 12;
      e.d[o] = aOff.getX(i);
      e.d[o + 1] = aOff.getZ(i);
      e.d[o + 2] = aOff.getY(i);
      e.d[o + 10] = H(e.d[o], e.d[o + 1]);
      decidir(e, i);
      e.d[o + 5] = 1 + rng() * 3;
      e.d[o + 8] = fas[i];
      e.d[o + 9] = rat[i];
    }

  let acum = 0;
  const update = (c, dt, time) => {
    acum += dt;
    const perto =
      Math.hypot(c.x - FORT_PAD.x, c.z - FORT_PAD.z) < P.raioVida;
    // IA em passo fixo (5 Hz)
    while (acum >= P.tick) {
      acum -= P.tick;
      for (const e of esp)
        for (let i = 0; i < e.n; i++) {
          const o = i * 12,
            d = e.d;
          d[o + 5] -= P.tick;
          // CAÇADOR: coruja mergulhando no raio de pavor => fuga imediata
          // para a copa (ação 2), mesmo com chuva — predar interrompe rotina.
          if (ECOS.predadorM > 0.5 && e.nome === "coelho") {
            const fx = d[o] - ECOS.predadorX,
              fz = d[o + 1] - ECOS.predadorZ;
            if (fx * fx + fz * fz < P.corujaPavor2 && d[o + 6] !== 2) {
              d[o + 6] = 2;
              d[o + 7] = 2;
              d[o + 5] = 6 + rng() * 4;
              escolherAlvo(e, i, 2);
              d[o + 11] = 1;
            }
          }
          if (d[o + 5] <= 0) decidir(e, i);
          // chegou ao alvo? encerra a ação cedo
          const dx = d[o + 3] - d[o],
            dz = d[o + 4] - d[o + 1];
          if (d[o + 6] === 0 && dx * dx + dz * dz < P.chegada * P.chegada) {
            d[o + 6] = 1;
            d[o + 7] = 1;
            d[o + 5] =
              e.def.duracao.idle[0] +
              rng() * (e.def.duracao.idle[1] - e.def.duracao.idle[0]);
            d[o + 11] = 1;
          }
          d[o + 10] = H(d[o], d[o + 1]); // chão do tick
        }
    }
    // Movimento por frame (interpolação suave; zero alocação)
    let si = 0;
    for (const { e, aOff, aEst, esc } of malhas) {
      const d = e.d,
        def = e.def;
      for (let i = 0; i < e.n; i++) {
        const o = i * 12;
        if (!perto) continue;
        // anda enquanto houver alvo (forragear/beber/abrigo); idle fica
        const dx = d[o + 3] - d[o],
          dz = d[o + 4] - d[o + 1],
          dist = Math.hypot(dx, dz);
        const anda = d[o + 6] !== 1 && dist > P.chegada * 0.6;
        // janela de impulso sincronizada com os quadros de passo do shader
        const len = Math.max(def.faixas.mover[1] - def.faixas.mover[0], 1);
        const t = (time * d[o + 9] * (len / 4) + d[o + 8] * len) % len;
        const impulso = anda && t < def.janela ? 1 : 0;
        const vel =
          def.velocidade *
          impulso *
          (d[o + 6] === 0 ? 1 : 0.8) *
          (e.nome === "pato" && ECOS.intensidade > 0.85 ? 0.55 : 1);
        if (vel > 0 && dist > 0.05) {
          const passo = Math.min(dist, vel * dt);
          d[o] += (dx / dist) * passo;
          d[o + 1] += (dz / dist) * passo;
          d[o + 11] = 1;
        }
        // quadro acompanha o gesto: viajando = passo; parado = idle/abrigo
        aEst.setX(i, anda ? 0 : d[o + 7]);
        // chão POR FRAME (não só no tick): em encostas íngremes (ombro da
        // poça/margem) o tick de 5 Hz deixava o agente meio enterrado entre
        // amostras — é o afundador visível que a auditoria caça.
        if (e.nome !== "pato") d[o + 10] = H(d[o], d[o + 1]);
        // y: chão fresco + salto do passo (coelho/sapo) ou lâmina + bob (pato)
        if (e.nome === "pato") {
          d[o + 2] =
            TREEFORT_GLB.lagoon.waterY +
            ECOS.nivelM +
            0.26 +
            Math.sin(time * 1.6 + d[o + 8] * 9) * 0.05;
        } else {
          d[o + 2] =
            d[o + 10] -
            (1 - def.base) * esc[i] +
            (impulso ? Math.sin((Math.PI * t) / def.janela) * def.salto : 0) +
            Math.sin(time * 2 + d[o + 8] * 7) * 0.02;
        }
        aOff.setXYZ(i, d[o], d[o + 2], d[o + 1]);
        // sombra (uma matriz por tick de mudança; patos ficam sem)
        if (si < total) {
          if (e.nome === "pato") {
            sombras.setMatrixAt(si, zero);
          } else {
            const s = esc[i];
            m4.makeScale(0.62 * s * 2, 1, 0.62 * s * 1.5);
            m4.setPosition(d[o], d[o + 10] + 0.07, d[o + 1]);
            sombras.setMatrixAt(si, m4);
          }
          si++;
        }
      }
      aOff.needsUpdate = true;
      aEst.needsUpdate = true;
    }
    sombras.instanceMatrix.needsUpdate = true;
    sombras.visible = perto;
    for (const { malha } of malhas) malha.visible = perto;
  };

  return {
    update,
    // AUDITORIA: amostra real dos agentes (posição/ação) para os testes
    amostra() {
      const list = [];
      for (const e of esp)
        for (let i = 0; i < e.n; i++) {
          const o = i * 12;
          list.push({
            nome: e.nome,
            x: e.d[o],
            y: e.d[o + 2],
            z: e.d[o + 1],
            acao: e.d[o + 6],
          });
        }
      return list;
    },
    dispose() {
      for (const { malha } of malhas) {
        scene.remove(malha);
        malha.geometry.dispose();
        malha.material.dispose();
        malha.material.uniforms.map.value.dispose?.();
      }
      scene.remove(sombras);
      sombras.geometry.dispose();
      sombras.material.dispose();
    },
    // QA em node: acesso direto aos agentes
    qa: {
      esp,
      margens: margens.length,
      abrigos: abrigos.length,
      aguas: aguas.length,
    },
  };
}
