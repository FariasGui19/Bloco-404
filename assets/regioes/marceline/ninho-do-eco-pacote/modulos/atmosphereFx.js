// Iluminação de terror: escurecimento na caverna, fachos coloridos, névoa rasteira e poeira.
import * as THREE from 'three';

export function createAtmosphere({ scene, config, anchors, playerRef, weather, life }) {
  const G = config.graphics, root = new THREE.Group(); root.name = 'sistema_atmosfera'; scene.add(root);
  const res = [], keep = o => (res.push(o), o);
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false };
  const shaftGeo = keep(new THREE.CylinderGeometry(.18, 1, 1, 18, 1, true));
  const shafts = G.shafts ? Object.entries(anchors).filter(([n]) => n.startsWith('ancora_facho_')).map(([, a]) => {
    const m = keep(new THREE.MeshBasicMaterial({ color: a.userData.color, opacity: .06, ...add })), s = new THREE.Mesh(shaftGeo, m);
    const h = a.userData.top || a.position.y; s.scale.set(a.userData.radius, h, a.userData.radius); s.position.set(a.position.x, h / 2, a.position.z); root.add(s); return { s, m, color: a.userData.color };
  }) : [];
  const discGeo = keep(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2)), mistMat = keep(new THREE.MeshBasicMaterial({ color: 0x6d5bd0, opacity: .022, ...add }));
  const mists = [];
  if (G.mist) for (const [n, a] of Object.entries(anchors)) {
    if (!/ancora_(agua|zona)_/.test(n) || a.userData.zone === 'casa') continue;
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(discGeo, mistMat); m.scale.setScalar(4 + Math.random() * 9); m.position.set(a.position.x + (Math.random() - .5) * 22, .2 + i * .13, a.position.z + (Math.random() - .5) * 22); root.add(m); mists.push({ m, x: m.position.x, ph: Math.random() * 6 }); }
  }
  const N = G.dust, pos = new Float32Array(N * 3), seed = Array.from({ length: N }, () => [Math.random() * 30 - 15, Math.random() * 9, Math.random() * 30 - 15]);
  const dustGeo = keep(new THREE.BufferGeometry()); dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dustMat = keep(new THREE.PointsMaterial({ color: 0xc9b8ff, size: .09, transparent: true, opacity: .6, depthWrite: false }));
  const dust = new THREE.Points(dustGeo, dustMat); dust.frustumCulled = false; root.add(dust);
  // goteiras do teto (alimentadas pela chuva de fora) e enxurrada pela boca da caverna
  const leakGeo = keep(new THREE.CylinderGeometry(.05, .05, 1, 5)), ringG = keep(new THREE.RingGeometry(.7, 1, 18).rotateX(-Math.PI / 2));
  const leaks = Object.values(anchors).filter(a => a.userData.type === 'zona' && a.userData.zone !== 'casa').map(a => {
    const m = keep(new THREE.MeshBasicMaterial({ color: 0x9fd8ff, opacity: 0, ...add })), s = new THREE.Mesh(leakGeo, m), top = a.userData.top || 18;
    s.scale.set(1, top, 1); s.position.set(a.position.x + 1.5, top / 2, a.position.z + 1.5); s.visible = false; root.add(s);
    const rm = keep(new THREE.MeshBasicMaterial({ color: 0xc8ecff, opacity: 0, ...add })), r = new THREE.Mesh(ringG, rm); r.position.set(a.position.x + 1.5, .08, a.position.z + 1.5); r.visible = false; root.add(r);
    return { a, s, m, r, rm, ph: Math.random() * 6 };
  });
  const foamGeo = keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), foamMat = keep(new THREE.MeshBasicMaterial({ color: 0xd8f0ff, opacity: 0, ...add }));
  const foam = Array.from({ length: 26 }, (_, i) => { const m = new THREE.Mesh(foamGeo, foamMat); m.scale.set(.5 + Math.random() * 1.2, 1, 1.5 + Math.random() * 3); m.visible = false; root.add(m); return { m, x: (Math.random() - .5) * 14, z: 70 + Math.random() * 56, v: 4 + Math.random() * 3 }; });
  let time = 0;
  const api = {
    root, cave: 0,
    update(dt) {
      time += dt; const p = playerRef.position;
      dust.visible = api.cave > .3;
      for (let i = 0; i < N; i++) { const s = seed[i]; pos.set([p.x + s[0] + Math.sin(time * .3 + i) * .8, p.y + (s[1] + time * .12) % 9, p.z + s[2] + Math.cos(time * .2 + i) * .8], i * 3); }
      dustGeo.attributes.position.needsUpdate = true;
      const wet = Math.max(0, weather.rain - .25) / .75, pp = p;
      for (const l of leaks) {
        const near = Math.hypot(pp.x - l.a.position.x, pp.z - l.a.position.z) < 70 && wet > 0.02;
        l.s.visible = l.r.visible = near; if (!near) continue;
        const pulse = .5 + .5 * Math.sin(time * 9 + l.ph);
        l.m.opacity = (.25 + .35 * pulse) * Math.min(1, wet * 1.5); l.s.scale.x = l.s.scale.z = 1 + wet * 2.5; l.s.position.y = l.a.userData.top / 2;
        const k = (time * 1.7 + l.ph) % 1, rad = .3 + k * (.8 + weather.floodLevel * 3); l.r.scale.set(rad, 1, rad); l.r.position.y = weather.floodLevel + .08; l.rm.opacity = (1 - k) * .55 * Math.min(1, wet * 2);
      }
      const rush = wet > .15 && Math.hypot(pp.x, pp.z - 100) < 120;
      for (const f of foam) { f.m.visible = rush; if (!rush) continue; f.z -= f.v * dt * (.6 + wet); if (f.z < 66) { f.z = 124; f.x = (Math.random() - .5) * 14; } f.m.position.set(f.x, Math.max(.05, weather.floodLevel) + .06, f.z); }
      foamMat.opacity = .18 + wet * .3;
      shafts.forEach((f, i) => { f.m.opacity = life.blackout > 0 ? .004 : .035 + api.cave * .035 + Math.sin(time * 1.4 + i) * .012; f.m.color.setHex(f.color); if (life.disco) f.m.color.setHSL((time * .5 + i * .2) % 1, .9, .6); f.s.rotation.z = life.disco ? Math.sin(time * 3 + i) * .35 : 0; });
      for (const q of mists) q.m.position.x = q.x + Math.sin(time * .18 + q.ph) * 3;
      mistMat.opacity = .015 + weather.night * .016 + weather.rain * api.cave * .02;
      dustMat.opacity = .6 * (1 - weather.rain * .6);
    },
    dispose() { scene.remove(root); for (const r of res) r.dispose(); }
  };
  return api;
}
