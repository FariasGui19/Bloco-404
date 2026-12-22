// Chefe com 3 fases e habilidades anunciadas: lanças, rajada, anel de geada, salto e convocação.
import * as THREE from 'three';

export function createVillainSystem({ scene, config, anchors, weather, factory, status, shots, summon, cue = () => {}, onMessage }) {
  const c = config.vilao, home = anchors.ancora_trono?.position ?? new THREE.Vector3(3, 0, -7.9);
  const root = new THREE.Group(); root.name = 'vilao'; scene.add(root);
  const m = factory.regent(); m.g.position.copy(home); root.add(m.g);
  const spikeGeo = new THREE.ConeGeometry(.45, 2.2, 6); spikeGeo.translate(0, 1.1, 0);
  const spikeMat = new THREE.MeshStandardMaterial({ color: 0x9ff0ff, emissive: 0x1a6f90, roughness: .2 });
  const discGeo = new THREE.CircleGeometry(.8, 20); discGeo.rotateX(-Math.PI / 2);
  const ringGeo = new THREE.RingGeometry(.9, 1, 48); ringGeo.rotateX(-Math.PI / 2);
  const warnMat = new THREE.MeshBasicMaterial({ color: 0xff3da8, transparent: true, opacity: .45, depthWrite: false });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x9ff4ff, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false });
  const spikes = Array.from({ length: 12 }, () => { const s = new THREE.Mesh(spikeGeo, spikeMat), r = new THREE.Mesh(discGeo, warnMat); s.visible = r.visible = false; root.add(s, r); return { s, r, t: 0, hit: false }; });
  const ring = new THREE.Mesh(ringGeo, ringMat); ring.visible = false; root.add(ring);
  const v = { state: 'DORMENTE', fase: 1, hp: c.vida, t: 0, cool: 2, habilidade: '', stun: 0, memoria: 0, frozen: 0, enfraquecido: 0, redimido: false, enfurecido: false };
  const gaze = { t: 0, x: 0, z: 0 };
  const TAUNTS = c.falasFase ?? ['', 'Você ainda respira? Então vou apertar o inverno.', 'Cada fogo que você acende, eu apago.', 'Eu lembro de um calor... e o odeio por isso.'];
  const safeGeo = new THREE.CircleGeometry(1.5, 32); safeGeo.rotateX(-Math.PI / 2);
  const safeMat = new THREE.MeshBasicMaterial({ color: 0xffc040, transparent: true, opacity: .6, depthWrite: false });
  const safe = new THREE.Mesh(safeGeo, safeMat); safe.visible = false; root.add(safe); let doom = 0;
  const SPOTS = [[3, -7.9], [-3, -5], [3, 6], [-3, 6], [0, -3]];
  // reflexos falsos (habilidade dos espelhos)
  const decoys = Array.from({ length: 3 }, () => { const d = factory.regent(); d.g.visible = false; d.g.traverse((o) => { if (o.isMesh) o.castShadow = false; }); d.rig.children[0].scale.set(.92, 1, .92); root.add(d.g); return { m: d, on: 0 }; });
  const auraGeo = new THREE.BufferGeometry(), auraPos = new Float32Array(90 * 3); auraGeo.setAttribute('position', new THREE.BufferAttribute(auraPos, 3));
  const auraMat = new THREE.PointsMaterial({ color: 0x9ff4ff, size: .13, transparent: true, depthWrite: false });
  const aura = new THREE.Points(auraGeo, auraMat); aura.frustumCulled = false; root.add(aura);
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xff3da8 }), coreGeo = new THREE.SphereGeometry(.16, 10, 8);
  const core = new THREE.Mesh(coreGeo, coreMat); core.position.set(0, 2.1, .42); m.rig.add(core);
  const hideDecoys = () => { for (const d of decoys) { d.on = 0; d.m.g.visible = false; } };
  let time = 0, ringR = 0, ringHit = false, blink = 1, turn = 0;
  const SKILLS = {
    lancas(player) { const n = Math.min(spikes.length, 3 + v.fase * 2); for (let i = 0; i < n; i++) { const q = spikes[i], a = i * 2.4 + time; q.t = 1.8; q.hit = false; q.r.position.set(player.position.x + (i ? Math.cos(a) * 2.2 : 0), home.y + .08, player.position.z + (i ? Math.sin(a) * 2.2 : 0)); q.s.position.copy(q.r.position); } },
    rajada(player) { const p = m.g.position, n = 3 + v.fase * 2; for (let i = 0; i < n; i++) shots.fire(p.x, p.y + 2.4, p.z, player.position.x + (i - (n - 1) / 2) * .9, player.position.y - .5, player.position.z, 9, c.dano * .6, c.nome); },
    anel() { ringR = .5; ringHit = false; ring.position.set(m.g.position.x, home.y + .45, m.g.position.z); ring.visible = true; },
    salto() { const s = SPOTS[(turn * 2 + 1) % SPOTS.length]; m.g.position.set(s[0], home.y, s[1]); blink = 0; },
    espelhos() { for (let i = 0; i < decoys.length; i++) { const s = SPOTS[(turn + i + 1) % SPOTS.length], d = decoys[i]; d.on = 9; d.m.g.position.set(s[0], home.y, s[1]); d.m.g.visible = true; } SKILLS.salto(); onMessage(`${c.nome}: "Qual de mim você vai golpear?"`); },
    prisao(player) { for (let i = 0; i < 8; i++) { const q = spikes[i], a = i / 8 * Math.PI * 2; if (i === 2) continue; q.t = 1.8; q.hit = false; q.r.position.set(player.position.x + Math.cos(a) * 1.5, home.y + .08, player.position.z + Math.sin(a) * 1.5); q.s.position.copy(q.r.position); } v.frozen = 1.2; onMessage('Um círculo de gelo se fecha. Ache a brecha!'); },
    geada_chao(player) { v.frozen = 1.8; status.state.hurt = Math.max(status.state.hurt, 3); SKILLS.estacas(player); onMessage(`${c.nome} congela o chão: você fica lento!`); },
    ceu_de_cristal(player) { for (let i = 0; i < Math.min(spikes.length, 8 + v.fase); i++) { const q = spikes[i], a = i * 2.4 + time, r = 1 + (i % 4) * 1.4; q.t = 1.7 + i * .12; q.hit = false; q.r.position.set(player.position.x + Math.cos(a) * r, home.y + .08, player.position.z + Math.sin(a) * r); q.s.position.copy(q.r.position); } },
    olhar_gelido(player) { gaze.t = 1.8; gaze.x = player.position.x; gaze.z = player.position.z; cue('olhar_gelido'); onMessage(`${c.nome} crava os olhos em você. Não fique parado!`); },
    hesitar(player) { if (v.memoria >= 3) { v.stun = 3.5; onMessage(`${c.nome} hesita, ouvindo um nome que quase lembra. É a hora de atacar!`); } else SKILLS.orbes(player); },
    inverno() { const a = time * 2.1; safe.position.set(Math.sin(a) * 2.6, home.y + .1, -1 + Math.cos(a) * 4); safe.visible = true; doom = 2.8; onMessage(`${c.nome}: "INVERNO!" Corra para o círculo dourado!`); },
    orbes(player) { const p = m.g.position, n = 6 + v.fase; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + turn; shots.fire(p.x + Math.cos(a) * 2.5, p.y + 2 + (i % 2), p.z + Math.sin(a) * 2.5, player.position.x, player.position.y - .5, player.position.z, 5 + (i % 3), c.dano * .4, c.nome); } },
    grilhoes(player) { SKILLS.lancas(player); v.frozen = 1.4; onMessage(`${c.nome} prende seus pés no gelo!`); },
    estacas(player) { const p = m.g.position, dx = player.position.x - p.x, dz = player.position.z - p.z, d = Math.hypot(dx, dz) || 1; for (let i = 0; i < spikes.length; i++) { const q = spikes[i]; q.t = 1.35 + i * .11; q.hit = false; q.r.position.set(p.x + dx / d * (1 + i * .85), home.y + .08, p.z + dz / d * (1 + i * .85)); q.s.position.copy(q.r.position); } },
    dreno(player) { if (status.state.nearFire) { onMessage('O fogo corta o dreno!'); return; } status.state.calor = Math.max(0, status.state.calor - 22); v.hp = Math.min(c.vida, v.hp + 1); onMessage(`${c.nome} suga o seu calor. Fique junto ao fogo!`); },
    convocar(player) { summon(player); onMessage(`${c.nome}: "Levantem-se, meus lacaios!"`); },
  };
  const PHASES = [['lancas', 'rajada', 'estacas', 'prisao'], ['espelhos', 'olhar_gelido', 'estacas', 'dreno', 'geada_chao', 'salto', 'orbes', 'ceu_de_cristal', 'anel', 'rajada'], ['convocar', 'olhar_gelido', 'espelhos', 'inverno', 'grilhoes', 'orbes', 'ceu_de_cristal', 'anel', 'geada_chao', 'dreno'], ['inverno', 'olhar_gelido', 'orbes', 'convocar', 'grilhoes', 'estacas', 'inverno', 'espelhos', 'prisao', 'rajada', 'hesitar']];
  function reset() { gaze.t = 0; v.enfurecido = false; v.state = 'DORMENTE'; v.hp = Math.max(6, c.vida - v.enfraquecido); v.fase = 1; m.g.position.copy(home); m.g.visible = true; ring.visible = false; ringR = 0; shots.clear(); hideDecoys(); }
  function update(dt, player) {
    time += dt; v.t -= dt;
    const dx = player.position.x - m.g.position.x, dz = player.position.z - m.g.position.z, d = Math.hypot(dx, dz);
    const present = d < c.alcance && Math.abs(player.position.x) < 5 && player.position.z < 10 && player.position.y > 0 && player.position.y < 5;
    if (v.state === 'DORMENTE' && present) { v.state = 'DESPERTAR'; v.t = 3; onMessage(`${c.nome}: "Então você chegou até o meu salão."`); weather.setWeather('nevasca', 2); }
    else if (v.state === 'DESPERTAR' && v.t <= 0) { v.state = 'CONJURAR'; v.cool = .5; }
    else if (v.state === 'CONJURAR') {
      if (!present) reset();
      else if ((v.stun > 0 && ((v.stun -= dt), (v.cool += dt), false)) || (v.cool -= dt) <= 0) { const W = weather.state; if (W.rainIntensity > .75 && Math.random() < .35) v.habilidade = 'ceu_de_cristal'; v.cool = Math.max(1.2, (c.recarga - v.fase * .3) * (v.enfurecido ? .75 : 1) * (W.rainIntensity > .75 ? .8 : W.weatherState === 'degelo' ? 1.3 : 1) * (W.timeOfDay > 20 || W.timeOfDay < 5 ? .92 : 1)); const list = PHASES[v.fase - 1]; v.habilidade = list[turn++ % list.length]; SKILLS[v.habilidade](player); }
    } else if (v.state === 'DERROTADO' && v.t <= 0) reset();
    const awake = v.state === 'DESPERTAR' || v.state === 'CONJURAR', k = Math.min(1, dt * 3);
    core.material.color.setHex(v.redimido ? 0xffb050 : v.farol ? 0xff9a90 : 0xff3da8);
    if (v.state === 'DERROTADO') { m.rig.position.y -= dt * .8; if (m.rig.position.y < -3.5) m.g.visible = false; }
    else m.rig.position.y += ((awake ? .35 + Math.sin(time * 2) * .12 : -.55) - m.rig.position.y) * k;
    blink = Math.min(1, blink + dt * 2); m.g.scale.set(blink, 2 - blink, blink);
    m.g.rotation.y = awake ? Math.atan2(dx, dz) : 0;
    m.head.rotation.x += ((awake ? 0 : .5) - m.head.rotation.x) * k;
    const casting = v.state === 'CONJURAR' && v.cool > c.recarga - 1.2, raise = casting ? (v.habilidade === 'rajada' ? -1.5 : -2.7) : v.state === 'DESPERTAR' ? -1.2 : -.15;
    for (let i = 0; i < 2; i++) { m.arms[i].rotation.x += (raise - m.arms[i].rotation.x) * k * 2; m.arms[i].rotation.z = (i ? 1 : -1) * (.25 + (awake ? Math.sin(time * 3) * .1 : 0) + (v.habilidade === 'anel' && casting ? .9 : 0)); }
    if (v.state === 'CONJURAR') {
      if (!v.enfurecido && v.hp > 0 && v.hp <= c.vida * .15) { v.enfurecido = true; cue('enfurecer'); onMessage(`${c.nome} ruge, ferido. O gelo ao redor racha: ele está ENFURECIDO!`); }
      if (v.fase >= 2 && d < 14) { const k2 = status.state.nearFire ? .3 : 1; status.state.calor = Math.max(0, status.state.calor - dt * 1.5 * (v.fase - 1) * k2); }
    }
    if (gaze.t > 0) {
      if (v.state !== 'CONJURAR') gaze.t = 0;
      else if ((gaze.t -= dt) <= 0) { const still = Math.hypot(player.position.x - gaze.x, player.position.z - gaze.z) < 1.1; if (still) { status.damage(c.dano * 1.2, c.nome); v.frozen = 2; onMessage('O olhar gelado te paralisa!'); } else onMessage('Você desviou do olhar!'); }
    }
    if (ringR > 0) {
      ringR += dt * 5; ring.scale.set(ringR, 1, ringR);
      const q = Math.hypot(player.position.x - ring.position.x, player.position.z - ring.position.z);
      // pode ser evitado recuando para além do alcance
      if (!ringHit && Math.abs(q - ringR) < .35) { ringHit = true; status.damage(c.dano * .7, c.nome); v.frozen = 2.5; }
      if (ringR > 7) { ringR = 0; ring.visible = false; }
    }
    if (doom > 0) { safe.scale.setScalar(1 + Math.sin(time * 9) * .06); if (v.state !== 'CONJURAR') { doom = 0; safe.visible = false; } else if ((doom -= dt) <= 0) { safe.visible = false; if (Math.hypot(player.position.x - safe.position.x, player.position.z - safe.position.z) > 1.7) { status.damage(c.dano * 1.6, c.nome); v.frozen = 2; } } }
    v.frozen = Math.max(0, v.frozen - dt);
    for (let i = 0; i < decoys.length; i++) { const q = decoys[i]; if (q.on <= 0) continue; q.on -= dt; const g = q.m.g; g.visible = q.on > 0; g.rotation.y = Math.atan2(player.position.x - g.position.x, player.position.z - g.position.z); q.m.rig.position.y = .3 + Math.sin(time * 2 + i + 1) * .14; for (let j = 0; j < 2; j++) q.m.arms[j].rotation.x = -1.2 + Math.sin(time * 3 + i) * .4; }
    core.visible = awake || v.redimido; core.scale.setScalar(1 + Math.sin(time * 7) * .25);
    aura.visible = awake; if (awake) { const p = m.g.position, n = v.fase * 30; auraGeo.setDrawRange(0, n); for (let i = 0; i < n; i++) { const a = i * 2.4 + time * (1 + v.fase * .5), r = .9 + (i % 5) * .16; auraPos[i * 3] = p.x + Math.cos(a) * r; auraPos[i * 3 + 1] = p.y + ((i * .137 + time * .5) % 1) * 3.4; auraPos[i * 3 + 2] = p.z + Math.sin(a) * r; } auraGeo.attributes.position.needsUpdate = true; }
    for (const q of spikes) {
      if (q.t <= 0) { q.s.visible = q.r.visible = false; continue; }
      q.t -= dt; const up = q.t < 1;
      q.r.visible = !up; q.s.visible = up;
      if (up) { q.s.scale.y = Math.max(.01, Math.min(1, (1 - q.t) * 7) * Math.min(1, q.t * 3)); if (!q.hit) { q.hit = true; if (Math.hypot(player.position.x - q.s.position.x, player.position.z - q.s.position.z) < .95) status.damage(c.dano, c.nome); } }
    }
  }
  return {
    state: v, update, reset,
    /** Planos da resistência e ecos tiram força do Regente. */
    weaken(n) { v.enfraquecido += n; if (v.state === 'DORMENTE') v.hp = Math.max(6, c.vida - v.enfraquecido); },
    /** Final alternativo: a lanterna de Neva devolve a memória. Permanente. */
    redeem() { v.redimido = true; v.state = 'REDIMIDO'; hideDecoys(); ringR = 0; ring.visible = false; shots.clear(); for (const q of spikes) q.t = 0; m.g.position.copy(home); m.g.visible = true; weather.setWeather('degelo', 10); },
    restore(d) { v.enfraquecido = d.enfraquecido ?? 0; reset(); v.redimido = false; if (d.redimido) this.redeem(); },
    nearest(player) {
      if (v.state !== 'CONJURAR') return null;
      for (const q of decoys) if (q.on > 0 && Math.hypot(player.position.x - q.m.g.position.x, player.position.z - q.m.g.position.z) < 2.4) { v.target = q; return v; }
      v.target = null;
      return Math.hypot(player.position.x - m.g.position.x, player.position.z - m.g.position.z) < 3 ? v : null;
    },
    strike() {
      if (v.target) { v.target.on = 0; v.target.m.g.visible = false; v.target = null; status.damage(5, 'reflexo estilhaçado'); onMessage('Era só um reflexo!'); return; }
      if (!status.state.inventario['lança de brasa']) { onMessage('Um véu de gelo desvia o golpe. A Brasa sabe forjar algo que o fure.'); return; }
      v.hp -= (status.state.inventario['elixir de brasa'] ? 2 : 1) * (v.stun > 0 ? 2 : 1);
      if (v.hp > 0) { const f = v.hp > c.vida * .72 ? 1 : v.hp > c.vida * .48 ? 2 : v.hp > c.vida * .24 ? 3 : 4; if (f !== v.fase) { v.fase = f; turn = 0; v.cool = 1; onMessage(`${c.nome} muda de postura. Fase ${f}!`); if (TAUNTS[f - 1]) onMessage(`${c.nome}: "${TAUNTS[f - 1]}"`); cue('enfurecer'); } else onMessage(`${c.nome} cambaleia (${v.hp}/${c.vida}).`); return; }
      v.state = 'DERROTADO'; hideDecoys(); v.t = c.retornoSegundos; ringR = 0; ring.visible = false; shots.clear(); for (const q of spikes) q.t = 0; status.give('coroa partida de cristal'); weather.setWeather('degelo', 8); onMessage(`${c.nome} se desfaz. O vale começa a degelar… por enquanto.`);
    },
    dispose() { scene.remove(root); for (const o of [safeGeo, safeMat, auraGeo, auraMat, coreGeo, coreMat, spikeGeo, spikeMat, discGeo, ringGeo, warnMat, ringMat]) o.dispose(); },
  };
}
