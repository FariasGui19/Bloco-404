/**
 * Códice e falas do Reino Doce. Sem dependência de THREE.
 * - unlock(id): libera uma entrada (segredos só liberam quando os pré-requisitos já foram descobertos; senão ficam "pendentes" e liberam sozinhos depois).
 * - talk(ctx): fala de um habitante conforme situação (hora, clima, evento) e identidade (notável ou facção).
 * - notableFor(trabalho, papel, índice): atribui identidades nomeadas aos habitantes.
 * - getNearBoard(x,z) / readBoard(b): murais (anchors ancora_mural_<id>, userData {board:'praca'}).
 * bus: escuta 'blackout','alarm_on','lab_event','festival','easter','interior_lore'; emite 'lore_found' {id,title,cat,count,total}.
 */
export function createLoreSystem({ config, anchors, weather, bus, data }) {
  const D = data, E = D.entries, ws = weather.state, all = anchors.all || [], emit = (n, x) => bus && bus.emit(n, x);
  const found = {}, pending = {}, boardPage = {}, taken = {}, ev = { kind: null, until: 0, alarm: 0, black: 0, fest: 0 };
  let clock = 0, count = 0; const total = Object.keys(E).length, state = { count: 0, total };
  const boards = all.filter(e => e.name.startsWith('ancora_mural_')).map(e => ({ x: e.x, z: e.z, id: e.u.board }));

  const hasAll = req => !req || req.every(r => found[r]);
  function unlock(id, silent) {
    const e = E[id]; if (!e || found[id]) return false;
    if (!hasAll(e[3])) { pending[id] = true; return false; }
    found[id] = true; delete pending[id]; count++; state.count = count;
    if (!silent) emit('lore_found', { id, title: e[1], cat: D.cats[e[0]], count, total });
    for (const p in pending) if (hasAll(E[p][3])) unlock(p, silent);   // peças que se encaixam
    return true;
  }
  if (bus) {
    bus.on('blackout', e => { ev.black = clock + e.dur; unlock('nucleo'); });
    bus.on('alarm_on', e => { ev.alarm = clock + e.dur; });
    bus.on('lab_event', e => { ev.kind = e.kind; ev.until = clock + 25; if (e.kind === 'boom') unlock('nucleo'); if (e.kind === 'rainbow' || e.kind === 'fog') unlock('exp47'); });
    bus.on('festival', e => { ev.fest = clock + e.dur; });
    bus.on('interior_lore', e => unlock(e.id)); bus.on('lore_unlock', e => unlock(e.id));
    bus.on('easter', e => { const m = { pote_de_ouro: 'estrela', lapide: 'cemiterio', fonte: 'fonte', rei_gumbald: 'gumbald', enchiridion: 'museu', mordomo: 'hortela', celas: 'cela13', diario_jujuba: 'exp47', receita: 'torta0', relogio: 'castelo', sapo_dourado: 'lago', barco: 'lago', pijama: 'nucleo', calabouco: 'calabouco', pedra_gigantes: 'guardioes', trem: 'tarifa' }[e.id]; if (m) unlock(m); });
  }
  function tags(extra) {
    const h = ws.timeOfDay, t = {};
    t.any = 1; if (ws.daylight > .5) t.day = 1; else if (ws.daylight < .3) t.night = 1; if (h >= 5 && h < 7) t.dawn = 1; if (h >= 17 && h < 19) t.dusk = 1;
    if (ws.rainIntensity > .3) t.rain = 1; if (ws.weatherState === 'storm') t.storm = 1; if (ws.weatherState === 'snow') t.snow = 1; if (ws.weatherState === 'mist') t.mist = 1;
    if (ev.black > clock) t.blackout = 1; if (ev.alarm > clock) t.alarm = 1; if (ev.fest > clock) t.festa = 1;
    if (ev.until > clock && ev.kind) { t[ev.kind] = 1; if (ev.kind === 'overflow') t.slime = 1; }
    if (extra) for (const k in extra) if (extra[k]) t[k] = 1; return t;
  }
  function pickLine(lines, t) {
    const spec = lines.filter(l => l[0] !== 'any' && t[l[0]] && hasAll(l[3])), any = lines.filter(l => l[0] === 'any' && hasAll(l[3]));
    const pool = (spec.length && (Math.random() < .75 || !any.length)) ? spec : (any.length ? any : spec); return pool.length ? pool[(Math.random() * pool.length) | 0] : null;
  }
  function notableFor(job, role, idx) {
    const rc = taken['rc_' + role] || 0;
    for (const id in D.notables) {
      if (taken[id]) continue; const m = D.notables[id].match || {};
      const ok = (m.job && job && job.startsWith(m.job)) || (m.role && m.role === role && (m.first ? rc === 0 : m.second ? rc === 1 : true)) || (m.idx !== undefined && m.idx === idx);
      if (ok) { taken[id] = 1; if (m.role) taken['rc_' + m.role] = (taken['rc_' + m.role] || 0) + 1; const N = D.notables[id]; return { id, name: N.name, role: N.role, faction: N.faction }; }
    }
    return null;
  }
  /** ctx: { who:{id,...}|null, faction, job, role, zombie, argue, fest } -> { title, text } */
  function talk(ctx) {
    if (ctx.zombie) return { title: 'Habitante (zumbi de bala)', text: 'Uuurgh... açúcar... cru... mais doce...' };
    if (ctx.argue) { const A = D.argue[(Math.random() * D.argue.length) | 0]; return { title: ctx.who ? ctx.who.name : 'Habitante', text: '“' + A[0] + '” — “' + A[1] + '”' }; }
    const t = tags(ctx.fest ? { festa: 1 } : null), N = ctx.who && D.notables[ctx.who.id];
    const line = pickLine(N ? N.lines : (D.generic[ctx.faction] || D.generic.civis), t); let text = line ? line[1] : 'Bom dia!';
    if (line && line[2]) unlock(line[2]);
    for (const k in D.situation) if (t[k] && Math.random() < .45) { text += ' ' + D.situation[k]; break; }
    if (ctx.who) unlock(ctx.who.id);
    return { title: ctx.who ? ctx.who.name + ' (' + ctx.who.role + ')' : 'Habitante (' + (ctx.job || ctx.role || 'civil') + ')', text };
  }
  function getNearBoard(x, z, r) { const rr = (r || 3.2) * (r || 3.2); for (let i = 0; i < boards.length; i++) { const b = boards[i], dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz < rr) return b; } return null; }
  function readBoard(b) {
    const B = D.boards[b.id]; if (!B) return null; const i = boardPage[b.id] = ((boardPage[b.id] === undefined ? -1 : boardPage[b.id]) + 1) % B.pages.length, pg = B.pages[i];
    (pg.u || []).forEach(u => unlock(u)); return { title: B.title + ' (' + (i + 1) + '/' + B.pages.length + ')', text: pg.x };
  }
  function list() { return D.cats.map((c, ci) => ({ cat: c, items: Object.keys(E).filter(id => E[id][0] === ci).map(id => ({ id, title: found[id] ? E[id][1] : '???', text: found[id] ? E[id][2] : (pending[id] ? 'Você sente que falta uma peça para entender isto...' : ''), found: !!found[id] })) })); }
  const update = dt => { clock += dt; };
  const serialize = () => ({ found: Object.keys(found), pages: boardPage });
  function restore(o) { if (!o) return; (o.found || []).forEach(id => unlock(id, true)); Object.assign(boardPage, o.pages || {}); }
  return { state, entries: E, has: id => !!found[id], unlock, talk, notableFor, getNearBoard, readBoard, list, update, serialize, restore, dispose() { boards.length = 0; } };
}
