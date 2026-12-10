// História: seis ecos do passado do Regente, a lanterna de Neva e o final alternativo.
import * as THREE from 'three';

export function createLoreSystem({ scene, config, anchors, status, journey, villain, cue, onMessage }) {
  const c = config.historia, root = new THREE.Group(); root.name = 'historia'; scene.add(root);
  const orbGeo = new THREE.IcosahedronGeometry(.32, 1), shardGeo = new THREE.OctahedronGeometry(.07), lampGeo = new THREE.CylinderGeometry(.22, .28, .5, 8);
  const orbMat = new THREE.MeshBasicMaterial({ color: 0xff9ad8, transparent: true, opacity: .85 }), shardMat = new THREE.MeshBasicMaterial({ color: 0xcff6ff }), lampMat = new THREE.MeshBasicMaterial({ color: 0xffb050 });
  const echoes = c.ecos.map((e, i) => {
    const a = anchors['ancora_eco_' + i]; if (!a) return null;
    const g = new THREE.Group(); g.position.copy(a.position); g.position.y += 1.3; root.add(g);
    g.add(new THREE.Mesh(orbGeo, orbMat));
    const shards = Array.from({ length: 8 }, () => { const s = new THREE.Mesh(shardGeo, shardMat); g.add(s); return s; });
    return { ...e, i, g, shards, burst: 0 };
  }).filter(Boolean);
  const lampAt = anchors.ancora_lanterna?.position, lamp = new THREE.Mesh(lampGeo, lampMat); lamp.visible = false; root.add(lamp);
  if (lampAt) { lamp.position.copy(lampAt); lamp.position.y += 1.5; }
  const state = { ecos: [], lanterna: false, oleo: false, farol: false, receita: false };
  let time = 0, reply = 0, line = '';
  const complete = () => state.ecos.length >= echoes.length;

  function nearest(player) {
    const p = player.position, near = (v, r) => Math.abs(v.y - p.y) < 2.6 && Math.hypot(v.x - p.x, v.z - p.z) < r;
    if (villain.state.state === 'CONJURAR' && state.lanterna && villain.state.fase >= 3 && Math.abs(p.x) < 6 && p.z < 10 && p.y > 0)
      return { label: 'Erguer a lanterna de Neva', run: () => { villain.redeem(); cue('redencao'); journey.reveal('Final: Ilvar reconheceu a luz. O farol do vale voltou a ter guardião.'); onMessage('Ilvar: "...Eu me lembro. Os olhos dela eram da cor da brasa." A Coroa se cala.'); } };
    if (lamp.visible && near(lamp.position, 2.6)) return { label: 'Pegar a lanterna de Neva', run: () => { state.lanterna = true; status.give('lanterna de Neva'); cue('lanterna'); onMessage('A lanterna acende sozinha. Na última fase, erga-a diante dele.'); } };
    for (const e of echoes) if (!state.ecos.includes(e.i) && near(e.g.position, 2.4)) return { label: `Tocar o eco: ${e.titulo}`, run: () => {
      state.ecos.push(e.i); e.burst = 3; journey.reveal(e.texto); villain.weaken(c.enfraquecePorEco); cue('eco'); onMessage(e.texto); reply = 7; line = e.reacao;
      if (complete()) journey.reveal('Os seis ecos se unem. A lanterna de Neva repousa na cripta sob o memorial.');
    } };
    return null;
  }
  function update(dt) {
    time += dt; villain.state.memoria = state.ecos.length; villain.state.farol = state.farol;
    if (reply > 0 && (reply -= dt) <= 0) onMessage(`${config.vilao.nome}: "${line}"`);
    for (const e of echoes) {
      e.burst = Math.max(0, e.burst - dt);
      e.g.visible = !state.ecos.includes(e.i) || e.burst > 0;
      if (!e.g.visible) continue;
      const open = e.burst > 0 ? (3 - e.burst) * 1.4 : 0;
      e.g.children[0].scale.setScalar(e.burst > 0 ? e.burst / 3 : 1 + Math.sin(time * 3 + e.i) * .15);
      for (let k = 0; k < e.shards.length; k++) { const a = time * 1.4 + k * .785, r = .65 + open; e.shards[k].position.set(Math.cos(a) * r, Math.sin(time * 2 + k) * .35 + open * .4, Math.sin(a) * r); }
    }
    lamp.visible = complete() && !state.lanterna && !!lampAt;
    if (lamp.visible) { lamp.rotation.y = time; lamp.position.y = lampAt.y + 1.5 + Math.sin(time * 2) * .1; }
  }
  return {
    state, update, nearest,
    snapshot: () => ({ ecos: [...state.ecos], lanterna: state.lanterna, oleo: state.oleo, farol: state.farol, receita: state.receita }),
    restore(d) { state.ecos = [...(d.ecos ?? [])]; state.lanterna = !!d.lanterna; state.oleo = !!d.oleo; state.farol = !!d.farol; state.receita = !!d.receita; },
    dispose() { scene.remove(root); for (const o of [orbGeo, shardGeo, lampGeo, orbMat, shardMat, lampMat]) o.dispose(); },
  };
}
