// Fantasmas que surgem conforme hora e clima; cada grupo conta um pedaço da história.
import * as THREE from 'three';

export function createGhostSystem({ scene, config, anchors, weather, factory, journey, status, cue, onMessage }) {
  const root = new THREE.Group(); root.name = 'fantasmas'; scene.add(root);
  const mats = [];
  const groups = config.fantasmas.map((g) => {
    const a = anchors[g.ancora]; if (!a) return null;
    const mat = new THREE.MeshBasicMaterial({ color: g.nome === 'Neva' ? 0xffc8ee : 0x9ffff0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); mats.push(mat);
    const list = Array.from({ length: g.qtd }, (_, i) => { const m = factory.person({ cor: 0xffffff }); m.g.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = false; } }); if (g.nome === 'Neva') m.g.scale.setScalar(.75); root.add(m.g); return { m, i }; });
    return { ...g, a: a.position, mat, list, fade: 0, line: 0 };
  }).filter(Boolean);
  let time = 0, near = false;
  function active(when) {
    const w = weather.state, night = w.timeOfDay > 20 || w.timeOfDay < 5;
    if (when === 'noite') return night;
    if (when === 'tempestade') return w.rainIntensity > .75;
    if (when === 'aurora') return night && w.aurora > .35;
    return w.weatherState === 'degelo' || w.weatherState === 'nublado' || w.weatherState === 'bruma';
  }
  function update(dt, player) {
    time += dt; near = false;
    for (const g of groups) {
      const was = g.fade;
      g.fade = Math.max(0, Math.min(1, g.fade + (active(g.quando) ? dt : -dt) / 4));
      const d = Math.hypot(player.position.x - g.a.x, player.position.z - g.a.z), show = g.fade > 0 && d < 90 && player.position.y > -5;
      if (show && d < 22) { near = true; if (!g.greeted) { g.greeted = true; cue('fantasma'); onMessage(`Presenças surgem: ${g.nome}.`); } }
      if (was > 0 && g.fade === 0) g.greeted = false;
      g.mat.opacity = g.fade * (.36 + Math.sin(time * 3) * .07);
      for (const q of g.list) {
        const o = q.m.g; o.visible = show; if (!show) continue;
        const walking = g.quando === 'tempestade', ang = q.i / g.qtd * Math.PI * 2 + time * (walking ? .16 : .035), r = g.raio * (walking ? 1 - ((time * .035 + q.i / g.qtd) % 1) * .7 : .65 + (q.i % 3) * .17);
        o.position.set(g.a.x + Math.cos(ang) * r, g.a.y + .25 + Math.sin(time * 1.4 + q.i) * .18, g.a.z + Math.sin(ang) * r);
        o.rotation.y = d < 7 ? Math.atan2(player.position.x - o.position.x, player.position.z - o.position.z) : walking ? Math.atan2(g.a.x - o.position.x, g.a.z - o.position.z) : -ang;
        const reach = d < 7 ? -.5 : walking ? -1.1 : 0;
        q.m.arms[0].rotation.x = reach + Math.sin(time + q.i) * .15; q.m.arms[1].rotation.x = reach - Math.sin(time * 1.3 + q.i) * .15;
        q.m.head.rotation.x = d < 7 ? 0 : .35;
      }
    }
  }
  function nearest(player) {
    for (const g of groups) {
      if (g.fade < .6) continue;
      for (const q of g.list) if (q.m.g.visible && Math.hypot(q.m.g.position.x - player.position.x, q.m.g.position.z - player.position.z) < 2.4 && Math.abs(q.m.g.position.y - player.position.y + config.jogador.altura) < 3)
        return { label: `Ouvir o fantasma (${g.nome})`, run: () => { const t = g.falas[g.line++ % g.falas.length]; journey.reveal(`${g.nome}: "${t}"`); status.warm(20); cue('fantasma'); onMessage(`${g.nome}: "${t}"`); } };
    }
    return null;
  }
  return { update, nearest, groups, get near() { return near; }, dispose() { scene.remove(root); mats.forEach((m) => m.dispose()); } };
}
