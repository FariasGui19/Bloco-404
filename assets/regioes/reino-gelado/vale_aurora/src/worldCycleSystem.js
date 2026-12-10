import * as THREE from 'three';

/**
 * Ciclo do Vale — o mundo continua vivo com ou sem o Regente.
 * Dias passam; a ameaça sobe e desce; a fauna prospera ou míngua; o clima acompanha;
 * novos inimigos (elites "Sombras") surgem; membros da Brasa chegam, morrem, são velados e enterrados.
 * Módulo desacoplado: recebe as dependências por parâmetro e expõe update/nearest/snapshot/restore.
 */
export function createWorldCycleSystem({ scene, config, anchors, weather, status, resistance, villain, hostiles, agents, trigger, cue, onMessage, missions, lore, journey }) {
  const root = new THREE.Group(); root.name = 'ciclo_do_vale'; scene.add(root);
  const state = { dia: 1, ameaca: 1, vitorias: 0, abates: 0, elites: 0, enterros: 0, cairns: [], ovos: [], lutoAte: 0, mortos: [], chegadas: [], ultimaMorte: -9, ultimaChegada: 0, fim: false, liberados: 0 };
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const posVila = () => anchors.ancora_res_mesa?.position;
  let ck = 0, lastHour = weather.state.timeOfDay, prevDown = new Map(), eliteSet = new Set(), player = null;

  // ---------- fauna com reserva (populações que sobem e descem) ----------
  const refd = new Set(agents.map((a) => a.mother).filter(Boolean));
  const byKind = {}; for (const a of agents) if (!a.mother && !refd.has(a) && !a.s.voa) (byKind[a.kind] ??= []).push(a);
  for (const k in byKind) byKind[k].forEach((a, i) => { if (i % 4 === 3) { a.off = true; a.g.visible = false; } });
  const PRED = { lince: 'lebre', raposa: 'lebre', mamute: 'pompom' };
  function faunaDia() {
    const kinds = Object.keys(byKind); if (!kinds.length) return;
    const k = rnd(kinds), pool = byKind[k], boom = Math.random() < .55 - state.ameaca * .02;
    const cand = pool.filter((a) => a.off === boom);
    for (const a of cand.slice(0, 2)) { a.off = !boom; if (boom) { a.g.visible = true; a.state = 'IDLE'; a.timer = 1; } else a.g.visible = false; }
    if (cand.length) onMessage(boom ? `Mais ${k}s foram vistos no vale: a população cresce.` : `Menos ${k}s por aí. O inverno e as ameaças afastam a fauna.`);
    if (PRED[k] && boom && byKind[PRED[k]]) for (const a of byKind[PRED[k]].filter((q) => !q.off).slice(0, 1)) a.off = true, a.g.visible = false;
  }

  // ---------- ameaças novas ----------
  const ELITES = { cavaleiro: 'Cavaleiro Pálido', bruto: 'Colosso Rachado', espreitador: 'Matilha-Mãe', arqueiro: 'Franco-Atirador de Cristal', diabrete: 'Diabrete Sem Dono', corvo: 'Corvo Sem Olhos' };
  const hostLive = (h) => !villain.state.redimido || h.cicloVivo;
  function spawnElite() {
    const alive = [...eliteSet].filter((h) => h.down <= 0);
    if (alive.length >= clamp(1 + Math.floor(state.ameaca / 4), 1, 3)) return false;
    const pool = hostiles.list.filter((h) => ELITES[h.kind] && !eliteSet.has(h) && (h.down > 0 || h.down === 0));
    const h = rnd(pool); if (!h) return false;
    h.down = 0; h.rise = 0; h.hp = h.s.vida * 2; h.state = 'IDLE'; h.elite = true; h.cicloVivo = true; eliteSet.add(h); h.eliteBase = h.m.g.scale.x || 1; h.m.g.scale.setScalar(h.eliteBase * 1.3);
    if (villain.state.redimido) state.liberados++;
    onMessage(`Um sino distante toca três vezes. Ouve-se falar do ${ELITES[h.kind]}, perto de ${Math.round(h.home.x)}, ${Math.round(h.home.z)}.`); cue('ameaca');
    return true;
  }
  function ataqueBrasa() {
    resistance.onEvent('olho'); cue('alarme_brasa');
    onMessage('Alarme na Brasa! Sombras rondam o acampamento.');
    const ativos = resistance.members;
    if (ativos.length > 4 && state.dia - state.ultimaMorte >= 3 && state.ameaca >= 5 && state.vitorias > 0 && Math.random() < .4 + state.ameaca * .02) morrer(rnd(ativos.filter((m) => m.h.nome !== 'Veda' || Math.random() < .15)));
    else onMessage('A Brasa resistiu ao ataque desta vez.');
  }
  function novaAmeaca() {
    const roll = Math.random();
    if (roll < .35 && spawnElite()) return;
    if (roll < .6) { onMessage('Gelo rachado: uma fenda de geada solta sombras no vale.'); if (player) hostiles.summonPack(player); cue('ameaca'); return; }
    if (roll < .8) { ataqueBrasa(); return; }
    trigger(rnd(['alcateia', 'revoada', 'avalanche', 'migracao']), player);
  }

  // ---------- morte, luto e enterro ----------
  const graves = [];
  const GX = [-38, -36.4, -34.8, -33.2, -31.6, -26.5, -25, -23.4, -21.8, -20.2];
  const stoneGeo = new THREE.BoxGeometry(.9, 1.1, .25), stoneMat = new THREE.MeshStandardMaterial({ color: 0x8890a0, roughness: .8 }), crystalGeo = new THREE.OctahedronGeometry(.16), crystalMat = new THREE.MeshBasicMaterial({ color: 0xffb050 });
  const EPITAFIO = { Veda: 'Ela acendeu a primeira brasa.', Rurik: 'Forjou até o último dia.', Mimi: 'Viu o que ninguém via.', Tobe: 'Curou quem pôde, chorou por quem não.', Pira: 'Sua sopa ainda aquece a todos.', Juno: 'Corria tão rápido que o frio nunca a alcançava. Quase.', Bruna: 'Deixou desenhos de uma lança que fura o véu.', Odo: 'Redimiu um nome riscado.', Nika: 'Seguiu o último rastro.', Gael: 'Suas vigas seguram a Brasa.', Sela: 'Saiu da cela e viveu livre, enfim.' };
  function morrer(m) {
    if (!m || !resistance.kill(m)) return;
    const f = (anchors.ancora_res_mesa?.position.y ?? -16);
    const k = graves.length % GX.length, g = new THREE.Group(), s = new THREE.Mesh(stoneGeo, stoneMat), c = new THREE.Mesh(crystalGeo, crystalMat);
    s.position.y = .55; c.position.y = 1.35; c.visible = false; g.add(s, c); g.position.set(GX[k], f, 54.4); root.add(g);
    const gr = { nome: m.h.nome, papel: m.h.papel, g, c, enterrado: false, dia: state.dia }; graves.push(gr);
    state.mortos.push({ nome: m.h.nome, dia: state.dia, enterrado: false }); state.ultimaMorte = state.dia; state.lutoAte = state.dia + 3;
    resistance.state.luto = true; resistance.state.moral = Math.max(0, resistance.state.moral - 18);
    onMessage(`${m.h.nome} (${m.h.papel}) não voltou. A Brasa está de luto. Leve uma erva ao túmulo, na sala comum.`); cue('luto');
    // quem era mais próximo vai chorar junto ao túmulo
    const par = { Pira: 'Juno', Juno: 'Pira', Odo: 'Mimi', Mimi: 'Odo', Rurik: 'Bruna', Bruna: 'Rurik', Veda: 'Tobe', Tobe: 'Veda' }[m.h.nome];
    const amigo = resistance.members.find((q) => q.h.nome === par);
    if (amigo) amigo.react = { pos: g.position.clone().add(new THREE.Vector3(0, 0, 1.2)), place: 'fogo', activity: 'chorando junto ao túmulo', until: resistance.now() + 180 };
  }
  function enterrar(gr) {
    gr.enterrado = true; gr.c.visible = true; const e = state.mortos.find((q) => q.nome === gr.nome); if (e) e.enterrado = true; state.enterros++;
    resistance.ceremony(gr.g.position.clone(), 45); resistance.state.moral = Math.min(100, resistance.state.moral + 22); resistance.state.confianca = Math.min(100, resistance.state.confianca + 6);
    state.lutoAte = state.dia; resistance.state.luto = false; cue('enterro'); onMessage(`Enterro de ${gr.nome}: "${EPITAFIO[gr.nome] ?? 'Lembrado pela Brasa.'}" A Brasa canta junto.`);
  }
  function chegar(nome) {
    const m = resistance.recruit(nome); if (!m) return false;
    state.chegadas.push(nome); state.ultimaChegada = state.dia; cue('chegada'); onMessage(m.h.chegada ?? `${nome} chega à Brasa.`);
    resistance.state.moral = Math.min(100, resistance.state.moral + 8); return true;
  }

  // ---------- passagem dos dias ----------
  const ERA = () => (villain.state.redimido ? 'paz' : state.vitorias > 0 ? 'pos' : 'ocupacao');
  function novoDia() {
    state.dia++;
    const e = ERA(), v = villain.state;
    if ((v.state === 'DERROTADO' || v.redimido) && !state.vitorias) { state.vitorias = 1; }
    state.ameaca = clamp(state.ameaca + (e === 'ocupacao' ? .2 : e === 'pos' ? .6 : .35) - (resistance.state.moral > 70 ? .15 : 0), 0, 10);
    faunaDia();
    // clima acompanha o momento do vale
    if (Math.random() < .5) {
      const calm = state.ameaca < 3 ? ['degelo', 'limpo', 'nublado'] : state.ameaca < 6 ? ['nublado', 'neve', 'limpo'] : ['nevasca', 'bruma', 'neve'];
      weather.setWeather(e === 'paz' && state.ameaca < 5 ? rnd(['degelo', 'limpo']) : rnd(calm), 6 + Math.random() * 8);
    }
    // luto: sem enterro, a moral cai e Veda enterra no 3º dia
    if (resistance.state.luto) {
      resistance.state.moral = Math.max(0, resistance.state.moral - 4);
      if (state.dia >= state.lutoAte) { const gr = graves.find((q) => !q.enterrado); if (gr) { enterrar(gr); onMessage('Veda enterrou sozinha. A Brasa esperava por você.'); resistance.state.confianca = Math.max(0, resistance.state.confianca - 4); } }
    }
    if (state.vitorias > 0 || state.dia > 3) { if (Math.random() < state.ameaca / 12 + .1) novaAmeaca(); }
    // chegadas: Nika, Gael, Sela
    if (state.vitorias > 0 && state.dia - state.ultimaChegada >= 2 && resistance.members.length < 8 && resistance.state.moral > 35) { const nome = ['Nika', 'Gael', 'Sela'].find((n) => !state.chegadas.includes(n) && !resistance.all.some((q) => q.h.nome === n && q.morto)); if (nome) chegar(nome); }
    // tradição: a cada 7 dias, festa (ou vigília se houve morte recente)
    if (state.dia % 7 === 0) { if (resistance.state.luto || state.dia - state.ultimaMorte < 3) { resistance.unexpected('fogueira'); onMessage('Dia da Brasa: este ano, uma vigília silenciosa.'); } else { resistance.unexpected('festa'); onMessage('Dia da Brasa! Há festa na toca.'); } }
    if (v.state === 'DERROTADO' && !state.vitorias) state.vitorias = 1;
  }

  // ---------- conquistas e porcentagem ----------
  const len = (x) => x?.length ?? 0;
  function progresso() {
    const mt = config.missoes ?? {}, rs = resistance.state;
    const itens = [
      ['Regente derrotado ou redimido', state.vitorias > 0 || villain.state.redimido ? 1 : 0],
      ['Plano da Brasa', clamp((rs.plano ?? 0) / Math.max(1, resistance.plans.length), 0, 1)],
      ['Totens de vigia', len(rs.totens) / 3],
      ['Pistas', len(missions.state.pistas) / Math.max(1, len(mt.pistas))],
      ['Tarefas da Brasa', len(missions.state.tarefas) / Math.max(1, len(mt.tarefas))],
      ['Altares', len(missions.state.altares) / 3],
      ['Ecos do passado', len(lore.state.ecos) / Math.max(1, len(config.lore?.ecos ?? config.historia?.ecos ?? [1, 2, 3, 4, 5, 6, 7, 8]))],
      ['Cairns dos Perdidos', len(state.cairns) / 3],
      ['Segredos do vale', len(state.ovos) / 4],
      ['Sombras caçadas', Math.min(1, state.elites / 3)],
      ['Primeiro farol', lore.state.farol ? 1 : 0],
    ].map(([n, v]) => [n, clamp(v, 0, 1)]);
    return { itens, total: Math.round(itens.reduce((s, [, v]) => s + v, 0) / itens.length * 100) };
  }
  const mark = (k) => { if (!state.ovos.includes(k)) { state.ovos.push(k); return true; } return false; };
  function checkFim() { if (!state.fim && progresso().total >= 100) { state.fim = true; status.give('título: Guardião do Vale'); onMessage('Você concluiu o Vale da Aurora. Ele segue vivo, mas agora tem um Guardião.'); cue('selo'); } }

  // ---------- update ----------
  function update(dt, pl) {
    player = pl;
    const h = weather.state.timeOfDay; if (h < lastHour - 12) novoDia(); lastHour = h;
    // abates e elites
    for (const x of hostiles.list) {
      const d = x.down > 0, was = prevDown.get(x);
      if (was === false && d && x.down < 1e8) {
        state.abates++; state.ameaca = clamp(state.ameaca - .15, 0, 10);
        if (x.elite) { x.elite = false; eliteSet.delete(x); x.m.g.scale.setScalar(x.eliteBase ?? 1); x.cicloVivo = false; state.elites++; state.ameaca = clamp(state.ameaca - 1, 0, 10); status.give('fragmento', 2); resistance.state.moral = Math.min(100, resistance.state.moral + 6); onMessage(`${ELITES[x.kind] ?? 'A Sombra'} tombou! A Brasa fica sabendo e comemora.`); cue('selo'); }
      }
      prevDown.set(x, d);
    }
    for (const g of graves) if (g.enterrado) g.c.rotation.y += dt, g.c.position.y = 1.35 + Math.sin(performance.now() / 600) * .05;
    if ((ck += dt) > 5) { ck = 0; checkFim(); }
  }

  // ---------- interação ----------
  function nearest(pl) {
    const p = pl.position, f = p.y - config.jogador.altura;
    for (const gr of graves) {
      const q = gr.g.position; if (Math.abs(q.y - f) > 2.5 || Math.hypot(q.x - p.x, q.z - p.z) > 1.8) continue;
      if (!gr.enterrado) return { label: `Enterrar ${gr.nome} (1 erva)`, run: () => { if (!(status.state.inventario.erva > 0)) { onMessage(`Falta uma erva para o enterro de ${gr.nome}.`); return; } status.state.inventario.erva--; enterrar(gr); } };
      return { label: `Honrar ${gr.nome}`, run: () => { cue('reacao'); onMessage(`${gr.nome}: "${EPITAFIO[gr.nome] ?? 'Lembrado pela Brasa.'}" (dia ${gr.dia})`); } };
    }
    return null;
  }
  const registro = () => { const r = progresso(); checkFim(); return `Livro do Vale — dia ${state.dia} · ameaça ${state.ameaca.toFixed(1)}/10 · era ${ERA()} · ${r.total}% concluído. ${r.itens.filter(([, v]) => v < 1).slice(0, 3).map(([n, v]) => `${n} ${Math.round(v * 100)}%`).join(', ') || 'Tudo concluído!'}. Membros: ${resistance.members.length} vivos, ${state.mortos.length} perdidos.`; };

  return {
    state, update, nearest, progresso, registro, mark, graves, novoDia, novaAmeaca, spawnElite, morrer, enterrar, chegar, ataqueBrasa, faunaDia, checkFim, era: ERA,
    liberado: (h) => !!h.cicloVivo, hostLive,
    snapshot: () => ({ ...state, cairns: [...state.cairns], ovos: [...state.ovos], mortos: state.mortos.map((q) => ({ ...q })), chegadas: [...state.chegadas] }),
    restore(d) {
      if (!d) return; Object.assign(state, d); state.mortos = (d.mortos ?? []).map((q) => ({ ...q }));
      for (const g of graves) { root.remove(g.g); } graves.length = 0;
      for (const mo of state.mortos) { const f = anchors.ancora_res_mesa?.position.y ?? -16, k = graves.length % GX.length, g = new THREE.Group(), s = new THREE.Mesh(stoneGeo, stoneMat), c = new THREE.Mesh(crystalGeo, crystalMat); s.position.y = .55; c.position.y = 1.35; c.visible = !!mo.enterrado; g.add(s, c); g.position.set(GX[k], f, 54.4); root.add(g); graves.push({ nome: mo.nome, g, c, enterrado: !!mo.enterrado, dia: mo.dia }); }
      resistance.state.luto = state.mortos.some((q) => !q.enterrado);
    },
    dispose() { scene.remove(root); for (const o of [stoneGeo, stoneMat, crystalGeo, crystalMat]) o.dispose(); },
  };
}
