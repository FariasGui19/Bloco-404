// Áudio 100% procedural (WebAudio), sem arquivos. start() precisa de um gesto do usuário (clique).
export function createAudio({ bus, weather, life, getLayer, getAnchors, playerRef }) {
  let cacheL = '', cacheDJ = null, ctx = null, master, noiseBuf, revIn, vol = .7, muted = false, nextT = 0, step = 0, subscribed = false;
  const beds = {}, tm = { night: 20, caw: 25, chat: 4, dist: 15, hum: 0 }, rnd = Math.random;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function pan(pos) { if (!pos || !playerRef) return { pan: 0, v: 1 }; const P = playerRef.position, dx = pos.x - P.x, dz = pos.z - P.z, d = Math.hypot(dx, dz), yaw = playerRef.yaw || 0; return { pan: clamp((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(4, d) * 1.5, -1, 1), v: 1 / (1 + d / 30) }; }
  function wire(node, o) { let n = node; if (o.dest) { n.connect(o.dest); return; } if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = o.pan || 0; n.connect(p); n = p; } n.connect(master); if (getLayer() === 'subterraneo' || o.wet) { const w = ctx.createGain(); w.gain.value = o.wet ?? .3; n.connect(w); w.connect(revIn); } }
  function tone(f, dur, o = {}) {
    if (!ctx) return; const t = o.abs ?? ctx.currentTime + (o.at || 0), os = ctx.createOscillator(), g = ctx.createGain(), v = (o.vol ?? .15) * (o.v ?? 1);
    os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t); if (o.slide) os.frequency.exponentialRampToValueAtTime(Math.max(20, f + o.slide), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); os.connect(g); wire(g, o); os.start(t); os.stop(t + dur + .05);
  }
  function noise(dur, o = {}) {
    if (!ctx) return; const t = o.abs ?? ctx.currentTime + (o.at || 0), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), v = (o.vol ?? .15) * (o.v ?? 1);
    s.buffer = noiseBuf; f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t); if (o.slide) f.frequency.exponentialRampToValueAtTime(Math.max(30, (o.f || 1000) + o.slide), t + dur); f.Q.value = o.q || 1;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.05, dur / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f); f.connect(g); wire(g, o); s.start(t, rnd()); s.stop(t + dur + .05);
  }
  const S = {
    drip: o => tone(900 + rnd() * 900, .1, { ...o, vol: .07, slide: -300, wet: .8 }), splash: o => noise(.3, { ...o, f: 1800, vol: .14 }),
    chime: o => { tone(880, .35, { ...o, vol: .12 }); tone(1320, .45, { ...o, vol: .1, at: .08 }); }, ovo: o => [660, 880, 1100, 1320, 1760].forEach((f, i) => tone(f, .5, { ...o, vol: .1, at: i * .1 })),
    hit: o => { noise(.18, { ...o, f: 300, type: 'lowpass', vol: .4 }); tone(90, .25, { ...o, vol: .3, slide: -40 }); }, pop: o => tone(500, .12, { ...o, vol: .2, slide: 600 }),
    worm: o => { noise(1.2, { ...o, f: 120, type: 'lowpass', vol: .6 }); tone(55, 1, { ...o, vol: .3, slide: -20, type: 'sawtooth' }); }, hiss: o => noise(.6, { ...o, f: 5000, type: 'highpass', vol: .14 }),
    zap: o => tone(1500, .15, { ...o, type: 'sawtooth', vol: .1, slide: -1200 }), boom: o => { noise(.9, { ...o, f: 90, type: 'lowpass', vol: .5 }); tone(60, .6, { ...o, vol: .3, slide: -30 }); },
    thunder: o => noise(2.6, { ...o, f: o.muf ? 90 : 160, type: 'lowpass', vol: o.muf ? .3 : .6, q: .7 }), bell: o => [392, 784, 1176, 1568].forEach((f, i) => tone(f, 2.2 - i * .3, { ...o, vol: .12 / (i + 1), wet: .8 })),
    morse: o => { let t = 0; for (const l of [1, 3, 1, 1, 3, 3, 1, 3, 1, 1, 1]) { tone(700, .08 * l, { ...o, at: t, vol: .08, type: 'square' }); t += .08 * l + .08; } },
    glitch: o => { for (let i = 0; i < 8; i++) tone(200 + rnd() * 2000, .05, { ...o, at: i * .05, type: 'square', vol: .06 }); }, lore: o => [392, 494, 587].forEach(f => tone(f, 1.8, { ...o, vol: .06, wet: .9 })),
    blip: o => tone(450 + rnd() * 350, .07, { ...o, type: 'square', vol: .04 }), horn: o => { tone(220, 1, { ...o, type: 'sawtooth', vol: .1 }); tone(330, 1, { ...o, type: 'sawtooth', vol: .08, at: .05 }); }, siren: o => { for (let i = 0; i < 4; i++) tone(500, .45, { ...o, at: i * .5, vol: .09, slide: 400, type: 'triangle' }); },
    rumble: o => noise(2.5, { ...o, f: 60, type: 'lowpass', vol: .5 }), swell: o => tone(100, 3, { ...o, vol: .15, slide: 500, type: 'sawtooth' }), meteor: o => noise(.8, { ...o, f: 6000, type: 'highpass', vol: .12, slide: -4500 }),
    howl: o => { tone(330, 2.2, { ...o, vol: .05, slide: 150, wet: .9 }); tone(335, 2.2, { ...o, vol: .04, slide: 140, wet: .9 }); }, caw: o => { noise(.25, { ...o, f: 1600, q: 4, vol: .08 }); tone(700, .25, { ...o, vol: .05, slide: -300, type: 'sawtooth' }); },
    cricket: o => { for (let i = 0; i < 5; i++) tone(4300, .03, { ...o, at: i * .06, vol: .02 }); }, mono: o => [110, 165, 220, 330].forEach(f => tone(f, 3, { ...o, vol: .08, wet: 1 })),
  };
  function sfx(name, pos, extra) { if (!ctx || muted) return; const p = pan(pos); S[name] && S[name]({ pan: p.pan, v: p.v, ...extra }); }
  function bedNoise(type, f, q) { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(master); s.start(0, rnd()); return { g, f: fl }; }
  function bedOsc() { const g = ctx.createGain(), fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 180; g.gain.value = 0; for (const [t, f, d] of [['sawtooth', 55, 0], ['sine', 82.4, 4], ['sine', 110.3, -3]]) { const o = ctx.createOscillator(); o.type = t; o.frequency.value = f; o.detune.value = d; o.connect(fl); o.start(); } fl.connect(g); g.connect(master); return { g, f: fl }; }
  function subscribe() {
    if (subscribed) return; subscribed = true;
    bus.on('*', (t, d) => { const pos = d && d.pos, id = d && d.id;
      switch (t) {
        case 'coleta': sfx(id === 'ovo' ? 'ovo' : 'chime', pos); break; case 'dano': sfx('hit', pos); break; case 'abate': sfx('pop', pos); break;
        case 'worm': sfx('worm', pos); break; case 'rugido': sfx('hiss', pos); break; case 'tiro': sfx('zap', pos); break; case 'tanque': sfx('rumble', pos, { v: .5 }); break;
        case 'gota': sfx('drip', pos); break; case 'splash': sfx('splash', pos); break; case 'fagulha': sfx('zap', pos, { v: .5 }); break; case 'pulo': sfx('pop', pos); break; case 'falar': sfx('blip', pos); break;
        case 'sino': sfx('bell', pos); break; case 'morse': sfx('morse', pos); break; case 'glitch': sfx('glitch', pos); break; case 'lore': sfx('lore', pos); break; case 'monolito': sfx('mono', pos); break;
        case 'tremor': sfx('rumble'); break; case 'sobrecarga': sfx('swell'); sfx('boom'); break; case 'alarme': sfx('siren'); break; case 'trombeta': sfx('horn'); break; case 'meteoro': sfx('boom', pos, { v: .6 }); break;
        case 'caca': sfx('hiss', pos, { v: .6 }); sfx('pop', pos); break; case 'quest': sfx('chime'); setTimeout(() => sfx('chime'), 250); break; case 'observar': sfx('blip'); break; case 'flare': sfx('meteor', pos); break; case 'revoada': sfx('caw', pos); break; case 'gas': sfx('hiss', pos, { v: .5 }); break; case 'redemoinho': sfx('hiss', pos, { v: .4 }); break; case 'eco': sfx('howl', pos); break;
        case 'trovao': setTimeout(() => sfx('thunder', null, { muf: d && d.muffled || getLayer() === 'subterraneo' }), (d && d.delay || 0) * 1000); break;
        case 'evento': if (id === 'festa_geleca') sfx('horn'); else if (id === 'tremor') break; else sfx('lore'); break;
      } });
  }
  function start() {
    if (ctx) { ctx.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : vol; const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
    const n = ctx.sampleRate * 2.4, ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const ch = ir.getChannelData(c); for (let i = 0; i < n; i++) ch[i] = (rnd() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
    const conv = ctx.createConvolver(); conv.buffer = ir; revIn = ctx.createGain(); revIn.gain.value = .6; revIn.connect(conv); conv.connect(master);
    beds.wind = bedNoise('bandpass', 500, .7); beds.howl = bedNoise('bandpass', 900, 7); beds.rain = bedNoise('highpass', 3000, .5); beds.gurgle = bedNoise('lowpass', 260, 1); beds.cave = bedOsc(); beds.mus = { g: ctx.createGain() }; beds.mus.g.gain.value = 0; beds.mus.g.connect(master);
    subscribe();
  }
  function seq(s, t) {
    const o = { dest: beds.mus.g, abs: t }, b = Math.floor(s / 16) % 4, i = s % 16, root = [0, 0, -2, -4][b];
    if (i % 4 === 0) tone(120, .18, { ...o, vol: .5, slide: -90 }); if (i === 4 || i === 12) noise(.12, { ...o, f: 2200, vol: .18 }); if (i % 2) noise(.04, { ...o, f: 8000, type: 'highpass', vol: .06 });
    if (i % 4 === 0 || i === 3 || i === 10) tone(55 * 2 ** (root / 12), .25, { ...o, type: 'sawtooth', vol: .14 }); tone(220 * 2 ** (([0, 3, 7, 10, 12, 15, 10, 7][i % 8] + root) / 12), .12, { ...o, type: 'square', vol: .035 });
  }
  function update(dt) {
    if (!ctx || ctx.state !== 'running') return; const L = getLayer(), w = weather.state, fx = w.fx, k = w.climate, T = ctx.currentTime, sf = L === 'superficie', wind = w.windNow || 1, set = (b, v) => b.g.gain.setTargetAtTime(muted ? 0 : v, T, .5);
    set(beds.wind, sf ? .04 + .05 * wind + (k === 2 ? .08 : 0) : .004 + fx.storm * .03); beds.wind.f.frequency.setTargetAtTime(280 + wind * 260 + Math.sin(T * .7) * 80, T, .3);
    set(beds.howl, sf ? (k === 2 ? .06 : k === 5 ? .035 : 0) : fx.storm * .012); set(beds.rain, sf ? (k === 6 ? .09 : 0) : fx.rain * .045);
    const dc = Math.hypot(playerRef.position.x, playerRef.position.z); set(beds.cave, sf ? (dc < 130 && (life.partyOn() || w.overload > 0) ? .045 : 0) : .1 + w.overload * .08 + (k === 5 ? .05 : 0)); beds.cave.f.frequency.setTargetAtTime(150 + 90 * w.glow + w.overload * 400 + (k === 4 ? 120 : 0), T, .5); set(beds.gurgle, sf ? 0 : .025 + (k === 1 ? .03 : 0) + w.overload * .05);
    if (cacheL !== L) { cacheL = L; cacheDJ = (getAnchors() || {}).ancora_fauna_dj_geleca_1; } const dj = cacheDJ, on = !sf && life.partyOn() && dj, d = on ? Math.hypot(playerRef.position.x - dj.position.x, playerRef.position.z - dj.position.z) : 999;
    beds.mus.g.gain.setTargetAtTime(muted || !on ? 0 : Math.max(0, 1 - d / 170) ** 1.5 * .55, T, .5);
    if (on && d < 170) { const dt16 = 60 / 118 / 4; if (nextT < T) nextT = T + .05; while (nextT < T + .2) { seq(step++, nextT); nextT += dt16; } } else nextT = 0;
    if (sf) { if (w.hour >= 20 || w.hour < 5) { tm.night -= dt; if (tm.night <= 0) { tm.night = 35 + rnd() * 50; sfx(rnd() < .5 ? 'howl' : 'cricket', { x: playerRef.position.x + (rnd() - .5) * 200, z: playerRef.position.z + (rnd() - .5) * 200 }); } } else { tm.caw -= dt; if (tm.caw <= 0) { tm.caw = 20 + rnd() * 40; sfx('caw', { x: playerRef.position.x + (rnd() - .5) * 100, z: playerRef.position.z + (rnd() - .5) * 100 }); } } }
    else { tm.chat -= dt; if (life.state.crowd > 0 && tm.chat <= 0) { tm.chat = 1 + rnd() * 3; sfx('blip', { x: playerRef.position.x + (rnd() - .5) * 20, z: playerRef.position.z + (rnd() - .5) * 20 }); } }
  }
  return { start, update, play: sfx, setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : vol; }, setVolume(v) { vol = v; if (master && !muted) master.gain.value = v; }, get muted() { return muted; }, get started() { return !!ctx; } };
}
