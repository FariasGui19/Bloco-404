// SOM AMBIENTE das Terras Gramadas — 100% procedural (WebAudio, sem arquivos
// de áudio): vento contínuo (ruído marrom filtrado com rajada audível), água
// da lagoa (ruído grave que cresce perto da margem), CHUVA (camada que segue
// o ECOS, abafada com filtro grave sob abrigo/copa) e pássaros (frases de
// 2–4 notas em pool de 4 vozes — calados à noite e na tempestade). O contexto
// nasce no PRIMEIRO gesto do jogador (política de autoplay) e o volume
// desvanece com a distância ao fort (mesmo raio da vida). Nada é alocado por
// frame: o update só faz lerp de .value; as frases dos pássaros reusam o pool.
//
// ===== PARÂMETROS (ajuste aqui) =====
export const PARAMS_AUDIO = {
  volume: 0.16, // volume mestre (0–1)
  vento: 0.14, // ganho base do vento
  ventoVar: 0.1, // quanto o vento respira com a proximidade
  agua: 0.1, // ganho máx da água junto à margem
  frasePeriodo: 2600, // ms entre frases de pássaros
  notasVoz: 0.05, // ganho pico de cada nota de pássaro
  chuva: 0.2, // ganho máx da camada de chuva (×chuvaReg)
  chuvaFiltro: 1500, // corte do filtro da chuva ao ar livre
  abrigoFiltro: 460, // corte sob abrigo (copa filtra os pingos)
  abrigoMul: 0.32, // quanta chuva se ouve sob abrigo
  coruja: 0.06, // pico do pio da coruja (noite limpa)
  sapo: 0.09, // pico da coaxada (margem, noite/chuva)
  anomalia: 0.12, // zumbido do quadro de glitch (×força)
};
import { TREEFORT_GLB } from "./treefort-glb-data.js";
import { RAIO_VIDA } from "./anim.js";
import { ECOS } from "./ecossistema.js";

export function criarAudio() {
  const P = PARAMS_AUDIO,
    TK = TREEFORT_GLB.trunk,
    LG = TREEFORT_GLB.lagoon;
  let ctx = null,
    master = null,
    barkO = null,
    barkG = null,
    ventoG = null,
    aguaG = null,
    chuvaG = null,
    chuvaLp = null,
    corujaG = null,
    sapoG = null,
    anomG = null,
    noite = 0,
    pAguaN = 0, // proximidade da margem (cache p/ as frases dos sapos)
    voices = [],
    timer = null,
    started = false,
    nivel = 0;

  function ruido(segundos, escuridao) {
    // ruído marrom (escuridao 0.02): grave e macio, sem chiado
    const n = Math.floor(ctx.sampleRate * segundos),
      b = ctx.createBuffer(1, n, ctx.sampleRate),
      d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + escuridao * w) / (1 + escuridao);
      d[i] = last * 3.2;
    }
    return b;
  }

  function iniciar() {
    if (started) return;
    started = true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return;
    }
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    // VENTO: ruído → passa-banda com rajada audível (LFO lento no corte)
    const v = ctx.createBufferSource();
    v.buffer = ruido(2, 0.02);
    v.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 340;
    bp.Q.value = 0.7;
    ventoG = ctx.createGain();
    ventoG.gain.value = P.vento;
    v.connect(bp);
    bp.connect(ventoG);
    ventoG.connect(master);
    v.start();
    const lfo = ctx.createOscillator(),
      lg = ctx.createGain();
    lfo.frequency.value = 0.13;
    lg.gain.value = 150;
    lfo.connect(lg);
    lg.connect(bp.frequency);
    lfo.start();
    // ÁGUA: ruído mais grave, ganho cresce junto à margem da lagoa
    const a = ctx.createBufferSource();
    a.buffer = ruido(1.7, 0.03);
    a.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 430;
    aguaG = ctx.createGain();
    aguaG.gain.value = 0;
    a.connect(lp);
    lp.connect(aguaG);
    aguaG.connect(master);
    a.start();
    // CHUVA: ruído claro → passa-baixa (abre/fecha sob abrigo) → ganho segue
    // o chuvaReg do ECOS. Nasce sempre (1 fonte), ganho 0 no céu limpo.
    const r = ctx.createBufferSource();
    r.buffer = ruido(1.9, 0.9);
    r.loop = true;
    chuvaLp = ctx.createBiquadFilter();
    chuvaLp.type = "lowpass";
    chuvaLp.frequency.value = P.chuvaFiltro;
    chuvaG = ctx.createGain();
    chuvaG.gain.value = 0;
    r.connect(chuvaLp);
    chuvaLp.connect(chuvaG);
    chuvaG.connect(master);
    r.start();
    // PÁSSAROS: pool de 4 vozes pré-criadas (sem alocação nas frases)
    for (let i = 0; i < 4; i++) {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = 2050 + i * 340 + Math.random() * 220;
      g.gain.value = 0;
      o.connect(g);
      g.connect(master);
      o.start();
      voices.push({ o, g, f: o.frequency.value });
    }
    // CORUJA: pio grave de duas notas (uma voz dedicada)
    const ow = ctx.createOscillator();
    ow.type = "sine";
    ow.frequency.value = 392;
    corujaG = ctx.createGain();
    corujaG.gain.value = 0;
    ow.connect(corujaG);
    corujaG.connect(master);
    ow.start();
    // SAPO: coaxada grave (voz dedicada, triplo pulso na frase)
    const sk = ctx.createOscillator();
    sk.type = "triangle";
    sk.frequency.value = 128;
    sapoG = ctx.createGain();
    sapoG.gain.value = 0;
    sk.connect(sapoG);
    sapoG.connect(master);
    sk.start();
    // ANOMALIA: zumbido desafinado de duas serras graves (quadro de glitch)
    const a1 = ctx.createOscillator(),
      a2 = ctx.createOscillator(),
      aLp = ctx.createBiquadFilter();
    a1.type = "sawtooth";
    a1.frequency.value = 55;
    a2.type = "sawtooth";
    a2.frequency.value = 57.3;
    aLp.type = "lowpass";
    aLp.frequency.value = 240;
    anomG = ctx.createGain();
    anomG.gain.value = 0;
    a1.connect(aLp);
    a2.connect(aLp);
    aLp.connect(anomG);
    anomG.connect(master);
    a1.start();
    a2.start();
    // LATIDO DO BOLT: voz dedicada (quadrada curta, 2 notas) — a anomalia
    // e o primeiro contato o fazem latir (companion.js sinaliza).
    barkO = ctx.createOscillator();
    barkO.type = "square";
    barkO.frequency.value = 480;
    barkG = ctx.createGain();
    barkG.gain.value = 0;
    barkO.connect(barkG);
    barkG.connect(master);
    barkO.start();
    timer = setInterval(frase, P.frasePeriodo);
  }

  // Uma frase: pássaros de dia; coruja de noite limpa; sapos na margem
  // (noite ou chuva). Tudo no mesmo relógio de frases e pool — zero alocação.
  function frase() {
    if (!ctx || ctx.state !== "running") return;
    const t0c = ctx.currentTime + 0.05;
    // CORUJA: só de noite, céu aberto, com a caçada ativa — pio duplo
    if (noite > 0.6 && ECOS.chuvaReg < 0.5) {
      const g = P.coruja * nivel,
        f = 380 + Math.random() * 30;
      for (let k = 0; k < 2; k++) {
        const t = t0c + k * 0.34;
        corujaG.gain.setValueAtTime(0.0001, t);
        corujaG.gain.exponentialRampToValueAtTime(g, t + 0.05);
        corujaG.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
        corujaG.frequency.setValueAtTime(f, t);
        corujaG.frequency.exponentialRampToValueAtTime(f * 0.82, t + 0.22);
      }
      return;
    }
    // SAPO: coaxada tripla perto da margem (noite ou chuva leve)
    if (noite > 0.45 || ECOS.chuvaReg > 0.3) {
      const g = P.sapo * pAguaN * (0.6 + 0.4 * Math.min(1, ECOS.chuvaReg * 2));
      if (g > 0.005) {
        for (let k = 0; k < 3; k++) {
          const t = t0c + k * 0.11;
          sapoG.gain.setValueAtTime(0.0001, t);
          sapoG.gain.exponentialRampToValueAtTime(g, t + 0.02);
          sapoG.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
        }
        return;
      }
    }
    // Pássaros dormem à noite e se calam na tempestade (sistema, não aleatório).
    if (noite > 0.6 || ECOS.chuvaReg > 0.7) return;
    const v = voices[(Math.random() * voices.length) | 0],
      t0 = ctx.currentTime + 0.05,
      notas = 2 + ((Math.random() * 3) | 0);
    for (let k = 0; k < notas; k++) {
      const t = t0 + k * 0.16 + Math.random() * 0.04,
        f = v.f * (0.9 + Math.random() * 0.3);
      v.o.frequency.setValueAtTime(f, t);
      v.o.frequency.exponentialRampToValueAtTime(f * 1.45, t + 0.05);
      v.o.frequency.exponentialRampToValueAtTime(f * 0.85, t + 0.11);
      v.g.gain.setValueAtTime(0.0001, t);
      v.g.gain.exponentialRampToValueAtTime(P.notasVoz, t + 0.02);
      v.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    }
  }

  const unlock = () => {
    iniciar();
    if (ctx && ctx.state === "suspended") ctx.resume();
  };
  // O contexto de áudio só pode nascer num gesto do usuário (autoplay):
  // o primeiro clique/tecla liga o som — ignorado se já iniciado.
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });

  return {
    update(c, sobAbrigo = false, noiteM = 0, forcaAnomalia = 0) {
      if (!ctx) return;
      noite = noiteM;
      const df = Math.hypot(c.x - TK.x, c.z - TK.z),
        perto = Math.max(0, 1 - df / RAIO_VIDA),
        dl = Math.hypot((c.x - LG.x) / LG.rx, (c.z - LG.z) / LG.rz),
        pAgua = Math.max(0, 1 - Math.max(0, dl - 0.6) / 1.6);
      nivel += (perto - nivel) * 0.03; // fade sem cliques
      pAguaN = pAgua; // cache p/ as frases dos sapos
      master.gain.value = P.volume * nivel;
      // Vento ganha corpo com a chuva (ECOS), além da rajada de proximidade.
      ventoG.gain.value = P.vento + P.ventoVar * nivel + 0.09 * ECOS.chuvaReg;
      aguaG.gain.value = P.agua * pAgua * nivel;
      // Chuva: ganho segue o clima; sob a copa abafa (ganho ×abrigoMul e
      // filtro fecha para o som "da chuva lá fora").
      const alvoF = sobAbrigo ? P.abrigoFiltro : P.chuvaFiltro;
      chuvaLp.frequency.value += (alvoF - chuvaLp.frequency.value) * 0.08;
      chuvaG.gain.value =
        P.chuva * ECOS.chuvaReg * (sobAbrigo ? P.abrigoMul : 1) * nivel;
      // Zumbido da anomalia: cresce com a força do quadro de glitch.
      anomG.gain.value += (P.anomalia * forcaAnomalia * nivel - anomG.gain.value) * 0.1;
    },
    // Um latido: duas notas curtas descendo (au-au) — sem alocação.
    late() {
      if (!ctx || ctx.state !== "running") return;
      const t0 = ctx.currentTime + 0.02,
        g = 0.075 * Math.min(1, nivel * 2);
      for (let k = 0; k < 2; k++) {
        const t = t0 + k * 0.14,
          f = k === 0 ? 540 : 420;
        barkO.frequency.setValueAtTime(f, t);
        barkG.gain.setValueAtTime(0.0001, t);
        barkG.gain.exponentialRampToValueAtTime(g, t + 0.02);
        barkG.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      }
    },
    dispose() {
      clearInterval(timer);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      if (ctx) ctx.close();
      ctx = null;
      started = false;
      voices = [];
    },
  };
}
