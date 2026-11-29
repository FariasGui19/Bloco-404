// Vida e clima da Terra de Ooo. Três lotes de GPU, nenhum Mesh por criatura:
//   1. fauna/doces/cogumelos: um InstancedBufferGeometry de recortes do atlas
//      vida-de-ooo.png, voltados para a câmera só no eixo Y (sem "cartaz"
//      deitado), com andar/pairar/bater de asas no shader;
//   2. partículas do bioma ao redor da câmera (pólen, neve, cinzas, açúcar,
//      poeira, bolhas, vapor), um único Points que troca de clima suavemente;
//   3. plumas dos vulcões e das chaminés da Ilha do Vapor.
// Nada aqui escreve no save, cria colisão ou texto no mundo.
import * as T from "../../../vendor/three.module.js";
import {
  POIS,
  HABITATS,
  ISLANDS,
  LAGOON,
  CLOUD,
  VOLCANOES,
  STEAM,
  P,
  random,
  habitatAt,
  regionAt,
  routeDistance,
  terrainHeight as H,
} from "./geography.js";
import { blocked } from "./space.js";

// [u, v, largura, altura, aspecto] — saída de tools/preparar-ooo-vida.py.
export const LIFE_ATLAS = Object.freeze({
  doces: [0.05078, 0.67448, 0.14746, 0.31771, 0.6189],
  gomadinho: [0.25586, 0.67448, 0.23828, 0.3125, 1.0167],
  caracol: [0.50586, 0.67448, 0.23828, 0.19922, 1.5948],
  pinguim: [0.76855, 0.67448, 0.21289, 0.31771, 0.8934],
  assombro: [0.00586, 0.34115, 0.23828, 0.29688, 1.0702],
  chama: [0.25977, 0.34115, 0.23047, 0.31771, 0.9672],
  peixe: [0.50586, 0.34115, 0.23828, 0.19922, 1.5948],
  passaro: [0.75586, 0.34115, 0.23828, 0.15755, 2.0165],
  geleca: [0.00586, 0.00781, 0.23828, 0.26432, 1.202],
  cogumelos: [0.26465, 0.00781, 0.2207, 0.31771, 0.9262],
});
// Animação no shader: 0 balanço de planta, 1 pulinho, 2 bamboleio,
// 3 pairar, 4 asas, 5 nado, 6 gelatina, 7 rastejar.
const SPECIES = {
  doces: { mode: "prop", height: 3.4, anim: 0 },
  cogumelos: { mode: "prop", height: 2.7, anim: 0 },
  gomadinho: { mode: "walk", height: 1.05, anim: 1, speed: 1.3 },
  caracol: { mode: "walk", height: 0.62, anim: 7, speed: 0.22 },
  pinguim: { mode: "walk", height: 1.0, anim: 2, speed: 0.75 },
  geleca: { mode: "walk", height: 1.15, anim: 6, speed: 0.55 },
  assombro: { mode: "hover", height: 1.55, anim: 3, speed: 0.9, alt: 1.6 },
  chama: { mode: "hover", height: 1.35, anim: 3, speed: 1.4, alt: 0.7 },
  peixe: { mode: "swim", height: 0.62, anim: 5, speed: 1.9 },
  passaro: { mode: "fly", height: 0.95, anim: 4, speed: 8 },
};
const habitat = (id) => HABITATS.find((h) => h[0] === id);

// Censo determinístico: [espécie, quantidade, sorteio de ponto].
function census(rng) {
  const inHabitat =
    (id, pad = 0.9) =>
    () => {
      const [, x, z, rx, rz] = habitat(id),
        a = rng() * Math.PI * 2,
        r = Math.sqrt(rng()) * pad;
      return [x + Math.cos(a) * rx * r, z + Math.sin(a) * rz * r];
    };
  const around = (x, z, R) => () => {
    const a = rng() * Math.PI * 2,
      r = Math.sqrt(rng()) * R;
    return [x + Math.cos(a) * r, z + Math.sin(a) * r];
  };
  const candyYard = around(...P(22, -54), 22);
  const lake = POIS.find((p) => p.id === "ooo.lago");
  return [
    ["doces", 46, inHabitat("candy", 0.95), "candy"],
    ["cogumelos", 40, inHabitat("wood", 0.95), "wood"],
    ["cogumelos", 16, inHabitat("mire", 0.9), "mire"],
    ["gomadinho", 18, candyYard, "candy"],
    ["gomadinho", 10, inHabitat("candy", 0.9), "candy"],
    ["caracol", 10, around(-12, 12, 60), "grass"],
    ["caracol", 6, inHabitat("fruit"), "fruit"],
    ["pinguim", 22, inHabitat("ice", 0.85), "ice"],
    ["geleca", 12, inHabitat("slime", 1.1), null],
    ["geleca", 8, inHabitat("waste", 0.8), "waste"],
    ["assombro", 10, inHabitat("mire"), null],
    ["assombro", 6, inHabitat("wood"), null],
    ["chama", 16, inHabitat("ember", 0.85), null],
    ["peixe", 18, around(...P(-150, 54), 34), "sea"],
    ["peixe", 14, around(...P(-160, 20), 60), "sea"],
    ["peixe", 10, around(LAGOON.x, LAGOON.z, 14), "sea"],
    ["peixe", 12, around(...P(40, 140), 70), "sea"],
    ["passaro", 10, around(lake.x, lake.z, 70), "sky"],
    ["passaro", 6, around(CLOUD.x, CLOUD.z, 40), "cloud"],
    ["passaro", 6, around(...P(-150, 10), 50), "sky"],
    ["passaro", 5, around(...P(90, 85), 50), "sky"],
  ];
}

function spawnCreatures() {
  const rng = random(404777),
    list = [];
  const clear = (x, z, gap) =>
    !POIS.some((p) => Math.hypot(x - p.x, z - p.z) < gap) &&
    !blocked(x, H(x, z), z, 1.2);
  for (const [name, count, draw, need] of census(rng)) {
    const sp = SPECIES[name];
    let placed = 0;
    for (let tries = 0; placed < count && tries < count * 40; tries++) {
      const [x, z] = draw(),
        h = H(x, z);
      if (sp.mode === "swim") {
        if (h > -2.2) continue;
      } else if (sp.mode === "fly") {
        // aves sobrevoam qualquer coisa
      } else {
        if (h < 1.0) continue;
        if (need && need !== habitatAt(x, z)) continue;
        if (sp.mode === "prop" && routeDistance(x, z) < 3.2) continue;
        if (!clear(x, z, sp.mode === "prop" ? 7 : 4)) continue;
      }
      const s = 0.82 + rng() * 0.42;
      list.push({
        name,
        sp,
        cx: x,
        cz: z,
        x,
        z,
        y: h,
        h: sp.height * s * (need === "cloud" ? 0.9 : 1),
        heading: rng() * Math.PI * 2,
        radius:
          sp.mode === "fly"
            ? 14 + rng() * 26
            : sp.mode === "swim"
              ? 4 + rng() * 8
              : 3 + rng() * 7,
        speed: (sp.speed ?? 0) * (0.75 + rng() * 0.5),
        phase: rng() * 100,
        alt:
          sp.mode === "fly"
            ? need === "cloud"
              ? CLOUD.y + 4 + rng() * 12
              : 18 + rng() * 26
            : sp.mode === "swim"
              ? Math.max(h + 0.7, -0.9 - rng() * Math.min(9, -h - 1.6))
              : (sp.alt ?? 0) * (0.8 + rng() * 0.5),
        turn: rng() < 0.5 ? -1 : 1,
      });
      placed++;
    }
  }
  return list;
}

const vertexShader = `
attribute vec3 iPos;attribute vec2 iDir;attribute vec4 iRect;attribute vec4 iShape;
uniform float uTime;varying vec2 vUv;
#include <fog_pars_vertex>
void main(){
  float w=iShape.x,h=iShape.y,anim=iShape.z,t=uTime+iShape.w;
  vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
  right.y=0.;right=normalize(right+vec3(1e-5,0.,0.));
  float flip=dot(iDir,right.xz)<0.?-1.:1.;
  vec2 c=position.xy; // x ∈ [-.5,.5], y ∈ [0,1]
  vec3 off=vec3(0.);float sx=1.,sy=1.;
  if(anim<.5){off.x=sin(t*1.3)*.05*c.y*h;}
  else if(anim<1.5){off.y=abs(sin(t*7.))*.18*h;sy=1.+.06*sin(t*14.);}
  else if(anim<2.5){off.x=sin(t*6.)*.07*c.y*h;off.y=abs(sin(t*6.))*.05*h;}
  else if(anim<3.5){off.y=sin(t*2.)*.28;sx=1.+.05*sin(t*3.1);off.x=sin(t*1.7+c.y*2.)*.08*h;}
  else if(anim<4.5){sy=.62+.38*abs(sin(t*9.));off.y=sin(t*9.)*.1;}
  else if(anim<5.5){off.z=0.;off.x=sin(t*7.+c.x*5.)*.06*w;}
  else if(anim<6.5){sy=1.+.1*sin(t*4.);sx=1./sy;}
  else{sx=1.+.05*sin(t*2.5);}
  vec3 world=iPos+right*(c.x*w*sx+off.x)+vec3(0.,c.y*h*sy+off.y,0.);
  // O desenho olha para a direita; espelha quando o rumo vai para a esquerda da tela.
  vUv=vec2(iRect.x+(flip>0.?c.x+.5:.5-c.x)*iRect.z,iRect.y+c.y*iRect.w);
  vec4 mvPosition=viewMatrix*vec4(world,1.);
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`;
const fragmentShader = `
uniform sampler2D map;uniform vec3 uTint;varying vec2 vUv;
#include <fog_pars_fragment>
void main(){vec4 c=texture2D(map,vUv);if(c.a<.5)discard;gl_FragColor=vec4(c.rgb*uTint,1.);
#include <colorspace_fragment>
#include <fog_fragment>
}`;

function fauna(scene) {
  const creatures = spawnCreatures(),
    n = creatures.length,
    quad = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    g = new T.InstancedBufferGeometry();
  g.setIndex(quad.index);
  g.setAttribute("position", quad.attributes.position);
  g.instanceCount = n;
  const pos = new Float32Array(n * 3),
    dir = new Float32Array(n * 2),
    rect = new Float32Array(n * 4),
    shape = new Float32Array(n * 4);
  creatures.forEach((c, i) => {
    const r = LIFE_ATLAS[c.name];
    rect.set(r.slice(0, 4), i * 4);
    shape.set([c.h * r[4], c.h, c.sp.anim, c.phase], i * 4);
  });
  const iPos = new T.InstancedBufferAttribute(pos, 3),
    iDir = new T.InstancedBufferAttribute(dir, 2);
  iPos.setUsage(T.DynamicDrawUsage);
  iDir.setUsage(T.DynamicDrawUsage);
  g.setAttribute("iPos", iPos);
  g.setAttribute("iDir", iDir);
  g.setAttribute("iRect", new T.InstancedBufferAttribute(rect, 4));
  g.setAttribute("iShape", new T.InstancedBufferAttribute(shape, 4));
  const uniforms = T.UniformsUtils.merge([
    T.UniformsLib.fog,
    {
      map: { value: null },
      uTime: { value: 0 },
      uTint: { value: new T.Color(1, 1, 1) },
    },
  ]);
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    fog: true,
    side: T.DoubleSide,
  });
  const mesh = new T.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.visible = false; // só aparece com o atlas carregado (fallback seguro)
  const tex = new T.TextureLoader().load(
    new URL(
      "../../../../assets/sprites/terra-de-ooo/vida-de-ooo.png",
      import.meta.url,
    ).href,
    () => (mesh.visible = true),
    undefined,
    () => (mesh.visible = false),
  );
  tex.colorSpace = T.SRGBColorSpace;
  tex.magFilter = T.NearestFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  uniforms.map.value = tex;
  scene.add(mesh);

  function place(c, i) {
    pos[i * 3] = c.x;
    pos[i * 3 + 1] = c.y;
    pos[i * 3 + 2] = c.z;
    dir[i * 2] = Math.sin(c.heading);
    dir[i * 2 + 1] = Math.cos(c.heading);
  }
  creatures.forEach((c, i) => {
    if (c.sp.mode === "fly") c.y = c.alt;
    else if (c.sp.mode === "swim") c.y = c.alt;
    else c.y = H(c.x, c.z) + (c.alt || 0) - 0.04;
    place(c, i);
  });
  let clock = 0;
  return {
    creatures,
    mesh,
    uniforms,
    update(dt, cam, reduced) {
      if (!reduced) clock += dt;
      uniforms.uTime.value = clock;
      if (reduced || dt <= 0) return;
      dt = Math.min(dt, 0.1);
      for (let i = 0; i < n; i++) {
        const c = creatures[i],
          { mode } = c.sp;
        if (mode === "prop") continue;
        // Só anima o entorno do jogador; o resto espera parado e barato.
        const far = (c.x - cam.x) ** 2 + (c.z - cam.z) ** 2;
        if (far > (mode === "fly" ? 260 : 150) ** 2) continue;
        const t = clock * 0.6 + c.phase;
        c.heading +=
          c.turn * (c.speed / c.radius) * dt * (0.7 + 0.5 * Math.sin(t * 0.37));
        let nx = c.x + Math.sin(c.heading) * c.speed * dt,
          nz = c.z + Math.cos(c.heading) * c.speed * dt;
        // Coleira elástica: sempre volta ao território de origem.
        const dx = nx - c.cx,
          dz = nz - c.cz,
          leash = Math.hypot(dx, dz);
        if (leash > c.radius * 1.6) c.heading = Math.atan2(-dx, -dz);
        if (mode === "fly") {
          c.y = c.alt + Math.sin(t * 0.8) * 2.5;
          c.y = Math.max(c.y, H(nx, nz) + 8);
        } else if (mode === "swim") {
          const floor = H(nx, nz);
          if (floor > -1.6) {
            c.heading += Math.PI * 0.75;
            continue;
          }
          c.y = Math.min(
            -0.55,
            Math.max(floor + 0.6, c.alt + Math.sin(t) * 0.4),
          );
        } else {
          const ground = H(nx, nz);
          if (ground < 0.6 || blocked(nx, ground, nz, 0.5, 1.2)) {
            c.heading += Math.PI * (0.6 + 0.3 * c.turn);
            continue;
          }
          // O caracol para e retoma; o gomadinho dá corridinhas.
          if (c.name === "caracol" && Math.sin(t * 0.5) > 0.4) continue;
          c.y = ground + (c.alt || 0) - 0.04;
        }
        c.x = nx;
        c.z = nz;
        place(c, i);
      }
      iPos.needsUpdate = true;
      iDir.needsUpdate = true;
    },
    dispose() {
      g.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}

// Climas: cor, tamanho (px a 10 m), deriva (m/s), rodopio, brilho, opacidade.
export const CLIMATES = {
  campo: {
    color: "#fff6b0",
    size: 26,
    drift: [0.35, 0.12, 0.2],
    swirl: 0.8,
    glow: 0.6,
    alpha: 0.55,
    fog: "#c6e3da",
    near: 150,
    far: 520,
  },
  doce: {
    color: "#ffd6ea",
    size: 30,
    drift: [0.15, -0.25, 0.1],
    swirl: 0.6,
    glow: 1,
    alpha: 0.75,
    fog: "#f2d9e3",
    near: 120,
    far: 470,
  },
  gelo: {
    color: "#ffffff",
    size: 34,
    drift: [0.8, -2.2, 0.3],
    swirl: 1.4,
    glow: 0,
    alpha: 0.9,
    fog: "#dcecf3",
    near: 70,
    far: 360,
  },
  bosque: {
    color: "#c9ff8a",
    size: 22,
    drift: [0.05, 0.08, 0.05],
    swirl: 1.1,
    glow: 1,
    alpha: 0.8,
    fog: "#9fb7a8",
    near: 60,
    far: 300,
  },
  brejo: {
    color: "#d9ff9a",
    size: 24,
    drift: [0.05, 0.1, 0.04],
    swirl: 1.3,
    glow: 1,
    alpha: 0.85,
    fog: "#a7b9a0",
    near: 45,
    far: 260,
  },
  fogo: {
    color: "#ff9a3c",
    size: 26,
    drift: [0.3, 1.6, 0.1],
    swirl: 0.9,
    glow: 1,
    alpha: 0.9,
    fog: "#d8ad98",
    near: 70,
    far: 330,
  },
  baldio: {
    color: "#f0d6a0",
    size: 24,
    drift: [2.6, 0.1, 0.9],
    swirl: 0.5,
    glow: 0,
    alpha: 0.5,
    fog: "#e6d3ad",
    near: 110,
    far: 430,
  },
  geleca: {
    color: "#9effc4",
    size: 22,
    drift: [0, 0.4, 0],
    swirl: 1,
    glow: 1,
    alpha: 0.7,
    fog: "#b5d6c4",
    near: 90,
    far: 400,
  },
  nuvem: {
    color: "#ffffff",
    size: 30,
    drift: [1.4, 0, 0.6],
    swirl: 0.4,
    glow: 0,
    alpha: 0.2,
    fog: "#efe9f6",
    near: 140,
    far: 560,
  },
  mar: {
    color: "#ffffff",
    size: 14,
    drift: [0.9, 0.15, 0.5],
    swirl: 0.7,
    glow: 0.3,
    alpha: 0.25,
    fog: "#c3e1dd",
    near: 150,
    far: 540,
  },
  fundo: {
    color: "#d8fff8",
    size: 18,
    drift: [0.1, 1.2, 0.05],
    swirl: 1.2,
    glow: 0.4,
    alpha: 0.7,
    fog: "#579b9b",
    near: 3,
    far: 42,
  },
};
const REGION_CLIMATE = {
  "Terras Gramadas": "campo",
  "Bosque das Amoras": "campo",
  "Floresta Negra": "bosque",
  Pântano: "brejo",
  "Reino de Fogo": "fogo",
  "Terras Baldias": "baldio",
  "Baía dos Ladrões": "baldio",
  "Grutas de Geleca": "geleca",
  "Floresta de Algodão Doce": "doce",
  "Cordilheira Gelada": "gelo",
  "Reino Nuvem": "nuvem",
  "Mar de Ooo": "mar",
  "Recifes de Ooo": "fundo",
  "Ilha do Templo": "mar",
  "Ilha do Vapor": "mar",
};
export function climateAt(x, y, z, underwater = false) {
  if (underwater) return "fundo";
  if (y > 48 && habitatAt(x, z) !== "ice") return "nuvem";
  return REGION_CLIMATE[regionAt(x, y, z)] ?? "campo";
}

const BOX_SIZE = { x: 76, y: 44, z: 76 };
function weather(scene) {
  const N = 760,
    BOX = new T.Vector3(76, 44, 76),
    rng = random(9090),
    seed = new Float32Array(N * 4);
  for (let i = 0; i < N * 4; i++) seed[i] = rng();
  const g = new T.BufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute(new Float32Array(N * 3), 3),
  );
  g.setAttribute("seed", new T.Float32BufferAttribute(seed, 4));
  const uniforms = {
    uTime: { value: 0 },
    uCam: { value: new T.Vector3() },
    uBox: { value: BOX },
    uDrift: { value: new T.Vector3(0.3, 0.1, 0.2) },
    uOffset: { value: new T.Vector3() },
    uPhase: { value: 0 },
    uColor: { value: new T.Color("#fff6b0") },
    uSize: { value: 26 },
    uSwirl: { value: 0.8 },
    uGlow: { value: 0.6 },
    uAlpha: { value: 0.55 },
    uScale: { value: 600 },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    // Deriva e rodopio são integrados na CPU (uOffset, uPhase): trocar de
    // clima muda a velocidade sem fazer as partículas saltarem.
    vertexShader: `attribute vec4 seed;uniform float uTime,uSize,uPhase,uScale;uniform vec3 uCam,uBox,uOffset;varying float vTw,vFade;
void main(){vec3 p=seed.xyz*uBox+uOffset*(.6+floor(seed.w*16.)*.05);
p.x+=sin(uPhase+seed.w*40.)*1.4;p.z+=cos(uPhase*.8+seed.x*30.)*1.4;
p=mod(p-uCam+uBox*.5,uBox)-uBox*.5+uCam;
vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
float d=-mv.z;vFade=smoothstep(1.5,7.,d)*(1.-smoothstep(uBox.x*.32,uBox.x*.5,d));
vTw=.55+.45*sin(uTime*(2.+seed.y*3.)+seed.z*60.);
gl_PointSize=clamp(uSize*(.5+seed.w)*uScale/(max(d,.5)*60.),1.,48.);}`,
    fragmentShader: `uniform vec3 uColor;uniform float uGlow,uAlpha;varying float vTw,vFade;
void main(){vec2 q=gl_PointCoord-.5;float r=length(q);if(r>.5)discard;float a=smoothstep(.5,.12,r);
float tw=mix(1.,vTw,uGlow);gl_FragColor=vec4(uColor*(1.+.5*uGlow*tw),a*uAlpha*tw*vFade);
#include <colorspace_fragment>
}`,
  });
  const points = new T.Points(g, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  scene.add(points);
  return { points, uniforms, dispose: () => (g.dispose(), mat.dispose()) };
}

function plumes(scene) {
  const sources = [
    ...VOLCANOES.map(([x, z, , h]) => [x, H(x, z) + 1, z, 0, 46]),
    [STEAM[0] - 2, H(STEAM[0], STEAM[1]) + 8, STEAM[1] - 1, 1, 14],
    [STEAM[0] + 1.5, H(STEAM[0], STEAM[1]) + 10, STEAM[1] + 1, 1, 14],
    [STEAM[0] + 5.2, H(STEAM[0], STEAM[1]) + 8.5, STEAM[1] - 1, 1, 14],
  ];
  const per = 26,
    rng = random(31337),
    origin = [],
    seed = [];
  for (const [x, y, z, kind, count] of sources)
    for (let i = 0; i < Math.min(per, count); i++) {
      origin.push(x, y, z);
      seed.push(rng(), rng(), rng(), kind);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(origin, 3));
  g.setAttribute("seed", new T.Float32BufferAttribute(seed, 4));
  const uniforms = { uTime: { value: 0 }, uScale: { value: 600 } };
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute vec4 seed;uniform float uTime,uScale;varying float vA,vK;
void main(){float k=seed.w;float life=fract(uTime*(k>.5?.16:.05)+seed.x);
float rise=k>.5?14.:38.;vec3 p=position+vec3(sin(seed.y*30.+life*3.)*(1.+life*(k>.5?3.:9.)),life*rise,cos(seed.z*30.+life*2.)*(1.+life*(k>.5?3.:9.)));
p.x+=life*life*(k>.5?4.:16.);
vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;vK=k;
vA=smoothstep(0.,.12,life)*(1.-smoothstep(.55,1.,life));
gl_PointSize=clamp((k>.5?3.5:9.)*(1.+life*3.)*uScale/max(-mv.z,1.),2.,180.);}`,
    fragmentShader: `varying float vA,vK;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;
vec3 c=vK>.5?vec3(.97,.97,.95):mix(vec3(.42,.34,.36),vec3(.62,.55,.55),r*2.);
gl_FragColor=vec4(c,smoothstep(.5,.15,r)*vA*(vK>.5?.55:.6));
#include <colorspace_fragment>
}`,
  });
  const points = new T.Points(g, mat);
  points.frustumCulled = false;
  scene.add(points);
  return { points, uniforms, dispose: () => (g.dispose(), mat.dispose()) };
}

export function createLife(scene) {
  const animals = fauna(scene),
    air = weather(scene),
    smoke = plumes(scene);
  const current = { ...CLIMATES.campo },
    fogColor = new T.Color(CLIMATES.campo.fog),
    target = new T.Color(),
    tint = new T.Color(),
    size = new T.Vector2(),
    drift = new T.Vector3();
  let id = "campo",
    viewHeight = 600,
    sampleAt = 0,
    clock = 0,
    lastTime = null;
  // A altura real do buffer de desenho chega pelo próprio renderer, sem
  // depender de o runtime repassá-lo.
  air.points.onBeforeRender = (renderer) => {
    viewHeight = renderer.getDrawingBufferSize(size).y || viewHeight;
  };
  return {
    animals,
    get climate() {
      return id;
    },
    fogColor,
    current,
    update(time, reduced) {
      this.reduced = reduced;
      const dt =
        lastTime == null ? 0 : Math.max(0, Math.min(0.2, time - lastTime));
      lastTime = time;
      if (!reduced) clock += dt;
      this.dt = dt;
      air.uniforms.uTime.value = clock;
      smoke.uniforms.uTime.value = clock;
    },
    // Chamado por quadro com a câmera final. Devolve o clima interpolado.
    frame(camera, underwater, renderer) {
      const p = camera.position,
        dt = this.dt ?? 0;
      const crossed = underwater !== this.under;
      if (clock >= sampleAt || crossed) {
        sampleAt = clock + 0.4;
        this.under = underwater;
        id = climateAt(p.x, p.y, p.z, underwater);
      }
      // Atravessar a lâmina d'água troca o clima de uma vez; biomas se fundem.
      const goal = CLIMATES[id],
        k = underwater || crossed ? 1 : 1 - Math.exp(-(dt || 0.016) * 1.4);
      target.set(goal.fog);
      fogColor.lerp(target, k);
      current.near += (goal.near - current.near) * k;
      current.far += (goal.far - current.far) * k;
      for (const key of ["size", "swirl", "glow", "alpha"])
        current[key] += (goal[key] - current[key]) * k;
      const u = air.uniforms;
      u.uColor.value.lerp(target.set(goal.color), k);
      u.uDrift.value.lerp(drift.fromArray(goal.drift), k);
      u.uSize.value = current.size;
      u.uSwirl.value = current.swirl;
      if (!this.reduced) {
        u.uOffset.value.addScaledVector(u.uDrift.value, dt);
        u.uPhase.value = (u.uPhase.value + current.swirl * dt) % 6283.18;
        // Mantém o deslocamento pequeno (múltiplos da caixa) para a precisão.
        for (const a of ["x", "y", "z"]) u.uOffset.value[a] %= BOX_SIZE[a] * 20;
      }
      u.uGlow.value = current.glow;
      u.uAlpha.value = current.alpha;
      u.uCam.value.copy(p);
      viewHeight = renderer?.domElement?.height ?? viewHeight;
      u.uScale.value = smoke.uniforms.uScale.value =
        viewHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
      // Luz das criaturas: sombra fria no fundo do mar, quente no Reino de Fogo.
      tint.set(
        underwater
          ? "#9fd9d6"
          : id === "fogo"
            ? "#ffe2cc"
            : id === "bosque" || id === "brejo"
              ? "#d6e6d2"
              : "#ffffff",
      );
      animals.uniforms.uTint.value.lerp(tint, k);
      animals.update(dt, p, this.reduced);
      return current;
    },
    dispose() {
      animals.dispose();
      air.dispose();
      smoke.dispose();
    },
  };
}
// Usado pelos testes: quantas criaturas de cada tipo o censo coloca.
export function lifeCensus() {
  const out = {};
  for (const c of spawnCreatures()) out[c.name] = (out[c.name] ?? 0) + 1;
  return out;
}
void ISLANDS;
