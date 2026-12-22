// Vilã da região: Vesper Distorção. IA por zona, ataques telegrafados (dá para desviar) e fraquezas.
import * as THREE from 'three';

const isStorm = s => s === 'tempestade' || s === 'tempestade_seca';
export function createVillainSystem({ scene, config, anchors, playerRef, weather, life, audio, zoneAt, hooks = {} }) {
  const V = config.villain, root = new THREE.Group(); root.name = 'sistema_vilao'; scene.add(root);
  const res = [], keep = o => (res.push(o), o);
  const ico = keep(new THREE.IcosahedronGeometry(1, 1)), cone = keep(new THREE.ConeGeometry(1, 1, 7)), cyl = keep(new THREE.CylinderGeometry(1, 1, 1, 8));
  const torus = keep(new THREE.TorusGeometry(1, .09, 6, 24)), ringGeo = keep(new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2)), disc = keep(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2));
  const std = (color, extra) => keep(new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: .75, ...extra }));
  const basic = (color, extra) => keep(new THREE.MeshBasicMaterial({ color, ...extra }));
  const skin = std(0xa9e0c2, { emissive: 0x17382c }), hair = std(0xff7a1f, { emissive: 0x5a1e00 }), coat = std(0x321a4f, { emissive: 0x12081f }), lining = std(0xc21f5b, { side: THREE.DoubleSide }),
    black = std(0x120d1c), gold = std(0xd8ad55, { metalness: .5 }), eye = basic(0xffe23d), fang = basic(0xffffff);
  const part = (g, geo, mat, s, p, r = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat); m.scale.set(...s); m.position.set(...p); m.rotation.set(...r); m.castShadow = true; g.add(m); return m; };

  // ---- modelo (altura ~2,3 m): silhueta esguia, casaco longo, cabelo volumoso, baixo a tiracolo, capa-asa de morcego ----
  const body = new THREE.Group(); body.name = 'vilao_vesper'; root.add(body);
  // pernas e botas
  for (const s of [-1, 1]) {
    part(body, cyl, black, [.085, .62, .085], [s * .12, .42, 0]);
    part(body, ico, black, [.12, .09, .2], [s * .12, .1, .06]);
    part(body, cyl, gold, [.1, .03, .1], [s * .12, .3, 0]);
  }
  // saia do casaco + tronco
  part(body, cone, coat, [.46, 1.0, .36], [0, .98, 0]);
  part(body, cone, lining, [.3, .6, .2], [0, .66, .12], [Math.PI, 0, 0]);
  part(body, cyl, coat, [.22, .5, .16], [0, 1.5, 0]);
  part(body, cyl, gold, [.235, .06, .175], [0, 1.2, 0]);
  part(body, ico, gold, [.06, .06, .03], [0, 1.2, .17]);
  for (const s of [-1, 1]) part(body, cone, lining, [.1, .3, .05], [s * .09, 1.72, .12], [.1, 0, s * .45]);
  part(body, cyl, skin, [.065, .13, .065], [0, 1.86, 0]);
  // cabeça
  part(body, ico, skin, [.22, .26, .21], [0, 2.04, 0]);
  part(body, ico, skin, [.12, .08, .1], [0, 1.9, .1]);
  for (const s of [-1, 1]) {
    part(body, ico, eye, [.06, .05, .03], [s * .095, 2.06, .185], [0, 0, s * .3]);
    part(body, ico, black, [.022, .04, .02], [s * .095, 2.06, .212]);
    part(body, cone, fang, [.018, .06, .018], [s * .045, 1.88, .19], [Math.PI, 0, 0]);
    part(body, cone, skin, [.055, .22, .04], [s * .24, 2.1, -.01], [0, 0, -s * 1.2]);
    part(body, torus, gold, [.05, .05, .05], [s * .3, 2.02, -.01], [0, Math.PI / 2, 0]);
    part(body, cyl, black, [.015, .02, .015], [s * .12, 2.14, .19], [0, 0, s * .5]);
  }
  part(body, cyl, lining, [.05, .01, .03], [0, 1.93, .2]);
  // cabelo: massa + franja + mechas longas
  part(body, ico, hair, [.3, .34, .28], [0, 2.1, -.07]);
  for (let i = 0; i < 5; i++) part(body, cone, hair, [.07, .26, .07], [(i - 2) * .1, 2.26, .15], [2.55, 0, (i - 2) * .22]);
  for (let i = 0; i < 6; i++) { const a = (i - 2.5) * .26; part(body, cone, hair, [.09, .9 - Math.abs(i - 2.5) * .12, .09], [Math.sin(a) * .26, 1.72, -.2 - Math.cos(a) * .04], [Math.PI + .12, 0, -a * .5]); }
  for (let i = 0; i < 3; i++) part(body, cone, hair, [.08, .4, .08], [(i - 1) * .16, 2.42, -.08], [-.3, 0, (i - 1) * .55]);
  // braços: ombro -> antebraço, animados por rotation.x
  const arms = [-1, 1].map(s => {
    const a = new THREE.Group(); a.position.set(s * .27, 1.66, 0); body.add(a);
    part(a, ico, coat, [.1, .09, .1], [0, 0, 0]);
    part(a, cyl, coat, [.062, .3, .062], [s * .03, -.16, 0], [0, 0, s * .12]);
    part(a, cyl, coat, [.055, .28, .055], [s * .06, -.45, .04], [-.25, 0, s * .1]);
    part(a, ico, skin, [.06, .075, .055], [s * .07, -.68, .09]);
    part(a, cyl, gold, [.06, .02, .06], [s * .065, -.6, .07], [-.25, 0, s * .1]);
    return a;
  });
  // pedestal de microfone-foice na mão direita
  part(arms[1], cyl, gold, [.03, 2.0, .03], [.12, -.3, .14]); part(arms[1], ico, black, [.11, .15, .11], [.12, .72, .14]); part(arms[1], torus, lining, [.32, .32, .5], [.38, .52, .14], [0, 0, .6]);
  // baixo-machado a tiracolo
  const bass = new THREE.Group(); bass.position.set(0, 1.3, .2); bass.rotation.z = .5; body.add(bass);
  part(bass, ico, lining, [.2, .27, .05], [0, -.1, 0]); part(bass, ico, black, [.12, .17, .052], [.08, .1, 0]); part(bass, cyl, black, [.025, .7, .025], [-.02, .52, 0]); part(bass, ico, gold, [.04, .07, .03], [-.02, .9, 0]);
  part(body, cyl, black, [.015, .62, .015], [-.02, 1.58, .08], [.1, 0, -.62]);
  // capa-asa de morcego (leque de triângulos, dupla face)
  const wingGeo = keep((() => {
    const P = [[0, 0], [.35, .12], [.7, .05], [1.0, -.25], [.9, -.6], [.78, -.5], [.66, -.95], [.5, -.8], [.38, -1.35], [.2, -1.1], [0, -1.5]], v = [];
    for (let i = 1; i + 1 < P.length; i++) v.push(0, 0, 0, P[i][0], P[i][1], 0, P[i + 1][0], P[i + 1][1], 0);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
  })());
  const capes = [-1, 1].map(s => {
    const c = new THREE.Group(); c.position.set(s * .2, 1.74, -.14); body.add(c);
    const w = part(c, wingGeo, lining, [s * .85, 1, 1], [0, 0, -.04], [0, s * .22, s * .06]); w.castShadow = false;
    part(c, cyl, black, [.02, 1.0, .02], [s * .45, .02, -.04], [0, 0, Math.PI / 2 - s * .1]);
    return c;
  });
  const aura = new THREE.PointLight(0xff3d8a, 0, 14, 1.2); aura.position.set(0, 1.8, .5); body.add(aura);

  const list = Object.entries(anchors);
  const nest = anchors.ancora_vilao_ninho?.position || new THREE.Vector3(...config.fallbacks.ancora_vilao_ninho.position);
  body.position.copy(nest);
  const spawn = anchors.ancora_spawn?.position;
  const roam = list.filter(([n]) => /ancora_(zona|abrigo)_/.test(n)).map(([, a]) => a.position);
  const telegraphs = [], projectiles = [];
  const tmp = new THREE.Vector3(), goal = new THREE.Vector3().copy(nest);
  const houseBed = anchors.ancora_caixao_casa?.position, cloakMats = [skin, hair, coat, lining, black, gold]; cloakMats.forEach(m => m.transparent = true);
  let cloakK = 0, revealT = 0; const teaPos = anchors.ancora_cha_casa?.position;
  const bassPos = anchors.ancora_evento_baixo_amplificado?.position;
  const stagePos = anchors.ancora_show?.position || nest, lake = anchors.ancora_agua_2?.position || nest;
  let mood = 'cacada', empower = 0, provoked = 0, lureT = 0, lurePos = null, truceT = 0, spoke = 0, charged = 0;
  const MOOD_LINES = config.lore.villainLines;
  let time = 0, grace = V.graceSeconds, cool = 6, stateT = 0, lit = 0, tauntT = 8, aggression = V.aggression;
  const rand = (a, b) => a + Math.random() * (b - a);

  const say = text => hooks.onVillainSay?.(text, V.name);
  const to = (state, secs = 0) => { api.state = state; stateT = secs; hooks.onVillainState?.(state); };
  function hurt(spec, type, from) {
    const p = playerRef.position;
    tmp.set(p.x - from.x, 0, p.z - from.z).normalize();
    api.courage = Math.max(0, api.courage - spec.damage);
    if (spec.damage) audio?.play('hurt');
    hooks.onAttack?.({ type, damage: spec.damage, knockback: { x: tmp.x * spec.knockback, z: tmp.z * spec.knockback }, slow: spec.slow || 0, shake: spec.shake || (spec.damage ? .45 : 0) });
    if (api.courage <= 0) { hooks.onPlayerDown?.(); say('Fim do show para você.'); api.courage = 100; grace = 20; to('recuando', V.retreatSeconds); }
  }
  function mark(pos, spec, type, color = 0xff3d6e) {
    const m = basic(color, { transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide }), f = basic(color, { transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide });
    const g = new THREE.Group(), ring = new THREE.Mesh(ringGeo, m), fill = new THREE.Mesh(disc, f);
    ring.scale.setScalar(spec.radius); g.add(ring, fill); g.position.copy(pos); g.position.y += .12; root.add(g);
    let rock = null;
    if (type === 'estalactite') { rock = new THREE.Mesh(cone, coat); rock.scale.set(1.1, 4.5, 1.1); rock.rotation.x = Math.PI; g.add(rock); rock.position.y = 16; }
    telegraphs.push({ g, ring, fill, rock, mats: [m, f], spec, type, t: 0, done: false });
  }
  function dropMats(mats) { for (const m of mats) { m.dispose(); const i = res.indexOf(m); if (i >= 0) res.splice(i, 1); } }

  function attack(name) {
    const p = playerRef.position, zone = zoneAt(p);
    if (!name) {
      const opts = Object.entries(V.attacks).filter(([, a]) => a.zones.includes(zone) && (!a.when || (a.when === 'tempestade' ? isStorm(weather.state) : a.when === 'alagado' ? weather.inFlood : weather.night > .5)));
      if (!opts.length) return null;
      let r = Math.random() * opts.reduce((s, [, a]) => s + a.weight, 0);
      name = (opts.find(([, a]) => (r -= a.weight) <= 0) || opts[0])[0];
    }
    const spec = V.attacks[name]; if (!spec) return null;
    api.lastAttack = name; say(spec.shout); audio?.playAt('warn', body.position, 70); audio?.playAt('laugh', body.position, 70);
    // aparece perto do jogador
    if (body.position.distanceTo(p) > 22) { const a = Math.random() * 6.28; body.position.set(p.x + Math.cos(a) * 10, p.y + 3, p.z + Math.sin(a) * 10); }
    if (name === 'apagao') { life.setBlackout(spec.blackout); }
    else if (name === 'discos') {
      for (let i = -1; i <= 1; i++) {
        const mesh = new THREE.Mesh(cyl, black); mesh.scale.set(.55, .07, .55); part(mesh, cyl, lining, [.34, 1.3, .34], [0, 0, 0]); root.add(mesh);
        mesh.position.copy(body.position); mesh.position.y += 1.5;
        const dir = new THREE.Vector3(p.x - mesh.position.x, p.y + 1 - mesh.position.y, p.z - mesh.position.z).normalize(), a = i * .17;
        dir.set(dir.x * Math.cos(a) - dir.z * Math.sin(a), dir.y, dir.x * Math.sin(a) + dir.z * Math.cos(a));
        projectiles.push({ mesh, dir, t: -spec.delay - (i + 1) * .18, spec });
      }
    } else if (name === 'nevoa_sombria') weather.fogBoost?.(spec.fog);
    else if (name === 'riff_em_linha') { const dir = new THREE.Vector3(p.x - body.position.x, 0, p.z - body.position.z).normalize(); for (let k = 1; k <= 5; k++) mark(body.position.clone().addScaledVector(dir, k * 4.5).setY(p.y), { ...spec, delay: spec.delay + k * .28 }, 'riff'); }
    else if (name === 'bote_sombrio') { const a = Math.random() * 6.28; mark(new THREE.Vector3(p.x + Math.cos(a) * 2.5, p.y, p.z + Math.sin(a) * 2.5), spec, 'bote'); }
    else mark(name === 'onda_sonora' || name === 'feedback' ? body.position.clone().setY(p.y) : p.clone(), spec, name, name === 'poca_pegajosa' ? 0x9dff5a : 0xff3d6e);
    to('atacando', spec.delay + 1);
    return name;
  }

  const api = {
    root, body, state: 'dormindo', courage: 100, lastAttack: null,
    get name() { return V.name; }, get aggression() { return aggression; }, set aggression(v) { aggression = v; },
    attack,
    get mood() { return mood; }, get cloaked() { return cloakK > .5; }, get truced() { return truceT > 0; }, get charged() { return charged > 0; },
    /** a vilã fica de bom humor e não ataca por alguns segundos */
    truce(seconds, line) { truceT = seconds; to('ouvindo', seconds); if (line) say(line); audio?.play('secret'); },
    /** música/jukebox atrai a vilã sem hostilidade */
    lure(pos, seconds = 12) { if (mood === 'cacada' || truceT > 0) return; lurePos = pos.clone(); lureT = seconds; },
    provoke(line = 'MINHAS FITAS!') { provoked = V.provokeSeconds; cool = Math.min(cool, 2); say(line); audio?.playAt('screech', body.position, 70); },
    empower(seconds) { empower = seconds; },
    charge(seconds) { charged = seconds; },
    interact() {
      const d = body.position.distanceTo(playerRef.position); if (d > 5 || api.state === 'perseguindo' || api.state === 'atacando') return false;
      const l = MOOD_LINES[mood]; say(l[Math.random() * l.length | 0]); if (mood === 'ensaio') api.lure(playerRef.position, 8); return true;
    },
    stun(seconds = V.stunSeconds, line = 'AAAI! Meus olhos!') { say(line); audio?.playAt('screech', body.position, 70); for (const t of telegraphs) t.done = true; to('atordoada', seconds); cool = seconds + 6; },
    repel(line = 'Esse volume é covardia!') { say(line); audio?.playAt('screech', body.position, 70); for (const t of telegraphs) t.done = true; to('recuando', V.retreatSeconds); },
    /** chame a cada frame enquanto a lanterna do jogador estiver ligada */
    shineLight(origin, direction, dt) {
      if (aggression > 0 && body.position.distanceTo(origin) < V.lightRange * 1.3) revealT = 1.5;
      if (aggression <= 0 || api.state === 'atordoada' || api.state === 'recuando') return false;
      tmp.copy(body.position); tmp.y += 1.8; tmp.sub(origin); const d = tmp.length();
      if (d > V.lightRange || tmp.normalize().angleTo(direction) > V.lightAngle) return false;
      lit += dt * 2; if (lit > V.lightStunTime) { lit = 0; api.stun(); } return true;
    },
    update(dt) {
      time += dt; const p = playerRef.position, zone = zoneAt(p), off = !V.enabled || aggression <= 0;
      body.visible = !off;
      if (off) { for (const t of telegraphs) t.done = true; for (const q of projectiles) q.t = 99; if (audio) audio.intensity = 0; }
      grace -= dt; stateT -= dt; lit = Math.max(0, lit - dt * .8);
      api.courage = Math.min(100, api.courage + V.courageRegen * (weather.sheltered && zone === 'casa' ? 2 : 1) * dt);
      const h = weather.hour; mood = (config.routine.find(r => (h >= r.from && h < r.to) || (h + 24 >= r.from && h + 24 < r.to)) || { mood: 'cacada' }).mood;
      if (weather.state === 'aurora_fantasma' && weather.night > .4) mood = 'melancolia';
      revealT -= dt; const stormyNow = isStorm(weather.state), bedP = (weather.rain > .15 || stormyNow) && houseBed ? houseBed : nest;
      empower -= dt; provoked -= dt; truceT -= dt; lureT -= dt; charged -= dt; spoke -= dt;
      const stormy = isStorm(weather.state), dim = weather.night > .35 || weather.state === 'nublado' || weather.rain > .2;
      const rainy = weather.rain > V.rainFear && !stormy && zone === 'externo';
      const sunny = (V.fleesSunlight && !dim && zone === 'externo') || rainy;
      const mul = (weather.blood > .5 ? 1.3 : 1) * (stormy ? V.stormBoost : 1) * (empower > 0 ? V.bloodMoonBoost : 1) * (provoked > 0 ? 1.5 : 1) * (mood === 'cacada' ? 1.25 : mood === 'melancolia' ? .4 : 1);
      const calm = truceT > 0 || (lureT > 0) || ((mood === 'cha' || mood === 'sono' || mood === 'ensaio' || mood === 'melancolia') && provoked <= 0);
      const safe = spawn && Math.hypot(p.x - spawn.x, p.z - spawn.z) < V.safeSpawnRadius;
      const dist = body.position.distanceTo(p);
      let speed = V.speed * (zone !== 'externo' ? V.caveSpeed : 1) * (charged > 0 ? 1.3 : 1) * (weather.rain > .2 && zone === 'externo' ? .6 : 1);
      if (!off) {
        if (truceT > 0 && api.state !== 'ouvindo') to('ouvindo');
        if (api.state === 'atordoada') { speed = 0; body.rotation.z = Math.sin(time * 14) * .25; if (stateT <= 0) to('recuando', V.retreatSeconds * .5); }
        else {
          body.rotation.z *= .85;
          const nearNest = Math.hypot(p.x - bedP.x, p.z - bedP.z) < 12 && Math.abs(p.y - bedP.y) < 5;
          if (mood === 'sono' && nearNest && provoked <= 0 && truceT <= 0 && spoke <= 0) { spoke = 12; say('Quem pisa na minha tumba?'); audio?.playAt('warn', body.position, 70); provoked = 10; mood = 'cacada'; }
          if (truceT > 0 || lureT > 0) {
            if (api.state !== 'ouvindo') to('ouvindo'); goal.copy(truceT > 0 ? stagePos : lurePos).y += 1.2; speed = V.speed * .8;
            body.position.y += Math.sin(time * 7) * dt * .5; if (body.position.distanceTo(goal) < 3) body.rotation.y += dt * 2;
          } else if (calm && grace <= 0) {
            if (api.state !== 'patrulha') to('patrulha');
            goal.copy(mood === 'cha' && teaPos ? teaPos : mood === 'ensaio' ? (weather.floodLevel > .15 && bassPos ? bassPos : stagePos) : mood === 'melancolia' ? lake : bedP).y += mood === 'sono' ? .4 : 1.5; speed = V.speed * .7;
            if (mood === 'ensaio' && body.position.distanceTo(weather.floodLevel > .15 && bassPos ? bassPos : stagePos) < 6 && audio) audio.show = Math.max(audio.show, 2.5);
            if (dist < 14 && spoke <= 0 && mood !== 'sono') { spoke = 20; api.interact(); }
          } else if (api.state === 'recuando') { goal.copy(nest); speed = V.chaseSpeed * 1.4; if (stateT <= 0) to('patrulha'); }
          else if (grace > 0 || safe || sunny) {
            if (api.state !== 'dormindo' && api.state !== 'patrulha') to('patrulha');
            if (sunny) goal.copy(nest); else if (body.position.distanceTo(goal) < 2) goal.copy(roam[Math.random() * roam.length | 0] || nest).y += 3;
            speed = V.speed * .6;
          } else if (api.state === 'atacando') { speed = 1.5; if (stateT <= 0) to(dist < V.sightRadius ? 'perseguindo' : 'patrulha'); }
          else {
            const seen = dist < V.sightRadius * (weather.night > .5 ? 1.35 : 1) * (weather.state === 'nevoa_calma' ? V.mistSight : 1);
            if (seen) {
              if (api.state !== 'perseguindo') { to('perseguindo'); say(V.taunts[Math.random() * V.taunts.length | 0]); audio?.playAt('laugh', body.position, 70); }
              const a = time * .55; goal.set(p.x + Math.cos(a) * 9, p.y + 2.2 + Math.sin(time * 1.3), p.z + Math.sin(a) * 9); speed = V.chaseSpeed;
            } else {
              if (api.state !== 'patrulha') to('patrulha');
              // às vezes ela "teleporta" a patrulha para perto do jogador
              if (body.position.distanceTo(goal) < 2) goal.copy(Math.random() < .4 * aggression ? p : roam[Math.random() * roam.length | 0] || nest).y += 3;
            }
            cool -= dt * aggression * mul;
            if (cool <= 0) { cool = rand(...V.cooldown); if (seen || Math.random() < .35) attack(); }
          }
        }
        tmp.subVectors(goal, body.position); const l = tmp.length();
        if (l > .1 && speed) body.position.addScaledVector(tmp, Math.min(1, speed * dt / l));
        body.position.y += Math.sin(time * 2.4) * dt * .4;
        const face = api.state === 'patrulha' || api.state === 'recuando' ? goal : p;
        body.rotation.y = Math.atan2(face.x - body.position.x, face.z - body.position.z);
        if ((tauntT -= dt) < 0) { tauntT = rand(18, 34); if (dist < 30 && grace <= 0) { say(V.taunts[Math.random() * V.taunts.length | 0]); audio?.playAt('laugh', body.position, 70); } }
      }
      arms[0].rotation.x = api.state === 'atacando' ? -2.2 : Math.sin(time * 2) * .15; arms[1].rotation.x = api.state === 'atacando' ? -1.2 : -.2;
      capes.forEach((c, i) => c.rotation.z = (i ? 1 : -1) * (.1 + Math.sin(time * 4 + i) * .12 + (api.state === 'perseguindo' ? .3 : 0)));
      const cloak = !off && revealT <= 0 && mood === 'cacada' && weather.night > .5 && dist > 14 && (api.state === 'patrulha' || api.state === 'perseguindo');
      cloakK += ((cloak ? 1 : 0) - cloakK) * Math.min(1, dt * 2); cloakMats.forEach(m => m.opacity = 1 - .88 * cloakK);
      aura.intensity = (1 - .85 * cloakK) * (off ? 0 : api.state === 'atacando' ? 26 : api.state === 'atordoada' ? 3 : 9);
      if (audio) { audio.mood = mood; audio.fear = !off && (api.state === 'perseguindo' || api.state === 'atacando') && dist < 35 ? 1 - dist / 35 : 0; }
      if (audio && !off) audio.intensity = (api.state === 'perseguindo' || api.state === 'atacando') && dist < 45 ? 1 : 0;

      for (let i = telegraphs.length - 1; i >= 0; i--) {
        const t = telegraphs[i]; t.t += dt; const k = Math.min(1, t.t / t.spec.delay);
        t.fill.scale.setScalar(Math.max(.01, t.spec.radius * k)); t.ring.material.opacity = .45 + Math.sin(t.t * 18) * .35;
        if (t.rock) t.rock.position.y = 2.2 + 14 * (1 - k * k * k);
        if (k >= 1 && !t.done) {
          t.done = true; audio?.play(t.type === 'onda_sonora' ? 'wave' : t.type === 'feedback' ? 'feedback' : t.type === 'enxame' ? 'screech' : 'impact');
          if (t.type === 'enxame') life.swarm(t.g.position, 3);
          if (Math.hypot(p.x - t.g.position.x, p.z - t.g.position.z) <= t.spec.radius && Math.abs(p.y - t.g.position.y) < 5) hurt(t.spec, t.type, t.g.position);
          else hooks.onDodge?.(t.type);
          if (t.type === 'raio') { weather.strike?.(); audio?.play('thunder', .9); }
          if (t.type === 'bote') body.position.copy(t.g.position).y += 1;
          if (t.type === 'voo_rasante') body.position.copy(t.g.position).y += 1;
        }
        if (t.done && (t.t > t.spec.delay + .45 || off)) { root.remove(t.g); dropMats(t.mats); telegraphs.splice(i, 1); }
      }
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const q = projectiles[i]; q.t += dt; q.mesh.rotation.y += dt * 18;
        if (q.t > 0 && q.t < 3) { if (q.t - dt <= 0) audio?.play('disc'); q.mesh.position.addScaledVector(q.dir, 19 * dt); }
        tmp.copy(p); tmp.y += 1; const struck = q.t > 0 && q.t < 3 && q.mesh.position.distanceTo(tmp) < q.spec.radius * .75;
        if (struck) hurt(q.spec, 'discos', q.mesh.position);
        if (struck || q.t >= 3) { root.remove(q.mesh); projectiles.splice(i, 1); }
      }
    },
    dispose() { window.removeEventListener('keydown', onKey); scene.remove(root); for (const r of res) r.dispose(); aura.dispose?.(); telegraphs.length = projectiles.length = 0; }
  };
  const onKey = e => { if (e.code === 'KeyE' && !e.repeat && !life.nearby) api.interact(); };
  window.addEventListener('keydown', onKey);
  return api;
}
