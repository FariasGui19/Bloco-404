/**
 * Áudio do reino (WebAudio, sem arquivos): ambientes por clima/hora/lugar, música generativa por clima/hora/evento/sala,
 * efeitos espacializados (pan e distância) e passos por superfície. Sem dependência de THREE.
 * Chame start() após um gesto do usuário (clique). playerRef: {position, yaw?}.
 * bus: escuta 'sfx' {kind,x?,z?}, 'lab_event', 'interior_enter/exit' {id}, 'announce', 'lore_found'.
 * API: start(), update(dt), play(kind,{x,z,vol,delay}), step(surface), setRoom(id|null), setMusic(on), setVolume('master'|'music'|'sfx'|'amb', v), blip(f,d).
 */
export function createAudioSystem({ playerRef, config, weather, anchors, bus }) {
  const A = config.audio, ws = weather.state, pr = playerRef.position, all = anchors.all || [], vol = { master: A.master, music: A.music, sfx: A.sfx, amb: A.amb };
  const lakes = (anchors.water || []).filter(w => w.surface), pz = all.find(e => e.name.startsWith('ancora_praca')) || { x: 0, z: 230 };
  const labPos = { castelo: all.find(e => e.name.startsWith('ancora_lab_castelo')), praca: all.find(e => e.name.startsWith('ancora_lab_praca')) };
  let ctx = null, master, gSfx, gMus, gAmb, white, brown, room = null, musicOn = true, time = 0, ambT = 0, birdT = 2, cricT = 1, owlT = 20, thT = 12, lastLab = null, duckT = 0, roomT = 0;
  let L = {}, nextBeat = 0, beat = 0, mood = 'day', moodKey = '';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rr = (a, b) => a + Math.random() * (b - a), PICK = a => a[(Math.random() * a.length) | 0], R12 = n => Math.pow(2, n / 12);

  function mkNoise(brownish) { const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brownish) { l = (l + .02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w; } return b; }
  function layer(buf, filters) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; let n = s; filters.forEach(f => { const b = ctx.createBiquadFilter(); b.type = f[0]; b.frequency.value = f[1]; if (f[2]) b.Q.value = f[2]; n.connect(b); n = b; }); const g = ctx.createGain(); g.gain.value = 0; n.connect(g); g.connect(gAmb); s.start(); return g; }
  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
      gSfx = ctx.createGain(); gMus = ctx.createGain(); gAmb = ctx.createGain(); gSfx.connect(master); gMus.connect(master); gAmb.connect(master); applyVol();
      white = mkNoise(false); brown = mkNoise(true);
      L = { wind: layer(brown, [['lowpass', 500]]), wind2: layer(white, [['bandpass', 900, .5]]), rain: layer(white, [['highpass', 1500], ['lowpass', 9000]]), water: layer(white, [['bandpass', 500, 1.2]]), crowd: layer(brown, [['bandpass', 350, .7]]), hum: layer(brown, [['lowpass', 120]]) };
    } catch (e) { ctx = null; }
  }
  function applyVol() { if (!ctx) return; const t = ctx.currentTime; master.gain.setTargetAtTime(vol.master, t, .1); gSfx.gain.setTargetAtTime(vol.sfx, t, .1); gAmb.gain.setTargetAtTime(vol.amb, t, .1); gMus.gain.setTargetAtTime(musicOn ? vol.music * (duckT > 0 ? .3 : 1) : 0, t, .3); }

  // ---- primitivas
  function dest(o) {   // espacialização: pan e filtro por distância
    if (!o || o.x === undefined) return gSfx;
    const dx = o.x - pr.x, dz = o.z - pr.z, d = Math.sqrt(dx * dx + dz * dz) || 1, yaw = playerRef.yaw || 0, g = ctx.createGain(); g.gain.value = (o.vol || 1) / (1 + d / 45);
    let n = g; if (d > 70) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(700, 9000 / (1 + d / 50)); g.connect(f); n = f; }
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d, -1, 1) * .85; n.connect(p); p.connect(gSfx); } else n.connect(gSfx);
    return g;
  }
  function tone(f0, f1, dur, type, v, delay, out, vib) {
    const t = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + Math.min(.03, dur / 4)); g.gain.exponentialRampToValueAtTime(.0003, t + dur); o.connect(g); g.connect(out || gSfx);
    if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = vib[0]; lg.gain.value = vib[1]; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + .1); }
    o.start(t); o.stop(t + dur + .05);
  }
  function noise(dur, type, f0, f1, v, delay, out) {
    const t = ctx.currentTime + (delay || 0), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = white; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0003, t + dur); s.connect(f); f.connect(g); g.connect(out || gSfx); s.start(t, Math.random()); s.stop(t + dur + .05);
  }
  const RECIPES = {
    boom: o => { noise(1.2, 'lowpass', 2000, 100, .9, 0, o); tone(90, 28, 1.0, 'sine', .9, 0, o); tone(60, 25, 1.4, 'sine', .6, .05, o); },
    alarm: o => { for (let i = 0; i < 6; i++) tone(i % 2 ? 880 : 620, i % 2 ? 880 : 620, .28, 'square', .14, i * .28, o); },
    power: o => { tone(420, 40, 1.1, 'sawtooth', .22, 0, o); noise(.1, 'highpass', 2000, 2000, .4, 0, o); },
    gate: o => { tone(70, 98, 1.4, 'sawtooth', .13, 0, o, [7, 6]); noise(1.3, 'bandpass', 300, 520, .12, 0, o); },
    thud: o => { tone(55, 35, .35, 'sine', .6, 0, o); noise(.2, 'lowpass', 400, 200, .4, 0, o); },
    bell: o => { [1, 2.76, 5.4, 8.9].forEach((m, i) => tone(523 * m, 523 * m, 3 - i * .5, 'sine', .22 / (i + 1), 0, o)); tone(392, 392, 3.2, 'sine', .15, .6, o); },
    fogos: o => { tone(300, 1800, .9, 'sine', .1, 0, o); noise(.6, 'highpass', 1500, 4000, .5, .9, o); for (let i = 0; i < 5; i++) noise(.05, 'highpass', 3000, 3000, .25, 1 + i * .09 + Math.random() * .1, o); },
    chime: o => [880, 1109, 1319, 1760].forEach((f, i) => tone(f, f, .5, 'sine', .12, i * .09, o)),
    ghost: o => { tone(300, 200, 2.4, 'sine', .12, 0, o, [5, 14]); tone(450, 300, 2.4, 'sine', .06, .2, o, [4, 10]); noise(2, 'highpass', 3000, 2500, .04, 0, o); },
    jingle: o => [1046, 1318, 1568].forEach((f, i) => tone(f, f, .3, 'triangle', .14, i * .12, o)),
    train: o => { tone(220, 220, 1.4, 'sawtooth', .13, 0, o); tone(277, 277, 1.4, 'sawtooth', .11, 0, o); for (let i = 0; i < 6; i++) noise(.12, 'bandpass', 600, 600, .18, 1.5 + i * .25, o); },
    bubble: o => { for (let i = 0; i < 3; i++) { const f = rr(300, 600); tone(f, f + 400, .12, 'sine', .12, i * .11, o); } },
    splat: o => { noise(.25, 'bandpass', 800, 300, .5, 0, o); tone(180, 60, .2, 'sine', .4, 0, o); },
    easter: o => [659, 784, 988, 1319].forEach((f, i) => tone(f, f, .3, 'triangle', .14, i * .1, o)),
    lore: o => [523, 659, 784].forEach((f, i) => tone(f, f, .4, 'sine', .13, i * .12, o)),
    treat: o => { tone(988, 988, .07, 'square', .1, 0, o); tone(1319, 1319, .2, 'square', .1, .07, o); },
    door: o => { tone(880, 880, .5, 'sine', .1, 0, o); tone(1175, 1175, .6, 'sine', .08, .15, o); noise(.15, 'bandpass', 400, 700, .1, 0, o); },
    thunder: o => { noise(2.6, 'lowpass', 500, 70, .7, 0, o); tone(50, 28, 2.2, 'sine', .5, 0, o); },
    chant: o => { tone(130, 120, 4, 'sawtooth', .06, 0, o, [4, 4]); tone(196, 180, 4, 'sawtooth', .04, .3, o, [5, 5]); },
    siren: o => { tone(500, 1000, 1, 'sine', .12, 0, o); tone(1000, 500, 1, 'sine', .12, 1, o); },
    stinger: o => { tone(220, 220, .6, 'sawtooth', .1, 0, o); tone(233, 233, .6, 'sawtooth', .1, 0, o); },
    ding: o => tone(1175, 1175, .5, 'sine', .1, 0, o)
  };
  function play(kind, o) {
    if (!ctx || !RECIPES[kind]) return; o = o || {};
    const go = () => { const d = dest(o); RECIPES[kind](d); }; if (o.delay) setTimeout(go, o.delay * 1000); else go();
    if (kind === 'boom' || kind === 'alarm' || kind === 'fogos') { duckT = 3; applyVol(); }
  }
  function blip(f, d) { if (ctx) tone(f || 440, f || 440, d || .1, 'triangle', .08); }
  const STEPS = { grass: ['lowpass', 900, .35, .07], stone: ['bandpass', 2000, .3, .05], wood: ['lowpass', 500, .45, .08], candy: ['highpass', 3000, .3, .06], snow: ['lowpass', 1500, .2, .1], carpet: ['lowpass', 600, .18, .06] };
  function step(surface) { if (!ctx) return; const S = STEPS[surface] || STEPS.grass; noise(S[3], S[0], S[1] * rr(.8, 1.2), S[1] * rr(.8, 1.2), S[2] * .6, 0, gSfx); if (surface === 'wood') tone(110, 80, .08, 'sine', .15); if (surface === 'candy') noise(.04, 'highpass', 4000, 4000, .2, .04, gSfx); }

  // ---- música generativa
  const MOODS = {
    day:     { tempo: 78, root: 261.6, scale: [0, 2, 4, 7, 9, 12, 14, 16], chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], timbre: 'box', p: .55 },
    night:   { tempo: 56, root: 220, scale: [0, 3, 5, 7, 10, 12, 15], chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], timbre: 'box', p: .35 },
    rain:    { tempo: 62, root: 233, scale: [0, 2, 3, 5, 7, 9, 10, 12], chords: [[0, 3, 7], [5, 8, 12], [3, 7, 10], [7, 10, 14]], timbre: 'soft', p: .45 },
    tension: { tempo: 90, root: 196, scale: [0, 1, 3, 5, 7, 8, 10, 12], chords: [[0, 3, 7], [1, 5, 8]], timbre: 'pluck', p: .6 },
    tavern:  { tempo: 124, root: 293.7, scale: [0, 2, 4, 5, 7, 9, 11, 12], chords: [[0, 4, 7], [7, 11, 14], [5, 9, 12], [0, 4, 7]], timbre: 'pluck', p: .8 },
    waltz:   { tempo: 96, root: 261.6, scale: [0, 2, 4, 7, 9, 12], chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14]], timbre: 'box', p: .6 },
    lab:     { tempo: 70, root: 164.8, scale: [0, 1, 6, 7, 12, 13], chords: [[0, 6], [1, 7]], timbre: 'blip', p: .3 }
  };
  function note(f, t, dur, timbre, v) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = timbre === 'pluck' ? 'triangle' : timbre === 'blip' ? 'square' : 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (timbre === 'soft' ? .08 : .01)); g.gain.exponentialRampToValueAtTime(.0003, t + dur); o.connect(g); g.connect(gMus); o.start(t); o.stop(t + dur + .05);
    if (timbre === 'box') { const o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.frequency.value = f * 2.01; g2.gain.setValueAtTime(v * .3, t); g2.gain.exponentialRampToValueAtTime(.0003, t + dur * .5); o2.connect(g2); g2.connect(gMus); o2.start(t); o2.stop(t + dur); }
  }
  function pickMood() {
    if (room) return (A.rooms[room] && A.rooms[room].mood) || 'day';
    if (bus && alarmT > time) return 'tension'; if (ws.weatherState === 'storm') return 'tension'; if (ws.rainIntensity > .3) return 'rain'; return ws.daylight < .3 ? 'night' : 'day';
  }
  let alarmT = 0;
  function music() {
    if (!musicOn || !ctx) return; const now = ctx.currentTime; if (nextBeat < now - .5) nextBeat = now + .1;
    while (nextBeat < now + .25) {
      const m = MOODS[mood], b = 60 / m.tempo, bar = m.timbre === 'pluck' || mood === 'waltz' ? (mood === 'waltz' ? 3 : 4) : 4, pos = beat % bar, ci = ((beat / bar) | 0) % m.chords.length, ch = m.chords[ci];
      if (pos === 0) { ch.forEach((s, i) => note(m.root * R12(s) * .5, nextBeat, b * bar * .95, m.timbre === 'pluck' ? 'soft' : 'soft', .05 - i * .008)); note(m.root * R12(ch[0]) * .25, nextBeat, b * 1.6, 'soft', .07); }
      if (Math.random() < m.p) { const s = PICK(m.scale), o = Math.random() < .3 ? 12 : 0; note(m.root * R12(s + o), nextBeat + (Math.random() < .3 ? b * .5 : 0), b * rr(1, 2.5), m.timbre, .045); }
      if (mood === 'tavern' && pos % 2 === 0) note(m.root * R12(ch[0]) * .5, nextBeat, b * .4, 'pluck', .06);
      nextBeat += b; beat++; const nm = pickMood(); if (nm !== mood && pos === bar - 1) { mood = nm; beat = 0; }
    }
  }
  // ---- ambientes
  function setRoom(id) { room = id; mood = pickMood(); beat = 0; }
  function ambient() {
    const t = ctx.currentTime, ind = room ? .1 : 1, set = (g, v) => g.gain.setTargetAtTime(v, t, .35);
    let wd = 1e9; lakes.forEach(w => { wd = Math.min(wd, Math.hypot(pr.x - w.x, pr.z - w.z) - w.radius); });
    const dp = Math.hypot(pr.x - pz.x, pr.z - pz.z), busy = ws.daylight > .4 ? 1 : .3, R = room && A.rooms[room] ? A.rooms[room].layers : [];
    set(L.wind, (.04 + .2 * ws.windStrength) * ind); set(L.wind2, (.01 + .06 * ws.windStrength) * ind); set(L.rain, .2 * ws.rainIntensity * (ws.sheltered ? .6 : 1) * (room ? .35 : 1));
    set(L.water, .12 * clamp(1 - wd / 60, 0, 1) * ind); set(L.crowd, room ? (R.indexOf('murmur') >= 0 ? .14 : 0) : .1 * busy * clamp(1 - dp / 90, 0, 1) * (ws.rainIntensity > .5 ? .3 : 1)); set(L.hum, R.indexOf('hum') >= 0 ? .12 : 0);
    if (duckT > 0) { duckT -= .25; if (duckT <= 0) applyVol(); }
  }
  function critters(dt) {
    if (room) { roomT -= dt; if (roomT <= 0) { const R = (A.rooms[room] && A.rooms[room].layers) || []; if (R.length) { const k = PICK(R); if (k === 'crackle') for (let i = 0; i < 3; i++) noise(.02, 'highpass', 3500, 3500, .25, i * .05, gSfx); else if (k === 'bubble') { const f = rr(250, 600); tone(f, f + 300, .1, 'sine', .08); } else if (k === 'drip') { tone(1400, 700, .15, 'sine', .1); } else if (k === 'chain') noise(.15, 'bandpass', 3000, 4500, .12, 0, gSfx); else if (k === 'beep') tone(1000, 1000, .08, 'square', .05); } roomT = rr(.4, 1.8); } return; }
    if (ws.rainIntensity < .3 && ws.daylight > .45) { birdT -= dt; if (birdT <= 0) { const p = ctx.createStereoPanner ? rr(-.8, .8) : 0, f = rr(2500, 4200), out = ctx.createGain(); out.gain.value = .5; if (ctx.createStereoPanner) { const sp = ctx.createStereoPanner(); sp.pan.value = p; out.connect(sp); sp.connect(gAmb); } else out.connect(gAmb); for (let i = 0; i < ((Math.random() * 3 + 2) | 0); i++) { tone(f, f * rr(.8, 1.3), .09, 'sine', .08, i * .11, out); } birdT = rr(1.2, ws.timeOfDay < 8 ? 2.5 : 5); } }
    else if (ws.daylight < .3 && ws.rainIntensity < .3) { cricT -= dt; if (cricT <= 0) { for (let i = 0; i < 3; i++) tone(4300, 4300, .05, 'sine', .025, i * .08, gAmb); cricT = rr(.5, 1.4); } owlT -= dt; if (owlT <= 0) { tone(300, 240, .35, 'sine', .08, 0, gAmb); tone(280, 220, .45, 'sine', .08, .5, gAmb); owlT = rr(25, 60); } }
    if (ws.weatherState === 'storm') { thT -= dt; if (thT <= 0) { thT = rr(9, 22); } }
  }
  function update(dt) {
    if (!ctx) return; time += dt; ambT -= dt; if (ambT <= 0) { ambT = .25; ambient(); const nm = pickMood(); if (nm !== mood && !musicOn) mood = nm; }
    critters(dt); music();
  }
  function setMusic(on) { musicOn = !!on; applyVol(); }
  function setVolume(k, v) { vol[k] = v; applyVol(); }
  if (bus) {
    bus.on('lab_event', e => { lastLab = labPos[e.lab] || null; });
    bus.on('alarm_on', e => { alarmT = time + Math.min(e.dur, 20); });
    bus.on('sfx', e => { const near = (e.x === undefined && lastLab && ['boom', 'alarm', 'bubble', 'power', 'splat'].indexOf(e.kind) >= 0) ? { x: lastLab.x, z: lastLab.z } : e; play(e.kind, near); });
    bus.on('interior_enter', e => { setRoom(e.id); play('door'); }); bus.on('interior_exit', () => { setRoom(null); play('door'); });
    bus.on('announce', e => { if (e.kind === 'alarm' || e.kind === 'boom') play('stinger'); else play('ding'); });
    bus.on('lore_found', () => play('lore'));
  }
  return { start, update, play, step, blip, setRoom, setMusic, setVolume, get started() { return !!ctx; }, get mood() { return mood; }, dispose() { if (ctx) { try { ctx.close(); } catch (e) { } ctx = null; } } };
}
