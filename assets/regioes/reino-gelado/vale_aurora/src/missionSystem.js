// Confiança da resistência: senha, tarefas, coletas guardadas, altares defendidos e pistas pelo mapa.
import * as THREE from 'three';

export function createMissionSystem({ scene, config, anchors, status, journey, resistance, hostiles, summon, cue, onMessage }) {
  const c = config.missoes, root = new THREE.Group(); root.name = 'missoes'; scene.add(root);
  const geo = { paper: new THREE.BoxGeometry(.32, .42, .05), item: new THREE.OctahedronGeometry(.32), flame: new THREE.ConeGeometry(.45, 1.2, 8), post: new THREE.CylinderGeometry(.08, .12, 1.6, 6) };
  const mat = { paper: new THREE.MeshStandardMaterial({ color: 0xe8f4ff, emissive: 0x406080 }), item: new THREE.MeshStandardMaterial({ color: 0xffd060, emissive: 0xa05a10 }), flame: new THREE.MeshBasicMaterial({ color: 0xffa030 }), post: new THREE.MeshStandardMaterial({ color: 0x6a4a34 }), flag: new THREE.MeshStandardMaterial({ color: 0xb03038, emissive: 0x400a10 }) };
  const place = (g, m, name, lift) => { const a = anchors[name]; if (!a) return null; const o = new THREE.Mesh(g, m); o.position.copy(a.position); o.position.y += lift; o.userData.y = o.position.y; root.add(o); return o; };
  const notes = c.pistas.map((text, i) => ({ text, i, m: place(geo.paper, mat.paper, 'ancora_diario_' + i, 1.1) })).filter((n) => n.m);
  const items = c.coletas.map((q) => ({ ...q, m: place(geo.item, mat.item, q.ancora, 1) })).filter((q) => q.m);
  const marks = [0, 1, 2].map((i) => ({ i, m: place(geo.post, mat.post, 'ancora_marco_' + i, .8) })).filter((q) => q.m);
  const altars = [0, 1, 2].map((i) => ({ i, f: place(geo.flame, mat.flame, 'ancora_altar_' + i, 2.4) })).filter((q) => q.f);
  const lost = place(geo.item, mat.flag, 'ancora_perdido', .6);
  const state = { senha: false, tarefas: [], aceitas: [], itens: [], marcos: [], pistas: [], altares: [], resgatado: false };
  const defend = { altar: null, t: 0, wave: 0 };
  let time = 0;

  const has = (n, q = 1) => (status.state.inventario[n] ?? 0) >= q;
  const ready = (i) => { const t = c.tarefas[i]; if (t.itens) return Object.entries(t.itens).every(([k, q]) => has(k, q)); if (t.marcos) return state.marcos.length >= t.marcos; return state.resgatado; };
  const taskOf = (dono) => c.tarefas.findIndex((t, i) => t.dono === dono && !state.tarefas.includes(i));
  const available = (q) => !state.itens.includes(q.id) && (q.requerTarefa === undefined || state.aceitas.includes(q.requerTarefa)) && (q.requerPlano === undefined || (resistance.state.plano >= q.requerPlano && resistance.state.aceito) || resistance.state.plano > q.requerPlano);
  const guarded = (q) => q.guarda && hostiles.list.some((h) => h.kind === q.guarda && h.down <= 0 && h.home.distanceTo(q.m.position) < 14);

  function nearest(player) {
    const p = player.position, feet = p.y - config.jogador.altura, near = (v, r) => Math.abs(v.y - feet - 1) < 2.8 && Math.hypot(v.x - p.x, v.z - p.z) < r;
    for (const n of notes) if (near(n.m.position, 2)) return { label: state.pistas.includes(n.i) ? 'Reler' : 'Ler anotação', run: () => { if (!state.pistas.includes(n.i)) { state.pistas.push(n.i); journey.reveal(n.text); } if (n.i === 0) state.senha = true; cue('pista'); onMessage(n.text); } };
    for (const q of items) if (available(q) && near(q.m.position, 2.4)) return { label: `Recolher: ${q.item}`, run: () => { if (guarded(q)) { onMessage('Algo guarda isto. Derrote o guardião por perto.'); return; } state.itens.push(q.id); status.give(q.item); cue('item'); onMessage(`Você obtém: ${q.item}.`); } };
    for (const k of marks) if (state.aceitas.includes(2) && !state.marcos.includes(k.i) && near(k.m.position, 2.4)) return { label: 'Conferir o marco', run: () => { state.marcos.push(k.i); cue('pista'); onMessage(`Marco conferido (${state.marcos.length}/3).`); } };
    if (lost && state.aceitas.includes(4) && !state.resgatado && near(lost.position, 2.6)) return { label: 'Socorrer Nilo', run: () => { const herb = ['erva', 'flor de geada', 'flor de degelo'].find((k) => has(k)); if (!herb) { onMessage('Nilo está gelado. Você precisa de uma erva.'); return; } status.state.inventario[herb]--; state.resgatado = true; summon(player); cue('confianca'); onMessage('Nilo: "Eles me seguiram! Eu corro para a Toca, segure-os!"'); } };
    for (const a of altars) if (!state.altares.includes(a.i) && near(a.f.userData.y !== undefined ? { x: a.f.position.x, y: a.f.userData.y - 1.4, z: a.f.position.z } : a.f.position, 4)) return { label: defend.altar === a ? 'Defenda a chama!' : 'Reacender o altar', run: () => {
      if (defend.altar) return;
      if (!(resistance.state.plano === 3 && resistance.state.aceito)) { onMessage('A pedra está fria. Só vale quando a Brasa pedir.'); return; }
      defend.altar = a; defend.t = c.defesaSegundos; defend.wave = 0; cue('altar'); onMessage('A chama nasce fraca. Fique por perto e defenda!');
    } };
    for (const m of resistance.members) {
      const i = taskOf(m.h.nome); if (i < 0 || resistance.state.ferido === m.i || !near({ x: m.g.position.x, y: m.g.position.y + 1, z: m.g.position.z }, 2.4)) continue;
      const t = c.tarefas[i], accepted = state.aceitas.includes(i);
      return { label: accepted ? `${m.h.nome}: entregar "${t.nome}"` : `${m.h.nome}: pedir tarefa`, run: () => {
        m.talk = 4;
        if (!accepted) { state.aceitas.push(i); journey.reveal(`Tarefa de ${t.dono}: ${t.pedido}`); cue('plano'); onMessage(`${t.dono}: "${t.pedido}"`); return; }
        if (!ready(i)) { onMessage(`${t.dono}: "${t.pedido}"`); return; }
        for (const [k, q] of Object.entries(t.itens ?? {})) status.state.inventario[k] -= q;
        state.tarefas.push(i); resistance.state.confianca = Math.min(100, resistance.state.confianca + c.confiancaPorTarefa); cue('confianca');
        onMessage(`${t.dono}: "${t.fim}" (confiança ${resistance.state.confianca})`);
      } };
    }
    return null;
  }
  function update(dt, player) {
    time += dt;
    if (defend.altar) {
      const a = defend.altar.f.position, d = Math.hypot(player.position.x - a.x, player.position.z - a.z);
      if (d > 14) { defend.altar = null; onMessage('A chama se apagou: você se afastou demais.'); }
      else { defend.t -= dt; if (defend.wave === 0 || (defend.wave === 1 && defend.t < c.defesaSegundos * .5)) { defend.wave++; summon(player); }
        if (defend.t <= 0) { state.altares.push(defend.altar.i); defend.altar = null; resistance.state.altares = state.altares.length; cue('altar'); onMessage(`O altar firma (${state.altares.length}/3).`); } }
    }
    for (const n of notes) { n.m.rotation.y = time; n.m.scale.setScalar(state.pistas.includes(n.i) ? .55 : 1); }
    for (const q of items) { q.m.visible = available(q); q.m.rotation.y = time * 2; q.m.position.y = q.m.userData.y + Math.sin(time * 2.5) * .12; }
    for (const k of marks) k.m.scale.y = state.marcos.includes(k.i) ? 1.35 : 1;
    for (const a of altars) { const lit = state.altares.includes(a.i), burning = defend.altar === a; a.f.visible = lit || burning; a.f.scale.set(1, (burning ? 1 - defend.t / c.defesaSegundos * .7 : 1) * (1 + Math.sin(time * 11 + a.i) * .15), 1); }
    if (lost) { lost.visible = state.aceitas.includes(4) && !state.resgatado; lost.rotation.y = time; }
  }
  return {
    state, update, nearest,
    get objetivo() {
      if (!state.senha) return 'Brasa: ache a senha no acampamento';
      const r = resistance.state, plan = resistance.plans[r.plano];
      if (!plan) return 'Brasa: planos concluídos';
      if (!r.aceito && r.confianca < resistance.need[r.plano]) return `Brasa: confiança ${r.confianca}/${resistance.need[r.plano]} (tarefas ${state.tarefas.length}/${c.tarefas.length})`;
      return `Brasa: plano ${r.plano + 1}/${resistance.plans.length} ${plan.nome}`;
    },
    snapshot: () => JSON.parse(JSON.stringify(state)),
    restore(d) { Object.assign(state, JSON.parse(JSON.stringify(d))); resistance.state.altares = state.altares.length; defend.altar = null; },
    dispose() { scene.remove(root); Object.values(geo).forEach((g) => g.dispose()); Object.values(mat).forEach((m) => m.dispose()); },
  };
}
