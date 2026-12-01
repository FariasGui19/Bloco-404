// Fauna e vida animada das Terras Gramadas (10 folhas de sprite, 4 quadros):
// grama e flores ao vento, pássaros pousados e em voo, borboletas, coelhos,
// caracóis, peixes saltando na lagoa, folhas caindo sob a copa e vagalumes.
//
// Tudo em billboards INSTANCIADOS: um draw call por folha; o quadro exibido
// é calculado NO SHADER (uTime + fase por instância) — zero custo de CPU por
// frame, zero alocação no loop, e dispose completo ao sair da dimensão.
import * as T from "../../../vendor/three.module.js";
import { TREEFORT_GLB } from "./treefort-glb-data.js";
import { FORT_PAD, terrainHeight as H } from "./geography.js";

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

const VS = `
attribute vec3 aOffset;
attribute float aScale;
attribute float aPhase;
attribute float aRate;
uniform float uTime;
varying vec2 vUv;
varying float vDist;
void main() {
  float frame = floor(mod(uTime * aRate + aPhase * 4.0, 4.0));
  vUv = vec2((uv.x + frame) * 0.25, uv.y);
  vec4 mv = modelViewMatrix * vec4(aOffset, 1.0);
  mv.xy += position.xy * aScale;
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FS = `
uniform sampler2D map;
uniform float uAlpha;
uniform vec3 mist;
varying vec2 vUv;
varying float vDist;
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a < 0.5) discard;
  c = mix(c, vec4(mist, 1.0), smoothstep(140.0, 500.0, vDist) * 0.89);
  gl_FragColor = vec4(c.rgb, c.a * uAlpha);
#include <colorspace_fragment>
}`;

const frame = new T.PlaneGeometry(1, 1);

// Um bando por folha: N instâncias posicionadas por place(i, rng), animação
// só no shader. Falha de textura ⇒ folha omitida sem derrubar a dimensão.
function bando(def, uniformsMar, rng) {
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
    rates = new Float32Array(def.n);
  for (let i = 0; i < def.n; i++) {
    const [x, y, z, s] = def.place(i, rng);
    offsets.set([x, y, z], i * 3);
    scales[i] = s;
    phases[i] = rng();
    rates[i] = def.rate * (0.85 + rng() * 0.3);
  }
  geo.setAttribute("aOffset", new T.InstancedBufferAttribute(offsets, 3));
  geo.setAttribute("aScale", new T.InstancedBufferAttribute(scales, 1));
  geo.setAttribute("aPhase", new T.InstancedBufferAttribute(phases, 1));
  geo.setAttribute("aRate", new T.InstancedBufferAttribute(rates, 1));
  geo.instanceCount = def.n;
  const suave = (def.alpha ?? 1) < 1;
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
    },
  });
  const malha = new T.Mesh(geo, mat);
  malha.frustumCulled = false; // instâncias espalhadas pelo platô
  malha.visible = false; // o update liga por proximidade do fort
  malha.renderOrder = 2; // sobre o gramado, sob os billboards de vida
  malha.name = "anim-" + def.folha;
  return { malha, tex, def };
}

export function criarFauna(scene, uniformsMar) {
  const LG = TREEFORT_GLB.lagoon,
    TK = TREEFORT_GLB.trunk,
    rng = mulberry32(404043),
    tau = Math.PI * 2;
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
  const defFolhas = [
    {
      folha: "anim-grama.png",
      n: 150,
      rate: 5.5,
      place() {
        const p = noPlato(0.12, 0.92, tronco);
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 0.75, p[1], 1.5 + rng() * 0.9];
      },
    },
    {
      folha: "anim-flores.png",
      n: 60,
      rate: 3.4,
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
      place() {
        // anel aéreo em volta do fort, entre a copa e o teto de pouso
        const a = rng() * tau,
          r = 22 + rng() * 20;
        return [
          -22 + Math.cos(a) * r,
          11 + rng() * 7,
          -1 + Math.sin(a) * r * 0.92,
          1.3 + rng() * 0.5,
        ];
      },
    },
    {
      folha: "anim-borboletas.png",
      n: 24,
      rate: 7.5,
      place() {
        const p = noPlato(0.15, 0.9, (x, z) => tronco(x, z) || naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 1 + rng() * 1.6, p[1], 0.9 + rng() * 0.5];
      },
    },
    {
      folha: "anim-coelhos.png",
      n: 10,
      rate: 2.2,
      place() {
        const p = noPlato(0.3, 0.8, (x, z) => tronco(x, z) || naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 0.85, p[1], 1 + rng() * 0.5];
      },
    },
    {
      folha: "anim-caracois.png",
      n: 10,
      rate: 1.1,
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
      folha: "anim-folhas.png",
      n: 22,
      rate: 2.8,
      place() {
        // caindo sob a copa, em volta do tronco
        const a = rng() * tau,
          r = 6 + rng() * 13;
        return [TK.x + Math.cos(a) * r, 9 + rng() * 13, TK.z + Math.sin(a) * r * 0.95, 0.8 + rng() * 0.5];
      },
    },
    {
      folha: "anim-vagalumes.png",
      n: 28,
      rate: 3.8,
      place() {
        const p = noPlato(0.12, 0.75, (x, z) => naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 0.8 + rng() * 4.5, p[1], 1.1 + rng() * 0.6];
      },
    },
    // ---- lote 2: detalhes e vida da casa e das Gramadas ----
    {
      folha: "anim-grama2.png",
      n: 90,
      rate: 4.2,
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
      folha: "anim-fumaca.png",
      n: 4,
      rate: 1.1,
      alpha: 0.7,
      place(i) {
        // chaminé REAL no chão: a chaminé da máquina/caldeira (SE)
        const f = TREEFORT_GLB.machineBody;
        return [f.x + 2.3, f.top + 2.6 + i * 1.15, f.z + 4.7, 1.5 + i * 0.28];
      },
    },
    {
      folha: "anim-splash.png",
      n: 9,
      rate: 4.5,
      alpha: 0.85,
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
      rate: 0.55,
      alpha: 0.4,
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
      place() {
        const p = noPlato(0.15, 0.85, (x, z) => naRampa(x, z));
        if (!p) return [0, -999, 0, 0.1];
        return [p[0], chao(p[0], p[1]) + 0.24, p[1], 0.5 + rng() * 0.25];
      },
    },
  ];
  const bandos = defFolhas
    .map((d) => bando(d, uniformsMar, rng))
    .filter(Boolean);
  for (const b of bandos) scene.add(b.malha);
  return {
    // Fauna é das Terras Gramadas: só submete os 10 draws com o operador
    // perto do fort (câmera de longe no mapa não paga o bando). Sem
    // alocação: um loop de flags de visibilidade.
    update(c) {
      const perto = Math.hypot(c.x - TK.x, c.z - TK.z) < 95;
      for (const b of bandos) b.malha.visible = perto;
    },
    dispose() {
      for (const b of bandos) {
        scene.remove(b.malha);
        b.malha.geometry.dispose();
        b.malha.material.dispose();
        b.tex.dispose();
      }
    },
  };
}
