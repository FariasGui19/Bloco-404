// Eventos aleatórios, easter eggs (fitas, runas, neon 404, palavra secreta) e show secreto.
import * as THREE from 'three';

export function createEventDirector({ scene, config, anchors, playerRef, weather, life, audio, villain, zoneAt, hooks = {} }) {
  const D = config.director, E = config.easter, root = new THREE.Group(); root.name = 'sistema_eventos'; scene.add(root);
  const res = [], keep = o => (res.push(o), o);
  const box = keep(new THREE.BoxGeometry(1, 1, 1)), ico = keep(new THREE.IcosahedronGeometry(1, 0)), cone = keep(new THREE.ConeGeometry(1, 1, 8));
  const basic = (color, extra) => keep(new THREE.MeshBasicMaterial({ color, ...extra }));
  const tapeMat = basic(0xffc247), labelMat = basic(0x2a1840), eyeMat = basic(0xff2d55), dustMat = basic(0x9a8fc0), ghostMat = basic(0x8ff4ff, { transparent: true, opacity: .45, depthWrite: false });
  const mesh = (parent, geo, mat, s, p) => { const m = new THREE.Mesh(geo, mat); m.scale.set(...s); m.position.set(...p); parent.add(m); return m; };
  const lore_ = () => api.lore, msg = text => hooks.onMessage?.(text);
  const list = Object.entries(anchors);

  const tapes = list.filter(([n]) => n.startsWith('ancora_fita_')).map(([name, a]) => {
    const g = new THREE.Group(); mesh(g, box, tapeMat, [.8, .5, .14], [0, 0, 0]); mesh(g, box, labelMat, [.58, .2, .17], [0, .05, 0]);
    for (const s of [-1, 1]) mesh(g, ico, tapeMat, [.07, .07, .11], [s * .17, .05, 0]);
    g.position.copy(a.position); g.position.y += 1; root.add(g); return { name, g, base: g.position.y, got: false };
  });

  // banda fantasma (usada no evento aleatório e no show secreto)
  const stage = anchors.ancora_show?.position || new THREE.Vector3(...config.fallbacks.ancora_show.position);
  const band = new THREE.Group(); band.position.copy(stage); band.visible = false; root.add(band);
  const ghosts = [[-3, 0, 0], [0, 0, 1.2], [3, 0, -.4]].map((p, i) => { const g = new THREE.Group(); g.position.set(...p); band.add(g); mesh(g, cone, ghostMat, [.65, 1.7, .55], [0, 1.1, 0]); mesh(g, ico, ghostMat, [.42, .42, .42], [0, 2.2, 0]); for (const s of [-1, 1]) mesh(g, ico, labelMat, [.07, .1, .05], [s * .14, 2.25, -.4]); mesh(g, box, tapeMat, [i === 1 ? .12 : 1.3, i === 1 ? 1.6 : .22, .12], [0, 1.25, -.55]).rotation.z = .35; return g; });

  const eyes = new THREE.Group(); eyes.visible = false; root.add(eyes);
  for (let i = 0; i < 7; i++) { const g = new THREE.Group(); for (const s of [-1, 1]) mesh(g, ico, eyeMat, [.09, .06, .05], [s * .16, 0, 0]); eyes.add(g); }
  const debris = Array.from({ length: 40 }, () => { const m = mesh(root, ico, dustMat, [.12, .12, .12], [0, -50, 0]); m.visible = false; return m; });

  // vulto na janela (silhueta no vão das paredes da casa) e estrela cadente
  const figure = new THREE.Group(); figure.visible = false; root.add(figure);
  mesh(figure, cone, basic(0x07050c), [.5, 1.5, .35], [0, .75, 0]); mesh(figure, ico, basic(0x07050c), [.3, .34, .3], [0, 1.7, 0]);
  for (const s of [-1, 1]) mesh(figure, ico, basic(0xffe23d), [.05, .035, .03], [s * .1, 1.74, .26]);
  const streak = mesh(root, cone, basic(0xe8f4ff), [.35, 9, .35], [0, -80, 0]); streak.visible = false;
  let figT = 0, streakT = 0; const streakV = new THREE.Vector3();
  let time = 0, next = D.interval[0], bandT = 0, eyesT = 0, quake = 0, disco = 0, runes = [], typed = '';
  const isStorm_ = s => s === 'tempestade' || s === 'tempestade_seca';
  const rand = (a, b) => a + Math.random() * (b - a);
  const inCave = z => z !== 'externo';

  const RUN = {
    chuva_de_morcegos() { life.swarm(playerRef.position, 8); audio?.play('screech'); },
    olhos_no_escuro() { const p = playerRef.position; eyes.children.forEach((g, i) => { const a = i / 7 * 6.28 + Math.random(); g.position.set(p.x + Math.cos(a) * rand(7, 14), p.y + rand(.8, 4), p.z + Math.sin(a) * rand(7, 14)); }); eyesT = 7; audio?.play('whisper'); },
    tremor() { quake = 5; audio?.play('thunder', .8); hooks.onShake?.(.7, 4); },
    banda_fantasma() { bandT = 18; if (audio) audio.show = 18; },
    lua_de_sangue() { weather.setTint(0x8a0f2e, 30); villain?.empower(30); msg('A lua de sangue empodera a vilã. Fique na casa ou use o palco.'); audio?.play('whisper'); },
    cristais_cantores() { audio?.play('crystal'); life.pulse(5); },
    queda_de_energia() { life.setBlackout(8); audio?.play('wrong'); },
    passos_na_casa() { audio?.play('wood'); setTimeout(() => audio?.play('wood', .8), 450); setTimeout(() => audio?.play('wood', .6), 900); msg('Alguém anda no andar de cima. Não tem ninguém lá.'); },
    vilao_canta() { if (audio) audio.show = 14; const z = villain ? zoneAt(villain.body.position) : 'salao'; msg('Uma voz rouca canta ao longe, vindo do ' + z.replace('_', ' ') + '.'); },
    goteiras() { for (let i = 0; i < 8; i++) setTimeout(() => audio?.play('drip', .8), i * 350); msg('A chuva infiltra pelas rachaduras do teto.'); },
    vento_uivante() { weather.gust?.(8); audio?.play('whisper'); msg('Um vento uiva pelos túneis e as luzes balançam.'); },
    inundacao_sobe() { weather.floodBoost(.3); audio?.play('drip'); msg('Uma goteira forte enche os túneis. A água sobe.'); },
    dica() { msg(lore_()?.hint(playerRef.position) || 'Você já leu tudo que havia por aqui.'); },
    visitante_estranho() {
      const faces = [0, 2, 3, 4, 5, 6, 7], i = faces[Math.random() * faces.length | 0], ang = Math.PI / 4 * (i + 1), r = 10.6;
      figure.position.set(Math.cos(ang) * r, 1.2 + 0.1, -96 + Math.sin(ang) * r); figure.rotation.y = Math.atan2(-Math.cos(ang), -Math.sin(ang)) + Math.PI; figure.visible = true; figT = 5;
      audio?.play('whisper'); life.pulse(5); msg('Um vulto aparece na janela da casa... e some.');
    },
    sinos_tocam() { for (let i = 0; i < 7; i++) setTimeout(() => audio?.play('chime', .5 + Math.random() * .4), i * 380 + Math.random() * 120); weather.gust?.(4); msg('Os sinos da varanda tocam sozinhos, sem vento.'); },
    luzes_em_sequencia() { for (let i = 0; i < 4; i++) setTimeout(() => { life.setBlackout(.35); audio?.play('wood', .5); }, i * 900); msg('As luzes piscam em sequência: curta, curta, longa, curta.'); },
    violao_fantasma() { for (const [i, t] of [0, 420, 840, 1500, 1900, 2500].entries()) setTimeout(() => audio?.play('guitar', .6 + (i % 3) * .1), t); life.pulse(6); msg('Um violão toca sozinho em algum canto da casa.'); },
    estrela_cadente() { const p = playerRef.position, a = Math.random() * 6.28; streak.position.set(p.x + Math.cos(a) * 90, p.y + 110, p.z + Math.sin(a) * 90); streakV.set(-Math.cos(a) * 70, -32, -Math.sin(a) * 70 + 25); streak.quaternion?.setFromUnitVectors(new THREE.Vector3(0, 1, 0), streakV.clone().normalize().negate()); streak.visible = true; streakT = 2.2; audio?.play('crystal', .35); msg('Uma estrela cadente risca o céu. Faça um pedido.'); },
    coro_de_sapos() { for (let i = 0; i < 6; i++) setTimeout(() => audio?.play('croak', .6), i * 420); msg('Os sapos de moicano formam um coro desafinado.'); },
    mariposas_lunares() { life.pulse(6); msg('Mariposas lunares enchem o ar, atraídas pelas luzes.'); },
    aurora_ecoa() { audio?.play('crystal'); life.pulse(8); msg('A aurora acende os cristais e a caverna canta num tom acima.'); },
    sussurro() { audio?.play('whisper'); msg(['"...volta pro começo..."', '"...quatro, zero, quatro..."', '"...ela está atrás de você..."'][Math.random() * 3 | 0]); }
  };

  function secretShow(title) { bandT = 40; disco = 40; if (audio) { audio.show = 40; audio.play('secret'); } villain?.repel('Um show sem mim?! Que ultraje!'); life.pulse(40); msg(title); hooks.onSecret?.(title); }

  const api = {
    root, last: null, lore: null, quakeFor(s) { quake = Math.max(quake, s); }, get tapes() { return tapes.filter(t => t.got).length; }, totalTapes: tapes.length, get disco() { return disco > 0; },
    trigger(name) {
      if (!name) {
        const zone = zoneAt(playerRef.position);
        const opts = Object.entries(D.events).filter(([, e]) => (!e.night || weather.night > .5) && (e.zones !== 'caverna' || inCave(zone)) && (e.zones !== 'casa' || zone === 'casa') && (e.zones !== 'externo' || zone === 'externo') && (!e.mood || villain?.mood === e.mood) && (!e.aurora || weather.aurora > .5) && (!e.rain || (weather.rain > .15 && inCave(zone))));
        let r = Math.random() * opts.reduce((s, [, e]) => s + e.weight, 0);
        name = (opts.find(([, e]) => (r -= e.weight) <= 0) || opts[0])?.[0];
      }
      if (!RUN[name]) return null;
      api.last = name; msg('Evento: ' + D.events[name].label); RUN[name](); hooks.onRandomEvent?.(name); return name;
    },
    /** recebe o eventId disparado com [E] */
    handleEvent(id) {
      if (id === 'baixo_amplificado') { audio?.play('bass'); life.pulse(4); if (villain && villain.body.position.distanceTo(playerRef.position) < 45) villain.repel(); }
      else if (id === 'palco') { audio?.play('bass'); if (audio) audio.show = 12; life.pulse(8); villain?.repel(); }
      else if (id === 'jukebox') { villain?.lure(anchors.ancora_evento_jukebox.position, 14); audio?.nextTrack(); if (audio) audio.show = 15; }
      else if (id === 'estante_secreta') { audio?.play('wood'); const e = config.lore.entries.find(x => x.id === 'segredo'); if (api.lore && e) api.lore.collect(e); }
      else if (id === 'sapo_roqueiro') audio?.play('croak');
      else if (id === 'fogao') { audio?.play('crackle'); weather.wet = Math.max(0, weather.wet - 70); villain?.truce?.(8); msg('Você se aquece no fogão a lenha. Roupas secando.'); }
      else if (id === 'vitrola') { const on = audio?.toggleLofi?.(); villain?.truce?.(on ? 30 : 0); msg(on ? 'Vitrola ligada: lofi sombrio. A vilã relaxa por um tempo.' : 'Você tira a agulha do disco.'); }
      else if (id === 'cha') { audio?.play('collect', .5); hooks.onRestore?.({ courage: 1 }); weather.wet = Math.max(0, weather.wet - 25); msg('Chá de hibisco com uma gota de algo roxo. Você se sente corajoso.'); }
      else if (id === 'telescopio') { const w = weather.state, n = weather.night > .4; msg(w === 'aurora_fantasma' ? 'Pelo telescópio: a aurora desenha uma guitarra no céu.' : isStorm_(w) ? 'Só dá para ver relâmpagos. Um deles parece ter forma de morcego.' : n ? 'Estrelas demais. Uma delas pisca em código: 4-0-4.' : 'De dia, o telescópio mostra a lua fraca... e um chapéu de bruxa na copa de uma árvore.'); audio?.play('collect', .4); }
      else if (id === 'camara_profunda') { audio?.play('crystal'); life.pulse(6); }
      else if (id === 'porta_404') { audio?.play('wrong'); life.setBlackout(3); weather.setTint(0x0fb8c9, 8); }
      else if (id.startsWith('runa_')) {
        runes.push(id); const i = runes.length - 1;
        if (E.runeOrder[i] !== id) { runes = []; audio?.play('wrong'); msg('A sequência se perdeu.'); }
        else { audio?.play('collect', .6); if (runes.length === E.runeOrder.length) { runes = []; weather.setState('tempestade'); secretShow('Segredo: o círculo acordou a banda!'); } }
      }
    },
    update(dt) {
      time += dt; const p = playerRef.position;
      if (D.enabled && (next -= dt) <= 0) { next = rand(...D.interval); api.trigger(); }
      for (const t of tapes) {
        if (t.got) continue; t.g.rotation.y += dt * 2; t.g.position.y = t.base + Math.sin(time * 3 + t.base) * .15;
        if (Math.hypot(p.x - t.g.position.x, p.z - t.g.position.z) < 1.8 && Math.abs(p.y + 1 - t.base) < 2) {
          t.got = true; t.g.visible = false; villain?.provoke(); audio?.play('collect'); const n = api.tapes; msg(`Fita perdida ${n}/${tapes.length}`); hooks.onCollect?.(t.name, n, tapes.length);
          if (n === tapes.length) secretShow('Todas as fitas! A banda fantasma voltou.');
        }
      }
      bandT -= dt; band.visible = bandT > 0;
      ghosts.forEach((g, i) => { g.position.y = .3 + Math.abs(Math.sin(time * 5 + i * 2)) * .35; g.rotation.z = Math.sin(time * 5 + i) * .16; });
      eyesT -= dt; eyes.visible = eyesT > 0;
      for (const g of eyes.children) { g.lookAt(p.x, g.position.y, p.z); g.scale.y = Math.sin(time * 2 + g.position.x) > .93 ? .08 : 1; if (g.position.distanceTo(p) < 5) g.position.y -= dt * 8; }
      quake -= dt;
      for (const m of debris) {
        if (!m.visible) { if (quake > 0 && Math.random() < dt * 2) { m.visible = true; m.position.set(p.x + rand(-12, 12), p.y + rand(6, 11), p.z + rand(-12, 12)); } continue; }
        m.position.y -= dt * 11; if (m.position.y < p.y) m.visible = false;
      }
      disco = Math.max(0, disco - dt); life.disco = disco > 0;
      if (figT > 0) { figT -= dt; figure.lookAt(p.x, figure.position.y, p.z); figure.visible = figT > 0 && Math.hypot(p.x - figure.position.x, p.z - figure.position.z) > 3; if (figT < 3.5 && Math.random() < dt * 1.4) figure.visible = false; }
      if (streakT > 0) { streakT -= dt; streak.position.addScaledVector(streakV, dt); streak.scale.y = 9 * Math.min(1, streakT); if (streakT <= 0) streak.visible = false; }
    },
    dispose() { window.removeEventListener('keydown', onKey); scene.remove(root); for (const r of res) r.dispose(); }
  };
  const onKey = e => {
    if (!/^Key[A-Z]$/.test(e.code)) return; typed = (typed + e.code.slice(3)).slice(-E.secretWord.length);
    if (typed === E.secretWord) { typed = ''; secretShow('Código secreto: MODO ROCK!'); }
  };
  window.addEventListener('keydown', onKey);
  return api;
}
