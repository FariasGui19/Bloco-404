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
  PLAN,
  HABITATS,
  LAGOON,
  CLOUD,
  VOLCANOES,
  STEAM,
  P,
  random,
  habitatAt,
  dentroDoReino,
  regionAt,
  routeDistance,
  terrainHeight as H,
} from "./geography.js";
import { blocked } from "./space.js";
import { LIFE_FRAMES, LIFE_SHEET } from "./life-atlas.js";

// Recortes do atlas (gerados): cada espécie tem 1 ou 2 quadros de animação do
// mesmo tamanho, então o shader só troca a origem UV entre A e B.
export { LIFE_FRAMES, LIFE_SHEET };
// Animação no shader: 0 balanço de planta, 1 pulinho, 2 bamboleio,
// 3 pairar, 4 asas, 5 nado, 6 gelatina, 7 rastejar.
// Rotina (comportamento na CPU):
//   prop     — enraizado, só balança (doces, cogumelos);
//   wander   — passeia por pontos do território com pausas;
//   patrol   — ronda um anel de vigia e investiga o jogador (mobs);
//   hover    — flutua rente ao chão do seu reino;
//   swim     — cardume no mar fundo, foge de quem nada perto;
//   fly      — voo com coleira sobre o território, debanda para o alto.
// Reação ao jogador: "curious" aproxima e para a ~3 m, "shy" foge,
// "hide" para e se encolhe, "chase" persegue devagar, "scatter" debanda.
const SPECIES = {
  doces: { mode: "prop", height: 3.4, anim: 0, rate: 0.5 },
  cogumelos: { mode: "prop", height: 2.7, anim: 0, rate: 0.4 },
  gomadinho: {
    mode: "wander",
    height: 1.05,
    anim: 1,
    speed: 1.6,
    rate: 3.2,
    react: "curious",
  },
  caracol: {
    mode: "wander",
    height: 0.62,
    anim: 7,
    speed: 0.28,
    rate: 0.9,
    react: "hide",
  },
  pinguim: {
    mode: "wander",
    height: 1.0,
    anim: 2,
    speed: 0.9,
    rate: 2.6,
    react: "shy",
  },
  cidadao: {
    mode: "wander",
    height: 1.25,
    anim: 2,
    speed: 1.2,
    rate: 2.4,
    react: "curious",
  },
  geleca: {
    mode: "patrol",
    height: 1.15,
    anim: 6,
    speed: 0.8,
    rate: 1.6,
    react: "chase",
  },
  chama: {
    mode: "patrol",
    height: 1.35,
    anim: 3,
    speed: 1.6,
    rate: 3.6,
    alt: 0.7,
    react: "chase",
  },
  assombro: {
    mode: "hover",
    height: 1.55,
    anim: 3,
    speed: 0.9,
    rate: 1.4,
    alt: 1.6,
    react: "curious",
  },
  peixe: {
    mode: "swim",
    height: 0.62,
    anim: 5,
    speed: 1.9,
    rate: 3,
    react: "shy",
  },
  passaro: {
    mode: "fly",
    height: 0.95,
    anim: 4,
    speed: 8,
    rate: 5,
    react: "scatter",
  },
};
const habitat = (id) => HABITATS.find((h) => h[0] === id);
// O mundo 2,25× tem ~2,25× a área da Lapidação: o censo cresce ~1,6×,
// não 2,25×, para manter a CPU folgada (só o entorno do jogador anda).
const DENSITY = 1.6;

// Censo determinístico: [espécie, quantidade, sorteio de ponto, habitat].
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
  // REINO DOCE (r15): os spawns do bioma candy NÃO nascem dentro dos muros
  // do GLB (pegada quadrada + 10 m) — rejeição determinística por re-sort.
  const foraDoReino = (amostra) => () => {
    for (let t = 0; t < 64; t++) {
      const [x, z] = amostra();
      if (!dentroDoReino(x, z, 10)) return [x, z];
    }
    // desistiu: NADA nasce dentro dos muros (null é filtrado adiante)
    return null;
  };
  const doceP = POIS.find((p) => p.id === "ooo.doce"),
    // os doces/cidadãos/gomadinhos cumprimentam na APROXIMAÇÃO do portão
    // (~32 m fora da muralha, na rota de chegada — nunca na pegada do GLB)
    candyYard = foraDoReino(around(doceP.x, doceP.z + 32, 18)),
    lake = POIS.find((p) => p.id === "ooo.lago"),
    casa = POIS.find((p) => p.id === "ooo.casa"),
    n = (k) => Math.round(k * DENSITY);
  return [
    ["doces", n(46), foraDoReino(inHabitat("candy", 0.95)), "candy"],
    ["cogumelos", n(40), inHabitat("wood", 0.95), "wood"],
    ["cogumelos", n(16), inHabitat("mire", 0.9), "mire"],
    // pátio do portão: fora da pegada do GLB, fora do habitat formal
    // candy (que o GLB engoliu) — need null para não morrer no filtro
    ["cidadao", n(16), candyYard, null],
    ["cidadao", n(4), around(casa.x, casa.z + 30, 30), "grass"],
    ["gomadinho", n(14), candyYard, null],
    ["gomadinho", n(10), foraDoReino(inHabitat("candy", 0.9)), "candy"],
    ["caracol", n(10), around(casa.x, casa.z, 70), "grass"],
    ["caracol", n(6), inHabitat("fruit"), "fruit"],
    ["pinguim", n(22), inHabitat("ice", 0.85), "ice"],
    ["geleca", n(12), inHabitat("slime", 1.1), null],
    ["geleca", n(8), inHabitat("waste", 0.8), "waste"],
    ["assombro", n(10), inHabitat("mire"), null],
    ["assombro", n(6), inHabitat("wood"), null],
    ["chama", n(16), inHabitat("ember", 0.85), null],
    ["peixe", n(18), around(...P(-150, 54), 50), "sea"],
    ["peixe", n(14), around(...P(-160, 20), 80), "sea"],
    ["peixe", n(10), around(LAGOON.x, LAGOON.z, 20), "sea"],
    ["peixe", n(12), around(...P(40, 140), 90), "sea"],
    ["passaro", n(10), around(lake.x, lake.z, 90), "sky"],
    ["passaro", n(6), around(CLOUD.x, CLOUD.z, 50), "cloud"],
    ["passaro", n(6), around(...P(-150, 10), 70), "sky"],
    ["passaro", n(5), around(...P(90, 85), 70), "sky"],
  ];
}

// export p/ testes (censo r15: posições reais dos spawns)
export function spawnCreatures() {
  const rng = random(404777),
    list = [];
  const clear = (x, z, gap) =>
    !POIS.some((p) => Math.hypot(x - p.x, z - p.z) < gap) &&
    !blocked(x, H(x, z), z, 1.2);
  for (const [name, count, draw, need] of census(rng)) {
    const sp = SPECIES[name];
    let placed = 0;
    for (let tries = 0; placed < count && tries < count * 40; tries++) {
      const spot = draw();
      if (!spot) continue; // foraDoReino desistiu: nada nasce dentro
      const [x, z] = spot,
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
            ? 18 + rng() * 30
            : sp.mode === "swim"
              ? 5 + rng() * 10
              : sp.mode === "patrol"
                ? 6 + rng() * 6
                : 4 + rng() * 8,
        speed: (sp.speed ?? 0) * (0.75 + rng() * 0.5),
        phase: rng() * 100,
        // Variedade individual: tom (±12%) e um leve desvio de matiz.
        tone: [0.88 + rng() * 0.24, 0.88 + rng() * 0.24, 0.88 + rng() * 0.24],
        alt:
          sp.mode === "fly"
            ? need === "cloud"
              ? CLOUD.y + 4 + rng() * 12
              : 18 + rng() * 26
            : sp.mode === "swim"
              ? Math.max(h + 0.7, -0.9 - rng() * Math.min(9, -h - 1.6))
              : (sp.alt ?? 0) * (0.8 + rng() * 0.5),
        turn: rng() < 0.5 ? -1 : 1,
        // Máquina de estados da rotina.
        state: "idle",
        wait: rng() * 3,
        tx: x,
        tz: z,
        activity: 0,
        lift: 0,
        mood: "",
      });
      placed++;
    }
  }
  return list;
}

const vertexShader = `
attribute vec3 iPos;attribute vec3 iDir;attribute vec4 iRect;attribute vec4 iShape;attribute vec4 iTone;attribute vec2 iSize;
uniform float uTime;varying vec2 vUv;varying vec3 vTone;
#include <fog_pars_vertex>
void main(){
  float w=iShape.x,h=iShape.y,anim=iShape.z,t=uTime+iShape.w,act=iDir.z;
  vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
  right.y=0.;right=normalize(right+vec3(1e-5,0.,0.));
  float flip=dot(iDir.xy,right.xz)<0.?-1.:1.;
  vec2 c=position.xy; // x ∈ [-.5,.5], y ∈ [0,1]
  vec3 off=vec3(0.);float sx=1.,sy=1.;
  float amp=.35+.65*act; // parado, o gesto encolhe; em marcha, cresce
  if(anim<.5){off.x=sin(t*1.3)*.05*c.y*h;}
  else if(anim<1.5){off.y=abs(sin(t*7.))*.2*h*amp;sy=1.+.07*sin(t*14.)*amp;}
  else if(anim<2.5){off.x=sin(t*6.)*.07*c.y*h*amp;off.y=abs(sin(t*6.))*.05*h*amp;}
  else if(anim<3.5){off.y=sin(t*2.)*.28;sx=1.+.05*sin(t*3.1);off.x=sin(t*1.7+c.y*2.)*.08*h;}
  else if(anim<4.5){sy=.62+.38*abs(sin(t*9.));off.y=sin(t*9.)*.1;}
  else if(anim<5.5){off.x=sin(t*7.+c.x*5.)*.06*w;}
  else if(anim<6.5){sy=1.+.12*sin(t*4.)*(.5+act);sx=1./sy;off.y=abs(sin(t*2.))*.25*h*act;}
  else{sx=1.+.05*sin(t*2.5)*amp;}
  vec3 world=iPos+right*(c.x*w*sx+off.x)+vec3(0.,c.y*h*sy+off.y,0.);
  // Quadro A ou B: o ritmo acelera com a atividade (andar, nadar, bater asas).
  float rate=iTone.w*(.35+.65*act);
  vec2 org=fract(t*rate)<.5?iRect.xy:iRect.zw;
  // O desenho olha para a direita; espelha quando o rumo vai para a esquerda da tela.
  vUv=vec2(org.x+(flip>0.?c.x+.5:.5-c.x)*iSize.x,org.y+c.y*iSize.y);
  vTone=iTone.rgb;
  vec4 mvPosition=viewMatrix*vec4(world,1.);
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`;
const fragmentShader = `
uniform sampler2D map;uniform vec3 uTint;varying vec2 vUv;varying vec3 vTone;
#include <fog_pars_fragment>
void main(){vec4 c=texture2D(map,vUv);if(c.a<.5)discard;gl_FragColor=vec4(c.rgb*uTint*vTone,1.);
#include <colorspace_fragment>
#include <fog_fragment>
}`;

const SENSE = { fly: 16, swim: 9 };
function fauna(scene) {
  const creatures = spawnCreatures(),
    n = creatures.length,
    rng = random(5150),
    quad = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    g = new T.InstancedBufferGeometry();
  g.setIndex(quad.index);
  g.setAttribute("position", quad.attributes.position);
  g.instanceCount = n;
  const pos = new Float32Array(n * 3),
    dir = new Float32Array(n * 3),
    rect = new Float32Array(n * 4),
    size = new Float32Array(n * 2),
    tone = new Float32Array(n * 4),
    shape = new Float32Array(n * 4);
  creatures.forEach((c, i) => {
    const f = LIFE_FRAMES[c.name],
      a = f.frames[0],
      b = f.frames[1] ?? a;
    rect.set([a[0], a[1], b[0], b[1]], i * 4);
    size.set(f.size, i * 2);
    tone.set([...c.tone, c.sp.rate * (0.85 + 0.3 * rng())], i * 4);
    shape.set([c.h * f.aspect, c.h, c.sp.anim, c.phase], i * 4);
  });
  const iPos = new T.InstancedBufferAttribute(pos, 3),
    iDir = new T.InstancedBufferAttribute(dir, 3);
  iPos.setUsage(T.DynamicDrawUsage);
  iDir.setUsage(T.DynamicDrawUsage);
  g.setAttribute("iPos", iPos);
  g.setAttribute("iDir", iDir);
  g.setAttribute("iRect", new T.InstancedBufferAttribute(rect, 4));
  g.setAttribute("iSize", new T.InstancedBufferAttribute(size, 2));
  g.setAttribute("iTone", new T.InstancedBufferAttribute(tone, 4));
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
  // Pixel nítido de perto; mipmaps sem sangrar (há 4 px de margem por quadro).
  tex.magFilter = T.NearestFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  uniforms.map.value = tex;
  scene.add(mesh);

  function place(c, i) {
    pos[i * 3] = c.x;
    pos[i * 3 + 1] = c.y;
    pos[i * 3 + 2] = c.z;
    dir[i * 3] = Math.sin(c.heading);
    dir[i * 3 + 1] = Math.cos(c.heading);
    dir[i * 3 + 2] = c.activity;
  }
  creatures.forEach((c, i) => {
    if (c.sp.mode === "fly") c.y = c.alt;
    else if (c.sp.mode === "swim") c.y = c.alt;
    else c.y = H(c.x, c.z) + (c.alt || 0) - 0.04;
    c.activity = c.sp.mode === "prop" ? 0 : 0.3;
    place(c, i);
  });
  // Novo destino dentro do território (disco de raio c.radius).
  function roam(c) {
    const a = rng() * Math.PI * 2,
      r = Math.sqrt(rng()) * c.radius;
    c.tx = c.cx + Math.cos(a) * r;
    c.tz = c.cz + Math.sin(a) * r;
  }
  const steer = (c, goal, dt, rate = 3) => {
    let d = goal - c.heading;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    c.heading += d * Math.min(1, dt * rate);
  };
  let clock = 0;
  return {
    creatures,
    mesh,
    uniforms,
    update(dt, cam, reduced, player = cam) {
      if (!reduced) clock += dt;
      uniforms.uTime.value = clock;
      if (reduced || dt <= 0) return;
      dt = Math.min(dt, 0.1);
      const who = player ?? cam;
      for (let i = 0; i < n; i++) {
        const c = creatures[i],
          { mode, react } = c.sp;
        if (mode === "prop") continue;
        // Só anima o entorno do jogador; o resto espera parado e barato.
        const far = (c.x - cam.x) ** 2 + (c.z - cam.z) ** 2;
        if (
          far >
          (mode === "fly" ? 260 * (PLAN / 3) : 150 * (PLAN / 3)) ** 2
        ) continue;
        const t = clock * 0.6 + c.phase,
          px = who.x - c.x,
          pz = who.z - c.z,
          pd = Math.hypot(px, pz),
          home = Math.hypot(c.x - c.cx, c.z - c.cz),
          sense = SENSE[mode] ?? 9,
          noticed =
            pd < sense &&
            Math.abs(who.y - c.y) < (mode === "fly" ? 12 : 4) &&
            home < c.radius * 2.4;
        let speed = 0,
          goal = c.heading;
        c.mood = "";
        if (noticed && react) {
          const toward = Math.atan2(px, pz),
            away = toward + Math.PI;
          c.mood = react;
          if (react === "curious") {
            goal = toward;
            speed = pd > 3.2 ? c.speed * 1.1 : 0;
          } else if (react === "chase") {
            goal = toward;
            speed = pd > 2.4 ? c.speed * 1.35 : 0;
          } else if (react === "shy") {
            goal = away;
            speed = c.speed * (mode === "swim" ? 2.6 : 2.1);
          } else if (react === "hide") {
            speed = 0;
          } else if (react === "scatter") {
            goal = away;
            speed = c.speed * 1.5;
            c.lift = Math.min(14, c.lift + dt * 9);
          }
        } else if (mode === "wander" || mode === "hover") {
          if (c.state === "idle") {
            c.wait -= dt;
            if (c.wait <= 0) {
              roam(c);
              c.state = "move";
            }
          } else {
            const dx = c.tx - c.x,
              dz = c.tz - c.z;
            goal = Math.atan2(dx, dz);
            speed = c.speed;
            if (Math.hypot(dx, dz) < 0.7) {
              c.state = "idle";
              c.wait = 1.2 + rng() * 4;
            }
          }
        } else if (mode === "patrol") {
          // Ronda: segue um ponto que gira no anel de vigia.
          c.ring = (c.ring ?? c.phase) + (c.turn * c.speed * dt) / c.radius;
          const tx = c.cx + Math.cos(c.ring) * c.radius,
            tz = c.cz + Math.sin(c.ring) * c.radius;
          goal = Math.atan2(tx - c.x, tz - c.z);
          speed = c.speed * (Math.hypot(tx - c.x, tz - c.z) > 1 ? 1.15 : 0.8);
        } else {
          // Nado e voo: círculos largos que respiram, com coleira elástica.
          goal =
            c.heading +
            c.turn * (c.speed / c.radius) * (0.7 + 0.5 * Math.sin(t * 0.37));
          speed = c.speed;
          if (home > c.radius * 1.6) goal = Math.atan2(c.cx - c.x, c.cz - c.z);
        }
        if (mode !== "fly" || !noticed) c.lift = Math.max(0, c.lift - dt * 2);
        // Coleira: quem se afastou demais do território volta para casa.
        if (home > c.radius * 2.6) {
          goal = Math.atan2(c.cx - c.x, c.cz - c.z);
          speed = Math.max(speed, c.speed);
        }
        steer(c, goal, dt, mode === "fly" ? 1.6 : 4);
        c.activity +=
          ((speed > 0 ? 1 : 0.15) - c.activity) * Math.min(1, dt * 4);
        if (c.name === "caracol" && Math.sin(t * 0.5) > 0.4) speed = 0;
        let nx = c.x + Math.sin(c.heading) * speed * dt,
          nz = c.z + Math.cos(c.heading) * speed * dt;
        if (mode === "fly") {
          c.y = c.alt + c.lift + Math.sin(t * 0.8) * 2.5;
          c.y = Math.max(c.y, H(nx, nz) + 8);
        } else if (mode === "swim") {
          const floor = H(nx, nz);
          if (floor > -1.6) {
            c.heading += Math.PI * 0.75;
            place(c, i);
            continue;
          }
          c.y = Math.min(
            -0.55,
            Math.max(floor + 0.6, c.alt + Math.sin(t) * 0.4),
          );
        } else if (speed > 0) {
          const ground = H(nx, nz);
          if (ground < 0.6 || blocked(nx, ground, nz, 0.5, 1.2)) {
            c.heading += Math.PI * (0.6 + 0.3 * c.turn);
            c.state = "idle";
            c.wait = 0.4;
            place(c, i);
            continue;
          }
          c.y = ground + (c.alt || 0) - 0.04;
        }
        if (speed > 0 || mode === "fly" || mode === "swim") {
          c.x = nx;
          c.z = nz;
        }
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

// Climas: cor, tamanho (px a 10 m), deriva (m/s), rodopio, brilho, opacidade,
// névoa (cor/perto/longe), zênite do céu, cor e intensidade da luz ambiente.
// Regras de conforto: névoa nunca começa a menos de 28 m (fora d'água), cor
// de névoa com luminância < 0,9 (sem estourar para branco) e opacidade das
// partículas ≤ 0,8 — o clima se sente, mas não cega a câmera.
// ESCALA ÉPICA: as distâncias de clima escalam com o mundo (×PLAN/3) —
// a nevasca continua abraçando o operador na mesma proporção do mapa.
const climate = (
  color,
  size,
  drift,
  swirl,
  glow,
  alpha,
  fog,
  near,
  far,
  sky,
  light,
  lux,
) => ({
  color,
  size,
  drift,
  swirl,
  glow,
  alpha,
  fog,
  near: near * (PLAN / 3),
  far: far * (PLAN / 3),
  sky,
  light,
  lux,
});
export const CLIMATES = {
  // Planície: brisa lateral e pólen dourado sob sol aberto.
  campo: climate(
    "#fff2a0",
    24,
    [1.1, 0.12, 0.45],
    1.1,
    0.6,
    0.6,
    "#c6e3da",
    150,
    540,
    "#529fc2",
    "#fff9e6",
    1,
  ),
  // Algodão Doce: flocos de açúcar rosados descendo devagar, céu rosado.
  doce: climate(
    "#ffc6e2",
    30,
    [0.25, -0.35, 0.15],
    0.7,
    1,
    0.72,
    "#efcfdc",
    110,
    470,
    "#c486c9",
    "#fff0f6",
    1.02,
  ),
  // Gelado: nevasca inclinada, névoa azul-fria; luz clara porém contida.
  gelo: climate(
    "#ffffff",
    38,
    [1.6, -3.4, 0.6],
    1.6,
    0,
    0.8,
    "#c3d8e4",
    48,
    300,
    "#7fa9cc",
    "#e6f2ff",
    0.96,
  ),
  // Floresta Negra: breu, névoa densa e vaga-lumes violeta.
  bosque: climate(
    "#c9a8ff",
    20,
    [0.05, 0.08, 0.05],
    1.2,
    1,
    0.8,
    "#55606b",
    30,
    210,
    "#3a4d63",
    "#a9b3c7",
    0.7,
  ),
  // Pântano: neblina esverdeada rente ao chão e luzes de brejo.
  brejo: climate(
    "#d9ff9a",
    24,
    [0.05, 0.1, 0.04],
    1.3,
    1,
    0.8,
    "#7e9183",
    34,
    230,
    "#5c7d78",
    "#d3e3c8",
    0.82,
  ),
  // Fogo: brasas subindo, fumaça alaranjada, luz quente e mais baixa.
  fogo: climate(
    "#ff8a2a",
    24,
    [0.4, 2.4, 0.15],
    1.1,
    1,
    0.8,
    "#b27a62",
    50,
    290,
    "#8a4d48",
    "#ffc9a0",
    0.9,
  ),
  // Baldias: poeira soprada de lado, ar seco e sépia.
  baldio: climate(
    "#e8c890",
    26,
    [3.4, 0.15, 1.2],
    0.5,
    0,
    0.55,
    "#dcc49a",
    95,
    420,
    "#7aa6c4",
    "#fff1d6",
    1.04,
  ),
  // Rocha Vermelha: poeira avermelhada em redemoinho no desfiladeiro.
  rocha: climate(
    "#f0a080",
    22,
    [1.8, 0.3, -0.6],
    1.4,
    0,
    0.5,
    "#d3a896",
    80,
    400,
    "#6f98bf",
    "#ffe2d2",
    0.98,
  ),
  // Grutas de Geleca: bolhas verdes subindo.
  geleca: climate(
    "#9effc4",
    22,
    [0, 0.6, 0],
    1,
    1,
    0.7,
    "#a6c9b5",
    80,
    380,
    "#5a9aa6",
    "#e0ffe8",
    0.95,
  ),
  // Ilhas Brilhantes: faíscas de cristal cintilando.
  brilho: climate(
    "#e6c8ff",
    20,
    [0.3, 0.2, 0.2],
    1.6,
    1,
    0.75,
    "#c9d5ef",
    120,
    520,
    "#6f8ed6",
    "#f3ecff",
    1.03,
  ),
  nuvem: climate(
    "#ffffff",
    30,
    [1.4, 0, 0.6],
    0.4,
    0,
    0.22,
    "#e2dcef",
    140,
    560,
    "#8fb0e0",
    "#fffaf2",
    1.04,
  ),
  mar: climate(
    "#ffffff",
    14,
    [1.2, 0.15, 0.6],
    0.7,
    0.3,
    0.25,
    "#c3e1dd",
    150,
    540,
    "#4f9cc4",
    "#fff9e6",
    1,
  ),
  fundo: climate(
    "#d8fff8",
    18,
    [0.1, 1.2, 0.05],
    1.2,
    0.4,
    0.7,
    "#579b9b",
    3,
    42,
    "#2f6f7a",
    "#bfe9e6",
    0.85,
  ),
};
const REGION_CLIMATE = {
  "Terras Gramadas": "campo",
  "Bosque das Amoras": "campo",
  "Floresta Negra": "bosque",
  Pântano: "brejo",
  "Reino de Fogo": "fogo",
  "Terras Baldias": "baldio",
  "Baía dos Ladrões": "baldio",
  "Passagem da Rocha Vermelha": "rocha",
  "Grutas de Geleca": "geleca",
  "Floresta de Algodão Doce": "doce",
  "Cordilheira Gelada": "gelo",
  "Reino Nuvem": "nuvem",
  "Mar de Ooo": "mar",
  "Recifes de Ooo": "fundo",
  "Ilha do Templo": "mar",
  "Ilha do Vapor": "mar",
  "Ilhas Brilhantes": "brilho",
};
export function climateAt(x, y, z, underwater = false) {
  if (underwater) return "fundo";
  if (y > 48 && habitatAt(x, z) !== "ice") return "nuvem";
  return REGION_CLIMATE[regionAt(x, y, z)] ?? "campo";
}

const BOX_SIZE = { x: 76, y: 44, z: 76 };
function weather(scene) {
  const N = 900,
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
    skyTone = new T.Color(CLIMATES.campo.sky),
    lightTone = new T.Color(CLIMATES.campo.light),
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
    skyTone,
    lightTone,
    current,
    update(time, reduced, player) {
      this.player = player;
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
      for (const key of ["size", "swirl", "glow", "alpha", "lux"])
        current[key] += (goal[key] - current[key]) * k;
      skyTone.lerp(target.set(goal.sky), k);
      lightTone.lerp(target.set(goal.light), k);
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
      // Movimento reduzido: partículas paradas e mais discretas.
      u.uAlpha.value = current.alpha * (this.reduced ? 0.55 : 1);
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
      animals.update(dt, p, this.reduced, this.player);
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
