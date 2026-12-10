// ANOMALIA DO OPERADOR NULO (Prioridade 2 — eventos raros ligados à lore).
// À noite, com chance baixa (~1 por noite), um QUADRO DE GLITCH abre no céu
// NNE: blocos de estrelas embaralhados (RGB), linha de varredura rasgada e a
// silhueta do NEXO-04 flutuando dentro. Some ao amanhecer. Nada de colisão,
// nada de update pesado: um plano com shader + um sprite, visíveis só no
// evento (visible=false fora dele — zero draw quando não há anomalia).
// Referência visual: arte/direcao/gramadas-noite-anomalia.png.
//
// ===== PARÂMETROS (ajuste aqui) =====
export const PARAMS_ANOMALIA = {
  pos: [150, 132, -520], // quadro no céu NNE (material sem fog — "fora" da atmosfera)
  w: 110, // largura do quadro
  h: 58, // altura do quadro
  chancePorSeg: 1 / 300, // noite tem ~204 s → ~0,68 evento por noite
  durMin: 45, // duração do evento (s)
  durMax: 80,
  rampa: 2.2, // 1/s — velocidade do fade in/out da força
  bob: 5, // amplitude do flutuar do NEXO
};
import * as T from "../../../vendor/three.module.js";

export function criarAnomalia(scene) {
  const P = PARAMS_ANOMALIA;
  const geo = new T.PlaneGeometry(P.w, P.h),
    mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTempo: { value: 0 }, uForca: { value: 0 } },
      vertexShader:
        "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `
        uniform float uTempo,uForca;varying vec2 vUv;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
        void main(){
          vec2 g=vUv*vec2(26.,13.);
          vec2 id=floor(g);
          // blocos que re-rolam em duas velocidades: estática viva
          float on=step(.42,h(id*1.7+floor(uTempo*vec2(3.,7.))));
          on*=.55+.45*step(.3,h(id+floor(uTempo*.5)));
          vec3 cor=vec3(.9);
          cor=mix(cor,vec3(1.,.25,.3),step(.66,h(id+3.1)));
          cor=mix(cor,vec3(.3,.85,1.),step(.8,h(id+7.7)));
          // linha de varredura rasgada cruzando o quadro
          float tear=step(abs(vUv.y-.5-.08*sin(uTempo*.9)),.014);
          // borda suave para o quadro não nascer quadrado seco
          vec2 b=min(vUv,1.-vUv);
          float borda=smoothstep(0.,.09,min(b.x,b.y));
          float a=(on*.85+tear*.6)*borda*uForca;
          gl_FragColor=vec4(cor,a);
        }`,
    }),
    quadro = new T.Mesh(geo, mat);
  quadro.position.set(P.pos[0], P.pos[1], P.pos[2]);
  quadro.lookAt(0, 40, 0); // encara o fort
  quadro.renderOrder = -8;
  quadro.frustumCulled = false;
  quadro.visible = false;
  scene.add(quadro);

  // Silhueta do NEXO-04: sprite de canvas procedural (sem arquivo). Sem DOM
  // (testes node) o sprite não nasce — o quadro de glitch ainda existe.
  let nexo = null,
    nexoTex = null;
  if (typeof document !== "undefined") {
    const cv = document.createElement("canvas");
    cv.width = 96;
    cv.height = 128;
    const g = cv.getContext("2d");
    g.shadowColor = "rgba(140,230,255,0.9)";
    g.shadowBlur = 14;
    g.fillStyle = "#eef4ff";
    g.beginPath();
    g.arc(48, 30, 15, 0, 7);
    g.fill(); // cabeça
    g.fillRect(34, 46, 28, 44); // tronco
    g.fillRect(37, 92, 9, 26); // pernas
    g.fillRect(52, 92, 9, 26);
    g.fillRect(24, 50, 10, 26); // braços
    g.fillRect(64, 50, 10, 26);
    g.shadowBlur = 0;
    g.fillStyle = "#0b0f24";
    g.fillRect(41, 26, 5, 7); // olhos
    g.fillRect(52, 26, 5, 7);
    g.fillStyle = "#8ce6ff";
    g.fillRect(46, 10, 3, 8); // antena
    // glifos flutuando ao redor
    for (const [x, y, s] of [
      [16, 40, 5],
      [80, 52, 6],
      [22, 84, 4],
      [74, 92, 5],
    ])
      g.fillRect(x, y, s, s);
    nexoTex = new T.CanvasTexture(cv);
    nexo = new T.Sprite(
      new T.SpriteMaterial({
        map: nexoTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
      }),
    );
    nexo.position.set(P.pos[0] - 10, P.pos[1] - 6, P.pos[2] + 14);
    nexo.scale.set(16, 21, 1);
    nexo.renderOrder = -7;
    nexo.visible = false;
    scene.add(nexo);
  }

  const st = { ativo: false, restante: 0, forca: 0, cooldown: 0 };
  return {
    update(time, dt, TEMPO_) {
      st.cooldown = Math.max(0, st.cooldown - dt);
      // Agendamento: só de noite, chance por segundo, cooldown entre eventos.
      if (
        !st.ativo &&
        st.cooldown <= 0 &&
        TEMPO_.noiteM > 0.85 &&
        Math.random() < dt * P.chancePorSeg
      ) {
        st.ativo = true;
        st.restante = P.durMin + Math.random() * (P.durMax - P.durMin);
      }
      if (st.ativo) {
        st.restante -= dt;
        if (st.restante <= 0 || TEMPO_.noiteM < 0.5) {
          st.ativo = false;
          st.cooldown = 90; // não re-abre na mesma hora da noite
        }
      }
      // Fade suave (lerp exponencial — sem alocação).
      st.forca +=
        ((st.ativo ? 1 : 0) - st.forca) * Math.min(1, dt * P.rampa * 3);
      const vis = st.forca > 0.015;
      quadro.visible = vis;
      if (vis) {
        mat.uniforms.uTempo.value = time;
        mat.uniforms.uForca.value = st.forca;
        if (nexo) {
          nexo.visible = true;
          nexo.position.y = P.pos[1] - 6 + Math.sin(time * 0.7) * P.bob;
          nexo.material.opacity = st.forca * (0.72 + 0.28 * Math.sin(time * 2.3));
        }
      } else if (nexo) nexo.visible = false;
    },
    forca() {
      return st.forca; // leitura barata por frame (estado() só p/ QA)
    },
    estado() {
      return {
        ativo: st.ativo,
        forca: +st.forca.toFixed(3),
        restante: +st.restante.toFixed(1),
      };
    },
    forcar(segundos = 60) {
      st.ativo = true;
      st.restante = segundos;
    },
    dispose() {
      scene.remove(quadro);
      geo.dispose();
      mat.dispose();
      if (nexo) {
        scene.remove(nexo);
        nexoTex.dispose();
        nexo.material.dispose();
      }
    },
  };
}
