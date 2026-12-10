// Pistas e história: bilhetes espalhados, diário do jogador e final de trégua.
import * as THREE from 'three';

export function createLoreSystem({ scene, config, anchors, playerRef, audio, villain, hooks = {} }) {
  const L = config.lore, root = new THREE.Group(); root.name = 'sistema_lore'; scene.add(root);
  const res = [], keep = o => (res.push(o), o);
  const geo = keep(new THREE.BoxGeometry(.5, .04, .7)), pin = keep(new THREE.IcosahedronGeometry(.09, 0));
  const paper = keep(new THREE.MeshBasicMaterial({ color: 0xf1e3b8 })), ink = keep(new THREE.MeshBasicMaterial({ color: 0xff5fae }));
  const found = new Set(), notes = [];
  for (const [name, a] of Object.entries(anchors)) {
    if (!name.startsWith('ancora_pista_')) continue;
    const entry = L.entries.find(e => e.id === a.userData.loreId); if (!entry) continue;
    const g = new THREE.Group(), p = new THREE.Mesh(geo, paper), q = new THREE.Mesh(pin, ink); q.position.y = .08; g.add(p, q);
    g.position.copy(a.position); g.position.y += .75; g.rotation.y = Math.random() * 6; root.add(g); notes.push({ g, entry, base: g.position.y, anchor: a });
  }
  let time = 0, ended = false;
  const api = {
    root, nearby: null, get found() { return L.entries.filter(e => found.has(e.id)); }, total: L.entries.length,
    has: id => found.has(id),
    collect(entry) {
      if (found.has(entry.id)) return; found.add(entry.id); audio?.play('collect', .8);
      hooks.onLore?.(entry, found.size, L.entries.length);
      if (found.size === L.entries.length && !ended) { ended = true; hooks.onLoreComplete?.(L.finale); villain?.truce(L.finale.truceSeconds, L.finale.line); }
    },
    nearestUnfound(p) {
      let best = null, bd = 1e9; for (const n of notes) { if (found.has(n.entry.id)) continue; const d = Math.hypot(n.g.position.x - p.x, n.g.position.z - p.z); if (d < bd) { bd = d; best = n; } }
      return best ? best.g.position : null;
    },
    hint(p) {
      let best = null, bd = 1e9; for (const n of notes) { if (found.has(n.entry.id)) continue; const d = Math.hypot(n.g.position.x - p.x, n.g.position.z - p.z); if (d < bd) { bd = d; best = n; } }
      if (!best) return null; const dx = best.g.position.x - p.x, dz = best.g.position.z - p.z, dy = best.g.position.y - p.y;
      const dir = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'leste' : 'oeste') : (dz > 0 ? 'sul' : 'norte');
      return `Um papel brilha a uns ${Math.round(bd / 10) * 10 || 10} m a ${dir}${dy > 3 ? ', num nível mais alto' : ''}.`;
    },
    interact() { if (api.nearby) { api.collect(api.nearby.entry); return api.nearby.entry; } return null; },
    update(dt) {
      time += dt; const p = playerRef.position; api.nearby = null; let best = 3;
      for (const n of notes) {
        const seen = found.has(n.entry.id); n.g.visible = true; n.g.rotation.y += dt * (seen ? .2 : 1.6); n.g.position.y = n.base + Math.sin(time * 2 + n.base) * .08; ink.color.setHex(0xff5fae);
        const d = Math.hypot(p.x - n.g.position.x, p.z - n.g.position.z);
        if (d < best && Math.abs(p.y - n.anchor.position.y) < 2.5) { best = d; api.nearby = n; }
      }
    },
    dispose() { window.removeEventListener('keydown', onKey); scene.remove(root); for (const r of res) r.dispose(); notes.length = 0; }
  };
  const onKey = e => { if (e.code === 'KeyE' && !e.repeat && api.nearby) api.interact(); };
  window.addEventListener('keydown', onKey);
  return api;
}
