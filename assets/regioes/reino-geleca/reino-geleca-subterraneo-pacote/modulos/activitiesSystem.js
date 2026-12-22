// Atividades dinâmicas: sempre há 3 objetivos ativos por camada, gerados a partir do que o mundo está fazendo.
export function createActivities({ bus, weather, life, playerRef, getLayer, getAnchors }) {
  const st = { list: { superficie: [], subterraneo: [] }, done: 0, obs: new Set(), lore: 0 }, rnd = Math.random, P = playerRef.position;
  const TPL = {
    superficie: [
      () => ({ k: 'abate', id: 'escorpiao_gigante', need: 2, text: 'Derrote 2 escorpiões gigantes', rw: { sucata: 3 } }),
      () => ({ k: 'abate', id: 'verme_areia', need: 1, text: 'Derrote um verme das areias', rw: { sucata: 4 } }),
      () => ({ k: 'abate', id: 'cobra_de_areia', need: 2, text: 'Derrote 2 cobras de areia', rw: { sucata: 3 } }),
      () => ({ k: 'abate', id: 'coiote_mutante', need: 1, text: 'Afaste um coiote mutante', rw: { sucata: 2 } }),
      () => ({ k: 'coleta', id: 'sucata', need: 5, text: 'Colete 5 sucatas', rw: { hp: 20 } }),
      () => ({ k: 'coleta', id: 'reliquia', need: 1, text: 'Encontre uma relíquia do passado', rw: { sucata: 2 } }),
      () => ({ k: 'lore', need: 3, text: 'Leia 3 placas de história', rw: { sucata: 2 } }),
      () => ({ k: 'observar', need: 3, text: 'Observe 3 espécies diferentes (E perto do animal)', rw: { sucata: 2 }, uniq: 1 }),
      () => ({ k: 'abrigar', need: 20, text: 'Fique 20 s abrigado durante uma tempestade', rw: { sucata: 3 } }),
      () => ({ k: 'visitar', id: 'ancora_mirante', need: 1, text: 'Suba até um mirante', rw: { sucata: 2 } }),
      () => ({ k: 'troca', need: 1, text: 'Troque sucata com um nômade', rw: { hp: 10 } }),
    ],
    subterraneo: [
      () => ({ k: 'coleta', id: 'esfera', need: 6, text: 'Colete 6 esferas de lodo', rw: { hp: 20 } }),
      () => ({ k: 'abate', id: 'geleca_corrompida', need: 3, text: 'Ajude a defender o reino: derrote 3 corrompidas', rw: { esfera: 3 } }),
      () => ({ k: 'abate', id: 'tentaculo_lodo', need: 1, text: 'Corte um tentáculo do lodo', rw: { esfera: 3 } }),
      () => ({ k: 'coleta', id: 'reliquia', need: 1, text: 'Encontre uma relíquia do castelo', rw: { esfera: 2 } }),
      () => ({ k: 'lore', need: 3, text: 'Leia 3 placas de história', rw: { esfera: 2 } }),
      () => ({ k: 'observar', need: 3, text: 'Observe 3 espécies da caverna', rw: { esfera: 2 }, uniq: 1 }),
      () => ({ k: 'pescar', need: 10, text: 'Pesque por 10 s num píer', rw: { esfera: 2 } }),
      () => ({ k: 'dancar', need: 15, text: 'Dance 15 s na pista do salão durante a festa', rw: { esfera: 3 } }),
      () => ({ k: 'troca', need: 1, text: 'Troque 2 esferas com uma mercadora', rw: { hp: 15 } }),
      () => ({ k: 'visitar', id: 'ancora_evento_audiencia', need: 1, text: 'Visite o Salão de Audiências', rw: { esfera: 2 } }),
      () => ({ k: 'evento', id: 'duelo_vencido', need: 1, text: 'Vença um duelo de dança na arena', rw: { esfera: 4 } }),
    ],
  };
  const key = q => q.k + (q.id || '');
  function fill(l) { const L = st.list[l]; let guard = 0; while (L.length < 3 && guard++ < 30) { const q = TPL[l][Math.floor(rnd() * TPL[l].length)](); if (L.some(o => key(o) === key(q))) continue; q.prog = 0; L.push(q); } }
  function bump(l, k, id, n = 1, by) { const L = st.list[l]; for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; if (q.k !== k || (q.id && q.id !== id)) continue; q.prog += n; if (q.prog >= q.need) finish(l, i); } }
  function finish(l, i) {
    const q = st.list[l].splice(i, 1)[0], rw = q.rw || {}, inv = playerRef.inv; st.done++; if (rw.sucata) inv.sucata += rw.sucata; if (rw.esfera) inv.esfera += rw.esfera; if (rw.hp) playerRef.hp = Math.min(playerRef.maxHp, playerRef.hp + rw.hp);
    life.say(`Missão cumprida: ${q.text}! ${Object.entries(rw).map(([a, b]) => '+' + b + ' ' + a).join(' ')}`, 6); bus.emit('quest', { id: q.k }); fill(l);
  }
  bus.on('*', (t, d) => { const l = getLayer(), id = d && d.id;
    if (t === 'abate' && d.by === 'player') bump(l, 'abate', id); else if (t === 'coleta') bump(l, 'coleta', id); else if (t === 'lore') bump(l, 'lore'); else if (t === 'troca') bump(l, 'troca');
    else if (t === 'observar') { const L = st.list[l]; L.forEach((q, i) => { if (q.k === 'observar' && !(q.seen || (q.seen = new Set())).has(id)) { q.seen.add(id); bump(l, 'observar'); } }); }
    else if (t === 'evento' || t === 'duelo_vencido') bump(l, 'evento', t === 'duelo_vencido' ? 'duelo_vencido' : id); });
  let acc = 0, tk = { abrigar: 0, pescar: 0, dancar: 0 };
  function update(dt) {
    const l = getLayer(); fill(l); acc += dt; const A = getAnchors() || {}; if (acc < .5) return; const s = acc, w = weather.state; acc = 0;
    if (l === 'superficie') { if (w.fx.storm > .5 && w.sheltered) bump(l, 'abrigar', null, s); }
    else { for (const n in A) if (n.startsWith('ancora_ponto_pesca_') && Math.hypot(P.x - A[n].position.x, P.z - A[n].position.z) < 4) { bump(l, 'pescar', null, s); break; } if (life.partyOn() && Math.hypot(P.x, P.z + 40) < 30 && P.y > -118) bump(l, 'dancar', null, s); }
    for (const n in A) { const a = A[n]; if ((n.startsWith('ancora_mirante') || n === 'ancora_evento_audiencia') && Math.hypot(P.x - a.position.x, P.z - a.position.z) < 6 && Math.abs(P.y - a.position.y) < 6) { const q = st.list[l].find(o => o.k === 'visitar' && (o.id === 'ancora_mirante' ? n.startsWith('ancora_mirante') : o.id === n)); if (q && !q.hit) { q.hit = 1; bump(l, 'visitar', q.id); } } }
  }
  return { state: st, update, reroll(l) { st.list[l].shift(); fill(l); }, board(l) { fill(l); life.say('Quadro: ' + st.list[l].map(q => `${q.text} (${Math.min(q.prog, q.need)}/${q.need})`).join(' · '), 12); return life.state.message; } };
}
