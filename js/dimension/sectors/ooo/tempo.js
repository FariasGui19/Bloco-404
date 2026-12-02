// CICLO DIA/TARDE/NOITE das Terras Gramadas (Prioridade 2 — estado central
// de ambiente). Um relógio de fase (0..1 do ciclo) dirige: cores do céu
// (zênite/meio/vala), névoa, luz (hemi), posição do sol no shader do céu,
// estrelas e lua crescente. A noite também abre a janela do evento raro do
// Operador Nulo (anomalia.js).
//
// Regras do projeto respeitadas: ZERO alocação por frame (cores/vetores são
// prealocados e mutados), PRNG próprio determinístico para as estrelas, e o
// clock do mundo nunca congela (reduced-motion não para o tempo — só câmera).
//
// Paletas ancoradas nas artes de direção:
//   tarde → arte/direcao/gramadas-tarde-9x16.png  (âmbar/creme)
//   noite → arte/direcao/gramadas-noite-anomalia.png (índigo + lua crescente)
//
// ===== PARÂMETROS (ajuste aqui) =====
export const PARAMS_TEMPO = {
  ciclo: 480, // segundos por dia completo (8 min em TEMPO REAL: noite ~5,4 min após a chegada)
  inicio: 0.08, // frac inicial (manhã)
  diaFim: 0.5, // fim do dia / começo da tarde
  tardeFim: 0.68, // fim da tarde / começo da noite
  amanhecer: 0.025, // a noite termina aqui (após o wrap 1→0)
  transicao: 0.05, // meia-largura das transições (fração do ciclo)
  solElevMax: 0.74, // altura normalizada do sol ao meio-dia
  estrelas: 380, // nº de estrelas (1 draw)
  tamanhoEstrela: 2.1,
  raioEstrelas: 1120, // dentro da cúpula (1200)
  paleta: {
    dia: {
      zen: "#529fc2",
      mid: "#86cbd6",
      fog: "#c6e3da",
      luz: "#fff9e6",
      sol: "#ffedb6",
    },
    tarde: {
      zen: "#8f7fc0",
      mid: "#e8a96b",
      fog: "#eec98f",
      luz: "#ffd9a8",
      sol: "#ffd9a0",
    },
    noite: {
      zen: "#0d1030",
      mid: "#1a2140",
      fog: "#1a2140",
      luz: "#a9b4ff",
      sol: "#8fa8ff",
    },
  },
  lux: { tarde: 0.16, noite: 0.52 }, // queda de hemi por peso de fase
};
import * as T from "../../../vendor/three.module.js";
import { ECOS } from "./ecossistema.js";

// PRNG determinístico (mesma convenção do projeto: layout nunca muda entre
// execuções — nada de Math.random para posições de mundo).
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// TEMPO: singleton lido por scene.js / anomalia.js — mutado no update,
// nada de objetos novos por frame.
export const TEMPO = {
  frac: PARAMS_TEMPO.inicio,
  fase: "dia",
  tardeM: 0, // peso da tarde (0..1)
  noiteM: 0, // peso da noite (0..1)
  luzMundo: 1, // fator de luz da fase (mundo flat escurece junto)
  estrelasM: 0, // opacidade das estrelas/lua
  luxMul: 1, // multiplicador da luz ambiente (scene.js)
  solInt: 1, // presença do disco solar no céu (shader)
  solDir: null, // Vector3 prealocado no criar
  fogCor: null, // Colors prealocados no criar (consumidos pelo scene.js)
  luzCor: null,
  zenCor: null,
  midCor: null,
};

export function criarTempo(sky, luz) {
  const P = PARAMS_TEMPO,
    U = sky.material.uniforms;
  // uniforms novos do céu: direção e presença do sol (antes eram fixos no FS)
  if (!U.uSolDir) U.uSolDir = { value: new T.Vector3(-0.52, 0.52, -0.79).normalize() };
  if (!U.uSolInt) U.uSolInt = { value: 1 };
  // paleta pré-convertida uma única vez
  const cor = {};
  for (const fase of ["dia", "tarde", "noite"])
    cor[fase] = {
      zen: new T.Color(P.paleta[fase].zen),
      mid: new T.Color(P.paleta[fase].mid),
      fog: new T.Color(P.paleta[fase].fog),
      luz: new T.Color(P.paleta[fase].luz),
    };
  TEMPO.solDir = new T.Vector3(-0.52, 0.52, -0.79).normalize();
  TEMPO.fogCor = cor.dia.fog.clone();
  TEMPO.luzCor = cor.dia.luz.clone();
  TEMPO.zenCor = cor.dia.zen.clone();
  TEMPO.midCor = cor.dia.mid.clone();
  const lua = criarLua();
  const estrelas = criarEstrelas();
  sky.add(estrelas.pontos);
  sky.add(lua.mesh);
  // Lua oposta ao sol (nasce quando ele se põe): direção fixa, segue a cúpula.
  const dirLua = new T.Vector3(0.42, 0.58, -0.7).normalize();
  lua.mesh.position.copy(dirLua).multiplyScalar(P.raioEstrelas - 40);
  lua.mesh.lookAt(0, 0, 0);

  function criarEstrelas() {
    const n = P.estrelas,
      pos = new Float32Array(n * 3),
      rnd = mulberry32(4040909); // seed própria — não desloca flora/vilas
    for (let i = 0; i < n; i++) {
      // hemisfério superior (y > 0.06) a raio fixo: céu fechado no chão
      let x = 0,
        y = 0,
        z = 0;
      do {
        x = rnd() * 2 - 1;
        y = rnd() * 0.94 + 0.06;
        z = rnd() * 2 - 1;
      } while (x * x + y * y + z * z > 1 || y < 0.06);
      const r = P.raioEstrelas / Math.hypot(x, y, z);
      pos[i * 3] = x * r;
      pos[i * 3 + 1] = y * r;
      pos[i * 3 + 2] = z * r;
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    const m = new T.PointsMaterial({
      color: 0xcfe0ff,
      size: P.tamanhoEstrela,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    const pontos = new T.Points(g, m);
    pontos.renderOrder = -9;
    pontos.frustumCulled = false;
    return { pontos, dispose() { g.dispose(); m.dispose(); } };
  }

  function criarLua() {
    // Textura procedural: disco pálido + recorte crescente (sem arquivos).
    let tex = null,
      mat = null;
    if (typeof document !== "undefined") {
      const cv = document.createElement("canvas");
      cv.width = cv.height = 128;
      const g2 = cv.getContext("2d");
      const brilho = g2.createRadialGradient(64, 64, 10, 64, 64, 62);
      brilho.addColorStop(0, "rgba(190,205,245,0.5)");
      brilho.addColorStop(1, "rgba(190,205,245,0)");
      g2.fillStyle = brilho;
      g2.fillRect(0, 0, 128, 128);
      g2.fillStyle = "#e8ecf8";
      g2.beginPath();
      g2.arc(64, 64, 30, 0, 7);
      g2.fill();
      g2.globalCompositeOperation = "destination-out";
      g2.beginPath();
      g2.arc(78, 56, 26, 0, 7);
      g2.fill();
      tex = new T.CanvasTexture(cv);
      mat = new T.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
      });
    } else {
      // fallback sem DOM (testes node): disco pálido simples
      mat = new T.MeshBasicMaterial({
        color: 0xe8ecf8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
      });
    }
    const mesh = new T.Mesh(new T.PlaneGeometry(64, 64), mat);
    mesh.renderOrder = -9;
    mesh.frustumCulled = false;
    return { mesh, dispose() { if (tex) tex.dispose(); mat.dispose(); mesh.geometry.dispose(); } };
  }

  return {
    update(dt) {
      // O clock do mundo NUNCA congela (reduced-motion não para o tempo).
      const C = P.ciclo;
      TEMPO.frac = (TEMPO.frac + dt / C) % 1;
      const f = TEMPO.frac,
        w = P.transicao;
      // A noite cruza o wrap (1→0): só a fatia pós-wrap (f < amanhecer) é
      // deslocada +1 para dentro da janela da noite estendida.
      const f2 = f < P.amanhecer ? f + 1 : f,
        alvoraca = P.amanhecer + 1;
      TEMPO.noiteM =
        sstep(P.tardeFim - w, P.tardeFim + w, f2) *
        (1 - sstep(alvoraca - w, alvoraca + w, f2));
      TEMPO.tardeM = Math.max(
        0,
        sstep(P.diaFim - w, P.diaFim + w, f) * (1 - TEMPO.noiteM),
      );
      TEMPO.fase =
        TEMPO.noiteM > 0.5 ? "noite" : TEMPO.tardeM > 0.5 ? "tarde" : "dia";
      // Luz e disco solar
      TEMPO.luxMul = 1 - TEMPO.tardeM * P.lux.tarde - TEMPO.noiteM * P.lux.noite;
      TEMPO.solInt = 1 - TEMPO.noiteM;
      TEMPO.estrelasM = Math.max(0, (TEMPO.noiteM - 0.55) / 0.45);
      // Sol: arco leste→oeste durante o dia; à noite o shader apaga (solInt 0)
      const t = Math.min(
          1,
          Math.max(0, (f - P.amanhecer) / (P.diaFim - P.amanhecer)),
        ),
        elev = Math.sin(Math.PI * t) * P.solElevMax + 0.08;
      TEMPO.solDir
        .set(Math.cos(Math.PI * t) * -0.82, elev, -0.34)
        .normalize();
      U.uSolDir.value.copy(TEMPO.solDir);
      U.uSolInt.value = TEMPO.solInt;
      luz.sun.position.copy(TEMPO.solDir).multiplyScalar(120);
      // Cores da fase (mutação in-place — zero alocação)
      TEMPO.fogCor
        .copy(cor.dia.fog)
        .lerp(cor.tarde.fog, TEMPO.tardeM)
        .lerp(cor.noite.fog, TEMPO.noiteM);
      TEMPO.luzCor
        .copy(cor.dia.luz)
        .lerp(cor.tarde.luz, TEMPO.tardeM)
        .lerp(cor.noite.luz, TEMPO.noiteM);
      TEMPO.zenCor
        .copy(cor.dia.zen)
        .lerp(cor.tarde.zen, TEMPO.tardeM)
        .lerp(cor.noite.zen, TEMPO.noiteM);
      TEMPO.midCor
        .copy(cor.dia.mid)
        .lerp(cor.tarde.mid, TEMPO.tardeM)
        .lerp(cor.noite.mid, TEMPO.noiteM);
      // LUZ DO MUNDO FLAT: o chão/vegetação não são iluminados (Basic +
      // vertexColors, look toon) — a noite escurce o mundo INTEIRO por este
      // fator (scene.js aplica no material e nos shaders de sprite). A chuva
      // escurce um pouco mais (céu de tempestade).
      TEMPO.luzMundo =
        (1 - TEMPO.tardeM * P.lux.tarde * 0.6 - TEMPO.noiteM * P.lux.noite * 1.42) *
        (1 - ECOS.cinza * 0.35);
      // Céu noturno: estrelas e lua crescem com a noite (2 draws, opacidade 0
      // de dia — transparente com opacidade 0 é descartado cedo pela GPU).
      estrelas.pontos.material.opacity = TEMPO.estrelasM;
      lua.mesh.material.opacity = TEMPO.estrelasM * 0.95;
    },
    estado() {
      return {
        frac: +TEMPO.frac.toFixed(3),
        fase: TEMPO.fase,
        tardeM: +TEMPO.tardeM.toFixed(3),
        noiteM: +TEMPO.noiteM.toFixed(3),
        estrelasM: +TEMPO.estrelasM.toFixed(3),
        luxMul: +TEMPO.luxMul.toFixed(3),
        solInt: +TEMPO.solInt.toFixed(3),
      };
    },
    // QA/console: forçar uma fase ("dia"|"tarde"|"noite")
    forcarFase(fase) {
      TEMPO.frac = fase === "noite" ? 0.82 : fase === "tarde" ? 0.58 : 0.2;
    },
    dispose() {
      sky.remove(estrelas.pontos);
      sky.remove(lua.mesh);
      estrelas.dispose();
      lua.dispose();
    },
  };
}
