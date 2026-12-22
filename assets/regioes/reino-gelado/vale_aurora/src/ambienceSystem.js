// Detalhes vivos presos às âncoras do .glb: chamas, fumaça, brilho das janelas e do cristal.
import * as THREE from 'three';
import { softTexture, pointCloud } from './particles.js';

export function createAmbienceSystem({ scene, model, anchors, weather }) {
  const root = new THREE.Group(); root.name = 'ambiente'; scene.add(root);
  const glow = softTexture();
  const list = (prefix) => Object.keys(anchors).filter((n) => n.startsWith(prefix)).map((n) => anchors[n].position);
  const torches = list('ancora_tocha'), chimneys = list('ancora_fumaca');
  const halo = pointCloud(torches.length, { map: glow, color: 0xff9a3c, size: 2.1, opacity: .6, blending: THREE.AdditiveBlending });
  const flame = pointCloud(torches.length, { map: glow, color: 0xffe0a0, size: .55, blending: THREE.AdditiveBlending });
  torches.forEach((p, i) => { p.toArray(halo.pos, i * 3); p.toArray(flame.pos, i * 3); });
  halo.touch(); flame.touch(); root.add(halo.points, flame.points);
  const PER = 40, smoke = pointCloud(chimneys.length * PER, { map: glow, color: 0xcfd6e2, size: 1.6, opacity: .4 });
  chimneys.forEach((c, k) => { for (let i = 0; i < PER; i++) c.toArray(smoke.pos, (k * PER + i) * 3); });
  root.add(smoke.points);
  const crystalPos = anchors.ancora_cristal_torre?.position;
  const beaconMat = new THREE.SpriteMaterial({ map: glow, color: 0x66e8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const beacon = new THREE.Sprite(beaconMat); if (crystalPos) { beacon.position.copy(crystalPos); root.add(beacon); }
  const emissive = [];
  model.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) if (['vitral', 'vitral_frio', 'luz', 'cristal'].includes(m.name) && !emissive.includes(m)) emissive.push(m); });

  let t = 0;
  function update(dt) {
    t += dt;
    const w = weather.state, day = Math.max(0, Math.min(1, Math.sin((w.timeOfDay - 6) / 12 * Math.PI) * 2 + .35)), night = 1 - day;
    for (let i = 0; i < torches.length; i++) {
      const p = torches[i];
      flame.pos[i * 3] = p.x + Math.sin(t * 13 + i) * .03; flame.pos[i * 3 + 1] = p.y + Math.abs(Math.sin(t * 9 + i * 2)) * .09;
    }
    flame.touch(); halo.material.opacity = (.22 + night * .5) * (.9 + .1 * Math.sin(t * 17));
    for (let k = 0; k < chimneys.length; k++) for (let i = 0; i < PER; i++) {
      const j = (k * PER + i) * 3, c = chimneys[k], life = (t * .13 + i / PER) % 1;
      smoke.pos[j] = c.x + w.windDirection.x * w.windStrength * life * life * 1.1 + Math.sin(i * 7 + t) * life * .7;
      smoke.pos[j + 1] = c.y + life * 9;
      smoke.pos[j + 2] = c.z + w.windDirection.y * w.windStrength * life * life * 1.1 + Math.cos(i * 5 + t) * life * .7;
    }
    smoke.touch();
    for (let i = 0; i < emissive.length; i++) emissive[i].emissiveIntensity = (emissive[i].name === 'cristal' ? .45 : .3) + night * .95 + Math.sin(t * 1.5 + i) * .08;
    beacon.scale.setScalar(9 + night * 11 + Math.sin(t * 2) * 1.2); beaconMat.opacity = .25 + night * .6;
  }
  function dispose() { scene.remove(root); glow.dispose(); halo.dispose(); flame.dispose(); smoke.dispose(); beaconMat.dispose(); }
  return { update, dispose };
}
