// O clima e os eventos deixam marcas: pegadas, montes de neve, poças, escombros e cristais caídos.
import * as THREE from 'three';

export function createEnvironmentSystem({ scene, config, weather, walkHeight, addCollider }) {
  const root = new THREE.Group(); root.name = 'ambiente_reativo'; scene.add(root);
  const dummy = new THREE.Object3D(), geos = [], mats = [];
  function pool(geo, params, n) {
    const mat = new THREE.MeshStandardMaterial(params), mesh = new THREE.InstancedMesh(geo, mat, n);
    geos.push(geo); mats.push(mat); mesh.frustumCulled = false;
    dummy.scale.setScalar(0); dummy.updateMatrix(); for (let i = 0; i < n; i++) mesh.setMatrixAt(i, dummy.matrix);
    root.add(mesh); return mesh;
  }
  const put = (mesh, i, x, y, z, sx, sy, sz, ry = 0) => { dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); mesh.instanceMatrix.needsUpdate = true; };
  const flat = () => { const g = new THREE.CircleGeometry(1, 10); g.rotateX(-Math.PI / 2); return g; };
  const prints = pool(flat(), { color: 0x8296b4, transparent: true, opacity: .55, depthWrite: false }, 140);
  const pdata = Array.from({ length: 140 }, () => ({ x: 0, y: 0, z: 0, a: 0, life: 0 }));
  const spots = (n, r0, r1) => Array.from({ length: n }, (_, i) => { const a = i * 2.399, r = r0 + (r1 - r0) * ((i * .618) % 1); return { x: Math.cos(a) * r, z: 45 + Math.sin(a) * r * .8, k: .6 + (i % 5) * .2 }; }).filter((p) => !(Math.abs(p.x) < 31 && p.z < 33));
  const drifts = spots(110, 8, 55), puddles = spots(60, 6, 48);
  const driftMesh = pool(new THREE.SphereGeometry(1, 9, 6), { color: 0xeef5ff, roughness: .95 }, drifts.length);
  const puddleMesh = pool(flat(), { color: 0x3f7898, roughness: .05, metalness: .4, transparent: true, opacity: .7, depthWrite: false }, puddles.length);
  const rubble = pool(new THREE.SphereGeometry(1, 7, 5), { color: 0xdfeaf8, roughness: .9 }, 12);
  const shards = pool(new THREE.ConeGeometry(.35, 1.6, 5), { color: 0x9ff4ff, emissive: 0x22a0c0 }, 10);
  const block = addCollider(); let snow = .2, wet = 0, step = 0, side = 1, tick = 0, rubbleT = 0, shardT = 0, lx = 0, lz = 0;

  /** Avalanche: bloqueia parte da estrada sul até derreter ou o tempo passar. */
  function avalanche() {
    rubbleT = 90;
    for (let i = 0; i < 12; i++) { const x = -6.5 + (i % 6) * 1.5, z = 56 + (i > 5 ? 1.2 : 0), s = .8 + (i % 3) * .35; put(rubble, i, x, walkHeight(x, z) + s * .3, z, s, s * .8, s, i); }
    block.set(-7.2, -2, 55.2, 1.6, 6, 58);
  }
  function crystalFall(px, pz) {
    shardT = 120;
    for (let i = 0; i < 10; i++) { const a = i * 2.4, r = 4 + i, x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r; put(shards, i, x, walkHeight(x, z) + .6, z, 1, 1, 1, a); }
  }
  function update(dt, player) {
    const w = weather.state, p = player.position, feet = p.y - config.jogador.altura;
    snow = Math.max(0, Math.min(1, snow + dt * (w.temperature > 0 ? -.03 : w.rainIntensity * .012)));
    wet = Math.max(0, Math.min(1, wet + dt * (w.temperature > 0 ? .04 : -.02)));
    step += Math.hypot(p.x - lx, p.z - lz); lx = p.x; lz = p.z;
    if (step > .75) { step = 0; if (feet > -3 && feet < 4 && !w.sheltered) { const q = pdata.find((e) => e.life <= 0); if (q) { side = -side; q.x = p.x + side * .16; q.z = p.z; q.y = walkHeight(p.x, p.z, feet) + .04; q.life = 40; } } }
    if ((tick += dt) < .25) return;
    for (let i = 0; i < pdata.length; i++) { const q = pdata[i]; if (q.life <= 0) continue; q.life -= tick * (1 + w.rainIntensity * 6); const s = q.life > 0 ? Math.min(1, q.life / 10) : 0; put(prints, i, q.x, q.y, q.z, .13 * s, 1, .2 * s); }
    for (let i = 0; i < drifts.length; i++) { const d = drifts[i]; put(driftMesh, i, d.x, walkHeight(d.x, d.z) - .1, d.z, 1.7 * d.k * snow, .6 * d.k * snow, 1.2 * d.k * snow, i); }
    for (let i = 0; i < puddles.length; i++) { const d = puddles[i]; put(puddleMesh, i, d.x, walkHeight(d.x, d.z) + .05, d.z, 1.6 * d.k * wet, 1, 1.1 * d.k * wet, i); }
    if (rubbleT > 0 && (rubbleT -= tick * (w.temperature > 0 ? 3 : 1)) <= 0) { for (let i = 0; i < 12; i++) put(rubble, i, 0, 0, 0, 0, 0, 0); block.clear(); }
    if (shardT > 0 && (shardT -= tick) <= 0) for (let i = 0; i < 10; i++) put(shards, i, 0, 0, 0, 0, 0, 0);
    tick = 0;
  }
  function dispose() { block.clear(); scene.remove(root); root.children.forEach((m) => m.dispose?.()); geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); }
  return { update, dispose, avalanche, crystalFall, get snow() { return snow; } };
}
