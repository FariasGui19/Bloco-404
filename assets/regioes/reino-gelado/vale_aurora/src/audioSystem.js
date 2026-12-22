// Som 100% gerado em WebAudio (composição e efeitos próprios, sem arquivos).
// Barramentos: música, ambiente e efeitos. start() precisa ser chamado num clique do jogador.
const MOODS = {
  dia:      { root: 220, beat: .5,  wave: 'triangle', chords: [[0,4,7,11],[5,9,12,16],[-3,0,4,7],[2,5,9,12]], melody: [12,null,14,16,null,19,16,null,14,null,11,null,12,null,null,null] },
  noite:    { root: 196, beat: .8,  wave: 'sine',     chords: [[0,3,7,10],[-4,0,3,7],[-2,2,5,9],[-5,-2,2,5]], melody: [19,null,null,15,null,null,17,null,10,null,null,null,14,null,12,null] },
  aurora:   { root: 247, beat: .62, wave: 'sine',     chords: [[0,4,7,14],[2,6,9,16],[-3,4,7,11]],           melody: [19,23,26,null,24,null,21,null,26,28,null,23,null,null,19,null] },
  neve:     { root: 185, beat: .7,  wave: 'triangle', chords: [[0,3,7,14],[-2,2,5,12],[-4,0,3,10]],          melody: [15,null,14,null,10,null,null,7,null,null,14,null,null,null,null,null] },
  tormenta: { root: 147, beat: .38, wave: 'sine',     chords: [[0,3,7,8],[-1,2,6,8],[-5,0,1,7]],             melody: [8,null,7,null,null,null,13,12,null,null,null,null,6,null,null,null] },
  degelo:   { root: 262, beat: .55, wave: 'triangle', chords: [[0,4,7,9],[5,9,12,14],[7,11,14,16]],          melody: [16,19,null,21,null,19,16,null,14,null,16,12,null,null,null,null] },
  subsolo:  { root: 131, beat: .95, wave: 'sine',     chords: [[0,7,10,14],[-5,2,7,9],[-1,6,10,13]],         melody: [24,null,null,null,null,22,null,null,null,null,null,19,null,null,null,null] },
  castelo:  { root: 165, beat: .6,  wave: 'triangle', chords: [[0,3,7,12],[-4,0,3,8],[-5,-1,2,7],[-7,-4,0,5]], melody: [12,null,15,14,null,12,null,11,12,null,null,null,7,null,8,7] },
  resistencia: { root: 174, beat: .44, wave: 'triangle', chords: [[0,4,7,12],[-5,0,4,7],[-7,-3,0,5],[-5,-1,2,7]], melody: [12,null,12,16,null,19,17,null,16,null,12,14,null,11,12,null] },
  fantasma: { root: 208, beat: .9, wave: 'sine', chords: [[0,3,7,11],[-1,3,6,11],[-5,-1,2,8]], melody: [19,null,null,18,null,null,15,null,23,null,null,null,18,null,null,null] },
  combate:  { root: 131, beat: .21, wave: 'square',   chords: [[0,3,7,12],[-2,3,7,10],[-4,0,3,8],[-5,-1,2,7]], melody: [12,12,null,15,12,null,14,null,12,12,null,18,17,null,15,null], drums: true },
  chefe:    { root: 110, beat: .18, wave: 'sawtooth', chords: [[0,1,7,12],[-2,3,6,10],[1,5,8,13],[-1,2,7,11]], melody: [24,null,25,24,19,null,18,null,24,null,27,25,24,19,13,null], drums: true },
};

export function createAudioSystem({ config }) {
  const c = config.audio;
  let ctx = null, on = false, bus = {}, white, brown, reverbSend, loops = [], voices = 0;
  let mood = 'dia', next = 0, step = 0, clock = 0, last = null;
  let boost = 1;
  // reforço dos efeitos discretos, para não sumirem sob a música
  const BOOST = { aviso: 3, item: 1.4, dano: 3, passagem: 1.7, braseiro: 1.6, lareira: 1.8, telescopio: 2.5, pesca: 2, cama: 2.2, diario: 2.2, colheita: 3.5, poco: 2, caldeirao: 2, prisioneiro: 1.5, espelho: 1.6, aurora: 2.8, estrela: 3.5, degelo: 2.8, revoada: 3.5, mercador: 2.2, cristais: 2.8, lanternas: 2, espiritos: 2.8, rajada: 3, anel: 3, prisao: 3, espelhos: 1.8, salto: 1.6, convocar: 1.6, nota_grave: 1.5, nota_medio: 1.5, nota_agudo: 1.5 };
  const DUCK = ['porta', 'barreira', 'selo', 'sino', 'avalanche', 'meteorito', 'ira', 'alarme', 'despertar', 'derrota', 'nota_grave', 'nota_medio', 'nota_agudo'];
  const timers = { ghost: 0, murmur: 1, anvil: 3, gust: 2, fauna: 5, drip: 1, creak: 4, fire: 0, forge: 0, heart: 0, breath: 0, chime: 2, bat: 3 };
  const ear = { x: 0, y: 0, z: 0, yaw: 0 };
  let walked = 0, foot = 1;
  const rand = (a, b) => a + Math.random() * (b - a);

  function noiseBuffer(isBrown) {
    const b = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = b.getChannelData(0); let v = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (isBrown) { v = (v + .02 * w) / 1.02; d[i] = v * 3.5; } else d[i] = w; }
    return b;
  }
  function impulse(seconds) {
    const n = Math.floor(ctx.sampleRate * seconds), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.8); }
    return b;
  }
  function loop(buffer, type, freq, q) {
    const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(bus.ambiente); src.start(0, Math.random() * 3);
    const l = { src, f, g }; loops.push(l); return l;
  }
  let wind, howl, rumble, sleet, cave, hush;

  function start() {
    if (ctx) { on = !on; bus.master.gain.value = on ? c.volume : 0; if (on) ctx.resume(); return on; }
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!AC) return false;
    ctx = new AC(); on = true;
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    bus.master = ctx.createGain(); bus.master.gain.value = c.volume; bus.master.connect(comp);
    for (const k of ['musica', 'ambiente', 'efeitos']) { bus[k] = ctx.createGain(); bus[k].gain.value = c[k]; bus[k].connect(bus.master); }
    bus.duck = ctx.createGain(); bus.duck.connect(bus.master); bus.musica.disconnect(); bus.musica.connect(bus.duck); // a música abaixa nos momentos fortes
    const verb = ctx.createConvolver(); verb.buffer = impulse(c.reverbSegundos);
    reverbSend = ctx.createGain(); reverbSend.gain.value = .15; reverbSend.connect(verb); verb.connect(bus.master);
    bus.duck.connect(reverbSend); bus.efeitos.connect(reverbSend);
    white = noiseBuffer(false); brown = noiseBuffer(true);
    wind = loop(brown, 'lowpass', 500, .7); howl = loop(white, 'bandpass', 600, 9); rumble = loop(brown, 'lowpass', 110, .8);
    sleet = loop(white, 'highpass', 3200, .5); cave = loop(brown, 'bandpass', 190, 3); hush = loop(white, 'bandpass', 5200, 1.2);
    next = ctx.currentTime + .1; return true;
  }

  // ---------- geradores ----------
  function envelope(node, t, len, vol, attack, out, pan) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0005, t + len);
    node.connect(g); let tail = g, p = null;
    if (pan && ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); tail = p; }
    tail.connect(out); voices++;
    return () => { voices--; node.disconnect(); g.disconnect(); p?.disconnect(); };
  }
  /** Tom com glissando opcional. */
  function tone(o) {
    if (voices > c.maxVozes * (o.out ? 1 : 2) || !(o.vol > .001) || o.freq > 16000) return; // efeitos têm prioridade
    const t = ctx.currentTime + (o.delay ?? 0), len = o.len ?? .4, s = ctx.createOscillator(); s.type = o.wave ?? 'sine';
    s.frequency.setValueAtTime(o.freq, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + len);
    s.onended = envelope(s, t, len, o.vol * (o.out ? 1 : boost), o.attack ?? .015, o.out ?? bus.efeitos, o.pan); s.start(t); s.stop(t + len + .05);
  }
  /** Rajada de ruído filtrado com varredura opcional. */
  function hiss(o) {
    if (voices > c.maxVozes * (o.out ? 1 : 2) || !(o.vol > .001)) return; // efeitos têm prioridade sobre música e ambiente
    const t = ctx.currentTime + (o.delay ?? 0), len = o.len ?? .3, s = ctx.createBufferSource(); s.buffer = o.brown ? brown : white; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 1; f.frequency.setValueAtTime(o.freq, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + len);
    s.connect(f); const done = envelope(f, t, len, o.vol * (o.out ? 1 : boost), o.attack ?? .008, o.out ?? bus.efeitos, o.pan);
    s.onended = () => { s.disconnect(); done(); }; s.start(t, Math.random() * 3); s.stop(t + len + .05);
  }
  /** Volume e lado de um som no mundo, em relação ao jogador. */
  function spatial(x, z, range) {
    const dx = x - ear.x, dz = z - ear.z, d = Math.hypot(dx, dz);
    if (d > range) return null;
    return { gain: (1 - d / range) ** 2, pan: d < .5 ? 0 : Math.max(-1, Math.min(1, (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / d)) };
  }
  const bell = (freq, vol, delay = 0, pan = 0, len = 3) => [1, 2.76, 5.4, 8.9].forEach((m, i) => tone({ freq: freq * m, vol: vol / (i * 1.6 + 1), len: len / (i * .7 + 1), delay, pan, attack: .004 }));
  const arpeggio = (base, steps, gap, vol, wave = 'triangle') => steps.forEach((s, i) => tone({ freq: base * 2 ** (s / 12), vol, len: .7, delay: i * gap, wave }));
  function boom(vol, len = 2.5, delay = 0) { hiss({ brown: true, type: 'lowpass', freq: 260, to: 50, vol, len, delay, attack: .05 }); tone({ freq: 70, to: 28, vol: vol * .6, len: len * .6, delay }); }
  function growl(vol, pan, base = 90, delay = 0) { tone({ freq: base, to: base * .6, wave: 'sawtooth', vol: vol * .5, len: .7, pan, delay, attack: .08 }); hiss({ freq: base * 5, to: base * 2, q: 3, vol, len: .6, pan, delay, attack: .1 }); }
  function wolf(vol, pan, delay = 0) { const f = rand(330, 420); tone({ freq: f, to: f * 1.5, vol, len: .7, pan, delay, attack: .2 }); tone({ freq: f * 1.5, to: f * .85, vol, len: 1.6, pan, delay: delay + .65, attack: .1 }); }

  const SFX = {
    aviso: () => bell(660, .05, 0, 0, 1),
    item: () => arpeggio(523, [0, 4, 7, 12, 16], .07, .08),
    dano: () => { tone({ freq: 190, to: 60, wave: 'sawtooth', vol: .25, len: .3 }); hiss({ freq: 900, to: 200, vol: .3, len: .2 }); },
    golpe: () => { hiss({ freq: 2500, to: 600, vol: .2, len: .18 }); tone({ freq: 140, to: 70, vol: .25, len: .2, delay: .06 }); hiss({ type: 'highpass', freq: 4000, vol: .15, len: .35, delay: .07 }); },
    passagem: () => { hiss({ freq: 200, to: 3500, q: 2, vol: .25, len: 1.4, attack: .5 }); arpeggio(330, [0, 7, 12, 19, 24], .14, .06, 'sine'); },
    porta: () => { boom(.35, 4); for (let i = 0; i < 22; i++) { tone({ freq: rand(180, 320), wave: 'square', vol: .035, len: .09, delay: i * .17 }); hiss({ freq: 2200, q: 6, vol: .12, len: .08, delay: i * .17 + .03 }); } },
    barreira: () => { boom(.4, 3); for (let i = 0; i < 30; i++) hiss({ type: 'highpass', freq: rand(2500, 7000), vol: rand(.05, .2), len: rand(.1, .5), delay: i * .07 }); },
    braseiro: () => { hiss({ freq: 300, to: 1600, vol: .35, len: 1.2, attack: .25 }); arpeggio(294, [0, 7], .15, .08); },
    selo: () => { arpeggio(440, [0, 7, 12, 19], .16, .1, 'sine'); bell(880, .08, .65); },
    lareira: () => { for (let i = 0; i < 14; i++) hiss({ freq: rand(900, 3500), q: 2, vol: rand(.08, .2), len: rand(.03, .1), delay: i * rand(.03, .09) }); },
    olhar_gelido: () => { hiss({ freq: 5000, to: 900, vol: .18, len: 1.6, attack: 1.2 }); tone({ freq: 90, to: 60, vol: .22, len: 1.7 }); },
    enfurecer: () => { boom(.5, 2); hiss({ freq: 2000, to: 200, vol: .3, len: 1 }); tone({ freq: 110, to: 55, wave: 'sawtooth', vol: .2, len: 1.2 }); },
    reacao: () => arpeggio(520, [0, 4], .12, .05, 'sine'),
    caixa_de_musica: () => { for (let i = 0; i < 8; i++) bell([784, 659, 587, 659, 523, 587, 659, 392][i], .1, i * .35, 0, 1.6); },
    res_estoque: () => { tone({ freq: 200, to: 120, vol: .12, len: .15 }); hiss({ freq: 1200, vol: .1, len: .2, delay: .1 }); },
    luto: () => { arpeggio(220, [0, -2, -5, -7], .5, .08, 'sine'); hiss({ freq: 400, to: 150, vol: .1, len: 2 }); },
    enterro: () => { for (let i = 0; i < 4; i++) bell([392, 330, 294, 262][i], .12, i * .9, 0, 3); arpeggio(196, [0, 7, 12], .5, .1, 'sine'); },
    chegada: () => { arpeggio(392, [0, 4, 7, 12], .14, .08, 'triangle'); },
    ameaca: () => { bell(130, .3, 0, 0, 3); bell(130, .3, 1, 0, 3); hiss({ freq: 300, to: 80, vol: .18, len: 1.5 }); },
    registro_vale: () => arpeggio(523, [0, 7, 12], .12, .06, 'sine'),
    cairn_a: () => bell(330, .15, 0, 0, 1.5), cairn_b: () => bell(392, .15, 0, 0, 1.5), cairn_c: () => bell(494, .15, 0, 0, 1.5),
    ovo_gnomo: () => arpeggio(660, [0, 5, 0], .1, .05, 'triangle'), ovo_garrafa: () => { hiss({ freq: 1500, vol: .1, len: .3 }); bell(880, .08, .1, 0, 1); },
    ovo_espantalho: () => arpeggio(300, [0, 3], .15, .06, 'sine'), ovo_pedra: () => { bell(220, .3, 0, 0, 4); },
    sino: () => { for (let i = 0; i < 3; i++) bell(262, .22, i * 1.1, 0, 3.5); },
    telescopio: () => arpeggio(784, [0, 5, 9, 14], .2, .05, 'sine'),
    pesca: () => { tone({ freq: 700, to: 180, vol: .15, len: .25 }); hiss({ freq: 1400, to: 400, vol: .2, len: .4, delay: .15 }); },
    cama: () => arpeggio(262, [12, 7, 4, 0], .4, .07, 'sine'),
    diario: () => { for (let i = 0; i < 3; i++) hiss({ type: 'highpass', freq: 3500, vol: .06, len: .16, delay: i * .12 }); },
    colheita: () => { hiss({ freq: 1800, vol: .14, len: .15 }); hiss({ freq: 2600, vol: .1, len: .12, delay: .13 }); },
    trono: () => { tone({ freq: 55, vol: .25, len: 2.5, attack: .6 }); bell(330, .05, .3); },
    poco: () => { for (let i = 0; i < 4; i++) tone({ freq: rand(500, 900), to: rand(150, 300), vol: .09, len: .18, delay: .3 + i * .22 }); },
    forja: () => { for (let i = 0; i < 3; i++) bell(520, .14, i * .45, 0, .8); hiss({ type: 'highpass', freq: 2500, vol: .18, len: 1.2, delay: 1.4 }); },
    caldeirao: () => { for (let i = 0; i < 12; i++) tone({ freq: rand(110, 320), to: rand(350, 700), vol: .08, len: .12, delay: i * .11 }); },
    prisioneiro: () => { for (let i = 0; i < 5; i++) bell(rand(700, 1100), .05, i * .11, 0, .5); boom(.15, 1, .6); },
    espelho: () => { for (let i = 0; i < 5; i++) tone({ freq: 900 + i * 7, to: 450 - i * 11, vol: .035, len: 2, delay: i * .08, attack: .5 }); },
    nota_grave: () => bell(196, .2, 0, -.3, 3.5),
    nota_medio: () => bell(294, .2, 0, 0, 3.5),
    nota_agudo: () => bell(440, .2, 0, .3, 3.5),
    // história, resistência e interferências
    eco: () => { arpeggio(392, [0, 7, 3, 10], .35, .09, 'sine'); hiss({ freq: 900, to: 2600, q: 8, vol: .12, len: 2.5, attack: 1 }); },
    lanterna: () => { arpeggio(330, [0, 4, 7, 12], .22, .1); bell(660, .08, .9); },
    redencao: () => { arpeggio(262, [0, 4, 7, 12, 16, 19, 24], .35, .1, 'sine'); bell(523, .12, 2.4, 0, 4); },
    plano: () => { for (let i = 0; i < 3; i++) hiss({ brown: true, type: 'lowpass', freq: 350, vol: .4, len: .12, delay: i * .18 }); arpeggio(220, [0, 7], .2, .08); },
    totem: () => { boom(.4, 2); for (let i = 0; i < 12; i++) hiss({ type: 'highpass', freq: rand(2500, 6000), vol: .14, len: .15, delay: .4 + i * .06 }); },
    alarme_brasa: () => { for (let i = 0; i < 4; i++) bell(740, .1, i * .28, 0, .6); },
    mensageiro: () => { for (let i = 0; i < 3; i++) tone({ freq: 1300, to: 1750, vol: .09, len: .16, delay: i * .22 }); },
    olho: () => { tone({ freq: 48, to: 96, wave: 'sawtooth', vol: .2, len: 5, attack: 2 }); tone({ freq: 740, to: 780, vol: .05, len: 5, attack: 3 }); },
    visto: () => { growl(.4, 0, 60); bell(185, .15, .1); },
    granizo: () => { hiss({ type: 'highpass', freq: 3000, vol: .15, len: 4, attack: 1.5 }); },
    impacto: () => { hiss({ type: 'highpass', freq: rand(2200, 5000), vol: .13, len: .2 }); tone({ freq: 120, to: 50, vol: .12, len: .15 }); },
    eclipse: () => { for (const f of [110, 116.5, 164]) tone({ freq: f, to: f * .6, wave: 'triangle', vol: .09, len: 5, attack: 1.5 }); },
    sopro_do_trono: () => { hiss({ freq: 150, to: 1800, q: 2, vol: .45, len: 3.5, attack: 1.4 }); growl(.2, 0, 55, .5); },
    tremor: () => { boom(.55, 3.5); },
    cortejo: () => arpeggio(440, [0, 3, 7, 10, 7, 12], .55, .06, 'sine'),
    canto: () => { for (let i = 0; i < 3; i++) tone({ freq: 90 + i * 35, to: 170 - i * 20, vol: .14, len: 2.2, delay: i * 1.5, attack: .8 }); },
    cacada: () => { for (let i = 0; i < 3; i++) wolf(.1, rand(-.8, .8), i * .35); },
    estacas: () => { for (let i = 0; i < 9; i++) hiss({ freq: 1000 + i * 250, q: 6, vol: .2, len: .15, delay: 1.35 + i * .11 }); },
    dreno: () => { tone({ freq: 900, to: 90, wave: 'sawtooth', vol: .1, len: 1.2 }); hiss({ freq: 2500, to: 200, q: 4, vol: .2, len: 1.2 }); },
    brasa: () => { hiss({ freq: 400, to: 2800, q: 2, vol: .3, len: .9, attack: .1 }); arpeggio(330, [0, 7, 12, 16], .08, .1); boom(.2, 1.2); },
    apoio: () => { bell(523, .1, 0, -.6, 1.2); arpeggio(392, [0, 4, 7], .1, .08); },
    festa: () => { for (let i = 0; i < 8; i++) tone({ freq: 392 * 2 ** ([0, 2, 4, 7, 9, 7, 4, 2][i] / 12), vol: .07, len: .25, delay: i * .2, wave: 'triangle' }); },
    comboio: () => { for (let i = 0; i < 6; i++) bell(rand(800, 1200), .05, i * .16, .5, .5); },
    fase: () => { boom(.5, 2.5); tone({ freq: 110, to: 220, wave: 'sawtooth', vol: .15, len: 1.5, attack: .3 }); arpeggio(165, [0, 1, 6, 7], .15, .09, 'sawtooth'); },
    neblina: () => { hiss({ freq: 300, to: 900, q: 1, vol: .2, len: 4, attack: 2 }); },
    farol_fantasma: () => { bell(330, .12, 0, 0, 4); bell(495, .08, .4, 0, 4); },
    uivo: () => { for (let i = 0; i < 2; i++) wolf(.1, rand(-.7, .7), i * .4); },
    tiro_triplo: () => { for (let i = 0; i < 3; i++) hiss({ freq: 3200, to: 900, q: 5, vol: .13, len: .15, delay: i * .08 }); },
    pisao: () => { boom(.4, 1.2); hiss({ brown: true, type: 'lowpass', freq: 300, vol: .25, len: .5 }); },
    piscar: () => { tone({ freq: 1400, to: 300, vol: .1, len: .15 }); hiss({ freq: 4000, to: 800, vol: .15, len: .2, delay: .08 }); },
    investida: () => { hiss({ freq: 300, to: 2400, q: 2, vol: .2, len: .6, attack: .15 }); },
    teia: () => { for (let i = 0; i < 5; i++) hiss({ type: 'highpass', freq: 4500 + i * 400, vol: .1, len: .12, delay: i * .06 }); },
    golpe_aliado: () => { hiss({ freq: 2200, to: 500, vol: .14, len: .15 }); bell(523, .06, .1, 0, .6); },
    farol_aceso: () => { hiss({ freq: 300, to: 1800, vol: .3, len: 1.5, attack: .5 }); arpeggio(330, [0, 7, 12, 16, 19], .18, .1, 'sine'); bell(660, .1, 1, 0, 4); },
    chuva_de_brasas: () => arpeggio(523, [12, 7, 4, 0, 7, 12], .3, .05, 'sine'),
    bruma: () => { hiss({ freq: 250, to: 700, q: 1, vol: .18, len: 4, attack: 2 }); },
    geada_chao: () => { for (let i = 0; i < 10; i++) hiss({ type: 'highpass', freq: 3000 + i * 300, vol: .12, len: .2, delay: i * .05 }); boom(.3, 1.5, .3); },
    ceu_de_cristal: () => { for (let i = 0; i < 12; i++) bell(rand(900, 2200), .04, i * .1, rand(-.8, .8), .5); },
    ronda: () => { for (let i = 0; i < 4; i++) bell(600, .08, i * .25, 0, .5); },
    sinal: () => { for (let i = 0; i < 3; i++) tone({ freq: 1300, to: 1750, vol: .09, len: .16, delay: i * .22 }); },
    fala: () => { tone({ freq: rand(200, 260), vol: .04, len: .08, wave: 'triangle' }); },
    fala_aguda: () => { for (let i = 0; i < 3; i++) tone({ freq: rand(520, 700), vol: .04, len: .06, delay: i * .08, wave: 'triangle' }); },
    fala_grave: () => { for (let i = 0; i < 2; i++) tone({ freq: rand(110, 150), vol: .07, len: .12, delay: i * .12, wave: 'triangle' }); },
    coral: () => { for (const [d, n] of [[0, 0], [.5, 4], [1, 7], [1.5, 4], [2, 0], [2.5, 7], [3, 12]]) { tone({ freq: 262 * 2 ** (n / 12), vol: .06, len: .6, delay: d, wave: 'sine' }); tone({ freq: 131 * 2 ** (n / 12), vol: .05, len: .6, delay: d, wave: 'triangle' }); } },
    confianca: () => arpeggio(349, [0, 4, 7, 12], .13, .11),
    altar: () => { hiss({ freq: 200, to: 2200, vol: .4, len: 2, attack: .8 }); arpeggio(220, [0, 7, 12, 16], .3, .1, 'sine'); boom(.25, 2, 1.2); },
    pista: () => { for (let i = 0; i < 2; i++) hiss({ type: 'highpass', freq: 3000, vol: .18, len: .18, delay: i * .15 }); bell(988, .04, .3, 0, 1.2); },
    fantasma: () => { for (let i = 0; i < 4; i++) tone({ freq: 300 + i * 67, to: 260 + i * 90, vol: .07, len: 3, delay: i * .25, attack: 1.1, pan: rand(-.8, .8) }); },
    inverno: () => { tone({ freq: 60, to: 480, wave: 'sawtooth', vol: .16, len: 2.8, attack: 1.8 }); for (let i = 0; i < 12; i++) bell(500 + i * 60, .03, i * .22, 0, .4); boom(.6, 2.5, 2.8); },
    orbes: () => { for (let i = 0; i < 8; i++) tone({ freq: 500 + i * 80, to: 1500, vol: .07, len: .35, delay: i * .07, pan: Math.sin(i) }); },
    grilhoes: () => { for (let i = 0; i < 10; i++) bell(rand(600, 1300), .07, i * .06, 0, .35); boom(.3, 1.5, .4); },
    // eventos do mundo
    nevasca: () => { hiss({ freq: 250, to: 1400, q: 2, vol: .5, len: 4.5, attack: 2 }); },
    aurora: () => arpeggio(523, [0, 4, 7, 11, 14, 18, 21], .38, .05, 'sine'),
    estrela: () => { for (let i = 0; i < 6; i++) tone({ freq: rand(1900, 2800), to: rand(500, 900), vol: .035, len: .9, delay: i * .55, pan: rand(-.8, .8) }); },
    avalanche: () => { boom(.6, 6); boom(.4, 4, 1.2); for (let i = 0; i < 20; i++) hiss({ brown: true, freq: rand(150, 600), vol: .2, len: .4, delay: .5 + i * .2 }); },
    meteorito: () => { tone({ freq: 1600, to: 90, wave: 'sawtooth', vol: .08, len: 1.3 }); boom(.5, 2, 1.25); },
    ira: () => { growl(.4, 0, 65); boom(.55, 4, .3); },
    alcateia: () => { for (let i = 0; i < 4; i++) wolf(.09, rand(-.8, .8), i * .5 + rand(0, .2)); },
    migracao: () => { for (let i = 0; i < 18; i++) hiss({ brown: true, type: 'lowpass', freq: 220, vol: .3, len: .12, delay: i * .19 + rand(0, .05), pan: -.8 + i * .09 }); },
    degelo: () => { for (let i = 0; i < 16; i++) tone({ freq: rand(800, 1700), to: rand(300, 600), vol: .06, len: .12, delay: i * .2, pan: rand(-.7, .7) }); },
    lanternas: () => arpeggio(392, [0, 4, 7, 12, 9, 7, 12, 16], .3, .08),
    revoada: () => { for (let i = 0; i < 16; i++) tone({ freq: rand(1200, 2200), to: rand(900, 1600), vol: .035, len: .14, delay: i * .13, pan: -.9 + i * .12 }); },
    mercador: () => { for (let i = 0; i < 9; i++) bell(rand(1000, 1400), .045, i * .28, -.4, .6); },
    cristais: () => { for (let i = 0; i < 16; i++) bell(rand(1400, 3200), .022, i * .17, rand(-.8, .8), 1.2); },
    peixe: () => { hiss({ freq: 500, to: 2400, vol: .3, len: .35 }); hiss({ freq: 1800, to: 300, vol: .35, len: .7, delay: .75 }); },
    espiritos: () => { for (let i = 0; i < 5; i++) tone({ freq: 440 * 2 ** (i * 3 / 12), to: 660 * 2 ** (i * 3 / 12), vol: .035, len: 3, delay: i * .5, attack: 1.2, pan: rand(-.8, .8) }); },
    // castelo
    desabamento: () => { for (let i = 0; i < 14; i++) hiss({ freq: rand(1200, 5000), q: 4, vol: .18, len: .08, delay: i * .1 }); boom(.4, 2, 1.7); },
    aparicao: () => { for (let i = 0; i < 4; i++) tone({ freq: 70 * (1 + i * .505), to: 55 * (1 + i * .505), wave: 'sawtooth', vol: .06, len: 4, attack: 1.5 }); },
    alarme: () => { for (let i = 0; i < 3; i++) for (const f of [220, 330]) tone({ freq: f, to: f * 1.05, wave: 'sawtooth', vol: .09, len: .8, delay: i * 1, attack: .15 }); },
    sopro: () => { hiss({ freq: 2400, to: 300, q: 3, vol: .4, len: 2.4, attack: .4 }); },
    rendicao: () => { for (let i = 0; i < 6; i++) hiss({ brown: true, type: 'lowpass', freq: 400, vol: .25, len: .1, delay: i * .45 }); bell(392, .08, .2); },
    // chefe
    despertar: () => { growl(.5, 0, 55); boom(.4, 3); arpeggio(110, [0, 1, 6, 7, 12], .3, .1, 'sawtooth'); },
    lancas: () => { for (let i = 0; i < 6; i++) hiss({ type: 'highpass', freq: 3000, to: 7000, vol: .12, len: .25, delay: 1 + i * .04 }); tone({ freq: 200, to: 900, vol: .08, len: .9, attack: .4 }); },
    rajada: () => { for (let i = 0; i < 6; i++) hiss({ freq: 3500, to: 800, q: 5, vol: .22, len: .3, delay: i * .08 }); },
    anel: () => { tone({ freq: 90, to: 620, wave: 'sawtooth', vol: .12, len: 1.4 }); hiss({ freq: 300, to: 3000, q: 4, vol: .25, len: 1.4, attack: .3 }); },
    salto: () => { tone({ freq: 900, to: 120, vol: .12, len: .35 }); hiss({ freq: 4000, to: 500, vol: .2, len: .35, delay: .1 }); },
    espelhos: () => { for (let i = 0; i < 6; i++) bell(520 * (1 + i * .13), .05, i * .09, i % 2 ? .8 : -.8, 1.4); },
    prisao: () => { for (let i = 0; i < 8; i++) hiss({ freq: 1200 + i * 350, q: 8, vol: .25, len: .2, delay: i * .07, pan: Math.sin(i) }); },
    convocar: () => { for (let i = 0; i < 3; i++) growl(.25, rand(-.8, .8), rand(80, 130), i * .25); },
    derrota: () => { boom(.5, 5); arpeggio(165, [12, 8, 7, 3, 0, -5], .45, .12, 'sawtooth'); arpeggio(330, [0, 4, 7, 12, 16, 19], .22, .09); },
  };
  function sfx(name) {
    if (!ctx || !on || !SFX[name]) return;
    if (DUCK.includes(name)) { const g = bus.duck.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.35, t, .08); g.setTargetAtTime(1, t + 2.2, .8); }
    boost = BOOST[name] ?? 1; SFX[name](); boost = 1;
  }

  function footstep(surface, running) {
    const v = (running ? .17 : .11); foot = -foot; const pan = foot * .15;
    if (surface === 'neve') { hiss({ freq: rand(700, 1000), to: 350, q: .8, vol: v, len: .16, pan }); hiss({ type: 'highpass', freq: 5000, vol: v * .3, len: .08, delay: .03, pan }); }
    else if (surface === 'gelo') { tone({ freq: rand(1700, 2200), to: 900, vol: v * .3, len: .07, pan }); hiss({ type: 'highpass', freq: 3500, vol: v * .7, len: .07, pan }); }
    else if (surface === 'madeira') { tone({ freq: rand(110, 150), to: 70, vol: v * 1.3, len: .1, pan }); hiss({ freq: 500, q: 2, vol: v * .6, len: .06, pan }); }
    else { hiss({ freq: rand(1100, 1500), q: 2.5, vol: v * .9, len: .07, pan }); tone({ freq: 85, to: 55, vol: v * .8, len: .09, pan }); }
  }

  function placeOf(e) {
    const p = e.player.position;
    if (p.y < -5) return 'subsolo';
    if (Math.abs(p.x) < 14 && Math.abs(p.z) < 10 && p.y < 7) return 'salao';
    if (Math.abs(p.x) < 27 && p.z > -24 && p.z < 28) return 'patio';
    return 'vale';
  }
  const p0 = (e) => e.player.position;
  function pickMood(e, place) {
    const w = e.weather.state, b = e.life.villain.state.state;
    if (b === 'DESPERTAR' || b === 'CONJURAR') return 'chefe';
    if (e.life.villain.state.redimido && place !== 'subsolo') return 'aurora';
    for (const h of e.life.hostiles.list) if ((h.state === 'CHASE' || h.state === 'ATTACK') && h.m.g.visible) return 'combate';
    if (place === 'subsolo') return p0(e).x < -18 && p0(e).z > 35 ? 'resistencia' : 'subsolo';
    if (e.life.ghosts?.near) return 'fantasma';
    if (w.rainIntensity > .75) return 'tormenta';
    if (place === 'salao' || place === 'patio') return 'castelo';
    if (w.aurora > .4) return 'aurora';
    if (w.weatherState === 'degelo') return 'degelo';
    if (w.rainIntensity > .2) return 'neve';
    return w.timeOfDay < 6 || w.timeOfDay > 19 ? 'noite' : 'dia';
  }

  function music() {
    if (next < ctx.currentTime) next = ctx.currentTime;
    while (next < ctx.currentTime + .25) {
      const m = MOODS[mood], d = next - ctx.currentTime, bar = Math.floor(step / 16), chord = m.chords[bar % m.chords.length];
      const hz = (s) => m.root * 2 ** (s / 12), out = bus.musica;
      if (step % 16 === 0) { for (let i = 0; i < 3; i++) for (const detune of [.997, 1.003]) tone({ freq: hz(chord[i] - 12) * detune, vol: .028, len: m.beat * 17, attack: m.beat * 4, delay: d, out, pan: detune > 1 ? .4 : -.4 }); }
      if (step % 8 === 0) tone({ freq: hz(chord[0] - 24), vol: .09, len: m.beat * 6, delay: d, out, attack: .05 });
      const n = m.melody[step % 16];
      if (n !== null && (bar % 4 !== 3 || step % 16 < 8)) tone({ freq: hz(n + (chord[0] % 5 === 0 ? 0 : chord[0] > 0 ? 2 : -2)), wave: m.wave, vol: m.wave === 'square' || m.wave === 'sawtooth' ? .025 : .062, len: m.beat * 3, delay: d, out, pan: Math.sin(step) * .3 });
      if (!m.drums && step % 4 === 2) tone({ freq: hz(chord[(step >> 2) % chord.length] + 12), vol: .022, len: m.beat * 4, delay: d, out, pan: -.35 });
      if (m.drums) {
        if (step % 4 === 0) tone({ freq: 120, to: 38, vol: .22, len: .18, delay: d, out });
        if (step % 8 === 4) hiss({ freq: 1500, vol: .12, len: .13, delay: d, out });
        if (step % 2 === 1) hiss({ type: 'highpass', freq: 7000, vol: .035, len: .05, delay: d, out });
        tone({ freq: hz(chord[0] - 12), wave: 'sawtooth', vol: .03, len: m.beat * .9, delay: d, out });
      }
      next += m.beat; step++;
    }
  }

  function snapshot(e) {
    const inv = e.status.state.inventario; let items = 0; for (const k in inv) items += inv[k];
    return { fase: e.life.villain.state.fase, nota: e.life.journey.state.toques ?? 0, items, selos: e.life.quest.count(), porta: e.life.quest.isOpen(), bras: e.life.journey.state.braseiros, barreira: e.life.journey.state.barreiraAberta, hurt: e.status.state.hurt, boss: e.life.villain.state.state, hab: e.life.villain.state.habilidade, cool: 0, hp: e.life.villain.state.hp, x: e.player.position.x, z: e.player.position.z };
  }
  /** Reage a mudanças de estado do jogo sem os outros módulos precisarem conhecer o áudio. */
  function watch(e) {
    const s = snapshot(e);
    if (last) {
      if (s.fase > last.fase && s.boss === 'CONJURAR') sfx('fase');
      if (s.nota > last.nota) sfx('nota_' + e.life.journey.state.ultimaNota);
      if (s.selos > last.selos) sfx('selo'); else if (s.items > last.items) sfx('item');
      if (s.porta && !last.porta) sfx('porta');
      if (s.barreira && !last.barreira) sfx('barreira'); else if (s.bras > last.bras) sfx('braseiro');
      if (s.hurt > last.hurt + .05) sfx('dano');
      if (s.boss !== last.boss) { if (s.boss === 'DESPERTAR') sfx('despertar'); if (s.boss === 'DERROTADO') sfx('derrota'); }
      if (s.boss === 'CONJURAR' && e.life.villain.state.cool > last.cool + .5) sfx(s.hab);
      if (s.hp < last.hp) sfx('golpe');
    }
    s.cool = e.life.villain.state.cool; last = s;
  }

  function ambience(dt, e, place) {
    const w = e.weather.state, p = e.player.position, t = ctx.currentTime;
    for (const k in timers) timers[k] -= dt;
    const outside = place === 'vale' || place === 'patio', muffle = place === 'subsolo' ? 0 : w.sheltered ? .22 : 1;
    const force = Math.min(1, w.windStrength / 18), gust = 1 + .3 * Math.sin(clock * .63) + .2 * Math.sin(clock * 1.9);
    const set = (param, v, k = .6) => param.setTargetAtTime(v, t, k);
    set(wind.g.gain, (.05 + force * .75) * gust * muffle); set(wind.f.frequency, w.sheltered ? 220 : 300 + force * 900);
    set(howl.g.gain, Math.max(0, force - .3) * .32 * gust * muffle, .9); set(howl.f.frequency, 420 + Math.sin(clock * .41) * 190 + force * 300, 1.2);
    set(rumble.g.gain, w.rainIntensity > .75 ? .5 * (muffle || .15) : 0, 1.5);
    set(sleet.g.gain, w.temperature > 0 ? w.rainIntensity * .16 * muffle : 0);
    set(hush.g.gain, w.temperature <= 0 ? w.rainIntensity * .025 * muffle : 0);
    set(cave.g.gain, place === 'subsolo' ? .35 : 0, 1);
    set(reverbSend.gain, place === 'subsolo' ? (p.x < -18 && p.z > 35 ? .35 : .6) : place === 'salao' ? .4 : .1, .8);

    if (force > .35 && outside && timers.gust <= 0) { timers.gust = rand(2.5, 7); hiss({ freq: rand(250, 500), to: rand(700, 1300), q: 2.5, vol: force * .22 * muffle, len: rand(1.2, 2.8), attack: .8, out: bus.ambiente, pan: rand(-.8, .8) }); }
    // vozes da fauna conforme hora e clima
    if (timers.fauna <= 0) {
      timers.fauna = rand(c.faunaIntervalo[0], c.faunaIntervalo[1]);
      const night = w.timeOfDay < 5.5 || w.timeOfDay > 19.5;
      if (place !== 'subsolo' && w.rainIntensity < .75) {
        let best = null; const list = e.life.agents;
        for (let tries = 0; tries < 10 && !best; tries++) { const a = list[Math.floor(Math.random() * list.length)]; const s = spatial(a.g.position.x, a.g.position.z, c.alcance); if (s && a.state !== 'REST') best = { a, s }; }
        if (best) {
          const { a, s } = best, v = .13 * s.gain, pan = s.pan;
          if (a.kind === 'coruja') { if (night) { tone({ freq: 390, to: 330, vol: v, len: .35, pan, out: bus.ambiente }); tone({ freq: 370, to: 300, vol: v, len: .6, delay: .5, pan, out: bus.ambiente }); } }
          else if (a.kind === 'rena' || a.kind === 'boi') tone({ freq: a.kind === 'boi' ? 105 : 165, to: a.kind === 'boi' ? 80 : 130, wave: 'sawtooth', vol: v * .45, len: .8, pan, out: bus.ambiente, attack: .12 });
          else if (a.kind === 'foca') for (let i = 0; i < 3; i++) tone({ freq: 330, to: 210, wave: 'square', vol: v * .25, len: .16, delay: i * .22, pan, out: bus.ambiente });
          else if (a.kind === 'garca') tone({ freq: 760, to: 520, wave: 'sawtooth', vol: v * .3, len: .35, pan, out: bus.ambiente });
          else if (a.kind === 'raposa') tone({ freq: 700, to: 1150, vol: v * .6, len: .2, pan, out: bus.ambiente });
          else if (a.kind === 'mamute') { tone({ freq: 130, to: 260, wave: 'sawtooth', vol: v * .45, len: .5, pan, out: bus.ambiente, attack: .1 }); tone({ freq: 260, to: 90, wave: 'sawtooth', vol: v * .35, len: .9, delay: .45, pan, out: bus.ambiente }); }
          else if (a.kind === 'pinguim') for (let i = 0; i < 4; i++) tone({ freq: rand(480, 620), wave: 'square', vol: v * .18, len: .09, delay: i * .13, pan, out: bus.ambiente });
          else if (a.kind === 'cabra') for (let i = 0; i < 5; i++) tone({ freq: 410 - i * 8, wave: 'sawtooth', vol: v * .22, len: .08, delay: i * .08, pan, out: bus.ambiente });
          else if (a.kind === 'lince') hiss({ freq: 800, to: 1500, q: 7, vol: v, len: .55, pan, out: bus.ambiente, attack: .12 });
          else if (a.kind === 'traca') bell(rand(2200, 3200), v * .2, 0, pan, .6);
          else for (let i = 0; i < 3; i++) tone({ freq: rand(1500, 2600), to: rand(1100, 1900), vol: v * .35, len: .07, delay: i * .1, pan, out: bus.ambiente });
        }
        if (night && outside && Math.random() < .18) wolf(.04, rand(-1, 1), .5);
      }
    }
    if (e.life.ghosts?.near && timers.ghost <= 0) { timers.ghost = rand(1.4, 3.5); const f = rand(240, 520); tone({ freq: f, to: f * rand(.7, 1.35), vol: .04, len: 2.2, attack: .9, pan: rand(-.9, .9), out: bus.ambiente }); hiss({ freq: rand(900, 2200), q: 12, vol: .09, len: 1.4, attack: .6, pan: rand(-.9, .9), out: bus.ambiente }); }
    if (place === 'subsolo' && p.x < -18 && p.z > 35) { // vida na Toca: fogo, vozes baixas, bigorna
      if (timers.murmur <= 0) { timers.murmur = rand(.5, 2.2); const base = rand(130, 240), pan = rand(-.7, .7); for (let i = 0; i < 4; i++) tone({ freq: base * rand(.85, 1.2), wave: 'triangle', vol: .018, len: .12, delay: i * .14, pan, out: bus.ambiente }); }
      if (timers.anvil <= 0) { timers.anvil = rand(3, 7); for (let i = 0; i < 3; i++) bell(720, .035, i * .4, -.6, .5); }
    }
    if (place === 'subsolo' && timers.drip <= 0) { timers.drip = rand(.7, 3); tone({ freq: rand(900, 1800), to: rand(1900, 2600), vol: .05, len: .1, pan: rand(-.9, .9), out: bus.ambiente }); }
    if (place === 'subsolo' && timers.bat <= 0) { timers.bat = rand(6, 14); for (let i = 0; i < 4; i++) tone({ freq: rand(3200, 4600), vol: .015, len: .04, delay: i * .08, pan: rand(-.9, .9), out: bus.ambiente }); }
    // gelo do lago estalando
    if (timers.creak <= 0) { timers.creak = rand(2, 8); const s = spatial(config.agua.centro[0], config.agua.centro[1], 55); if (s && p.y > -5) { if (e.weather.isIceWalkable()) { tone({ freq: rand(180, 420), to: rand(60, 110), wave: 'triangle', vol: .16 * s.gain, len: rand(.3, .9), pan: s.pan }); hiss({ type: 'highpass', freq: 3000, vol: .12 * s.gain, len: .1, pan: s.pan }); } else hiss({ freq: rand(350, 700), q: 1.5, vol: .3 * s.gain, len: 1.6, attack: .6, pan: s.pan, out: bus.ambiente }); } }
    if (timers.fire <= 0) { timers.fire = rand(.05, .22); if (e.status.state.nearFire) hiss({ freq: rand(700, 3600), q: 2, vol: rand(.02, .1), len: rand(.02, .09), pan: rand(-.3, .3), out: bus.ambiente }); }
    const forge = e.anchors.ancora_forja?.position;
    if (forge && timers.forge <= 0) { timers.forge = 1 / 1.3; const s = p.y > -5 && spatial(forge.x, forge.z, 32); if (s) bell(610, .1 * s.gain, .45, s.pan, .6); }
    if (w.aurora > .4 && outside && timers.chime <= 0) { timers.chime = rand(1.5, 5); bell(523 * 2 ** ([0, 4, 7, 11, 14][Math.floor(Math.random() * 5)] / 12), .025 * w.aurora, 0, rand(-.8, .8), 3); }
    // corpo do jogador
    if (e.status.state.vida < c.vidaBaixa && timers.heart <= 0) { timers.heart = .55 + e.status.state.vida / 90; tone({ freq: 62, to: 40, vol: .35, len: .14 }); tone({ freq: 55, to: 36, vol: .25, len: .16, delay: .2 }); }
    if (e.status.state.calor < c.calorBaixo && timers.breath <= 0) { timers.breath = rand(2.2, 3.6); hiss({ freq: 1300, to: 700, q: 1.2, vol: .09, len: .8, attack: .3 }); for (let i = 0; i < 7; i++) hiss({ freq: 2600, q: 7, vol: .07, len: .025, delay: .95 + i * .065 }); }
  }

  function steps(dt, e, place) {
    const p = e.player.position, d = last ? Math.hypot(p.x - last.x, p.z - last.z) : 0;
    if (d > 2) { walked = 0; return; } // teleporte
    walked += d;
    const running = d / Math.max(dt, .001) > 5;
    if (walked < (running ? 1.35 : .8)) return;
    walked = 0;
    const feet = p.y - config.jogador.altura;
    const onLake = Math.hypot(p.x - config.agua.centro[0], p.z - config.agua.centro[1]) < 24 && e.weather.isIceWalkable() && feet < e.weather.state.waterLevel + .5 && feet > -3;
    footstep(place === 'salao' ? 'madeira' : place === 'subsolo' || feet > 2 && place === 'patio' ? 'pedra' : onLake ? 'gelo' : 'neve', running);
  }

  /** e = { weather, life, status, anchors, player } */
  function update(dt, e) {
    if (!ctx || !on) return;
    clock += dt;
    ear.x = e.player.position.x; ear.z = e.player.position.z; ear.yaw = e.player.rotation.y;
    const place = placeOf(e), m = pickMood(e, place);
    if (m !== mood) { mood = m; step = Math.ceil(step / 16) * 16; }
    steps(dt, e, place); watch(e); ambience(dt, e, place); music();
  }
  function setVolume(name, v) { c[name === 'master' ? 'volume' : name] = v; const node = bus[name]; if (node && (name !== 'master' || on)) node.gain.value = v; }
  function dispose() { if (!ctx) return; loops.forEach((l) => l.src.stop()); loops = []; ctx.close(); ctx = null; on = false; last = null; }
  return { start, update, sfx, setVolume, dispose, names: Object.keys(SFX), get mood() { return mood; } };
}
