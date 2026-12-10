// Prisioneiros com nome, história, rotina na cela, fuga e vida no acampamento (com recompensas).
import * as THREE from 'three';
export function createPrisonSystem({ scene, config, anchors, factory, quest, status, walkHeight, onMessage, reveal }) {
  const root = new THREE.Group(); root.name = 'prisioneiros'; scene.add(root);
  const camp = anchors.ancora_acampamento?.position ?? new THREE.Vector3(0, 0, 74);
  const gruta = anchors.ancora_passagem_gruta?.position ?? new THREE.Vector3(48, 0, 51);
  const list = config.prisioneiros.map((c, i) => {
    const m = factory.person(c), cell = anchors['ancora_cela_' + i]?.position; if (!cell) return null;
    m.g.position.copy(cell); root.add(m.g);
    return { c, i, m, cell, stage: 0, k: 1, wait: i * 1.8, phase: i * 2, act: 0, timer: i, line: 0, talk: 0, gift: false, tx: cell.x, tz: cell.z };
  }).filter(Boolean);
  const ACTS = ['dormindo', 'andando', 'riscando a parede', 'tremendo de frio', 'chamando nas grades'];
  let t = 0;
  function walk(p, x, z, v, dt) { const g = p.m.g, dx = x - g.position.x, dz = z - g.position.z, d = Math.hypot(dx, dz); if (d < .15) return false; const s = Math.min(d, v * dt); g.position.x += dx / d * s; g.position.z += dz / d * s; g.rotation.y = Math.atan2(dx, dz); return true; }
  function update(dt, player) {
    t += dt; const free = quest.prisonersFree();
    for (const p of list) {
      const m = p.m, g = m.g, side = p.cell.x < 0 ? 1 : -1; let walking = false, act = ''; p.talk = Math.max(0, p.talk - dt);
      if (free && p.stage === 0 && (p.wait -= dt) <= 0) p.stage = 1;
      if (p.stage === 0) {
        if ((p.timer -= dt) <= 0) { p.act = (p.act + 1 + (p.i % 2)) % ACTS.length; p.timer = 7 + p.i * 1.5; p.tx = p.cell.x + (Math.random() - .5) * 2; p.tz = p.cell.z + (Math.random() - .5) * 2.4; }
        act = p.talk > 0 ? 'chamando nas grades' : ACTS[p.act];
        if (act === 'andando') walking = walk(p, p.tx, p.tz, .7, dt);
        else if (act === 'chamando nas grades') { walking = walk(p, side * -5.7, p.cell.z, 1.2, dt); if (!walking) g.rotation.y = side * Math.PI / 2; }
        else if (act === 'riscando a parede') { walking = walk(p, p.cell.x - side * 1.2, p.cell.z, .9, dt); if (!walking) g.rotation.y = -side * Math.PI / 2; }
      } else if (p.stage === 1) { walking = walk(p, 0, p.cell.z, 1.7, dt); if (!walking) p.stage = 2; }
      else if (p.stage === 2) { walking = walk(p, 0, 4, 1.7, dt); if (!walking) p.stage = 3; }
      else if (p.stage === 3) { p.k -= dt; if (p.k <= 0) { p.stage = 4; g.position.copy(gruta); } }
      else {
        p.k = Math.min(1, p.k + dt);
        const x = camp.x + (p.i - 1.5) * 2.1, z = camp.z + 3.4;
        if (p.stage === 4) { walking = walk(p, x, z, 2.6, dt); if (!walking) p.stage = 5; }
        else act = p.c.noAcampamento;
        g.position.y = walkHeight(g.position.x, g.position.z, g.position.y);
        if (p.stage === 5) g.rotation.y = Math.PI;
      }
      if (p.talk > 0 && !walking) g.rotation.y = Math.atan2(player.position.x - g.position.x, player.position.z - g.position.z);
      g.scale.setScalar(Math.max(.01, p.k));
      const sleeping = act === 'dormindo';
      m.rig.position.y = sleeping ? -.32 : walking ? Math.abs(Math.sin(t * 8)) * .04 : 0;
      m.rig.rotation.x = sleeping ? .35 : act === 'forjando' ? .15 : 0;
      for (let j = 0; j < 2; j++) {
        let arm = Math.sin(t * 2 + j + p.phase) * .12;
        if (walking) arm = -Math.sin(t * 8 + j * Math.PI) * .5;
        else if (act === 'riscando a parede' && j) arm = -1.5 + Math.sin(t * 11) * .3;
        else if (act === 'tremendo de frio') arm = -1.1 + Math.sin(t * 24 + j) * .07;
        else if (act === 'chamando nas grades') arm = -1.7 + Math.sin(t * 5 + j * 2) * .25;
        else if (act === 'forjando' && j) arm = -1.2 + Math.sin(t * 5) * 1.1;
        else if (act === 'cuidando do fogo' || act === 'estudando mapas') arm = -.9 + Math.sin(t * 3 + j) * .15;
        else if (act === 'vigiando' && j) arm = -.4;
        m.arms[j].rotation.x = arm; m.legs[j].rotation.x = walking ? Math.sin(t * 8 + j * Math.PI) * .6 : sleeping ? -1.35 : 0;
      }
      m.head.rotation.set(sleeping ? .5 : act === 'estudando mapas' ? .35 : 0, act === 'vigiando' ? Math.sin(t * .7) * .9 : Math.sin(t * .5 + p.phase) * .25, 0);
    }
  }
  function nearest(player) {
    for (const p of list) {
      const g = p.m.g.position, d = Math.hypot(g.x - player.position.x, g.z - player.position.z);
      if (Math.abs(g.y + 1.7 - player.position.y) > 2.5) continue;
      if (p.stage === 0 && !status.state.inventario['chave das celas'] && d < 4.6 && Math.abs(player.position.x) > 2.6) return { label: `Falar com ${p.c.nome} pelas grades`, run: () => { p.talk = 6; onMessage(`${p.c.nome}: "${p.c.falasPreso[p.line++ % p.c.falasPreso.length]}"`); } };
      if (p.stage === 5 && d < 2.2) return { label: `Falar com ${p.c.nome} (${p.c.noAcampamento})`, run: () => { p.talk = 5; if (!p.gift) { p.gift = true; if (p.c.presente) status.give(p.c.presente); if (p.c.segredo) reveal(p.c.segredo); onMessage(`${p.c.nome}: "${p.c.agradecimento}"`); } else { status.warm(60); onMessage(`${p.c.nome}: "${p.c.falasLivre}"`); } } };
    }
    return null;
  }
  const snapshot = () => ({ presentes: list.map((p) => p.gift) });
  function restore(d) { list.forEach((p, i) => { p.gift = !!d.presentes[i]; if (quest.prisonersFree()) { p.stage = 5; p.k = 1; p.m.g.position.set(camp.x + (p.i - 1.5) * 2.1, camp.y, camp.z + 3.4); } }); }
  return { snapshot, restore, update, nearest, list, dispose() { scene.remove(root); } };
}
