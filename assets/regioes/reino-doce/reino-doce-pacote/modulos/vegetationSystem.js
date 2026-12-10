import * as THREE from 'three';

/**
 * Árvores doces variadas (pirulito, algodão doce, gotas de goma, pinheiro de menta, alcaçuz, canela) com balanço ao vento.
 * Zonas: ancora_vegetacao_* (userData {radius,count,types}); evita círculos de colisão, água e a trilha (ancora_trilha_*).
 * Devolve `circles` (troncos) para somar à colisão dos outros sistemas.
 */
export function createVegetationSystem({ scene, config, anchors, weather, circles = new Float32Array(0) }) {
  const V = config.vegetation, all = anchors.all || [], group = new THREE.Group(); group.name = 'mod_vegetacao'; scene.add(group);
  const geos = { s: new THREE.SphereGeometry(1, 8, 6), c: new THREE.CylinderGeometry(1, 1, 1, 6), k: new THREE.ConeGeometry(1, 1, 8), t: new THREE.TorusGeometry(1, .22, 6, 14) };
  const mats = new Map(), mat = c => { let m = mats.get(c); if (!m) { m = new THREE.MeshLambertMaterial({ color: c }); mats.set(c, m); } return m; };
  const part = (g, c, sx, sy, sz, x, y, z, p) => { const m = new THREE.Mesh(geos[g], mat(c)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); p.add(m); return m; };
  const PINK = [0xff9fd0, 0x9fd8ff, 0xffc2e2, 0xc9a8ff, 0xffe08a, 0x9be07a], pick = a => a[(Math.random() * a.length) | 0];
  const TYPES = {
    lollipop: o => { const c = pick(PINK); part('c', 0xfff0e6, .18, 5, .18, 0, 2.5, 0, o); part('s', c, 2.4, 2.4, 2.4, 0, 6.2, 0, o); part('t', 0xffffff, 2.4, 2.4, 2.4, 0, 6.2, 0, o); },
    cotton: o => { part('c', 0xf5e6f0, .16, 3.4, .16, 0, 1.7, 0, o); for (let i = 0; i < 4; i++) part('s', pick(PINK), 1.6 + Math.random(), 1.5 + Math.random() * .6, 1.6 + Math.random(), (Math.random() - .5) * 2.2, 4.2 + i * .5, (Math.random() - .5) * 2.2, o); },
    gumdrop: o => { part('c', 0x8a5a3a, .3, 3, .3, 0, 1.5, 0, o); [[2.5, 3.2, 0], [1.9, 5.2, 1], [1.3, 6.8, 2]].forEach(q => part('s', pick(PINK), q[0], q[0] * .85, q[0], 0, q[1], 0, o)); },
    peppermint: o => { part('c', 0x6a4a3a, .3, 1.5, .3, 0, .75, 0, o); for (let i = 0; i < 4; i++) part('k', i % 2 ? 0xffffff : 0xe0443c, 3 - i * .6, 2.2, 3 - i * .6, 0, 2.2 + i * 1.5, 0, o); },
    licorice: o => { part('c', 0x2a1a2a, .35, 7, .35, 0, 3.5, 0, o).rotation.z = .08; for (let i = 0; i < 5; i++) part('s', i % 2 ? 0xe0443c : 0x2a1a2a, 1, 1, 1, Math.cos(i * 1.3) * 1.6, 6 + i * .5, Math.sin(i * 1.3) * 1.6, o); },
    cinnamon: o => { part('c', 0xb9774a, .45, 8, .45, 0, 4, 0, o); [[3.4, 5], [2.6, 6.6], [1.8, 8]].forEach(q => { const m = part('t', 0xc9785a, q[0], q[0], .8, 0, q[1], 0, o); m.rotation.x = Math.PI / 2; }); }
  };
  // evitar: colisões, água, trilha, limite
  const trail = all.filter(e => e.name.startsWith('ancora_trilha')), water = anchors.water, R = V.maxRadius;
  function free(x, z) {
    if (x * x + z * z > R * R) return false;
    for (let j = 0; j < circles.length; j += 3) { const dx = x - circles[j], dz = z - circles[j + 1], r = circles[j + 2] + 2.5; if (dx * dx + dz * dz < r * r) return false; }
    for (let j = 0; j < water.length; j++) { const dx = x - water[j].x, dz = z - water[j].z, r = water[j].radius + 3; if (dx * dx + dz * dz < r * r) return false; }
    for (let j = 0; j < trail.length; j++) { const dx = x - trail[j].x, dz = z - trail[j].z; if (dx * dx + dz * dz < V.trailClear * V.trailClear) return false; }
    return true;
  }
  const out = [], trees = [];
  all.filter(e => e.name.startsWith('ancora_vegetacao')).forEach(z => {
    const types = ((z.u && z.u.types) || V.types.join(',')).split(','), n = Math.round(((z.u && z.u.count) || 10) * V.density), rad = (z.u && z.u.radius) || 30;
    for (let k = 0; k < n; k++) for (let tries = 0; tries < 6; tries++) {
      const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * rad, x = z.x + Math.cos(a) * d, zz = z.z + Math.sin(a) * d; if (!free(x, zz)) continue;
      const g = new THREE.Group(), sc = .8 + Math.random() * .7, t = types[(Math.random() * types.length) | 0]; (TYPES[t] || TYPES.cotton)(g);
      g.position.set(x, 0, zz); g.rotation.y = Math.random() * 6.283; g.scale.setScalar(sc); g.name = 'arvore_' + t; group.add(g); trees.push(g);
      weather.registerSway(g, { amp: V.sway.amp * (.6 + Math.random() * .8), axis: 'z', freq: V.sway.freq * (.8 + Math.random() * .4) });
      out.push(x, zz, .9 * sc); break;
    }
  });
  function dispose() { scene.remove(group); for (const k in geos) geos[k].dispose(); mats.forEach(m => m.dispose()); trees.length = 0; }
  return { group, trees, circles: new Float32Array(out), dispose };
}
