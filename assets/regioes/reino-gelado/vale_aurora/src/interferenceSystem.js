// Interferências do Regente fora e dentro do castelo, e eventos extras. Tudo pré-alocado.
import * as THREE from 'three';

export function createInterferenceSystem({ scene, config, anchors, weather, status, walkHeight, agents, villain, resistance, summon, cue, onMessage }) {
  const c = config.interferencia, root = new THREE.Group(); root.name = 'interferencia'; scene.add(root);
  const geo = { ball: new THREE.SphereGeometry(1, 16, 12), iris: new THREE.TorusGeometry(.55, .12, 8, 24), disc: new THREE.CircleGeometry(.9, 20), hail: new THREE.OctahedronGeometry(.45), wisp: new THREE.SphereGeometry(.22, 8, 6) };
  geo.disc.rotateX(-Math.PI / 2);
  const mat = { white: new THREE.MeshBasicMaterial({ color: 0xbfe8ff, fog: false }), pink: new THREE.MeshBasicMaterial({ color: 0xff3da8, fog: false }), dark: new THREE.MeshBasicMaterial({ color: 0x180a28, fog: false }),
    warn: new THREE.MeshBasicMaterial({ color: 0xff3da8, transparent: true, opacity: .45, depthWrite: false }), ice: new THREE.MeshStandardMaterial({ color: 0xaeeeff, emissive: 0x2a7090 }), wisp: new THREE.MeshBasicMaterial({ color: 0xffd080 }) };
  const eye = new THREE.Group(); eye.visible = false; root.add(eye);
  const ball = new THREE.Mesh(geo.ball, mat.white); ball.scale.set(7, 3.4, 2); const iris = new THREE.Mesh(geo.iris, mat.pink); iris.scale.setScalar(3.6); iris.position.z = 2; const pupil = new THREE.Mesh(geo.ball, mat.dark); pupil.scale.set(.6, 1.7, .4); pupil.position.z = 2.1; eye.add(ball, iris, pupil);
  const hail = Array.from({ length: 12 }, () => { const s = new THREE.Mesh(geo.hail, mat.ice), r = new THREE.Mesh(geo.disc, mat.warn); s.visible = r.visible = false; root.add(s, r); return { s, r, t: 0 }; });
  const beamGeo = new THREE.ConeGeometry(4, 40, 16, 1, true); beamGeo.translate(0, 20, 0); const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(beamGeo, beamMat); beam.visible = false; beam.position.set(0, 0, -108); root.add(beam);
  const wisps = Array.from({ length: 10 }, () => { const w = new THREE.Mesh(geo.wisp, mat.wisp); w.visible = false; root.add(w); return w; });
  const T = { neblina: 0, farol: 0, olho: 0, granizo: 0, eclipse: 0, cortejo: 0, tremor: 0, escuro: 0 };
  let time = 0, next = c.intervaloSegundos[0], beat = 0, hour = 12;
  const outside = (p) => p.y > -5 && !weather.state.sheltered;
  const blind = () => resistance.totems.length > 0 && resistance.state.totens.length >= resistance.totems.length;
  const scare = (s) => { for (const a of agents) { a.state = s; a.timer = 4; a.target.set(a.home.x + (Math.random() - .5) * 30, 0, a.home.z + (Math.random() - .5) * 30); } };

  const EVENTS = {
    olho: () => { T.olho = c.avisoOlho; scare('ALERT'); return 'Um olho se abre no céu. Esconda-se em um abrigo!'; },
    granizo: () => { T.granizo = 14; beat = 0; scare('FLEE'); return 'Granizo de cristal! Saia dos círculos.'; },
    eclipse: () => { if (T.eclipse <= 0) hour = weather.state.timeOfDay; T.eclipse = 35; weather.setTime(0); scare('ALERT'); return 'O Regente apaga o sol. A noite falsa desperta os lacaios.'; },
    sopro_do_trono: () => { T.escuro = 5; weather.setWeather('nevasca', .8); return 'Um sopro sai do castelo e varre o vale.'; },
    tremor: () => { T.tremor = 3.5; scare('FLEE'); return 'A terra geme: algo enorme se mexe sob o gelo.'; },
    cortejo: () => { T.cortejo = 40; return 'Lanternas errantes cruzam o vale: dizem que são os que se perderam, procurando o farol.'; },
    neblina: () => { weather.setWeather('nublado', 3); T.neblina = 40; return 'Uma neblina pálida sobe do chão. Dizem que, nela, os mortos caminham.'; },
    chuva_de_brasas: () => { status.warm(60); T.escuro = 0; return 'Fagulhas douradas caem do céu, vindas do farol. O frio recua por um momento.'; },
    bruma: () => { weather.setWeather('bruma', 3); return 'Uma bruma densa cobre o vale. Sons chegam de longe e de perto ao mesmo tempo.'; },
    farol_fantasma: () => { T.farol = 45; return 'Um feixe de luz fraca acende no primeiro farol. Alguém ainda mantém a chama.'; },
    canto: () => 'Um canto grave vem de baixo do lago. Os animais se calam para ouvir.',
    cacada: (p) => { summon(p); return 'O Regente solta os cães de gelo atrás de você!'; },
  };
  function trigger(n, player) {
    if (!EVENTS[n] || (n === 'cacada' && !player)) return false;
    onMessage(EVENTS[n](player)); cue(n); return true;
  }
  function random(player) {
    if (villain.state.redimido) return trigger(Math.random() < .5 ? 'cortejo' : 'canto', player);
    const p = player.position; if (villain.state.state === 'CONJURAR') return;
    let pool;
    if (p.y < -5) pool = ['tremor', 'canto'];
    else if (weather.state.sheltered) pool = ['sopro_do_trono', 'tremor', 'eclipse'];
    else pool = ['bruma', ...(weather.state.timeOfDay > 20 || weather.state.timeOfDay < 5 ? ['chuva_de_brasas'] : []), 'neblina', 'farol_fantasma', 'granizo', 'eclipse', 'tremor', 'cortejo', 'canto', 'cacada', ...(blind() ? [] : ['olho', 'olho'])];
    trigger(pool[Math.floor(Math.random() * pool.length)], player);
  }
  function update(dt, player) {
    time += dt; const p = player.position;
    if (c.ativa && (next -= dt) <= 0) { const [a, b] = c.intervaloSegundos; next = a + Math.random() * (b - a); random(player); }
    if (T.olho > 0) {
      if ((T.olho -= dt) <= 0) { T.olho = 0; if (outside(p)) { status.state.calor = Math.max(0, status.state.calor - 30); summon(player); cue('visto'); onMessage('O olho encontrou você.'); } else onMessage('O olho se fecha sem ver nada.'); }
    }
    eye.visible = T.olho > 0 && p.y > -5;
    if (eye.visible) { eye.position.set(p.x + Math.sin(time * .7) * 14, 46, p.z - 55); eye.lookAt(p); const open = Math.min(1, (c.avisoOlho - T.olho) * 1.5, T.olho * 3); eye.scale.set(1, Math.max(.03, open), 1); pupil.position.x = Math.sin(time * 2.3) * 1.2; }
    if (T.granizo > 0) { T.granizo -= dt; if ((beat -= dt) <= 0 && p.y > -5) { beat = .45; const h = hail.find((x) => x.t <= 0); if (h) { const near = Math.random() < .3; h.t = 1.5; h.r.position.set(p.x + (near ? 0 : (Math.random() - .5) * 14), 0, p.z + (near ? 0 : (Math.random() - .5) * 14)); h.r.position.y = walkHeight(h.r.position.x, h.r.position.z, p.y - config.jogador.altura) + .07; } } }
    for (const h of hail) {
      if (h.t <= 0) { h.s.visible = h.r.visible = false; continue; }
      h.t -= dt; h.s.visible = h.r.visible = true; h.s.position.set(h.r.position.x, h.r.position.y + Math.max(0, h.t) * 14, h.r.position.z); h.s.rotation.y = time * 6;
      if (h.t <= 0) { cue('impacto'); if (outside(p) && Math.hypot(p.x - h.r.position.x, p.z - h.r.position.z) < .9) status.damage(c.danoGranizo, 'granizo de cristal'); }
    }
    if (T.eclipse > 0 && (T.eclipse -= dt) <= 0) { T.eclipse = 0; weather.setTime(hour + .5); onMessage('O sol volta.'); }
    beam.visible = T.farol > 0 || !!villain.state.farol; if (beam.visible) { beam.rotation.y = time * .6; beam.material.opacity = (villain.state.farol ? .2 : .12) + Math.sin(time * 2) * .04; }
    T.neblina = Math.max(0, T.neblina - dt); T.farol = Math.max(0, T.farol - dt);
    T.tremor = Math.max(0, T.tremor - dt); T.escuro = Math.max(0, T.escuro - dt); T.cortejo = Math.max(0, T.cortejo - dt);
    for (let i = 0; i < wisps.length; i++) {
      const w = wisps[i]; w.visible = T.cortejo > 0 && p.y > -5; if (!w.visible) continue;
      const x = 55 - (40 - T.cortejo) * 2.4 - i * 2.4, z = 72 + Math.sin(time * .8 + i) * 2.5;
      w.position.set(x, walkHeight(x, z, 0) + 1.6 + Math.sin(time * 2 + i) * .25, z); w.scale.setScalar(Math.min(1, T.cortejo / 3));
    }
  }
  return {
    names: Object.keys(EVENTS), trigger, update, state: T,
    getShake: () => T.tremor + T.escuro * .3,
    dispose() { scene.remove(root); beamGeo.dispose(); beamMat.dispose(); Object.values(geo).forEach((g) => g.dispose()); Object.values(mat).forEach((m) => m.dispose()); },
  };
}
