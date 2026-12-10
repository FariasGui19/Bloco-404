// Eventos aleatórios com efeito visível. Tudo é pré-alocado e apenas ligado/desligado.
import * as THREE from 'three';
import { softTexture, pointCloud } from './particles.js';

export function createEventsSystem({ scene, config, anchors, weather, groundY, factory, agents, anchor, onMessage, pack, world, cue }) {
  const root = new THREE.Group(); root.name = 'eventos'; scene.add(root);
  const glow = softTexture(), T = { meteor: 0, shake: 0, lantern: 0, avalanche: 0, birds: 0, visit: 0, fish: 0, dust: 0, spirits: 0 };
  let time = 0, traded = false;

  const meteorGeo = new THREE.CylinderGeometry(0, .45, 18, 6); meteorGeo.rotateZ(-Math.PI / 2 + .25);
  const meteorMat = new THREE.MeshBasicMaterial({ color: 0xfff6cc, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const meteors = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(meteorGeo, meteorMat); m.visible = false; root.add(m); return m; });

  const lanterns = pointCloud(90, { map: glow, color: 0xffa64d, size: 1.3, blending: THREE.AdditiveBlending });
  const snowBurst = pointCloud(500, { map: glow, color: 0xffffff, size: 5, opacity: .75 });
  const dust = pointCloud(350, { map: glow, color: 0xbff4ff, size: .16, blending: THREE.AdditiveBlending });
  const fish = pointCloud(40, { map: glow, color: 0xcfefff, size: .35 });
  const spirits = pointCloud(60, { map: glow, color: 0x8dffd9, size: 1.1, blending: THREE.AdditiveBlending });
  for (const c of [lanterns, snowBurst, dust, fish, spirits]) { c.points.visible = false; root.add(c.points); }

  const birds = Array.from({ length: 11 }, () => { const b = factory.animal('coruja', 0x39445c); b.g.visible = false; b.g.scale.setScalar(.9); root.add(b.g); return b; });

  // mercador itinerante com trenó puxado por rena
  const caravan = new THREE.Group(); caravan.visible = false; root.add(caravan);
  const merchant = factory.person({ cor: 0x6b3f8f, cabelo: 0xcfcfcf, barba: true, item: 'lanca' }); merchant.g.position.set(1.4, 0, -.6); caravan.add(merchant.g);
  const puller = factory.animal('rena', 0x6e4f3e); puller.g.position.set(0, 0, 1); caravan.add(puller.g);
  const cargo = factory.animal('foca', 0x8a3844); cargo.g.scale.set(2, 1.7, 1.2); cargo.g.position.set(0, .15, -1.8); caravan.add(cargo.g);

  const EVENTS = {
    nevasca: () => { weather.setWeather('nevasca', 1.5); return 'Uma nevasca está chegando. Procure abrigo.'; },
    aurora: () => { weather.setWeather('limpo', 3); if (weather.state.timeOfDay > 6 && weather.state.timeOfDay < 19) weather.setTime(21.5); weather.boostAurora(90); return 'A noite cai e a aurora toma o céu.'; },
    estrela: () => { T.meteor = 7; for (let i = 0; i < meteors.length; i++) meteors[i].position.set(-160 - i * 55 + Math.random() * 30, 100 + Math.random() * 60 + i * 9, -170 + Math.random() * 90); return 'Chuva de estrelas cadentes!'; },
    avalanche: () => { world('avalanche'); T.shake = 4; T.avalanche = 9; const p = snowBurst.pos; for (let i = 0; i < p.length; i += 3) { p[i] = -60 + Math.random() * 45; p[i + 1] = 25 + Math.random() * 25; p[i + 2] = -152 + Math.random() * 8; } return 'Um estrondo ao norte: avalanche nos picos!'; },
    migracao: () => { for (const a of agents) if (a.kind === 'rena') { a.home = anchor(Math.random() < .5 ? 'ancora_fauna_coruja' : 'ancora_fauna_raposa'); a.timer = 0; } return 'A manada de renas está mudando de pasto.'; },
    degelo: () => { weather.setWeather('degelo', 4); return 'Um vento morno começa o degelo. Cuidado no lago.'; },
    lanternas: () => { T.lantern = 45; const p = lanterns.pos; for (let i = 0; i < p.length; i += 3) { p[i] = (Math.random() - .5) * 46; p[i + 1] = -Math.random() * 14 + 1; p[i + 2] = Math.random() * 40 - 14; } return 'Festival das lanternas no pátio do castelo.'; },
    alcateia: () => { pack(); return 'Uivos ao longe: espreitadores se aproximam!'; },
    meteorito: () => { T.meteor = 4; for (let i = 0; i < meteors.length; i++) meteors[i].position.set(-120 - i * 30, 90 + i * 8, -60 + i * 12); T.shake = 1.5; world('cristais'); return 'Cristais caem do céu e se cravam na neve!'; },
    ira: () => { world('cristais'); weather.setWeather('nevasca', .6); T.shake = 2.5; T.dust = 20; return 'A ira do Regente faz o chão cuspir cristais!'; },
    espiritos: () => { T.spirits = 30; return 'Luzes errantes sobem do lago e dançam pelo vale.'; },
    revoada: () => { T.birds = 25; return 'Uma revoada cruza o vale.'; },
    mercador: () => { T.visit = 110; traded = false; caravan.visible = true; return 'Um mercador itinerante se aproxima pela estrada do sul.'; },
    cristais: () => { T.dust = 35; const p = dust.pos; for (let i = 0; i < p.length; i += 3) { p[i] = (Math.random() - .5) * 40; p[i + 1] = Math.random() * 14; p[i + 2] = (Math.random() - .5) * 40; } return 'Pó de diamante: o ar frio começa a cintilar.'; },
    peixe: () => { if (weather.isIceWalkable()) return 'Algo grande se move sob o gelo do lago…'; T.fish = 3; const p = fish.pos; for (let i = 0; i < p.length; i += 3) { p[i] = (Math.random() - .5) * 1.5; p[i + 1] = Math.random() * .5; p[i + 2] = (Math.random() - .5) * 1.5; } return 'Um peixe enorme salta no lago!'; },
  };
  const names = Object.keys(EVENTS);
  const SUSTO = { avalanche: 'FLEE', meteorito: 'FLEE', alcateia: 'FLEE', ira: 'FLEE', espiritos: 'ALERT', estrela: 'ALERT', aurora: 'ALERT', lanternas: 'ALERT', revoada: 'ALERT' };
  const trigger = (n) => {
    if (!EVENTS[n]) return; onMessage(EVENTS[n]()); cue(n);
    if (SUSTO[n]) for (const a of agents) { a.state = SUSTO[n]; a.timer = 3 + Math.random() * 3; a.target.set(a.home.x + (Math.random() - .5) * 30, 0, a.home.z + (Math.random() - .5) * 30); }
  };
  function random() {
    const w = weather.state, night = w.timeOfDay > 19.5 || w.timeOfDay < 5;
    const ok = names.filter((n) => !(n === 'estrela' && !night) && !(n === 'aurora' && !night) && !(n === 'lanternas' && !(night && w.rainIntensity < .3)) && n !== 'ira' && !(n === 'alcateia' && !night) && !(n === 'mercador' && (night || T.visit > 0)));
    trigger(ok[Math.floor(Math.random() * ok.length)]);
  }

  function update(dt, player) {
    time += dt;
    for (const k in T) T[k] = Math.max(0, T[k] - dt);
    for (let i = 0; i < meteors.length; i++) { const m = meteors[i]; m.visible = T.meteor > 0; if (m.visible) { m.position.x += 95 * dt; m.position.y -= 24 * dt; } }

    lanterns.points.visible = T.lantern > 0;
    if (T.lantern > 0) { const p = lanterns.pos; for (let i = 0; i < p.length; i += 3) { p[i] += (Math.sin(time * .6 + i) * .3 + weather.state.windDirection.x * .25) * dt; p[i + 1] += (.8 + (i % 7) * .1) * dt; } lanterns.material.opacity = Math.min(1, T.lantern / 6); lanterns.points.position.set(0, 0, 14); lanterns.touch(); }

    snowBurst.points.visible = T.avalanche > 0;
    if (T.avalanche > 0) { const p = snowBurst.pos; for (let i = 0; i < p.length; i += 3) { p[i] += Math.sin(i) * 3 * dt; p[i + 1] = Math.max(2 + (i % 11), p[i + 1] - (5 + (i % 5)) * dt); p[i + 2] += (4 + (i % 13) * .7) * dt; } snowBurst.material.opacity = Math.min(.75, T.avalanche / 5); snowBurst.touch(); }

    dust.points.visible = T.dust > 0;
    if (T.dust > 0) { dust.points.position.set(player.position.x, groundY(player.position.x, player.position.z), player.position.z); const p = dust.pos; for (let i = 0; i < p.length; i += 3) { p[i + 1] -= .25 * dt; if (p[i + 1] < 0) p[i + 1] = 14; } dust.material.opacity = .4 + .6 * Math.abs(Math.sin(time * 3)); dust.touch(); }

    fish.points.visible = T.fish > 0;
    if (T.fish > 0) { const k = 3 - T.fish; fish.points.position.set(config.agua.centro[0] + 8 + k * 2, weather.state.waterLevel + Math.sin(k / 3 * Math.PI) * 2.4, config.agua.centro[1]); }

    spirits.points.visible = T.spirits > 0;
    if (T.spirits > 0) { const p = spirits.pos, k = 30 - T.spirits; for (let i = 0; i < 60; i++) { const a = i * 2.4 + time * (.3 + (i % 5) * .08), r = 3 + k * .8 + (i % 7); p[i * 3] = config.agua.centro[0] + Math.cos(a) * r; p[i * 3 + 1] = .5 + (i % 9) * .6 + Math.sin(time * 2 + i) + k * .15; p[i * 3 + 2] = config.agua.centro[1] + Math.sin(a) * r; } spirits.material.opacity = Math.min(1, T.spirits / 5, k / 3); spirits.touch(); }

    const f = 25 - T.birds;
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i]; b.g.visible = T.birds > 0; if (!b.g.visible) continue;
      const side = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
      b.g.position.set(-150 + f * 12 - Math.abs(side) * 3, 38 + Math.sin(time * 2 + i) * .6, side * 3 - 10); b.g.rotation.y = Math.PI / 2;
      for (let j = 0; j < b.wings.length; j++) b.wings[j].rotation.z = (j ? -1 : 1) * Math.sin(time * 8 + i) * .7;
    }

    caravan.visible = T.visit > 0;
    caravan.scale.setScalar(Math.max(.01, Math.min(1, (110 - T.visit) / 3, T.visit / 3)));
    if (caravan.visible) {
      const age = 110 - T.visit, arriving = age < 35, leaving = T.visit < 35;
      const z = arriving ? 130 - age / 35 * 62 : leaving ? 130 - T.visit / 35 * 62 : 68;
      caravan.position.set(1.5, groundY(1.5, z), z); caravan.rotation.y = leaving ? 0 : Math.PI;
      const s = arriving || leaving ? Math.sin(time * 7) * .5 : 0;
      for (let i = 0; i < 4; i++) puller.legs[i].rotation.x = i === 1 || i === 2 ? -s : s;
      merchant.legs[0].rotation.x = s; merchant.legs[1].rotation.x = -s;
      puller.head.rotation.x = s ? 0 : .5 + Math.sin(time) * .3;
    }
  }
  function dispose() { scene.remove(root); glow.dispose(); meteorGeo.dispose(); meteorMat.dispose(); for (const c of [lanterns, snowBurst, dust, fish, spirits]) c.dispose(); }
  return {
    names, trigger, random, update, dispose,
    getShake: () => T.shake,
    visitor: () => (T.visit > 35 && T.visit < 75 ? caravan : null),
    trade: () => { if (traded) return '"Volto outro dia com mais mercadorias."'; traded = true; return '"Uma lanterna de cristal para você, viajante!"'; },
  };
}
