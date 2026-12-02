// BOLT — o companheiro do operador (Prioridade 5). PIXEL ART igual ao
// operador (não mesh 3D): folha `bolt-filhote.png` (8 quadros 64×64
// gerados da identidade do sprite 2D — border collie blue merle FILHOTE,
// coleira teal). Quadros: [0..3] trote · [4,5] sentado · [6] dormindo ·
// [7] latindo. Mesmo pipeline dos billboards da fauna (cilíndrico, pé
// ancorado pela base de contato, uDiaLuz compartilhado, fog do mundo).
//
// Cérebro sistêmico: dorme enrolado perto da chegada; o operador a <8 m
// acorda (estica, abana); SEGUE (passo/sprint); SENTA perto; TREME na
// tempestade; na ANOMALIA encara o quadro de glitch e LATe (áudio).
// Zero alocação por frame, IA em tick 5 Hz, PRNG não usado (comportamento
// determinístico), chão re-amostrado por frame (auditoria anti-flutuante).
import * as T from "../../../vendor/three.module.js";
import { terrainHeight as H } from "./geography.js";
import { ECOS } from "./ecossistema.js";
import { PARAMS_ANOMALIA } from "./anomalia.js";

export const PARAMS_COMPANHEIRO = {
  spawn: [-46.5, -9.5], // enrolado na clareira, ~10 m da chegada
  distAcorda: 8, // alguns passos do operador despertam o vínculo
  distSenta: 3.0, // perto: senta e espera
  distCorre: 10, // operador longe: pega no galope
  velAndar: 5.4, // acompanha o passo
  velCorrer: 8.6, // sprint de alcançar
  escala: 1.3, // filhote (o operador ~1,8 m; Bolt ~0,75 m na arte)
  rate: 2.8, // velocidade do trote no sheet
  base: 0.984, // base de contato medida do sheet (pé da arte)
  tick: 0.2,
};

const VS = `
attribute vec3 aOffset;
attribute float aScale;
attribute float aFase;
attribute float aRate;
attribute float aEstado; // 0 trote · 1 sentado · 2 dormindo · 3 latindo
uniform float uTime, uQuadros;
uniform vec2 uFm, uFi, uFb, uFl;
uniform float uVira; // +1 olha +x · -1 espelhado
varying vec2 vUv;
varying float vDist;
void main() {
  vec2 faixa = aEstado < 0.5 ? uFm : aEstado < 1.5 ? uFi : aEstado < 2.5 ? uFb : uFl;
  float len = max(faixa.y - faixa.x, 1.0);
  float t = mod(uTime * aRate * (len / 4.0) + aFase * len, len);
  float fr = faixa.x + floor(t);
  vUv = vec2((uv.x + fr) / uQuadros, uv.y);
  vec3 base = aOffset;
  vec2 q = position.xy * aScale;
  // billboard cilíndrico (de pé no mundo) com espelhamento horizontal
  vec3 dir = cameraPosition - base;
  vec3 right = normalize(vec3(dir.z, 0.0, -dir.x) + vec3(1e-5, 0.0, 0.0));
  vec3 mundo = base + right * (q.x * uVira) + vec3(0.0, 1.0, 0.0) * (q.y + 0.5 * aScale);
  vec4 mv = viewMatrix * vec4(mundo, 1.0);
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FS = `
uniform sampler2D map;
uniform float uDiaLuz;
uniform vec3 mist;
uniform float uFogNear, uFogFar;
varying vec2 vUv;
varying float vDist;
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a < 0.5) discard;
  c = mix(c, vec4(mist, 1.0), smoothstep(uFogNear, uFogFar, vDist) * 0.89);
  gl_FragColor = vec4(c.rgb * uDiaLuz, c.a);
#include <colorspace_fragment>
}`;

let pedeLatido = false;
let anomaliaForca = 0; // escrito pelo scene.js (referência, não alocação)
export function avisarAnomalia(forca) {
  anomaliaForca = forca > 0.4 ? 1 : 0;
}

export function criarCompanheiro(scene, uniformsMar, fogU) {
  const P = PARAMS_COMPANHEIRO;
  // folha 512×64, 8 quadros — mesma pipeline dos billboards da fauna
  const tex = new T.TextureLoader().load(
    new URL(
      "../../../../assets/sprites/terra-de-ooo/anim/bolt-filhote.png",
      import.meta.url,
    ).href,
    undefined,
    undefined,
    () => {}, // falha: Bolt fica sem textura mas não derruba a dimensão
  );
  tex.colorSpace = T.SRGBColorSpace;
  tex.magFilter = T.NearestFilter;
  tex.minFilter = T.NearestFilter;
  tex.generateMipmaps = false;

  const geo = new T.InstancedBufferGeometry();
  geo.index = faixa.index;
  geo.attributes.position = faixa.attributes.position;
  geo.attributes.uv = faixa.attributes.uv;
  geo.instanceCount = 1;
  const off = new Float32Array([P.spawn[0], 0, P.spawn[1]]),
    esc = new Float32Array([P.escala]),
    fas = new Float32Array([0]),
    rat = new Float32Array([P.rate]),
    est = new Float32Array([2]); // dormindo
  const aOff = new T.InstancedBufferAttribute(off, 3);
  aOff.setUsage(T.DynamicDrawUsage);
  geo.setAttribute("aOffset", aOff);
  geo.setAttribute("aScale", new T.InstancedBufferAttribute(esc, 1));
  geo.setAttribute("aFase", new T.InstancedBufferAttribute(fas, 1));
  geo.setAttribute("aRate", new T.InstancedBufferAttribute(rat, 1));
  const aEst = new T.InstancedBufferAttribute(est, 1);
  aEst.setUsage(T.DynamicDrawUsage);
  geo.setAttribute("aEstado", aEst);
  const mat = new T.ShaderMaterial({
    vertexShader: VS,
    fragmentShader: FS,
    transparent: false,
    depthWrite: true,
    uniforms: {
      uTime: uniformsMar.uTime,
      mist: uniformsMar.mist,
      map: { value: tex },
      uQuadros: { value: 8 },
      uFm: { value: new T.Vector2(0, 4) }, // trote
      uFi: { value: new T.Vector2(4, 6) }, // sentado
      uFb: { value: new T.Vector2(6, 7) }, // dormindo
      uFl: { value: new T.Vector2(7, 8) }, // latindo
      uVira: { value: 1 },
      uDiaLuz: uniformsMar.uDiaLuz ?? { value: 1 },
      uFogNear: fogU.uFogNear,
      uFogFar: fogU.uFogFar,
    },
  });
  const malha = new T.Mesh(geo, mat);
  malha.frustumCulled = false;
  malha.renderOrder = 2;
  malha.name = "bolt";
  scene.add(malha);
  // sombra-projeção (mesmo estilo da fauna)
  const sombra = new T.Mesh(
    (() => {
      const g = new T.CircleGeometry(0.34, 10);
      g.rotateX(-Math.PI / 2);
      return g;
    })(),
    new T.MeshBasicMaterial({
      color: 0x1e2814,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  );
  sombra.name = "bolt-sombra";
  scene.add(sombra);

  // ESTADO: 0 dorme · 1 segue · 2 senta (SOA mínimo)
  const st = {
    acao: 0,
    x: P.spawn[0],
    z: P.spawn[1],
    rumoX: 1,
    rumoZ: 0,
    vel: 0,
    tremor: 0,
    latido: 0,
    latindo: 0, // janela de 0,4 s mostrando o quadro de latido
  };
  let playerX = P.spawn[0] + 100,
    playerZ = P.spawn[1],
    acum = 0;
  function decide() {
    const dx = playerX - st.x,
      dz = playerZ - st.z,
      d = Math.hypot(dx, dz);
    if (st.acao === 0 && d < P.distAcorda) st.acao = 1;
    else if (st.acao !== 0) st.acao = d < P.distSenta ? 2 : 1;
  }

  return {
    update(c, dt, time, _sobAbrigo) {
      playerX = c.x;
      playerZ = c.z;
      acum += dt;
      while (acum >= P.tick) {
        acum -= P.tick;
        decide();
        st.latido = Math.max(0, st.latido - P.tick);
        if (st.latindo > 0) st.latindo -= P.tick;
      }
      const dx = playerX - st.x,
        dz = playerZ - st.z,
        d = Math.hypot(dx, dz) || 1e-6;
      // latido na anomalia (sistema, não script): para, encara e late
      if (anomaliaForca && st.acao !== 0) {
        if (st.latido <= 0) {
          st.latido = 2.4;
          st.latindo = 0.4;
          pedeLatido = true;
        }
        const fx = PARAMS_ANOMALIA.pos[0] - st.x,
          fz = PARAMS_ANOMALIA.pos[2] - st.z,
          fd = Math.hypot(fx, fz) || 1e-6;
        st.rumoX = fx / fd;
        st.rumoZ = fz / fd;
      }
      // velocidade-alvo por estado (sprint se ficou para trás)
      let alvo = 0;
      if (st.acao === 1 && st.latindo <= 0)
        alvo = d > P.distCorre ? P.velCorrer : P.velAndar;
      if (st.acao === 1 && d < P.distSenta * 1.6) alvo *= 0.4; // chegada suave
      st.vel += (alvo - st.vel) * Math.min(1, dt * 6);
      if (st.vel > 0.3 && d > 1.2) {
        const passo = Math.min(d - 0.8, st.vel * dt);
        st.x += (dx / d) * passo;
        st.z += (dz / d) * passo;
        st.rumoX = dx / d;
        st.rumoZ = dz / d;
      }
      // tremor na tempestade (não abandona o operador)
      const tremendo = ECOS.chuvaReg > 0.85 && st.acao !== 1;
      st.tremor += ((tremendo ? 1 : 0) - st.tremor) * Math.min(1, dt * 3);
      // ESTADO VISUAL → faixa do sheet (buffer dinâmico SOBE por frame —
      // sem isto o estado congelava no quadro inicial e ele "ficava deitado")
      let vis;
      if (st.acao === 0) vis = 2; // dormindo
      else if (st.latindo > 0) vis = 3; // latindo
      else if (st.vel > 0.4) vis = 0; // trote
      else vis = 1; // sentado/tremendo
      aEst.setX(0, vis);
      aEst.needsUpdate = true;
      // espelhamento COM HISTERESE: flip só além de ±0,25 — sem ela, o
      // rumo oscilando em torno da câmera espelhava todo frame (piscar)
      const dirX = c.x - st.x,
        dirZ = c.z - st.z,
        dotTela = st.rumoX * dirZ - st.rumoZ * dirX,
        vira = mat.uniforms.uVira;
      if (dotTela > 0.25) vira.value = -1;
      else if (dotTela < -0.25) vira.value = 1;
      // posição: pé da arte NO CHÃO EXATO (os quadros já vêm alinhados
      // pelo pé da composição — afundar 2 cm bastava para o terreno
      // ocultar o sprite conforme a câmera girava: "some e aparece")
      const gy = H(st.x, st.z),
        trem = st.tremor * 0.04 * Math.sin(time * 34);
      off[0] = st.x;
      off[1] = gy + 0.03 + trem;
      off[2] = st.z;
      aOff.needsUpdate = true;
      sombra.position.set(st.x, gy + 0.07, st.z);
      sombra.visible = st.acao !== 0;
    },
    // áudio: consome o latido pendente (flag única, sem alocação)
    late() {
      if (pedeLatido) {
        pedeLatido = false;
        return true;
      }
      return false;
    },
    estado() {
      return {
        acao: st.acao,
        x: +st.x.toFixed(1),
        z: +st.z.toFixed(1),
        dist: +Math.hypot(playerX - st.x, playerZ - st.z).toFixed(1),
        tremor: +st.tremor.toFixed(2),
      };
    },
    dispose() {
      scene.remove(malha, sombra);
      geo.dispose();
      mat.dispose();
      tex.dispose();
      sombra.geometry.dispose();
      sombra.material.dispose();
    },
  };
}

// Plano 1×1 compartilhado (mesmo padrão do frame global de anim.js)
const faixa = new T.PlaneGeometry(1, 1);
