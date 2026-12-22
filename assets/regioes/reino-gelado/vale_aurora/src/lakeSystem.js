// Lago vivo: cardumes sob a superfície, placas flutuantes e gelo que racha durante o degelo.
import * as THREE from 'three';
export function createLakeSystem({ scene, config, weather, status, onMessage }) {
  const root = new THREE.Group(); root.name = 'lago'; scene.add(root);
  const [cx, cz] = config.agua.centro, o = new THREE.Object3D(), c = config.lago;
  const fishGeo = new THREE.SphereGeometry(.5, 8, 6); fishGeo.scale(.35, .2, 1);
  const fishMat = new THREE.MeshBasicMaterial({ color: 0x0d2f47, transparent: true, opacity: .65, depthWrite: false });
  const floeGeo = new THREE.CylinderGeometry(1, 1.1, .18, 7), floeMat = new THREE.MeshStandardMaterial({ color: 0xe4f6ff, roughness: .4 });
  const crackGeo = new THREE.BoxGeometry(.05, .02, 1), crackMat = new THREE.MeshBasicMaterial({ color: 0x1d4f6e });
  const fish = new THREE.InstancedMesh(fishGeo, fishMat, c.peixes), floes = new THREE.InstancedMesh(floeGeo, floeMat, c.placas), cracks = new THREE.InstancedMesh(crackGeo, crackMat, 14);
  for (const m of [fish, floes, cracks]) { m.frustumCulled = false; root.add(m); }
  cracks.visible = false;
  let t = 0, thin = 0;
  const put = (mesh, i, x, y, z, sx, sy, sz, ry) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); };
  function update(dt, player) {
    t += dt; const w = weather.state, y = w.waterLevel, frozen = weather.isIceWalkable(), p = player.position;
    for (let i = 0; i < c.peixes; i++) { const r = 4 + (i * 7.3) % 17, a = t * (.18 + (i % 5) * .04) * (i % 2 ? 1 : -1) + i, s = .5 + (i % 4) * .22; put(fish, i, cx + Math.cos(a) * r, y + .03, cz + Math.sin(a) * r, s, s * .2, s, -a + (i % 2 ? 0 : Math.PI) + Math.sin(t * 6 + i) * .15); }
    for (let i = 0; i < c.placas; i++) { const r = 5 + (i * 5.7) % 16, a = i * 2.4 + (frozen ? 0 : t * .02), s = frozen ? 0 : .7 + (i % 3) * .4; put(floes, i, cx + Math.cos(a) * r, y + .06 + Math.sin(t * 1.4 + i) * .05, cz + Math.sin(a) * r, s, 1, s, a); }
    // gelo fino: ficar parado nele durante o aquecimento racha e derruba
    const onIce = frozen && Math.hypot(p.x - cx, p.z - cz) < 23 && p.y < y + 2.4;
    thin = onIce && w.temperature > -2 ? thin + dt : Math.max(0, thin - dt * 2);
    cracks.visible = thin > .6;
    if (cracks.visible) for (let i = 0; i < 14; i++) { const a = i * 2.4, l = Math.min(2.2, thin * .6) * (.5 + (i % 3) * .3); put(cracks, i, p.x + Math.cos(a) * l * .5, y + .04, p.z + Math.sin(a) * l * .5, 1, 1, l, Math.PI / 2 - a); }
    if (thin > c.tempoParaRomper) { thin = 0; status.state.calor = Math.max(0, status.state.calor - 45); status.state.wetness = 1; weather.state.wetness = 1; status.damage(8, 'gelo rompido'); onMessage('O gelo cede! Você se arrasta para fora, encharcado.'); }
    fish.instanceMatrix.needsUpdate = floes.instanceMatrix.needsUpdate = cracks.instanceMatrix.needsUpdate = true;
  }
  return { update, dispose() { scene.remove(root); for (const m of [fish, floes, cracks]) m.dispose(); for (const x of [fishGeo, fishMat, floeGeo, floeMat, crackGeo, crackMat]) x.dispose(); } };
}
