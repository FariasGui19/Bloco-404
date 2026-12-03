// Camada de AMBIENTE VIVO das Terras Gramadas — partículas da natureza
// (folhas caindo sob a copa, pólen iluminado na clareira, fumaça contínua na
// chaminé REAL), flutuação das vitórias-régias e respiração sutil de luz.
//
// Tudo em THREE.Points com movimento calculado NO SHADER (uTime + semente por
// partícula): as posições no buffer são estáticas, NADA é atualizado por
// frame na CPU (a GPU percorre o ciclo sozinha). Um draw call por sistema,
// visibilidade por proximidade do fort (mesmo raio da fauna) e dispose
// completo. Texturas procedurais (DataTexture gerada no load — sem canvas).
//
// ===== PARÂMETROS DE INTENSIDADE (ajuste aqui) =====
export const PARAMS = {
  folhas: { n: 90, queda: 0.72, tam: 1.3 }, // queda: m/s; tam: tamanho (m×300/dist)
  polen: { n: 150, tam: 0.6, subida: 0.16, opacidade: 0.8, alcance: 8 },
  fumaca: { n: 46, subida: 0.075, altura: 13, tam: 7, opacidade: 0.34, vento: 0.9 },
  lirios: { flutuacao: 0.06, freq: 1.45 }, // bob das vitórias-régias (m, Hz)
  luz: { amplitude: 0.035, periodo: 13 }, // respiração de luz (fração, s)
};
import * as T from "../../../vendor/three.module.js";
import { TREEFORT_GLB } from "./treefort-glb-data.js";
import { FORT_PAD, terrainHeight as H } from "./geography.js";
import { RAIO_VIDA } from "./anim.js";

// Textura radial procedural (pólen/fumaça): alfa com falloff quadrático.
function texturaRadial(n, cor, lei) {
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = (x + 0.5) / n - 0.5,
        dy = (y + 0.5) / n - 0.5,
        r = Math.hypot(dx, dy) * 2;
      const i = (y * n + x) * 4;
      d[i] = cor[0];
      d[i + 1] = cor[1];
      d[i + 2] = cor[2];
      d[i + 3] = Math.round(255 * Math.min(1, Math.max(0, 1 - r) * lei));
    }
  const t = new T.DataTexture(d, n, n);
  t.colorSpace = T.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// Folhas caindo sob a copa: quadros do ATLAS anim-folhas.png (4 quadros)
// amostrados com ROTAÇÃO por partícula (tumbling). Posição: descida em
// espiral lenta com deriva de vento, ciclo fechado por mod(uTime).
const VS_FOLHAS = `
uniform float uTime;
uniform vec3 uC; // x, z, yTopo da copa
uniform float uQueda, uSpan, uTam;
attribute float aSeed;
varying float vQuad, vAng, vDist;
void main() {
  float cyc = mod(uTime * uQueda + aSeed * uSpan, uSpan);
  float rr = mix(4.0, 18.0, fract(aSeed * 7.31)) +
    sin(uTime * 0.22 + aSeed * 31.0) * 2.4;
  float ang = aSeed * 6.2832 + uTime * 0.11;
  vec3 p = vec3(uC.x + cos(ang) * rr, uC.y - cyc, uC.z + sin(ang) * rr);
  vQuad = floor(mod(uTime * (0.8 + fract(aSeed * 5.7)) + aSeed * 9.0, 4.0));
  vAng = uTime * (0.7 + fract(aSeed * 3.3)) + aSeed * 40.0;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vDist = -mv.z;
  gl_PointSize = clamp(uTam * 300.0 / max(vDist, 1.0), 3.0, 48.0);
  gl_Position = projectionMatrix * mv;
}`;

const FS_FOLHAS = `
uniform sampler2D map;
uniform float uDiaLuz;
uniform vec3 mist;
uniform float uFogNear, uFogFar;
varying float vQuad, vAng, vDist;
void main() {
  float ca = cos(vAng), sa = sin(vAng);
  vec2 pc = mat2(ca, -sa, sa, ca) * (gl_PointCoord - 0.5);
  vec2 uv = vec2(vQuad * 0.25 + (pc.x + 0.5) * 0.25, 0.5 - pc.y);
  vec4 c = texture2D(map, uv);
  if (c.a < 0.5) discard;
  c = mix(c, vec4(mist, 1.0), smoothstep(uFogNear, uFogFar, vDist) * 0.89);
  gl_FragColor = vec4(c.rgb * uDiaLuz, 1.0);
#include <colorspace_fragment>
}`;

// Pólen/poeira iluminada: base estática (position) + subida e vagar no
// shader; cintilação no alfa.
const VS_POLEN = `
uniform float uTime, uSubida, uAlcance;
attribute float aSeed;
varying float vBrilho, vDist;
void main() {
  vec3 p = position;
  p.y += mod(uTime * uSubida + aSeed * uAlcance, uAlcance);
  p.x += sin(uTime * 0.37 + aSeed * 41.0) * 0.9;
  p.z += cos(uTime * 0.31 + aSeed * 57.0) * 0.9;
  vBrilho = 0.55 + 0.45 * sin(uTime * 1.3 + aSeed * 40.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vDist = -mv.z;
  gl_PointSize = clamp(1.7 * 300.0 / max(vDist, 1.0), 1.5, 9.0);
  gl_Position = projectionMatrix * mv;
}`;

const FS_POLEN = `
uniform sampler2D map;
uniform float uOp;
uniform float uDiaLuz;
uniform vec3 mist;
uniform float uFogNear, uFogFar;
varying float vBrilho, vDist;
void main() {
  vec4 c = texture2D(map, gl_PointCoord);
  c = mix(c, vec4(mist, 1.0), smoothstep(uFogNear, uFogFar, vDist) * 0.89);
  gl_FragColor = vec4(c.rgb * uDiaLuz, c.a * uOp * vBrilho);
#include <colorspace_fragment>
}`;

// Fumaça contínua: idade por mod(uTime) — o puff nasce no bocal, sobe,
// cresce, esvanece (alfa = sin(idade·π)) e deriva com o vento.
const VS_FUMACA = `
uniform float uTime, uVel, uAltura, uTam, uVento;
uniform vec3 uBocal;
attribute float aSeed;
varying float vIdade, vDist;
void main() {
  float idade = mod(uTime * uVel + aSeed, 1.0);
  vIdade = idade;
  vec3 p = uBocal + vec3(
    idade * idade * uVento + sin(idade * 9.0 + aSeed * 20.0) * 0.35 * idade,
    idade * uAltura,
    cos(idade * 7.0 + aSeed * 29.0) * 0.3 * idade
  );
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vDist = -mv.z;
  gl_PointSize = clamp((uTam * (0.28 + idade)) * 300.0 / max(vDist, 1.0), 2.0, 110.0);
  gl_Position = projectionMatrix * mv;
}`;

const FS_FUMACA = `
uniform sampler2D map;
uniform float uOp;
uniform float uDiaLuz;
uniform vec3 mist;
uniform float uFogNear, uFogFar;
varying float vIdade, vDist;
void main() {
  vec4 c = texture2D(map, gl_PointCoord);
  c = mix(c, vec4(mist, 1.0), smoothstep(uFogNear, uFogFar, vDist) * 0.89);
  gl_FragColor = vec4(c.rgb * uDiaLuz, c.a * uOp * sin(vIdade * 3.1416));
#include <colorspace_fragment>
}`;

// Luz do mundo compartilhada (scene.js escreve .value por frame):
// folhas/pólen/fumaça escurecem com a noite como o resto do mundo.
export const U_DIA_LUZ = { value: 1 };

function materialPontos(vs, fs, uniforms, tex, fogU) {
  return new T.ShaderMaterial({
    vertexShader: vs,
    fragmentShader: fs,
    transparent: true,
    depthWrite: false,
    uniforms: {
      map: { value: tex },
      uFogNear: fogU.uFogNear,
      uFogFar: fogU.uFogFar,
      ...uniforms,
      uDiaLuz: U_DIA_LUZ,
    },
  });
}

// ===== HORizontes distantes (ajuste aqui) =====
// Silhuetas simples de marcos ALÉM do mar (550–660 m do fort): só material
// Lambert (fog de graça do three) e cones/cilindros — sem malhas de regiões
// distantes, sem colisão, sem update. Do chão a névoa encobre; do mirante
// (névoa recua) aparecem como promessa de jornada.
export const PARAMS_HORIZONTE = [
  // com o mundo ampliado, as promessas ficam ATRÁS dos reinos reais
  // (Doce 287 m, Gelo 562 m, Templo 954 m, Vapor 1080 m)
  { nome: "castelo-gelo", d: 900, ang: 2.2, alt: 92, cor: 0xe8f2f8 },
  { nome: "castelo-doce", d: 940, ang: 0.6, alt: 80, cor: 0xf2b7c6 },
  { nome: "vulcao-fogo", d: 880, ang: -0.9, alt: 86, cor: 0x8a4a3a },
  { nome: "balcao-norte", d: 920, ang: -2.6, alt: 104, cor: 0xb9c2c8 },
];

function criarHorizontes(scene, TK) {
  const grupo = new T.Group();
  grupo.name = "horizontes";
  for (const h of PARAMS_HORIZONTE) {
    const mat = new T.MeshLambertMaterial({ color: h.cor });
    const g = new T.Group();
    // corpo: cone alto; coroa secundária menor (silhueta composta)
    const c1 = new T.Mesh(new T.ConeGeometry(22, h.alt, 7), mat);
    c1.position.y = h.alt / 2 - 4;
    const c2 = new T.Mesh(new T.ConeGeometry(12, h.alt * 0.6, 7), mat);
    c2.position.set(16, h.alt * 0.42, -8);
    g.add(c1, c2);
    g.position.set(
      TK.x + Math.cos(h.ang) * h.d,
      0,
      TK.z + Math.sin(h.ang) * h.d,
    );
    g.rotation.y = -h.ang;
    grupo.add(g);
  }
  scene.add(grupo);
  return grupo;
}

export function criarAmbiente(scene, uniformsMar, refs = {}) {
  const P = PARAMS,
    TK = TREEFORT_GLB.trunk,
    rngBase = 404047;
  // Fog dinâmico compartilhado (near/far escritos por scene.js por altura).
  const fogU = refs.fogU ?? {
    uFogNear: { value: 140 },
    uFogFar: { value: 500 },
  };
  // Silhuetas no horizonte: 4 grupos × 2 cones = 8 draws baratos, fog cobre.
  const horizontes = criarHorizontes(scene, TK);
  const sistemas = [];
  const rng = (function (a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })(rngBase);

  // --- folhas caindo (textura = atlas anim-folhas.png) ---
  {
    const n = P.folhas.n,
      seeds = new Float32Array(n);
    for (let i = 0; i < n; i++) seeds[i] = rng();
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute("aSeed", new T.BufferAttribute(seeds, 1));
    const tex = new T.TextureLoader().load(
      new URL(
        "../../../../assets/sprites/terra-de-ooo/anim/anim-folhas.png",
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
    const mat = materialPontos(VS_FOLHAS, FS_FOLHAS, {
      uTime: uniformsMar.uTime,
      mist: uniformsMar.mist,
      uC: { value: new T.Vector3(TK.x, 24, TK.z) },
      uQueda: { value: P.folhas.queda },
      uSpan: { value: 15 },
      uTam: { value: P.folhas.tam },
    }, tex, fogU);
    const pts = new T.Points(geo, mat);
    pts.frustumCulled = false;
    pts.visible = false;
    pts.renderOrder = 3;
    pts.name = "pts-folhas";
    scene.add(pts);
    sistemas.push({ pts, geo, mat, tex });
  }

  // --- pólen iluminado na clareira ---
  {
    const n = P.polen.n,
      pos = new Float32Array(n * 3),
      seeds = new Float32Array(n),
      tex = texturaRadial(16, [255, 238, 170], 1);
    for (let i = 0; i < n; i++) {
      for (let tent = 0; tent < 30; tent++) {
        const a = rng() * Math.PI * 2,
          r = Math.sqrt(rng()) * 0.78;
        const x = FORT_PAD.x + Math.cos(a) * FORT_PAD.rx * r,
          z = FORT_PAD.z + Math.sin(a) * FORT_PAD.rz * r;
        if (Math.hypot(x - TK.x, z - TK.z) < 10) continue;
        pos.set([x, H(x, z) + 0.5 + rng() * 2.5, z], i * 3);
        break;
      }
      seeds[i] = rng();
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    geo.setAttribute("aSeed", new T.BufferAttribute(seeds, 1));
    const mat = materialPontos(VS_POLEN, FS_POLEN, {
      uTime: uniformsMar.uTime,
      mist: uniformsMar.mist,
      uSubida: { value: P.polen.subida },
      uAlcance: { value: P.polen.alcance },
      uOp: { value: P.polen.opacidade },
    }, tex, fogU);
    const pts = new T.Points(geo, mat);
    pts.frustumCulled = false;
    pts.visible = false;
    pts.renderOrder = 3;
    pts.name = "pts-polen";
    scene.add(pts);
    sistemas.push({ pts, geo, mat, tex });
  }

  // --- fumaça suave: APENAS a chaminé real (bocal −36.0, 45.0, −9.8) ---
  {
    const n = P.fumaca.n,
      seeds = new Float32Array(n),
      tex = texturaRadial(32, [226, 230, 232], 0.9);
    for (let i = 0; i < n; i++) seeds[i] = rng();
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute("aSeed", new T.BufferAttribute(seeds, 1));
    const mat = materialPontos(VS_FUMACA, FS_FUMACA, {
      uTime: uniformsMar.uTime,
      mist: uniformsMar.mist,
      uBocal: { value: new T.Vector3(-36.0, 45.4, -9.8) },
      uVel: { value: P.fumaca.subida },
      uAltura: { value: P.fumaca.altura },
      uTam: { value: P.fumaca.tam },
      uVento: { value: P.fumaca.vento },
      uOp: { value: P.fumaca.opacidade },
    }, tex, fogU);
    const pts = new T.Points(geo, mat);
    pts.frustumCulled = false;
    pts.visible = false;
    pts.renderOrder = 4;
    pts.name = "pts-fumaca";
    scene.add(pts);
    sistemas.push({ pts, geo, mat, tex });
  }

  // respiração de luz: base guardada, intensidade modulada ±amplitude
  const luz = {
      hemi: refs.hemi,
      sun: refs.sun,
      baseH: refs.hemi ? refs.hemi.intensity : 1,
      baseS: refs.sun ? refs.sun.intensity : 1,
    },
    lirios = refs.lirios ?? null;

  return {
    update(c, time, reduced) {
      const perto = Math.hypot(c.x - TK.x, c.z - TK.z) < RAIO_VIDA;
      for (const s of sistemas) s.pts.visible = perto;
      if (perto && !reduced) {
        const f =
          1 +
          P.luz.amplitude *
            Math.sin((time / P.luz.periodo) * Math.PI * 2);
        if (luz.hemi) luz.hemi.intensity = luz.baseH * f;
        if (luz.sun) luz.sun.intensity = luz.baseS * f;
        if (lirios) {
          lirios.position.y =
            Math.sin(time * P.lirios.freq) * P.lirios.flutuacao;
          lirios.rotation.z = Math.sin(time * P.lirios.freq * 0.8) * 0.012;
        }
      } else {
        if (luz.hemi) luz.hemi.intensity = luz.baseH;
        if (luz.sun) luz.sun.intensity = luz.baseS;
        if (lirios) lirios.position.y = 0;
      }
    },
    dispose() {
      for (const s of sistemas) {
        scene.remove(s.pts);
        s.geo.dispose();
        s.mat.dispose();
        s.tex.dispose();
      }
      scene.remove(horizontes);
      horizontes.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    },
  };
}
