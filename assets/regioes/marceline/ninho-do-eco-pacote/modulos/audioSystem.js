// Som 100% procedural (WebAudio): ambiência, clima, eco de caverna, rock dinâmico e efeitos.
export function createAudioSystem({ config, playerRef, weather }) {
  const C = config.audio, AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  let ctx = null, nodes = null, curOut = null, beat = 0, mb = 0, timer = 0, step = 0, nextNote = 0, drip = 2, walked = 0, muted = false;
  const last = { x: playerRef.position.x, z: playerRef.position.z };
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  function init() {
    if (ctx || !AC || !C.enabled) return ctx?.resume();
    ctx = new AC();
    const master = gain(C.volume, ctx.destination), comp = ctx.createDynamicsCompressor(); comp.connect(master);
    const music = gain(C.music, comp), sfx = gain(C.sfx, comp), amb = gain(C.ambience, comp);
    const reverb = ctx.createConvolver(), len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    reverb.buffer = ir; const wet = gain(0, comp); reverb.connect(wet); sfx.connect(reverb); music.connect(reverb);
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, freq) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; const g = gain(0, amb); s.connect(f); f.connect(g); s.start(); return { s, f, g }; };
    const wind = loop('bandpass', 380), rain = loop('highpass', 2200), roof = loop('highpass', 3300), stream = loop('lowpass', 420);
    const drone = [55, 55.4, 82.6].map(fr => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 170; const g = gain(.045, amb); o.connect(f); f.connect(g); o.start(); return o; });
    const curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 4); }
    const dist = ctx.createWaveShaper(); dist.curve = curve; dist.connect(gain(.35, music));
    // grilos (AM por LFO), zumbido da vilã e lareira
    const cr = ctx.createOscillator(); cr.type = 'sine'; cr.frequency.value = 4350; const cam = ctx.createGain(); cam.gain.value = .5; const lfo = ctx.createOscillator(); lfo.frequency.value = 13; const lg = ctx.createGain(); lg.gain.value = .5; lfo.connect(lg); lg.connect(cam.gain);
    const crg = gain(0, amb); cr.connect(cam); cam.connect(crg); cr.start(); lfo.start();
    const hum = [98, 99.6].map(fr => { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = fr; o.start(); return o; }), humG = gain(0, amb), humF = ctx.createBiquadFilter(); humF.type = 'lowpass'; humF.frequency.value = 320; hum.forEach(o => o.connect(humF)); humF.connect(humG);
    const fire = loop('highpass', 1400);
    nodes = { roof, stream, master, music, sfx, amb, wet, noise, wind, rain, drone, dist, crickets: { o: cr, lfo, g: crg }, hum, humG, fire };
    nextNote = ctx.currentTime + .1;
    return ctx.resume();
  }
  function tone(freq, dur, { type = 'square', vol = .2, to, slide, at = 0, out } = {}) {
    if (!ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out || to || curOut || nodes.sfx); o.start(t); o.stop(t + dur + .05); o.onended = () => g.disconnect();
  }
  function hit(freq, dur, vol, { type = 'bandpass', at = 0, out } = {}) {
    if (!ctx) return; const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = nodes.noise; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out || curOut || nodes.sfx); s.start(t, Math.random()); s.stop(t + dur + .05); s.onended = () => g.disconnect();
  }
  let lofiOn = false, lofiT = 0, tickT = 0, tickAlt = 0, chordI = 0;
  const CH = [[220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [146.8, 174.6, 220, 261.6], [164.8, 207.7, 246.9, 293.7]];
  const SFX = {
    chime: v => { const f = [1047, 1319, 1568, 1760][Math.random() * 4 | 0]; tone(f, 1.6, { type: 'sine', vol: .08 * v }); tone(f * 2.76, .9, { type: 'sine', vol: .025 * v }); },
    guitar: v => { const f = [164.8, 196, 220, 246.9, 293.7][Math.random() * 5 | 0]; tone(f, 1.3, { type: 'triangle', vol: .16 * v, slide: f * .985 }); tone(f * 2, .6, { type: 'sine', vol: .05 * v }); hit(3000, .03, .08 * v); },
    crackle: v => { for (let i = 0; i < 9; i++) hit(1800 + Math.random() * 3000, .025, .14 * v, { at: i * .09 + Math.random() * .06, type: 'highpass' }); },
    chirp: v => { tone(5200, .05, { type: 'sine', vol: .04 * v, slide: 7600 }); tone(6400, .04, { type: 'sine', vol: .03 * v, slide: 8200, at: .07 }); },
    hoot: v => { tone(380, .35, { type: 'sine', vol: .12 * v, slide: 330 }); tone(340, .5, { type: 'sine', vol: .1 * v, slide: 290, at: .45 }); },
    meow: v => { tone(520, .4, { type: 'sawtooth', vol: .07 * v, slide: 820 }); tone(820, .35, { type: 'sawtooth', vol: .05 * v, slide: 480, at: .3 }); },
    squeak: v => { tone(2100, .07, { type: 'square', vol: .035 * v, slide: 3100 }); tone(2600, .06, { type: 'square', vol: .03 * v, slide: 1800, at: .09 }); },
    chitter: v => { for (let i = 0; i < 5; i++) tone(1700 + (i % 2) * 400, .035, { type: 'square', vol: .03 * v, at: i * .05 }); },
    laugh: v => { for (let i = 0; i < 6; i++) tone(620 - i * 48, .13, { type: 'sawtooth', vol: .16 * v, slide: 430 - i * 40, at: i * .14 }); },
    screech: v => { for (let i = 0; i < 4; i++) tone(2600 + Math.random() * 1500, .07, { vol: .05 * v, slide: 1500, at: i * .06 }); },
    warn: v => { tone(190, .5, { type: 'sawtooth', vol: .18 * v, slide: 620 }); },
    impact: v => { hit(130, .6, 1.1 * v, { type: 'lowpass' }); tone(90, .5, { type: 'sine', vol: .45 * v, slide: 35 }); },
    wave: v => { tone(70, 1.1, { type: 'sawtooth', vol: .4 * v, slide: 28 }); hit(500, .8, .3 * v); },
    feedback: v => { tone(1900, 1.4, { type: 'sine', vol: .12 * v, slide: 2900 }); tone(1912, 1.4, { type: 'sine', vol: .1 * v, slide: 2870 }); },
    disc: v => { tone(900, .25, { type: 'triangle', vol: .15 * v, slide: 220 }); },
    thunder: v => { hit(180, 2.4, .9 * v, { type: 'lowpass' }); hit(90, 3, .7 * v, { type: 'lowpass', at: .25 }); },
    drip: v => { tone(1200 + Math.random() * 600, .09, { type: 'sine', vol: .1 * v, slide: 2400 }); },
    step: v => { hit(500 + Math.random() * 300, .07, .22 * v, { type: 'lowpass' }); },
    wood: v => { hit(260, .09, .45 * v); tone(130, .06, { type: 'triangle', vol: .07 * v }); },
    collect: v => { [523, 659, 784, 1047].forEach((f, i) => tone(f, .16, { vol: .12 * v, at: i * .08 })); },
    secret: v => { [392, 494, 587, 784, 988, 1175].forEach((f, i) => tone(f, .3, { type: 'triangle', vol: .16 * v, at: i * .12 })); },
    wrong: v => { tone(150, .45, { type: 'sawtooth', vol: .18 * v, slide: 90 }); },
    bass: v => { [41, 41, 55, 49, 36].forEach((f, i) => tone(f * 2, .42, { type: 'sawtooth', vol: .3 * v, at: i * .24, out: ctx && nodes.dist })); },
    croak: v => { [0, .2, .55].forEach(at => tone(150, .15, { type: 'sawtooth', vol: .22 * v, slide: 90, at })); },
    whisper: v => { for (let i = 0; i < 7; i++) hit(1500 + Math.random() * 2200, .22, .09 * v, { at: i * .17 }); },
    crystal: v => { [880, 1109, 1319, 1661, 2217].forEach((f, i) => tone(f, 1.2, { type: 'sine', vol: .07 * v, at: i * .22 })); },
    splash: v => { hit(900, .2, .32 * v, { type: 'bandpass' }); hit(300, .15, .25 * v, { type: 'lowpass', at: .04 }); },
    purr: v => { for (let i = 0; i < 12; i++) tone(88 + (i % 2) * 6, .1, { type: 'sawtooth', vol: .1 * v, at: i * .09, out: nodes.sfx }); },
    hurt: v => { tone(330, .25, { vol: .2 * v, slide: 110 }); }
  };
  // faixas: riffs em semitons a partir de Mi grave
  const TRACKS = [[0, 0, 12, 0, 3, 0, 5, 6], [0, 7, 0, 10, 0, 7, 3, 5], [0, 0, 1, 0, 6, 5, 1, 0]];
  const api = {
    intensity: 0, cave: 0, track: 0, show: 0,
    get muted() { return muted; }, get ready() { return !!ctx; },
    unlock: init, pause(v) { if (ctx) v ? ctx.suspend() : ctx.resume(); },
    play(name, volume = 1) { if (ctx && !muted) SFX[name]?.(volume); },
    playAt(name, pos, range = 45) {
      if (!ctx || muted) return; const dx = pos.x - playerRef.position.x, dz = pos.z - playerRef.position.z, d = Math.hypot(dx, dz), v = Math.max(0, 1 - d / range); if (v < .02) return;
      const pan = ctx.createStereoPanner?.(); if (pan) { const yaw = playerRef.yaw || 0; pan.pan.value = Math.max(-1, Math.min(1, (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / (d || 1))); pan.connect(nodes.sfx); curOut = pan; setTimeout(() => pan.disconnect(), 4000); }
      try { SFX[name]?.(v); } finally { curOut = null; }
    },
    fear: 0, mood: '',
    nextTrack() { api.track = (api.track + 1) % TRACKS.length; },
    setMuted(v) { muted = v; if (nodes) nodes.master.gain.value = v ? 0 : C.volume; },
    zone: 'externo', villainDist: 99, villainMood: '',
    toggleLofi() { lofiOn = !lofiOn; lofiT = 0; return lofiOn; },
    get lofi() { return lofiOn; },
    update(dt) {
      if (!ctx) return;
      const p = playerRef.position, d = Math.hypot(p.x - last.x, p.z - last.z); last.x = p.x; last.z = p.z;
      if (d < 3) walked += d;
      if (walked > 2.1) { walked = 0; api.play(weather.inWater ? 'splash' : Math.abs(p.x) < 19 && Math.abs(p.z + 94) < 20 && p.y > .8 ? 'wood' : 'step', .7); }
      const t = ctx.currentTime, inside = api.cave;
      nodes.wet.gain.setTargetAtTime(.05 + inside * .4, t, .4);
      nodes.wind.g.gain.setTargetAtTime(weather.wind * .13 * (1 - inside * .7), t, .3);
      nodes.wind.f.frequency.setTargetAtTime(260 + weather.wind * 220 + Math.sin(t * .7) * 90, t, .3);
      nodes.roof.g.gain.setTargetAtTime(weather.rain * .1 * inside, t, .4);
      nodes.stream.g.gain.setTargetAtTime((weather.floodLevel * .24 + (weather.rain > .3 ? .05 : 0)) * inside, t, .6);
      nodes.rain.g.gain.setTargetAtTime(weather.rain * .22 * (weather.sheltered ? .3 : 1), t, .3);
      if (inside > .4 && (drip -= dt) < 0) { drip = (.6 + Math.random() * 3.5) / (1 + weather.rain * 3); api.play('drip', .4 + Math.random() * .6); }
      api.show = Math.max(0, api.show - dt);
      // camadas novas: grilos à noite fora da chuva, zumbido da vilã por mood/distância, lareira e relógio na casa, lofi da vitrola
      const night = weather.night ?? 0, home = api.zone === 'casa' ? 1 : 0;
      nodes.crickets.g.gain.setTargetAtTime((night > .4 && api.zone === 'externo' && weather.rain < .2 ? .018 * Math.min(1, (night - .4) * 2) : 0), t, .8);
      nodes.crickets.o.frequency.setTargetAtTime(4100 + Math.sin(t * .13) * 200, t, 1);
      nodes.humG.gain.setTargetAtTime(Math.max(0, 1 - api.villainDist / 38) * .05 * (api.mood === 'sono' ? .3 : 1), t, .6);
      nodes.hum[0].frequency.setTargetAtTime(({ ensaio: 110, cacada: 73.4, melancolia: 130.8, cha: 98 })[api.mood] || 87.3, t, 1.2);
      nodes.fire.g.gain.setTargetAtTime(home * .018, t, .6); nodes.fire.f.frequency.setTargetAtTime(1300 + Math.sin(t * 3.1) * 400, t, .1);
      if (home && Math.random() < dt * 2.2) hit(2000 + Math.random() * 3500, .025, .09, { type: 'highpass' });
      if (home && (tickT -= dt) <= 0) { tickT = 1; tickAlt ^= 1; hit(tickAlt ? 1700 : 1300, .02, .08, { type: 'bandpass' }); }
      if (lofiOn && !muted) {
        if ((lofiT -= dt) <= 0) { lofiT = 2.4; const c = CH[chordI++ % 4], g = home ? 1 : .3; c.forEach((f, i) => tone(f, 2.6, { type: 'triangle', vol: .045 * g, at: i * .03, out: nodes.music })); tone(c[0] / 2, 1.2, { type: 'sine', vol: .08 * g, out: nodes.music }); }
        if (Math.random() < dt * 9) hit(5200, .012, .035 * (home ? 1 : .3), { type: 'highpass', out: nodes.music });
      }
      if (api.fear > .05 && (beat -= dt) <= 0) { beat = .9 - .45 * api.fear; tone(58, .14, { type: 'sine', vol: .55 * api.fear, slide: 34, out: nodes.sfx }); tone(58, .12, { type: 'sine', vol: .35 * api.fear, slide: 34, at: .2, out: nodes.sfx }); }
      if (api.show <= 0 && (mb -= dt) <= 0) {
        if (api.mood === 'melancolia') { mb = .8 + Math.random() * .8; tone([659, 784, 988, 1175, 1319][Math.random() * 5 | 0], 1.6, { type: 'sine', vol: .05, out: nodes.music }); }
        else if (api.mood === 'cha') { mb = .55; tone([196, 247, 294, 330][Math.random() * 4 | 0], .5, { type: 'triangle', vol: .06, out: nodes.music }); }
        else if (api.mood === 'sono' && inside > .4) { mb = 5 + Math.random() * 4; tone(70, 1.8, { type: 'sine', vol: .05, slide: 55, out: nodes.music }); }
      }
      const level = Math.max(api.intensity, api.show > 0 ? 1 : 0), spb = 60 / (level > .5 ? 156 : 96) / 2;
      if (nextNote < t) nextNote = t + .02;
      while (nextNote < t + .2) {
        const at = nextNote - t, riff = TRACKS[api.track], n = riff[step % 8], f = 82.4 * Math.pow(2, n / 12), bar = Math.floor(step / 8) % 4;
        if (!muted) {
          if (level > .5) {
            tone(f, spb * .9, { type: 'sawtooth', vol: .22, at, out: nodes.dist }); tone(f * 1.5, spb * .8, { type: 'square', vol: .09, at, out: nodes.dist });
            if (step % 4 === 0) tone(120, .18, { type: 'sine', vol: .5, slide: 42, at, out: nodes.music });
            if (step % 4 === 2) hit(1700, .14, .35, { at, out: nodes.music });
            hit(8000, .035, .12, { type: 'highpass', at, out: nodes.music });
          } else if (step % 2 === 0 && bar !== 3) {
            tone(f / 2, spb * 1.7, { type: 'triangle', vol: .2, at, out: nodes.music });
            if (step % 16 === 6) tone(f * 4, 1.6, { type: 'sine', vol: .045, slide: f * 3.78, at, out: nodes.music });
          }
        }
        step++; nextNote += spb;
      }
    },
    dispose() { clearTimeout(timer); if (ctx) { try { nodes.wind.s.stop(); nodes.rain.s.stop(); nodes.roof.s.stop(); nodes.stream.s.stop(); nodes.drone.forEach(o => o.stop()); nodes.hum.forEach(o => o.stop()); nodes.crickets.o.stop(); nodes.crickets.lfo.stop(); nodes.fire.s.stop(); } catch {} ctx.close(); ctx = null; nodes = null; } }
  };
  return api;
}
