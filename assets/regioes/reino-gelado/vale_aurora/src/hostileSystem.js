// Criaturas hostis: IDLE → PATROL → ALERT → CHASE → ATTACK → FLEE. Fogo e zona segura repelem.
import * as THREE from 'three';

const CORES = { espreitador: 0x4a5a80, bruto: 0x6f98c4, estilhaco: 0x58b8d0, sentinela: 0x3f4f8f, diabrete: 0x6a7fd0, arqueiro: 0x4a3a7a, carcereiro: 0x54607a, arauto: 0xd8f0ff, golem: 0x9ad0e8, cavaleiro: 0x2a2458, corvo: 0x1a1a30, tecela: 0x9a6ae0 };

export function createHostileSystem({ scene, config, anchors, weather, factory, walkHeight, collide, status, shots, cue = () => {}, onMessage }) {
  const root = new THREE.Group(); root.name = 'hostis'; scene.add(root);
  const cfg = config.hostis, safe = cfg.zonaSegura, list = [], prev = new THREE.Vector3();
  for (const [kind, s] of Object.entries(cfg.especies)) {
    const home = anchors['ancora_hostil_' + kind]?.position; if (!home || !cfg.ativo) continue;
    for (let i = 0; i < Math.round(s.qtd * cfg.densidade); i++) {
      const m = factory.animal(s.modelo ?? kind, CORES[kind]); if (s.escala) m.g.scale.setScalar(s.escala);
      m.g.position.set(home.x + (Math.random() - .5) * 8, home.y, home.z + (Math.random() - .5) * 8); root.add(m.g);
      list.push({ rise: 0, kind, s, m, home, hp: s.vida, state: 'IDLE', timer: Math.random() * 3, cool: 0, down: 0, tx: m.g.position.x, tz: m.g.position.z, pack: false });
    }
  }
  const isSafe = (p) => p.y > -5 && p.x > safe.minX && p.x < safe.maxX && p.z > safe.minZ && p.z < safe.maxZ;
  const awake = (h) => { const w = weather.state; return h.s.quando === 'sempre' || h.pack || w.timeOfDay > 19.5 || w.timeOfDay < 5.5 || w.rainIntensity > .75; };
  let time = 0, packTime = 0;
  const say = (h, t) => { if (h.m.g.position.distanceTo(lastP) < 30) onMessage(t); };
  const lastP = new THREE.Vector3();
  // habilidades: cada espécie tem a sua, com recarga própria
  const ABIL = {
    espreitador: (h, pl) => { let n = 0; for (const o of list) if (o !== h && o.kind === 'espreitador' && o.down <= 0 && o.m.g.position.distanceTo(h.m.g.position) < 26) { o.pack = true; o.state = 'CHASE'; o.timer = 4; n++; } if (n) { cue('uivo'); say(h, 'Um espreitador uiva e chama o bando!'); } return 12; },
    sentinela: (h) => { h.guard = 3; say(h, 'A sentinela ergue o escudo de gelo.'); return 9; },
    vigia: (h) => { h.guard = 2.5; return 8; },
    arqueiro: (h, pl, p) => { cue('tiro_triplo'); for (const k of [-1.6, 0, 1.6]) shots.fire(p.x, p.y + 1.5, p.z, pl.position.x + k, pl.position.y - .5, pl.position.z, h.s.projetil ?? 13, h.s.dano * .7, h.kind); return 8; },
    bruto: (h, pl, p, d) => { if (d < 5) { cue('pisao'); status.damage(Math.round(h.s.dano * .8), 'pisão do bruto'); } return 9; },
    golem: (h, pl, p, d) => { if (d < 5.5) { cue('pisao'); status.damage(Math.round(h.s.dano * .8), 'pisão do golem'); } return 10; },
    diabrete: (h, pl, p, d) => { if (d > 3 && d < 14) { cue('piscar'); const a = Math.atan2(p.x - pl.position.x, p.z - pl.position.z); p.x = pl.position.x + Math.sin(a) * 2.2; p.z = pl.position.z + Math.cos(a) * 2.2; collide(p, .5); } return 6; },
    cavaleiro: (h) => { h.dash = 1.3; cue('investida'); return 8; },
    corvo: (h) => { h.dash = 1.1; return 6; },
    tecela: (h, pl, p, d) => { if (d < 9) { cue('teia'); status.state.hurt = Math.max(status.state.hurt, 3.5); say(h, 'A tecelã lança uma teia: você fica mais lento!'); } return 9; },
    arauto: (h, pl) => { summonPack(pl); h.guard = 3; cue('uivo'); say(h, 'O Arauto convoca os guardas do bastião!'); return 16; },
    estilhaco: (h) => { h.dash = .9; return 7; },
  };

  function update(dt, player) {
    time += dt; lastP.copy(player.position);
    if (packTime > 0 && (packTime -= dt) <= 0) for (const h of list) h.pack = false;
    const feetY = player.position.y - config.jogador.altura;
    for (let i = 0; i < list.length; i++) {
      const h = list[i], g = h.m.g, p = g.position;
      if (h.down > 0) { if ((h.down -= dt) <= 0) { h.hp = h.s.vida; p.copy(h.home); h.state = 'IDLE'; } g.visible = false; continue; }
      // surgem erguendo-se da neve e afundam de volta, nunca de repente
      const up = awake(h);
      h.rise = Math.max(0, Math.min(1, h.rise + (up ? dt : -dt) / 1.8));
      g.visible = h.rise > 0 && p.distanceToSquared(player.position) < 120 * 120;
      h.m.rig.position.y = -(1 - h.rise) * (h.s.vida > 3 ? 3.2 : 1.4) + (h.s.voa ?? 0) * h.rise;
      if (!up || h.rise < 1) { h.state = 'IDLE'; continue; }
      h.cool -= dt; h.timer -= dt; h.guard = Math.max(0, (h.guard ?? 0) - dt); h.dash = Math.max(0, (h.dash ?? 0) - dt); h.ab = (h.ab ?? 3 + Math.random() * 4) - dt;
      const dx = player.position.x - p.x, dz = player.position.z - p.z, d = Math.hypot(dx, dz), level = Math.abs(feetY - p.y) < 3;
      const sees = level && d < h.s.visao * (weather.state.rainIntensity > .75 ? .65 : 1) && !isSafe(player.position) && status.state.calor > 0 && !status.state.nearFire;
      if (h.state === 'FLEE') { if (h.timer <= 0) h.state = 'IDLE'; }
      else if (sees) {
        if (h.state === 'IDLE' || h.state === 'PATROL') { h.state = 'ALERT'; h.timer = .8; }
        else if (h.state !== 'ALERT' || h.timer <= 0) h.state = d < h.s.alcance ? 'ATTACK' : 'CHASE';
      } else if (h.timer <= 0 || h.state === 'CHASE' || h.state === 'ATTACK') {
        h.state = Math.random() < .55 ? 'PATROL' : 'IDLE'; h.timer = 3 + Math.random() * 5;
        const r = h.s.subsolo ? 7 : h.s.raio ?? 16; h.tx = h.home.x + (Math.random() - .5) * r * 2; h.tz = h.home.z + (Math.random() - .5) * r * 2;
      }
      if (h.state === 'CHASE') { h.tx = player.position.x; h.tz = player.position.z; }
      if (sees && (h.state === 'CHASE' || h.state === 'ATTACK') && h.ab <= 0) h.ab = ABIL[h.kind]?.(h, player, p, d) ?? 99;
      if (h.state === 'FLEE') { h.tx = p.x - dx; h.tz = p.z - dz; }
      if (h.state === 'ATTACK' && h.cool <= 0) { h.cool = h.s.recarga; if (h.s.lento) status.state.hurt = Math.max(status.state.hurt, h.s.lento); if (h.s.projetil) shots.fire(p.x, p.y + 1.5, p.z, player.position.x, player.position.y - .5, player.position.z, h.s.projetil, h.s.dano, h.kind); else status.damage(h.s.dano, h.kind); }
      const run = h.state === 'CHASE' || h.state === 'FLEE', moving = run || h.state === 'PATROL';
      if (h.state === 'ATTACK' && h.s.projetil) g.rotation.y = Math.atan2(dx, dz);
      let walked = false;
      const mx = h.tx - p.x, mz = h.tz - p.z, md = Math.hypot(mx, mz);
      if (moving && md > .4) {
        prev.copy(p); const step = Math.min(md, (run ? h.s.corrida : h.s.vel) * (h.dash > 0 ? 2.4 : 1) * dt);
        p.x += mx / md * step; p.z += mz / md * step; collide(p, .5); p.y = walkHeight(p.x, p.z, p.y); walked = true;
        if (isSafe(p) && !h.s.subsolo) { p.copy(prev); h.state = 'IDLE'; h.timer = 0; }
        g.rotation.y = Math.atan2(mx, mz);
      } else { p.y = walkHeight(p.x, p.z, p.y); if (sees) g.rotation.y = Math.atan2(dx, dz); }
      const m = h.m;
      for (let k = 0; k < m.legs.length; k++) m.legs[k].rotation.x = walked ? Math.sin(time * (run ? 13 : 6) + (k % 3 ? Math.PI : 0)) * .6 : 0;
      const strike = h.state === 'ATTACK' ? Math.max(0, h.cool / h.s.recarga - .6) * 2.5 : 0;
      m.rig.position.z = strike * .5; m.head.rotation.x = h.state === 'ALERT' ? -.45 : strike * .6;
      for (let k = 0; k < m.wings.length; k++) { m.wings[k].rotation.x = strike && !h.s.voa ? -strike * 2 : walked && !h.s.voa ? Math.sin(time * 6 + k * Math.PI) * .5 : 0; if (h.s.voa) m.wings[k].rotation.z = (k ? -1 : 1) * Math.sin(time * 9 + i) * .8; }
    }
  }
  function nearest(player, range = 3.2) {
    let best = null, bd = range;
    for (const h of list) { if (h.down > 0 || !h.m.g.visible) continue; const d = h.m.g.position.distanceTo(player.position); if (d < bd + 1) { const f = Math.hypot(h.m.g.position.x - player.position.x, h.m.g.position.z - player.position.z); if (f < bd) { bd = f; best = h; } } }
    return best;
  }
  function strike(h) {
    if (h.guard > 0) { h.guard = 0; onMessage('O escudo bloqueou o golpe!'); h.state = 'CHASE'; return; }
    h.hp -= status.state.inventario['lâmina temperada'] ? 2 : 1;
    if (h.hp <= 0) { h.down = h.s.retorno ?? 90; h.rise = 0; status.give('fragmento'); if (h.s.premio && !status.state.inventario[h.s.premio]) { status.give(h.s.premio); onMessage(`Você obtém: ${h.s.premio}.`); } if (h.kind === 'carcereiro' && !status.state.inventario['chave das celas']) { status.give('chave das celas'); onMessage('O carcereiro cai. A chave das celas é sua.'); return; } onMessage(`O ${h.kind} se desfaz em lascas. Você pega um fragmento.`); return; }
    if (h.hp === 1 && h.kind !== 'carcereiro') { h.state = 'FLEE'; h.timer = 5; } else h.state = 'CHASE';
    onMessage(`Você acerta o ${h.kind}.`);
  }
  /** Chama um bando para perto do jogador (evento). */
  function summonPack(player) {
    packTime = 60; let n = 0;
    for (const h of list) if (h.kind === 'espreitador' && h.down <= 0) { h.pack = true; h.rise = 0; h.m.g.position.set(player.position.x - 35 + n * 3, 0, player.position.z - 30 - n * 2); if (isSafe(h.m.g.position)) h.m.g.position.z = safe.minZ - 12 - n * 2; n++; }
  }
  function dispose() { scene.remove(root); }
  return { update, nearest, strike, summonPack, dispose, list };
}
