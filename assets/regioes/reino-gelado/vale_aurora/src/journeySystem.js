// A jornada: pistas → provas dos selos → portão → prisioneiros → braseiros → barreira → Regente.
import * as THREE from 'three';

export function createJourneySystem({ scene, config, anchors, status, quest, villain, weather, barrier, summon, trigger, onMessage }) {
  const c = config.jornada, root = new THREE.Group(); root.name = 'jornada'; scene.add(root);
  const geos = [], mats = [];
  const G = (g) => { geos.push(g); return g; }, M = (p) => { const m = new THREE.MeshStandardMaterial(p); mats.push(m); return m; };
  const paper = G(new THREE.BoxGeometry(.34, .44, .04)), paperMat = M({ color: 0xffe9b0, emissive: 0x806020 });
  const crystal = G(new THREE.ConeGeometry(.35, 1.4, 6)), bowl = G(new THREE.CylinderGeometry(.6, .35, 1, 10)), fire = G(new THREE.ConeGeometry(.42, 1.1, 8));
  const bowlMat = M({ color: 0x2a2f48 }), fireMat = M({ color: 0xffb040, emissive: 0xff7a10 });
  const add = (geo, mat, name, lift) => { const a = anchors[name]; if (!a) return null; const m = new THREE.Mesh(geo, mat); m.position.copy(a.position); m.position.y += lift; root.add(m); return m; };
  const clues = c.pistas.map((p) => ({ ...p, read: false, m: add(paper, paperMat, 'ancora_pista_' + p.id, 1.1) })).filter((p) => p.m);
  const notes = Object.entries(c.notas).map(([id, color]) => { const mat = M({ color, emissive: color, emissiveIntensity: .35 }); return { id, mat, glow: 0, m: add(crystal, mat, 'ancora_nota_' + id, .7) }; }).filter((n) => n.m);
  const braziers = c.ordemBraseiros.map((id) => { const b = add(bowl, bowlMat, 'ancora_braseiro_' + id, .5); if (!b) return null; const f = new THREE.Mesh(fire, fireMat); f.position.copy(b.position); f.position.y += 1; f.visible = false; root.add(f); return { id, m: b, f }; }).filter(Boolean);
  // barreira de gelo que sela o salão do trono
  const wall = new THREE.Group(); root.add(wall);
  const iceMat = M({ color: 0x7fd8ff, emissive: 0x124a6a, transparent: true, opacity: .82, roughness: .1 });
  const bpos = anchors.ancora_barreira?.position ?? new THREE.Vector3(0, 0, 10.5);
  for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(crystal, iceMat); s.position.set(bpos.x - 1.6 + i * .4, bpos.y + 1.4, bpos.z + (i % 2) * .12); s.scale.set(1, 2.1 + (i % 3) * .35, 1); wall.add(s); }
  barrier.set(bpos.x - 1.9, bpos.y - 1, bpos.z - .4, bpos.x + 1.9, bpos.y + 4.5, bpos.z + .5);

  const state = { etapa: 0, pistas: [], notasCertas: 0, braseiros: 0, grutaResolvida: false, garcaAlimentada: false, barreiraAberta: false };
  let time = 0, melt = 0, last = -1, pending = -1, delay = 0;
  const done = [
    () => state.pistas.length > 0,
    () => quest.count() >= config.portao.selosNecessarios,
    () => quest.isOpen(),
    () => quest.prisonersFree(),
    () => state.barreiraAberta,
    () => villain.state.state === 'DERROTADO' || villain.state.redimido,
  ];
  function interfere(step) {
    const i = c.interferencias[step]; if (!i) return;
    onMessage(`${config.vilao.nome}: "${i.fala}"`);
    if (i.clima) weather.setWeather(i.clima, 1.2);
    if (i.evento) trigger(i.evento);
  }
  /** Prova exigida antes de recolher cada selo. Devolve null se liberado. */
  function sealBlock(id) {
    if (id === 'gruta' && !state.grutaResolvida) return 'Uma casca de gelo cobre o selo. Os três cristais cantores guardam a chave.';
    if (id === 'lago') { if ((status.state.inventario.peixe ?? 0) < 1 && !state.garcaAlimentada) return 'Uma garça de pedra vigia o selo. Parece faminta.'; if (!state.garcaAlimentada) { status.state.inventario.peixe--; state.garcaAlimentada = true; } }
    if (id === 'mirante' && !(weather.state.timeOfDay > 19.5 || weather.state.timeOfDay < 5.5)) return 'O selo só toma forma sob as estrelas.';
    return null;
  }
  function nearest(player) {
    const p = player.position, near = (m) => Math.abs(m.position.y - p.y + 1) < 2.5 && Math.hypot(m.position.x - p.x, m.position.z - p.z) < 2.2;
    for (const q of clues) if (near(q.m)) return { label: q.read ? 'Reler a pista' : 'Ler a pista', run: () => { if (!q.read) { q.read = true; state.pistas.push(q.texto); } onMessage(q.texto); } };
    if (!state.grutaResolvida) for (const n of notes) if (near(n.m)) return { label: `Tocar o cristal ${n.id}`, run: () => {
      n.glow = 1; state.ultimaNota = n.id; state.toques = (state.toques ?? 0) + 1;
      if (c.ordemNotas[state.notasCertas] === n.id) { state.notasCertas++; if (state.notasCertas === c.ordemNotas.length) { state.grutaResolvida = true; onMessage('Os três cantos se unem. A casca do selo se parte!'); } else onMessage('O cristal responde com uma nota limpa.'); }
      else { state.notasCertas = 0; onMessage('Nota errada. Os cristais se calam.'); }
    } };
    if (!state.barreiraAberta) {
      for (const b of braziers) if (near(b.m)) return { label: b.f.visible ? 'Braseiro aceso' : `Acender o braseiro (${b.id})`, run: () => {
        if (b.f.visible) return;
        if (!quest.prisonersFree()) { onMessage('As chamas morrem na hora. Alguém preso deve saber o segredo.'); return; }
        if (braziers[state.braseiros] === b) { b.f.visible = true; state.braseiros++; if (state.braseiros === braziers.length) { state.barreiraAberta = true; barrier.clear(); onMessage('O calor racha a barreira do salão do trono!'); } else onMessage('A chama se mantém.'); }
        else { for (const o of braziers) o.f.visible = false; state.braseiros = 0; onMessage('Ordem errada! O Regente percebeu.'); summon(player); }
      } };
      if (near(wall.children[4])) return { label: 'Examinar a barreira de gelo', run: () => onMessage('Nenhum golpe a arranha. Só três chamas na ordem certa.') };
    }
    return null;
  }
  function update(dt) {
    time += dt;
    while (state.etapa < done.length && done[state.etapa]()) state.etapa++;
    if (state.etapa !== last) { if (last >= 0) { pending = state.etapa; delay = 4.5; } last = state.etapa; }
    // o Regente responde um pouco depois, sem encobrir a mensagem do jogador
    if (pending >= 0 && (delay -= dt) <= 0) { interfere(pending); pending = -1; }
    for (const q of clues) { q.m.rotation.y = time * 1.2; q.m.visible = true; q.m.scale.setScalar(q.read ? .6 : 1 + Math.sin(time * 4) * .08); }
    for (const n of notes) { n.glow = Math.max(0, n.glow - dt); n.mat.emissiveIntensity = (state.grutaResolvida ? 1 : .3) + n.glow * 2; n.m.scale.setScalar(1 + n.glow * .25); }
    for (let i = 0; i < braziers.length; i++) braziers[i].f.scale.set(1, 1 + Math.sin(time * 11 + i) * .18, 1);
    if (state.barreiraAberta && wall.visible) { melt += dt; wall.position.y = -melt * 1.8; if (melt > 3.2) wall.visible = false; }
  }
  function restore(d) {
    Object.assign(state, d, { pistas: [...d.pistas], etapa: 0 }); last = -1; pending = -1;
    for (const q of clues) q.read = state.pistas.includes(q.texto);
    for (let i = 0; i < braziers.length; i++) braziers[i].f.visible = i < state.braseiros;
    if (state.barreiraAberta) { barrier.clear(); wall.visible = false; }
  }
  return {
    restore, snapshot: () => ({ ...state, pistas: [...state.pistas] }), clues,
    state, update, nearest, sealBlock,
    reveal(text) { if (!state.pistas.includes(text)) state.pistas.push(text); },
    get objetivo() { return c.objetivos[Math.min(state.etapa, c.objetivos.length - 1)]; },
    dispose() { barrier.clear(); scene.remove(root); geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); },
  };
}
