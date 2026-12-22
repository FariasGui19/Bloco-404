// Vida do castelo: cristais orbitando, estandartes ao vento, forja, servo-ferreiro e eventos internos/externos.
import * as THREE from 'three';
import { softTexture, pointCloud } from './particles.js';

export function createCastleSystem({ scene, config, anchors, weather, factory, status, summon, cue = () => {}, onMessage }) {
  const c = config.castelo, root = new THREE.Group(); root.name = 'castelo_vivo'; scene.add(root);
  const o = new THREE.Object3D(), tex = softTexture(), disposables = [tex];
  const keep = (x) => { disposables.push(x); return x; };
  // cristais orbitando a torre
  const orbGeo = keep(new THREE.ConeGeometry(.5, 2.2, 5)), orbMat = keep(new THREE.MeshStandardMaterial({ color: 0x9ff4ff, emissive: 0x2aa8d0 }));
  const orbit = new THREE.InstancedMesh(orbGeo, orbMat, c.cristaisOrbitais); orbit.frustumCulled = false; root.add(orbit); disposables.push(orbit);
  const top = anchors.ancora_cristal_torre?.position ?? new THREE.Vector3(0, 64, -2);
  // estandartes
  const wind = { uT: { value: 0 }, uW: { value: 1 } };
  const flagGeo = keep(new THREE.PlaneGeometry(3.2, 1.5, 12, 3)); flagGeo.translate(1.6, 0, 0);
  const flagMat = keep(new THREE.MeshLambertMaterial({ color: 0x5a2a8c, side: THREE.DoubleSide }));
  flagMat.onBeforeCompile = (s) => { Object.assign(s.uniforms, wind); s.vertexShader = 'uniform float uT,uW;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=vec3(position); transformed.z+=sin(position.x*2.6-uT*(3.0+uW*4.0))*position.x*.13*(.4+uW); transformed.y-=position.x*position.x*.05*(1.0-uW);'); };
  const flags = [[-27.5, 30, -25], [27.5, 30, -25], [-6.4, 22, 29.4], [6.4, 22, 29.4]].map(([x, y, z]) => { const f = new THREE.Mesh(flagGeo, flagMat); f.position.set(x, y, z); root.add(f); return f; });
  // forja: faíscas e um diabrete ferreiro
  const forge = anchors.ancora_forja?.position ?? new THREE.Vector3(-6, 1, -19);
  const sparks = pointCloud(60, { map: tex, color: 0xffc060, size: .14, blending: THREE.AdditiveBlending }); root.add(sparks.points); disposables.push(sparks);
  const smith = factory.animal('diabrete', 0x8a6ad0); smith.g.position.set(forge.x, 0, forge.z + 1); smith.g.rotation.y = Math.PI; root.add(smith.g);
  // estilhaços que caem (teto, lustres, estalactites)
  const warnGeo = keep(new THREE.CircleGeometry(.7, 18)); warnGeo.rotateX(-Math.PI / 2);
  const warnMat = keep(new THREE.MeshBasicMaterial({ color: 0xff5a6a, transparent: true, opacity: .45, depthWrite: false }));
  const iceGeo = keep(new THREE.ConeGeometry(.28, 1.5, 6)); iceGeo.rotateX(Math.PI);
  const falls = Array.from({ length: 10 }, () => { const w = new THREE.Mesh(warnGeo, warnMat), s = new THREE.Mesh(iceGeo, orbMat); w.visible = s.visible = false; root.add(w, s); return { w, s, t: 0, y: 0 }; });
  // aparição do Regente
  const ghost = factory.regent(); ghost.g.visible = false; root.add(ghost.g);
  let time = 0, next = 25, apparition = 0, alarm = 0, shake = 0;
  const area = (p) => p.y < -5 ? 'subsolo' : Math.abs(p.x) < 14 && Math.abs(p.z) < 10 && p.y < 7 ? 'salao' : Math.abs(p.x) < 27 && p.z > -24 && p.z < 28 ? 'patio' : 'fora';
  const EVENTS = {
    desabamento: { onde: ['salao', 'subsolo'], run(p) { const floor = p.position.y - config.jogador.altura; falls.forEach((f, i) => { f.t = 2 + i * .22; f.y = floor; f.w.position.set(p.position.x + Math.cos(i * 2.4) * (i * .45), floor + .07, p.position.z + Math.sin(i * 2.4) * (i * .45)); }); shake = 2; return 'O teto estala! Saia das marcas vermelhas.'; } },
    aparicao: { onde: ['salao', 'subsolo', 'patio'], run(p) { apparition = 7; const yaw = p.rotation.y; ghost.g.position.set(p.position.x - Math.sin(yaw) * 4, p.position.y - config.jogador.altura, p.position.z - Math.cos(yaw) * 4); const l = c.provocacoes; return `Uma imagem do ${config.vilao.nome} surge: "${l[Math.floor(Math.random() * l.length)]}"`; } },
    alarme: { onde: ['patio'], run(p) { alarm = 20; summon(p); return 'Uma trompa soa nas muralhas. Alarme!'; } },
    sopro: { onde: ['salao', 'patio', 'subsolo'], run() { status.state.calor = Math.max(0, status.state.calor - 15); shake = 1; return 'Um sopro gélido atravessa os corredores.'; } },
    rendicao: { onde: ['patio', 'fora'], run() { return 'A guarda troca de turno nas muralhas. Uma brecha se abre.'; } },
  };
  function trigger(name, player) { const e = EVENTS[name]; if (e && player) { onMessage(e.run(player)); cue(name); } }
  function update(dt, player, calm = false) {
    time += dt; const w = weather.state, p = player.position, here = area(player.position);
    if (c.eventos && !calm && here !== 'fora' && (next -= dt) <= 0) {
      const [a, b] = c.intervaloSegundos; next = a + Math.random() * (b - a);
      const names = c.eventosAtivos.filter((n) => EVENTS[n]?.onde.includes(here));
      if (names.length) trigger(names[Math.floor(Math.random() * names.length)], player);
    }
    const above = p.y > -5;
    orbit.visible = above; for (let i = 0; i < flags.length; i++) flags[i].visible = above;
    if (above) {
      for (let i = 0; i < c.cristaisOrbitais; i++) { const a = i / c.cristaisOrbitais * Math.PI * 2 + time * (alarm > 0 ? 1.4 : .22), r = 9 + (i % 2) * 3; o.position.set(top.x + Math.cos(a) * r, top.y - 7 + Math.sin(time + i) * 1.2 + (i % 2) * 4, top.z + Math.sin(a) * r); o.rotation.set(Math.sin(time * .5 + i) * .3, a, 0); o.scale.setScalar(.8 + (i % 3) * .25); o.updateMatrix(); orbit.setMatrixAt(i, o.matrix); }
      orbit.instanceMatrix.needsUpdate = true;
      orbMat.emissive.setHex(alarm > 0 && Math.sin(time * 9) > 0 ? 0xd0204a : 0x2aa8d0);
    }
    alarm = Math.max(0, alarm - dt); shake = Math.max(0, shake - dt);
    wind.uT.value = time; wind.uW.value = Math.min(1, w.windStrength / 14);
    const yaw = -Math.atan2(w.windDirection.y, w.windDirection.x); for (let i = 0; i < flags.length; i++) flags[i].rotation.y = yaw;
    const nearForge = above && (p.x - forge.x) ** 2 + (p.z - forge.z) ** 2 < 900;
    sparks.points.visible = smith.g.visible = nearForge;
    if (nearForge) {
      const beat = (time * 1.3) % 1;
      for (let j = 0; j < smith.wings.length; j++) smith.wings[j].rotation.x = j ? -2.2 + Math.min(1, beat * 1.6) * 1.9 : -.4;
      smith.head.rotation.x = .25;
      for (let i = 0; i < 60; i++) { const a = i * 2.4, k = (beat + (i % 7) * .02) % 1; sparks.pos[i * 3] = forge.x + Math.cos(a) * k * (.4 + (i % 5) * .25); sparks.pos[i * 3 + 1] = .95 + k * (1.2 + (i % 3) * .4) - k * k * 1.8; sparks.pos[i * 3 + 2] = forge.z + Math.sin(a) * k * (.4 + (i % 4) * .2); }
      sparks.material.opacity = beat > .6 ? 0 : 1 - beat; sparks.touch();
    }
    for (let i = 0; i < falls.length; i++) { const f = falls[i]; if (f.t <= 0) { f.w.visible = f.s.visible = false; continue; } const before = f.t; f.t -= dt; f.w.visible = f.t > .5; f.s.visible = f.t < .9; f.s.position.set(f.w.position.x, f.y + .5 + Math.max(0, f.t - .4) * 10, f.w.position.z); if (before > .4 && f.t <= .4 && Math.hypot(p.x - f.w.position.x, p.z - f.w.position.z) < .8 && Math.abs(p.y - config.jogador.altura - f.y) < 2) status.damage(c.danoDesabamento, 'estilhaço do teto'); }
    apparition = Math.max(0, apparition - dt); ghost.g.visible = apparition > 0;
    if (apparition > 0) { const s = Math.max(.01, Math.min(1, (7 - apparition) * 1.5, apparition)); ghost.g.scale.set(s * (1 + Math.sin(time * 31) * .02), s, s); ghost.g.rotation.y = Math.atan2(p.x - ghost.g.position.x, p.z - ghost.g.position.z); ghost.rig.position.y = .4 + Math.sin(time * 2) * .12; ghost.arms[1].rotation.x = -1.4 + Math.sin(time * 4) * .3; }
  }
  return { update, trigger, names: Object.keys(EVENTS), getShake: () => shake, dispose() { scene.remove(root); disposables.forEach((d) => d.dispose()); } };
}
