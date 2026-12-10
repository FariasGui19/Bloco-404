import * as THREE from 'three';

export const CROWD_STATES = Object.freeze({ SLEEP: 'SLEEP', GO_HOME: 'GO_HOME', GO_WORK: 'GO_WORK', WORK: 'WORK', STROLL: 'STROLL', CHAT: 'CHAT', SEEK_SHELTER: 'SEEK_SHELTER', PATROL: 'PATROL', PLAY: 'PLAY', PANIC: 'PANIC', TALK: 'TALK', GO_TAVERN: 'GO_TAVERN', TAVERN: 'TAVERN', GO_POST: 'GO_POST', POST: 'POST', RESPOND: 'RESPOND', CTL: 'CTL', JAIL: 'JAIL', ZOMBIE: 'ZOMBIE' });
const TAU = Math.PI * 2, rr = (a, b) => a + Math.random() * (b - a), PAL = [0xff6fb0, 0x6fd0ff, 0xffd24a, 0x8be07a, 0xb48cff, 0xff9a5a];
const JOBS = [['Padaria', 'padeiro'], ['Pirulitos', 'vendedor de pirulitos'], ['Sorveteria', 'sorveteiro'], ['Rosquinhas', 'confeiteiro'], ['Mercado', 'balconista'], ['Hospital', 'enfermeiro'], ['Laborat', 'assistente de laboratório'], ['Chocolateria', 'chocolateiro'], ['Drogaria', 'farmacêutico'], ['Conveni', 'caixa'], ['Lanchonete', 'cozinheiro'], ['Pizzaria', 'pizzaiolo'], ['Quartel', 'guarda'], ['Tartorium', 'tarteiro real'], ['Teatro', 'ator'], ['Museu', 'guia do museu'], ['Coolest', 'recepcionista'], ['Delegacia', 'oficial'], ['Vig', 'operador de câmeras'], ['Esta', 'maquinista'], ['Pr_', 'professor'], ['Orfanato', 'cuidador'], ['Lavanderia', 'lavador']];
const MOVING = new Set(['GO_HOME', 'GO_WORK', 'STROLL', 'SEEK_SHELTER', 'PATROL', 'PLAY', 'PANIC', 'GO_TAVERN', 'GO_POST', 'RESPOND', 'CTL', 'ZOMBIE']);
const KL = { boom: 'Você ouviu aquilo? Foi no laboratório!', blackout: 'Ficamos sem luz, que susto!', fog: 'Essa névoa verde não é normal...', alarm: 'O alarme não para de tocar!', rainbow: 'O céu ficou lindo! Obra da Princesa Jujuba?', overflow: 'Tem uma gosma verde solta pela praça!', slime: 'Tem uma gosma verde solta pela praça!', bubbles: 'Tem algo borbulhando lá no laboratório...', smoke: 'Que fumaça roxa é essa?' };

/**
 * Habitantes doces com rotina (acordar, trabalhar, almoçar, passear, voltar para casa, dormir),
 * colisão com os círculos de colisao_parede (desvio + empurrão), abrigo na chuva, pânico em explosões e diálogo.
 * Anchors usadas: ancora_abrigo_casa_* (casas), ancora_abrigo_<n>_<Nome> (lojas), ancora_praca, ancora_patrulha_*.
 * Guardas: de dia metade fica em postos (ancora_posto_guarda_*) e bate continência; à noite todos patrulham; em alarmes correm ao laboratório. Crianças vão à escola (Pré-escola) de dia.
 * Reage a 'shelter_all' {dur}, 'alarm_on' {x,z,dur}, 'hazard' {x,z,r}, 'lab_event'.
 * Cronótipos: 'early' (acorda cedo), 'normal' e 'night' (vive de noite). À noite, parte do povo vai à taverna (ancora_taverna).
 * bus (opcional): escuta 'lab_explosion' {x,z,r} e 'festival' {x,z,r,dur} (todos vêm assistir).
 */
export function createCrowdSystem({ scene, playerRef, config, anchors, weather, circles = new Float32Array(0), bus, lore }) {
  const C = config.crowd, SC = C.schedule, PAD = C.circlePad, R = config.bounds.radius, pr = playerRef.position, S = CROWD_STATES;
  const waters = anchors.water, shelters = anchors.shelters, all = anchors.all || [];
  const group = new THREE.Group(); group.name = 'mod_habitantes'; scene.add(group);
  const geos = { s: new THREE.SphereGeometry(1, 10, 8), h: new THREE.SphereGeometry(1, 10, 6, 0, TAU, 0, Math.PI / 2), c: new THREE.CylinderGeometry(1, 1, 1, 10), k: new THREE.ConeGeometry(1, 1, 10), b: new THREE.BoxGeometry(1, 1, 1), t: new THREE.TorusGeometry(1, .18, 6, 14) };
  const mats = new Map(), mat = (c, o) => { const k = c + (o ? 'e' : ''); let m = mats.get(k); if (!m) { m = new THREE.MeshLambertMaterial(Object.assign({ color: c }, o)); mats.set(k, m); } return m; };
  const part = (g, c, sx, sy, sz, x, y, z, p, o) => { const m = new THREE.Mesh(geos[g], mat(c, o)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); p.add(m); return m; };

  // 14 tipos de habitantes (corpo); olhos, boca e pernas são comuns. Retorna [raioFrontal, alturaOlhos]
  const col = () => PAL[(Math.random() * PAL.length) | 0];
  const TYPES = [
    (o, c) => { part('h', c, .6, .7, .6, 0, .6, 0, o); return [.58, 1.0]; },                                               // 0 gota de goma
    (o, c) => { part('s', c, .55, .55, .55, 0, 1.15, 0, o); part('t', 0xffffff, .55, .55, .55, 0, 1.15, 0, o); return [.55, 1.2]; }, // 1 pirulito
    (o, c) => { part('c', c, .5, .6, .5, 0, .9, 0, o); part('s', 0xffffff, .5, .4, .5, 0, 1.35, 0, o); part('s', 0xe0443c, .12, .12, .12, 0, 1.8, 0, o); return [.5, 1.0]; }, // 2 cupcake
    (o, c) => { part('k', 0xe6b36a, .45, .9, .45, 0, .8, 0, o).rotation.x = Math.PI; part('s', c, .5, .5, .5, 0, 1.4, 0, o); return [.5, 1.4]; }, // 3 casquinha
    (o, c) => { part('s', c, .5, .75, .5, 0, 1.1, 0, o); return [.5, 1.25]; },                                              // 4 jujuba
    (o, c) => { part('c', 0xffd24a, .5, .45, .5, 0, .85, 0, o); part('c', 0xf08a2c, .38, .45, .38, 0, 1.3, 0, o); part('k', 0xffffff, .3, .5, .3, 0, 1.75, 0, o); return [.4, 1.3]; }, // 5 milho-doce
    (o, c) => { part('c', 0xffe14a, .36, 1.3, .36, 0, 1.2, 0, o); part('k', 0x3a6a3a, .38, .4, .38, 0, 2.05, 0, o); const p = new THREE.Group(); p.position.set(.38, 1.55, 0); o.add(p); part('c', 0xffe14a, .06, .6, .06, 0, -.3, 0, p); o.userData.arm = p; part('c', 0x6a4a3a, .03, 2.6, .03, -.5, 1.3, .1, o); part('k', 0xcfd6e6, .07, .3, .07, -.5, 2.7, .1, o); return [.36, 1.5]; }, // 6 guarda-banana
    (o, c) => { part('c', 0xf2b05a, .6, .5, .6, 0, 1.2, 0, o).rotation.x = Math.PI / 2; part('c', 0xff8ac0, .6, .06, .6, 0, 1.2, .26, o).rotation.x = Math.PI / 2; return [.3, 1.25]; }, // 7 rosquinha
    (o, c) => { part('b', 0xb9774a, .5, .7, .3, 0, 1.0, 0, o); part('s', 0xb9774a, .3, .3, .3, 0, 1.55, 0, o); [-1, 1].forEach(s => part('b', 0xb9774a, .12, .5, .12, s * .36, 1.0, 0, o)); part('s', 0xffffff, .05, .05, .05, 0, 1.0, .3, o); return [.28, 1.58]; }, // 8 biscoito
    (o, c) => { part('s', 0xe0443c, .45, .5, .4, 0, .95, 0, o); part('s', 0xe0443c, .32, .3, .3, 0, 1.55, 0, o); [-1, 1].forEach(s => part('s', 0xe0443c, .1, .1, .1, s * .22, 1.82, 0, o)); return [.3, 1.58]; }, // 9 ursinho de goma
    (o, c) => { part('b', 0xffffff, .55, .85, .55, 0, 1.05, 0, o); part('b', c, .56, .2, .56, 0, 1.52, 0, o); return [.28, 1.2]; }, // 10 marshmallow
    (o, c) => { part('b', 0x6a3d2c, .55, .9, .3, 0, 1.05, 0, o); for (let i = 0; i < 3; i++) part('b', 0x8a5a44, .42, .2, .02, 0, .75 + i * .3, .16, o); return [.3, 1.4]; }, // 11 barra de chocolate
    (o, c) => { for (let i = 0; i < 3; i++) part('c', i % 2 ? 0xffffff : 0xe0443c, .3, .45, .3, 0, .85 + i * .45, 0, o); part('t', 0xe0443c, .3, .3, .3, .15, 2.2, 0, o); return [.3, 1.6]; }, // 12 bengala doce
    (o, c) => { part('c', c, .55, .18, .55, 0, .8, 0, o); part('c', 0xfff0e0, .5, .12, .5, 0, .95, 0, o); part('c', c, .55, .18, .55, 0, 1.1, 0, o); return [.55, 1.0]; } // 13 macaron
  ];
  function buildPerson(t, scale) {
    const o = new THREE.Group(), body = new THREE.Group(), c = col(); o.add(body);
    const [R0, ey] = TYPES[t](body, c);
    [-1, 1].forEach(s => part('s', 0x1a1118, .06, .06, .06, s * .16, ey, R0 - .02, body)); part('b', 0x1a1118, .18, .04, .04, 0, ey - .2, R0 - .01, body);
    const legs = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(s * .18, .62, 0); const m = part('c', t === 6 ? 0xd9a86a : 0x3a2a3a, .05, .62, .05, 0, -.31, 0, l); o.add(l); return l; });
    let lamp = null; if (t === 6) { part('c', 0x6a4a3a, .03, .5, .03, .45, .95, .2, o); lamp = part('s', 0xffe08a, .12, .12, .12, .45, 1.2, .2, o, { emissive: 0xffc040 }); lamp.visible = false; }
    const cf = part('b', 0x2a2a2a, .5, .08, .12, 0, .95, .28, body); cf.visible = false; body.userData.cuffs = cf;
    const um = new THREE.Group(); um.visible = false; part('c', 0x6a4a3a, .03, 1.2, .03, 0, 2.4, 0, um); part('k', col(), 1.1, .5, 1.1, 0, 3.1, 0, um); body.add(um); body.userData.umb = um;
    if (t !== 6) { const ln = part('s', 0xffe08a, .1, .1, .1, .42, 1.0, .2, body, { emissive: 0xffc040 }); ln.visible = false; body.userData.lant = ln; }
    o.scale.setScalar(scale); return { o, body, legs, lamp };
  }

  // pontos de interesse
  const toward = (e, tx, tz, k) => { const dx = tx - e.x, dz = tz - e.z, d = Math.sqrt(dx * dx + dz * dz) || 1; return { x: e.x + dx / d * k, z: e.z + dz / d * k }; };
  const plaza = all.find(e => e.name.startsWith('ancora_praca')) || { x: anchors.spawn.x, z: anchors.spawn.z, u: { radius: 40 } }, plazaR = (plaza.u && plaza.u.radius) || 55;
  const homes = all.filter(e => e.name.startsWith('ancora_abrigo_casa')).map(e => ({ door: toward(e, plaza.x, plaza.z, (e.u.radius || 10) * .95) }));
  const works = all.filter(e => e.name.startsWith('ancora_abrigo_') && !e.name.startsWith('ancora_abrigo_casa')).map(e => {
    const nm = e.name.replace(/^ancora_abrigo_\d+_/, ''), j = JOBS.find(q => nm.startsWith(q[0]));
    return { door: toward(e, plaza.x, plaza.z, (e.u.radius || 10) * .8), name: nm.replace(/_/g, ' '), job: j ? j[1] : 'ajudante' };
  });
  const patrol = all.filter(e => e.name.startsWith('ancora_patrulha')), tavE = all.find(e => e.name.startsWith('ancora_taverna')), tav = tavE ? toward(tavE, plaza.x, plaza.z, (tavE.u.radius || 20) * 1.05) : null, clock = { t: 0 }, becoE = all.find(e => e.name.startsWith('ancora_beco')), cemE = all.find(e => e.name.startsWith('ancora_cemiterio')), RIV = [['Padaria', 'Rosquinhas'], ['Hospital', 'Laborat'], ['Delegacia', 'Quartel']], kEv = { kind: null, until: 0 }, posts = all.filter(e => e.name.startsWith('ancora_posto_guarda'));
  const dflt = { door: { x: plaza.x, z: plaza.z } }, school = works.find(w => w.name.startsWith('Pr '));

  const agents = [];
  for (let i = 0; i < C.count; i++) {
    const role = i < C.guards ? 'guard' : i < C.guards + C.kids ? 'kid' : 'worker', type = role === 'guard' ? 6 : (i % 14 === 6 ? 7 : i % 14);
    const p = buildPerson(type, role === 'kid' ? .7 : 1); p.o.name = 'habitante_' + type; group.add(p.o);
    const home = homes.length ? homes[i % homes.length] : dflt, work = role === 'kid' && school ? school : (works.length ? works[i % works.length] : dflt);
    const a = { o: p.o, body: p.body, legs: p.legs, lamp: p.lamp, type, role, home, work, x: home.door.x, z: home.door.z, tx: 0, tz: 0, state: S.SLEEP, mode: null, t: 0, dur: 0, speed: rr(C.speed[0], C.speed[1]) * (role === 'kid' ? 1.25 : 1), ph: Math.random() * TAU, off: rr(-.4, .4), face: 0, sx: 0, sz: 0, stuck: 0, pi: (Math.random() * Math.max(1, patrol.length)) | 0, px: 0, pz: 0, other: null, chrono: role !== 'worker' ? 'normal' : i % 10 === 3 ? 'night' : i % 7 === 2 ? 'early' : 'normal', who: lore ? lore.notableFor(role === 'guard' ? null : work.name, role, i) : null, faction: role === 'guard' ? 'exercito' : role === 'kid' ? 'kids' : i % 9 === 4 ? 'azedos' : i % 9 === 7 ? 'hortela' : i % 3 === 0 ? 'guilda' : 'civis', argue: 0, tav: i % 3 === 0, fest: 0, shel: 0, resp: 0, rx: 0, rz: 0, gi: i, postYaw: 0 };
    p.o.visible = false; agents.push(a); setMode(a, plan(a)); if (a.state !== S.SLEEP) { place(a); }
  }
  function place(a) { // posição inicial coerente com o modo
    const q = a.mode === 'work' ? a.work.door : a.mode === 'patrol' && patrol.length ? patrol[a.pi % patrol.length] : null;
    if (q) { a.x = q.x; a.z = q.z; } else if (a.mode === 'stroll' || a.mode === 'play') { const ang = Math.random() * TAU, r = Math.sqrt(Math.random()) * plazaR; a.x = plaza.x + Math.cos(ang) * r; a.z = plaza.z + Math.sin(ang) * r; }
    a.o.visible = true; resolve(a);
  }
  function hour(a) { return (weather.state.timeOfDay + a.off + (a.chrono === 'night' ? 12 : a.chrono === 'early' ? -1 : 0) + 24) % 24; }
  function plan(a) {
    const h = hour(a), rain = weather.state.rainIntensity;
    if (a.role === 'guard') { if (a.resp > clock.t) return 'respond'; const hh = hour(a); return (posts.length && a.gi % 2 === 0 && hh >= 6 && hh < 20) ? 'post' : 'patrol'; }
    if (a.shel > clock.t && a.state !== S.TAVERN) return 'shelter';
    if (a.fest > clock.t && a.state !== S.TAVERN) return 'stroll';
    { const hf = hour(a); if (a.faction === 'azedos' && becoE && hf >= 19 && hf < 23.5) return 'beco'; if (a.faction === 'hortela' && cemE && (hf >= 23 || hf < 5)) return 'cemiterio'; }
    if (h >= SC.home || h < SC.wake) return 'sleep';
    if (a.role === 'kid') { if (rain > .4) return 'shelter'; if (h >= 20.5) return 'home'; return (school && h >= SC.work && h < 15) ? 'work' : 'play'; }
    if (rain > .4 && a.state !== S.WORK) return 'shelter';
    if (h < SC.work) return 'stroll';
    if (h < SC.lunch) return 'work';
    if (h < SC.back) return 'stroll';
    if (h < SC.social) return 'work';
    if (h >= SC.home - .7) return 'home';
    return (tav && a.tav && h >= 19) ? 'tavern' : 'stroll';
  }
  function strollTarget(a, rad) { const ang = Math.random() * TAU, r = Math.sqrt(Math.random()) * (rad || plazaR); a.tx = plaza.x + Math.cos(ang) * r; a.tz = plaza.z + Math.sin(ang) * r; }
  function setMode(a, m) {
    a.mode = m; a.t = 0; a.stuck = 0;
    if (a.state === S.TAVERN) { a.x = tav.x; a.z = tav.z; a.o.visible = true; a.state = S.STROLL; }
    if (m === 'tavern') { a.state = S.GO_TAVERN; a.tx = tav.x; a.tz = tav.z; return; }
    if (m === 'sleep' || m === 'home') { if (a.state === S.SLEEP) return; a.state = S.GO_HOME; a.tx = a.home.door.x; a.tz = a.home.door.z; return; }
    if (a.state === S.SLEEP) { a.x = a.home.door.x; a.z = a.home.door.z; a.o.visible = true; }
    if (m === 'post' && posts.length) { const q = posts[(a.gi >> 1) % posts.length]; a.state = S.GO_POST; a.tx = q.x; a.tz = q.z; a.postYaw = (q.u && q.u.yaw) || 0; return; }
    if (m === 'respond') { a.state = S.RESPOND; a.tx = a.rx; a.tz = a.rz; return; }
    if ((m === 'beco' && becoE) || (m === 'cemiterio' && cemE)) { if (a.state === S.SLEEP || a.state === S.TAVERN) { a.x = a.home.door.x; a.z = a.home.door.z; a.o.visible = true; } const q = m === 'beco' ? becoE : { x: cemE.x, z: cemE.z + 26 }; a.state = S.GO_POST; a.tx = q.x + rr(-3, 3); a.tz = q.z + rr(-3, 3); a.postYaw = m === 'beco' ? 0 : Math.PI; return; }
    if (m === 'work') { a.state = S.GO_WORK; a.tx = a.work.door.x; a.tz = a.work.door.z; }
    else if (m === 'stroll') { a.state = S.STROLL; strollTarget(a); }
    else if (m === 'play') { a.state = S.PLAY; strollTarget(a, 25); }
    else if (m === 'patrol') { a.state = S.PATROL; if (patrol.length) { const q = patrol[a.pi % patrol.length]; a.tx = q.x; a.tz = q.z; } else strollTarget(a); }
    else if (m === 'shelter') {
      let b = null, bd = 1e18; for (let i = 0; i < shelters.length; i++) { const e = shelters[i], dx = e.x - a.x, dz = e.z - a.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; b = e; } }
      if (!b) { a.state = S.WORK; return; }
      const q = toward(b, a.x, a.z, b.r * .92); a.state = S.SEEK_SHELTER; a.tx = q.x; a.tz = q.z;
    }
  }

  let b2 = 0;
  function rival(a, b) { const n = a.work.name || '', m = b.work.name || ''; return RIV.some(p => (n.startsWith(p[0]) && m.startsWith(p[1])) || (n.startsWith(p[1]) && m.startsWith(p[0]))); }
  function resolve(a) { // empurra para fora de colisões, da água e dos limites
    for (let j = 0; j < circles.length; j += 3) {
      const dx = a.x - circles[j], dz = a.z - circles[j + 1], r = circles[j + 2] + PAD, d2 = dx * dx + dz * dz;
      if (d2 < r * r) { if (d2 < 1e-6) { a.x += r; continue; } const d = Math.sqrt(d2); a.x = circles[j] + dx / d * r; a.z = circles[j + 1] + dz / d * r; }
    }
    for (let j = 0; j < waters.length; j++) { const w = waters[j], dx = a.x - w.x, dz = a.z - w.z, r = w.radius + .6, d2 = dx * dx + dz * dz; if (d2 < r * r && d2 > 1e-6) { const d = Math.sqrt(d2); a.x = w.x + dx / d * r; a.z = w.z + dz / d * r; } }
    const rd = Math.sqrt(a.x * a.x + a.z * a.z); if (rd > R) { a.x *= R / rd; a.z *= R / rd; }
  }
  function step(a, dt, v) { // anda até o alvo desviando de círculos à frente
    let dx = a.tx - a.x, dz = a.tz - a.z; const d = Math.sqrt(dx * dx + dz * dz); if (d < 1e-3) return;
    dx /= d; dz /= d;
    const lx = a.x + dx * 3, lz = a.z + dz * 3;
    for (let j = 0; j < circles.length; j += 3) {
      const cx = circles[j], cz = circles[j + 1], r = circles[j + 2] + PAD + .4, ex = lx - cx, ez = lz - cz;
      if (ex * ex + ez * ez < r * r) {
        const tx = a.tx - cx, tz = a.tz - cz; if (tx * tx + tz * tz < (r + 1.5) * (r + 1.5)) continue;
        const side = (dx * (cz - a.z) - dz * (cx - a.x)) > 0 ? -1 : 1, c = Math.cos(.9 * side), s = Math.sin(.9 * side), nx = dx * c - dz * s, nz = dx * s + dz * c; dx = nx; dz = nz; break;
      }
    }
    const st = Math.min(d, v * dt); a.x += dx * st; a.z += dz * st; a.face = Math.atan2(dx, dz); resolve(a);
  }

  function think(a, dt) {
    const s = a.state;
    if (s === S.CTL || s === S.JAIL) return;   // controlados pelo lawSystem
    if (a.zombie) { if (s !== S.ZOMBIE) { a.mode = 'zombie'; a.state = S.ZOMBIE; } zTarget(a); return; }
    if (s === S.TALK) { if (a.t >= a.dur) { a.mode = null; } else return; }
    if (s === S.PANIC) { if (a.t < 5) { const dx = a.x - a.px, dz = a.z - a.pz, d = Math.sqrt(dx * dx + dz * dz) || 1; a.tx = a.x + dx / d * 20; a.tz = a.z + dz / d * 20; return; } a.mode = null; }
    if (s === S.CHAT) { if (a.t < a.dur) return; a.state = S.STROLL; strollTarget(a); return; }
    const m = plan(a); if (m !== a.mode || a.mode === null) { setMode(a, m); return; }
    if (MOVING.has(s)) {
      const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.sqrt(dx * dx + dz * dz);
      const mv = (a.x - a.sx) * (a.x - a.sx) + (a.z - a.sz) * (a.z - a.sz); a.sx = a.x; a.sz = a.z;
      if (d > 2 && mv < .04 * dt * a.speed) { if (++a.stuck > 3) { a.stuck = 0; if ((s === S.GO_HOME || s === S.GO_TAVERN) && d < 15) { a.state = s === S.GO_TAVERN ? S.TAVERN : S.SLEEP; a.o.visible = false; return; } if (s === S.PATROL) { a.pi++; } strollTarget(a, 30); } } else a.stuck = 0;
      if (d < 1.8) {
        if (s === S.GO_HOME) { a.state = S.SLEEP; a.o.visible = false; }
        else if (s === S.GO_TAVERN) { a.state = S.TAVERN; a.o.visible = false; }
        else if (s === S.GO_WORK || s === S.SEEK_SHELTER) { a.state = S.WORK; a.t = 0; }
        else if (s === S.GO_POST) { a.state = S.POST; a.t = 0; }
        else if (s === S.RESPOND) { a.state = S.POST; a.postYaw = Math.atan2(a.rx - a.x, a.rz - a.z); }
        else if (s === S.PATROL) { a.pi++; const q = patrol.length ? patrol[a.pi % patrol.length] : null; if (q) { a.tx = q.x; a.tz = q.z; } else strollTarget(a); }
        else if (s === S.STROLL || s === S.PLAY) {
          let o2 = null; if (Math.random() < .4) for (let i = 0; i < agents.length; i++) { const b = agents[i]; if (b !== a && b.o.visible && (b.state === S.STROLL || b.state === S.CHAT)) { const ex = b.x - a.x, ez = b.z - a.z; if (ex * ex + ez * ez < 36) { o2 = b; break; } } }
          if (o2 && s === S.STROLL) { a.state = S.CHAT; a.t = 0; a.dur = rr(3, 6); a.other = o2; if (rival(a, o2)) { a.argue = b2 = clock.t + a.dur; o2.argue = a.argue; } } else strollTarget(a, s === S.PLAY ? 25 : 0);
        }
      }
    }
  }
  function animate(dt, time) {
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i]; if (!a.o.visible) continue; a.t += dt;
      const s = a.state, moving = MOVING.has(s);
      if (moving) step(a, dt, s === S.CTL ? a.ctlSpeed : a.speed * (s === S.PANIC ? 2.4 : s === S.ZOMBIE ? .35 : 1) * (s === S.SEEK_SHELTER ? 1.5 : 1));
      else if (s === S.TALK) a.face = Math.atan2(pr.x - a.x, pr.z - a.z);
      else if (s === S.CHAT && a.other) a.face = Math.atan2(a.other.x - a.x, a.other.z - a.z);
      else if (s === S.POST) a.face = a.postYaw;
      else if (s === S.WORK && a.mode === 'work') a.face = Math.atan2(a.work.door.x - a.x + (plaza.x - a.work.door.x) * .2, a.work.door.z - a.z + (plaza.z - a.work.door.z) * .2);
      let d = a.face - a.o.rotation.y; d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI; a.o.rotation.y += d * Math.min(1, dt * 10);
      const sw = moving ? Math.sin(time * 7 * a.speed + a.ph) * .6 : 0; a.legs[0].rotation.x = sw; a.legs[1].rotation.x = -sw;
      let hop = moving ? Math.abs(sw) * .12 : 0; if (s === S.PLAY || (a.role === 'kid' && moving)) hop += Math.abs(Math.sin(time * 6 + a.ph)) * .25;
      if (s === S.CHAT || s === S.TALK) hop = Math.abs(Math.sin(time * (a.argue > clock.t ? 9 : 4) + a.ph)) * (a.argue > clock.t ? .15 : .06); else if (s === S.WORK) a.body.scale.y = 1 + Math.sin(time * 3 + a.ph) * .03;
      a.body.position.y = hop; a.o.position.set(a.x, 0, a.z);
      const bu = a.body.userData; if (bu.umb) bu.umb.visible = weather.state.rainIntensity > .3 && moving && s !== S.SLEEP; if (bu.lant) bu.lant.visible = weather.state.daylight < .35 && moving; if (bu.cuffs) bu.cuffs.visible = !!a.cuffed;
      a.body.rotation.x = s === S.ZOMBIE ? .3 : 0; a.body.rotation.z = s === S.ZOMBIE ? Math.sin(time * 3 + a.ph) * .15 : (a.argue > clock.t && s === S.CHAT ? Math.sin(time * 14) * .1 : 0);
      const arm = a.body.userData.arm; if (arm) { const ex = pr.x - a.x, ez = pr.z - a.z; arm.rotation.z = (ex * ex + ez * ez < 64 && !playerRef.aerial) ? 2.3 + Math.sin(time * 6) * .15 : 0; }   // continência
      if (a.lamp) a.lamp.visible = weather.state.daylight < .4;
    }
  }
  if (bus) bus.on('lab_explosion', e => { for (let i = 0; i < agents.length; i++) { const a = agents[i], dx = a.x - e.x, dz = a.z - e.z; if (a.o.visible && a.state !== S.SLEEP && dx * dx + dz * dz < e.r * e.r * 2.5) { a.state = S.PANIC; a.t = 0; a.px = e.x; a.pz = e.z; } } });

  if (bus) bus.on('festival', e => { for (let i = 0; i < agents.length; i++) { const a = agents[i]; if (a.role !== 'guard' && a.state !== S.TAVERN) a.fest = clock.t + e.dur; } });
  if (bus) {
    bus.on('shelter_all', e => { for (let i = 0; i < agents.length; i++) { const a = agents[i]; if (a.role !== 'guard' && a.state !== S.TAVERN) a.shel = clock.t + e.dur; } });
    bus.on('alarm_on', e => { for (let i = 0; i < agents.length; i++) { const a = agents[i]; if (a.role === 'guard') { a.resp = clock.t + e.dur; a.rx = e.x; a.rz = e.z + 12; } } });
    bus.on('hazard', e => { for (let i = 0; i < agents.length; i++) { const a = agents[i], dx = a.x - e.x, dz = a.z - e.z; if (a.o.visible && a.role !== 'guard' && a.state !== S.SLEEP && dx * dx + dz * dz < e.r * e.r) { a.state = S.PANIC; a.t = 0; a.px = e.x; a.pz = e.z; } } });
    bus.on('lab_event', e => { kEv.kind = e.kind; kEv.until = clock.t + 25; });
  }
  let acc = 0, time = 0, active = true; const tick = 1 / C.tickHz;
  function update(dt) {
    if (!active) return; time += dt; clock.t += dt; acc += dt;
    if (acc >= tick) { for (let i = 0; i < agents.length; i++) { const a = agents[i]; if (a.o.visible || a.state === S.SLEEP || a.state === S.TAVERN) think(a, acc); } acc = 0; }
    animate(dt, time);
  }
  function getNearest(x, z, maxD) { let b = null, bd = maxD * maxD; for (let i = 0; i < agents.length; i++) { const a = agents[i]; if (!a.o.visible) continue; const dx = a.x - x, dz = a.z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; b = a; } } return b; }
  function describe(a) {
    if (a.zombie) return { title: 'Habitante (zumbi de bala)', text: 'Uuurgh... doce... mais doce...' };
    if (lore) return lore.talk({ who: a.who, faction: a.faction, job: a.role === 'worker' ? a.work.job : a.role, role: a.role, zombie: false, argue: a.argue > clock.t && a.state === S.CHAT, fest: a.fest > clock.t });
    const h = weather.state.timeOfDay, rain = weather.state.rainIntensity, job = a.role === 'guard' ? 'guarda do reino' : a.role === 'kid' ? 'criança' : a.work.job;
    const g = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite', place = a.work.name ? ' na ' + a.work.name : '';
    let t = g + '! Sou ' + job + (a.role === 'worker' ? place : '') + '. ';
    if (a.state === S.PANIC) t = 'Socorro! Foi uma explosão no laboratório!';
    else if (rain > .4) t += 'Que chuva doce, hein? Melhor ficar debaixo de um telhado.';
    else if (kEv.until > clock.t && KL[kEv.kind]) t += KL[kEv.kind];
    else if (a.role === 'guard' && a.state === S.POST) t += 'Em posição! Bem-vindo ao Reino Doce.';
    else if (a.fest > clock.t) t += 'Que festa! Vim assistir ao espetáculo.';
    else if (a.state === S.WORK) t += 'Estou no meu posto, volte mais tarde!';
    else if (a.state === S.CHAT) t += 'Estamos de papo, mas fale com a gente!';
    else if (h >= 21 || h < 6) t += a.role === 'guard' ? 'Ronda noturna: tudo tranquilo, só uns barulhos no laboratório.' : 'Acordado a esta hora?';
    else t += 'Hoje o reino está calmo.';
    return { title: 'Habitante (' + job + ')', text: t };
  }
  function interact(a) { if (!a) return null; a.state = S.TALK; a.t = 0; a.dur = 3; return describe(a); }
  function zTarget(a) { const dx = pr.x - a.x, dz = pr.z - a.z, d = Math.sqrt(dx * dx + dz * dz); if (d < 45 && d > 2.5 && !playerRef.aerial) { a.tx = pr.x; a.tz = pr.z; } else if (Math.abs(a.tx - a.x) + Math.abs(a.tz - a.z) < 3 || d <= 2.5) strollTarget(a, 40); }
  function pickCitizen() { const Lc = agents.filter(a => a.o.visible && a.role !== 'guard' && a.state !== S.SLEEP && a.state !== S.TAVERN && a.state !== S.CTL && a.state !== S.JAIL && !a.zombie); return Lc.length ? Lc[(Math.random() * Lc.length) | 0] : null; }
  function control(a, x, z, speed, cuffed) { a.state = S.CTL; a.mode = 'ctl'; a.tx = x; a.tz = z; a.ctlSpeed = speed; a.cuffed = !!cuffed; }
  function jail(a) { a.state = S.JAIL; a.o.visible = false; a.cuffed = false; }
  function release(a, x, z) { a.x = x; a.z = z; a.o.visible = true; a.cuffed = false; a.state = S.STROLL; a.mode = null; }
  const orig = new Map(), zm = new THREE.MeshLambertMaterial({ color: 0x7fbf5a });
  function infect(n) { const Lz = agents.filter(a => a.o.visible && a.role !== 'guard' && a.state !== S.SLEEP && !a.zombie); for (let k = 0; k < n && Lz.length; k++) { const a = Lz.splice((Math.random() * Lz.length) | 0, 1)[0]; a.zombie = true; a.mode = 'zombie'; const m = []; a.o.traverse(o => { if (o.isMesh) { m.push([o, o.material]); o.material = zm; } }); orig.set(a, m); } }
  function cure() { orig.forEach((m, a) => { m.forEach(q => { q[0].material = q[1]; }); a.zombie = false; a.mode = null; a.state = S.STROLL; }); orig.clear(); }
  function setActive(v) { active = v; group.visible = v; }
  function dispose() { scene.remove(group); for (const k in geos) geos[k].dispose(); mats.forEach(m => m.dispose()); mats.clear(); zm.dispose(); agents.length = 0; }
  return { agents, group, STATES: S, update, getNearest, interact, describe, setActive, pickCitizen, control, jail, release, infect, cure, dispose };
}
