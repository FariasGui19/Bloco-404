// A Brasa: resistência com rotina própria, reação a clima e imprevistos, e quatro planos contra o Regente.
import * as THREE from 'three';

export function createResistanceSystem({ scene, config, anchors, weather, factory, status, walkHeight, collide, quest, journey, lore, villain, hostiles, summon, cue, onMessage }) {
  const c = config.resistencia, root = new THREE.Group(); root.name = 'resistencia'; scene.add(root);
  const at = (n) => anchors[n]?.position;
  const ready = at('ancora_res_mesa') && at('ancora_passagem_oco') && at('ancora_passagem_toca');
  const all = !ready ? [] : c.membros.map((h, i) => {
    const model = factory.person(h), g = model.g; g.position.copy(at('ancora_res_cama_' + i) ?? at('ancora_res_fogo')); if (h.escala) g.scale.setScalar(h.escala); root.add(g);
    return { cd: 6 + i * 3, h, i, g, model, goal: new THREE.Vector3(), place: '', activity: 'dormindo', walking: false, talk: 0, side: 0, stuck: 0, bed: i, ativo: !h.reserva, morto: false };
  });
  for (const m of all) if (!m.ativo) m.g.visible = false;
  const members = all.filter((m) => m.ativo);
  const totemGeo = new THREE.ConeGeometry(.6, 3.6, 5), eyeGeo = new THREE.SphereGeometry(.34, 10, 8);
  const totemMat = new THREE.MeshStandardMaterial({ color: 0x8a6ae8, emissive: 0x38208a, roughness: .25 }), deadMat = new THREE.MeshStandardMaterial({ color: 0x4a5068 }), eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3da8 });
  const totems = [0, 1, 2].map((i) => { const a = at('ancora_totem_' + i); if (!a) return null; const g = new THREE.Group(); g.position.copy(a); const body = new THREE.Mesh(totemGeo, totemMat); body.position.y = 1.8; const eye = new THREE.Mesh(eyeGeo, eyeMat); eye.position.y = 4.1; g.add(body, eye); root.add(g); return { i, g, body, eye, fall: 0 }; }).filter(Boolean);

  const state = { confianca: 0, plano: 0, aceito: false, moral: 50, totens: [], imprevisto: '', ferido: -1 };
  const herbs = () => ['erva', 'flor de geada', 'flor de degelo'].reduce((s, k) => s + (status.state.inventario[k] ?? 0), 0);
  const spend = (n) => { for (const k of ['erva', 'flor de geada', 'flor de degelo']) while (n > 0 && status.state.inventario[k] > 0) { status.state.inventario[k]--; n--; } };
  const PLANS = [
    { nome: 'Mantimentos', pedido: 'Traga 2 ervas ou flores. Gente com fome não luta.', pronto: () => herbs() >= 2, premio() { spend(2); status.give('elixir de brasa'); return 'A Brasa come hoje. Leve este elixir.'; } },
    { nome: 'Cegar os Olhos', pedido: 'Três totens vigiam o vale: ao sul, a oeste e a leste. Derrube todos.', pronto: () => state.totens.length >= totems.length, premio() { villain.weaken(4); return 'Ele está cego lá fora, e mais fraco.'; } },
    { nome: 'Memória do Vale', pedido: 'Antes de ferir o Regente, entenda quem ele foi. Encontre 3 ecos.', pronto: () => lore.state.ecos.length >= 3, premio() { status.give('lâmina temperada'); return 'Ilvar... meu avô falava desse nome. Tome a lâmina da Brasa.'; } },
    { nome: 'Altares de Vigília', pedido: 'Reacenda os três altares antigos e defenda cada chama até firmar.', pronto: () => (state.altares ?? 0) >= 3, premio() { villain.weaken(3); return 'Três chamas! O véu dele afina.'; } },
    { nome: 'Lança de Brasa', pedido: 'Preciso da haste (primeiro farol), da ponta (cripta), do sinete do Arauto no bastião e de 6 fragmentos.', pronto: () => { const i = status.state.inventario; return i['haste antiga'] > 0 && i['ponta de brasa'] > 0 && i['sinete do bastião'] > 0 && i.fragmento >= 6; },
      premio() { const i = status.state.inventario; i['haste antiga']--; i['ponta de brasa']--; i['sinete do bastião']--; i.fragmento -= 6; status.give('lança de brasa'); return 'Rurik forja a noite inteira. A Lança de Brasa é sua: só ela fura o véu.'; } },
    { nome: 'Noite da Brasa', pedido: 'Quando a barreira do salão cair, avise. Atacaremos os guardas juntos.', pronto: () => journey.state.barreiraAberta, premio() { villain.weaken(4); disarm(); return 'A Brasa tomou o pátio! Vá, o trono é seu.'; } },
  ];
  const LINES = { noite: ['Mimi diz que nunca viu tantas estrelas.', 'Fale baixo: o vigia está dormindo.'], tempestade: ['Segure a porta! O vento entra.', 'Tobe, mais lenha!'], degelo: ['O teto goteja. Alguém traga a bacia.', 'Cheiro de terra molhada. Faz tempo.'], dia: ['A Brasa acorda cedo, o frio também.', 'Passe o caldo.'], aurora: ['Olhem lá fora! Está verde!', 'Até Rurik parou de bater.'] };
  const NEED = [20, 35, 50, 62, 74, 85];
  const disarm = () => { for (const h of hostiles.list) if (h.kind === 'sentinela' || h.kind === 'cavaleiro' || h.kind === 'arqueiro') { h.hp = 0; h.down = 600; } };
  let time = 0, next = c.imprevistosSegundos[0], eventT = 0;

  const EVENTS = {
    batida: () => { cue('alarme_brasa'); return 'Batida! Lacaios farejam a trilha. A Brasa se recolhe à toca.'; },
    coral: () => { state.imprevisto = 'festa'; state.moral = Math.min(100, state.moral + 5); cue('coral'); return 'A Brasa canta junto ao fogo. Pira acompanha na panela, e Juno desafina feliz.'; },
    ronda: () => { state.imprevisto = 'ronda'; cue('alarme_brasa'); return 'Veda manda duplas à superfície: ronda de vigilância ao redor do vale.'; },
    sinal: () => { journey.reveal('Mimi: "O Regente hesita quando ouve o nome dela. Três ecos bastam."'); cue('mensageiro'); return 'Mimi corre até você: "O Regente hesita ao ouvir o nome dela. Anote isso."'; },
    ferido: () => { const f = members[Math.floor(Math.random() * members.length)]; state.ferido = f.i; cue('alarme_brasa'); return `${f.h.nome} voltou com queimadura de gelo. Leve uma erva.`; },
    festa: () => { state.imprevisto = 'festa'; cue('festa'); return 'A Brasa faz uma ceia improvisada. Todos se reúnem ao fogo.'; },
    comboio: () => { status.warm(40); status.give('erva'); cue('comboio'); return 'Um comboio da Brasa trouxe ervas e mantas. Você ganhou uma erva.'; },
    fogueira: () => 'A fogueira da toca quase apagou. A Brasa corre para reacender.',
    mensageiro: () => { cue('mensageiro'); const h = quest.count() < config.portao.selosNecessarios ? quest.hint() : 'Observem o memorial quando escurecer.'; journey.reveal('Mensagem da Brasa: ' + h); return 'Um bilhete da Brasa chega: ' + h; },
  };
  function unexpected(name) {
    const keys = Object.keys(EVENTS), k = name ?? keys[Math.floor(Math.random() * keys.length)];
    if (!EVENTS[k] || !members.length || (k === 'ferido' && state.ferido >= 0)) return;
    state.imprevisto = k; eventT = 45; onMessage(EVENTS[k]());
  }
  const slot = (hour, r) => { let cur = r[r.length - 1]; for (const e of r) if (hour >= e[0]) cur = e; return cur; };
  let ceremony = null;
  const BONDS = [['Pira', 'Juno'], ['Odo', 'Mimi'], ['Rurik', 'Bruna'], ['Veda', 'Tobe']];
  const SKY = ['aurora', 'eclipse', 'meteorito', 'cometa', 'chuva_de_brasas', 'farol_fantasma'];
  const HIDE = ['olho', 'granizo', 'cacada', 'avalanche', 'meteorito', 'ira', 'tremor', 'eclipse', 'sopro_do_trono'];
  const WATCH = ['alcateia', 'migracao', 'revoada', 'mercador'];
  const REACT_LINES = { sky: ['Olha aquilo!', 'Nunca me canso disso.', 'Bonito demais pra ser dele.'], hide: ['Pra dentro, já!', 'Ele nos viu?', 'Abaixem-se!'], watch: ['Algo se move lá fora.', 'Fiquem de olho.', 'Chegando gente.'] };
  /** Reação individual a um evento do mundo (céu, perigo ou movimento lá fora). */
  function onEvent(name) {
    const kind = SKY.includes(name) ? 'sky' : HIDE.includes(name) ? 'hide' : WATCH.includes(name) ? 'watch' : null;
    if (!kind || !members.length) return;
    for (const m of members) {
      let place, act;
      if (kind === 'sky') { place = 'posto'; act = 'admirando o céu'; if (m.h.nome === 'Tobe') act = 'anotando o presságio'; }
      else if (kind === 'hide') { place = m.h.nome === 'Juno' ? 'cama' : m.h.nome === 'Rurik' || m.h.nome === 'Odo' ? 'porta' : 'fogo'; act = m.h.nome === 'Juno' ? 'escondida sob o cobertor' : 'se protegendo'; }
      else { place = m.h.nome === 'Mimi' ? 'vigia' : m.h.nome === 'Odo' ? 'estrada' : name === 'mercador' && ['Pira', 'Juno', 'Rurik'].includes(m.h.nome) ? 'estrada' : null; act = m.h.nome === 'Mimi' ? 'vigiando de longe' : 'de olho'; }
      if (!place) continue;
      m.react = { place, activity: act, until: time + (kind === 'sky' ? 40 : 25) };
    }
    const m = members[Math.floor(Math.random() * members.length)], L = REACT_LINES[kind];
    onMessage(`${m.h.nome}: "${L[Math.floor(Math.random() * L.length)]}"`);
    cue('reacao');
  }
  function decide(m) {
    const w = weather.state, storm = w.rainIntensity > .75; let [, place, activity] = slot(w.timeOfDay, m.h.rotina);
    const outside = place === 'estrada' || place === 'trilha' || place === 'vigia' || place === 'posto';
    if (storm && outside) { place = 'fogo'; activity = 'aquecendo as mãos'; }
    else if (w.weatherState === 'bruma' && outside) { place = 'porta'; activity = 'em guarda na bruma'; }
    else if (w.temperature < -18 && outside) { place = 'fogo'; activity = 'esperando o frio ceder'; }
    else if (w.aurora > .4 && (w.timeOfDay > 20 || w.timeOfDay < 5) && place !== 'cama' && m.i !== 0) { place = 'posto'; activity = 'admirando a aurora no céu'; }
    else if (w.weatherState === 'degelo' && place === 'oficina') { place = 'trilha'; activity = 'colhendo goteiras'; }
    if (state.imprevisto === 'batida') { place = m.i < 2 ? 'porta' : 'fogo'; activity = 'em guarda'; }
    if (state.imprevisto === 'ronda' && place !== 'cama') { place = m.i % 2 ? 'estrada' : 'trilha'; activity = 'em ronda'; }
    if (state.imprevisto === 'festa') { place = 'fogo'; activity = m.h.nome === 'Juno' ? 'dançando em festa' : 'em festa'; }
    if (!state.imprevisto && w.timeOfDay >= 19 && w.timeOfDay < 21 && place !== 'cama') { place = 'fogo'; activity = 'jantando'; }
    if (state.imprevisto === 'fogueira') { place = 'fogo'; activity = 'consertando a fogueira'; }
    if (m.h.nome === 'Juno' && place === 'posto' && w.rainIntensity < .4) activity = 'alimentando os animais';
    if (m.react && time < m.react.until) { place = m.react.place; activity = m.react.activity; }
    if (state.luto && !ceremony && place !== 'cama' && w.timeOfDay >= 17 && w.timeOfDay < 21) { place = 'fogo'; activity = 'em silêncio, de luto'; }
    if (state.ferido === m.i) { place = 'cama'; activity = 'dormindo'; }
    m.activity = activity; m.place = place;
    const a = at(place === 'cama' ? 'ancora_res_cama_' + m.bed : 'ancora_res_' + place) ?? at('ancora_res_fogo');
    m.goal.copy(a); if (place !== 'cama') { m.goal.x += (m.i % 2 ? .8 : -.8) * (m.i > 1 ? 1.6 : 1); m.goal.z += m.i > 1 ? .7 : 0; }
    if (m.react?.pos && time < m.react.until) m.goal.copy(m.react.pos);
    if (ceremony && time < ceremony.until) { const k = members.indexOf(m), an = k / Math.max(1, members.length) * Math.PI * 2; m.goal.set(ceremony.pos.x + Math.cos(an) * 1.6, ceremony.pos.y, ceremony.pos.z + Math.abs(Math.sin(an)) * 1.4 + .8); m.activity = 'em luto, junto ao túmulo'; m.place = 'cerimonia'; }
    else if (ceremony && time >= ceremony.until) ceremony = null;
  }
  const step = new THREE.Vector3();
  function move(m, dt) {
    const p = m.g.position, below = p.y < -5, goalBelow = m.goal.y < -5;
    step.copy(m.goal);
    if (below !== goalBelow) step.copy(at(below ? 'ancora_passagem_toca' : 'ancora_passagem_oco'));
    else if (below && (p.x + 18) * (m.goal.x + 18) < 0) { step.copy(at('ancora_res_porta') ?? m.goal); step.x += p.x < -18 ? .9 : -.9; if (Math.abs(p.z - step.z) > .6) step.x = p.x < -18 ? -19.2 : -16.8; }
    if (below && goalBelow && p.x < -18 && m.goal.x < -18) { // salas ligadas por portas em x = -29
      const zone = (z) => (z < 52 ? 0 : z < 76 ? 1 : 2), zp = zone(p.z), zg = zone(m.goal.z);
      if (zp !== zg) { const dir = zg > zp ? 1 : -1, b = dir > 0 ? [52, 76][zp] : [52, 76][zp - 1], before = (p.z - b) * dir < 0; if (before && Math.abs(p.x + 29) > .9) step.set(-29, p.y, b - dir * 1.8); else step.set(-29, p.y, b + dir * 1.6); }
    }
    if (below && goalBelow) { // despensa a oeste: porta em (-40, 64)
      const inWing = p.x < -40.5 && p.x > -58, goalWing = m.goal.x < -40.5;
      if (inWing && !goalWing) { if (Math.abs(p.z - 64) > 1) step.set(-43, p.y, 64); else step.set(-37, p.y, 64); }
      else if (!inWing && goalWing && p.x < -18 && p.z > 52 && p.z < 76) { if (Math.abs(p.z - 64) > 1 && p.x > -40.5) step.set(-37, p.y, 64); else step.set(-43, p.y, 64); }
    }
    const dx = step.x - p.x, dz = step.z - p.z, d = Math.hypot(dx, dz);
    m.walking = d > .45;
    if (!m.walking) { if (below !== goalBelow) p.copy(at(goalBelow ? 'ancora_passagem_toca' : 'ancora_passagem_oco')); return; }
    const sp = (weather.state.rainIntensity > .75 || state.imprevisto ? 3.2 : (m.h.vel ?? 1.5)) * dt, ox = p.x, oz = p.z;
    let h = Math.atan2(dx, dz); if (m.side > 0) { m.side -= dt; h += 1.4 * (m.i % 2 ? 1 : -1); }
    p.x += Math.sin(h) * sp; p.z += Math.cos(h) * sp; collide(p, .35); m.g.rotation.y = h;
    if (Math.hypot(p.x - ox, p.z - oz) < sp * .4) { m.side = .8; m.stuck += dt; } else m.stuck = Math.max(0, m.stuck - dt * .2);
    if (m.stuck > 2.5) { p.copy(step); m.stuck = 0; } // desiste de contornar
    p.y = walkHeight(p.x, p.z, p.y);
  }
  // habilidades de campo: quando um lacaio chega perto de um membro, ele reage conforme o papel
  const SKILLS = {
    líder: (m, h) => { h.hp -= 2; return 'golpeia com a lança de Veda'; },
    armeiro: (m, h) => { h.state = 'FLEE'; h.timer = 3.5; return 'acerta uma martelada e o lacaio recua'; },
    batedora: (m, h) => { h.hp -= 1; return 'dispara uma flecha precisa'; },
    cozinheira: (m, h, pl) => { h.state = 'FLEE'; h.timer = 3; if (pl.position.distanceTo(m.g.position) < 12) status.warm(25); return 'joga uma concha de caldo fervente'; },
    mensageira: (m, h) => { h.state = 'FLEE'; h.timer = 4; return 'grita e joga uma bola de neve para distrair'; },
    engenheira: (m, h) => { h.hp -= 2; h.state = 'FLEE'; h.timer = 2; return 'aciona uma armadilha de mola'; },
    'ex-guarda': (m, h) => { h.hp -= 1; h.guard = 0; return 'usa o que sabe sobre as táticas deles e quebra a guarda'; },
    curandeiro: (m, h, pl) => { if (pl.position.distanceTo(m.g.position) < 12) status.warm(35); h.state = 'FLEE'; h.timer = 2; return 'lança um pó de brasa que cega e aquece'; },
  };
  function fieldSkills(dt, player) {
    for (const m of members) {
      m.cd -= dt; if (m.cd > 0 || m.g.position.y < -5 || !m.g.visible || state.imprevisto === 'batida') continue;
      let best = null, bd = m.h.papel === 'batedora' ? 18 : 9;
      for (const h of hostiles.list) { if (h.down > 0 || h.rise < 1 || h.kind === 'carcereiro') continue; const d = h.m.g.position.distanceTo(m.g.position); if (d < bd) { bd = d; best = h; } }
      if (!best) continue;
      m.cd = 11 + Math.random() * 5; m.talk = 1.5; const t = SKILLS[m.h.papel]?.(m, best, player) ?? 'ataca';
      if (best.hp <= 0) { best.down = 90; best.rise = 0; }
      cue('golpe_aliado'); onMessage(`${m.h.nome} ${t}!`); state.moral = Math.min(100, state.moral + .5);
    }
  }
  const PAIRS = [['Veda: "Rurik, as flechas?"', 'Rurik: "Três dúzias. Metade sem pena."'], ['Tobe: "Alguém viu minha bacia?"', 'Mimi: "Está com o Rurik, de capacete."'], ['Mimi: "Vi pegadas novas ao norte."', 'Veda: "Quantas?" "Mais do que ontem."'], ['Rurik: "Esse plano tem furos."', 'Veda: "Todo plano tem. Os furos é que nos mantêm vivos."'], ['Tobe: "Ele já foi como nós, sabe?"', 'Veda: "E é por isso que dói."']];
  let pairAt = 0, chat = 12, help = 10, chatLater = '', chatT = 0;
  function update(dt, player) {
    time += dt;
    const W = weather.state, near = members.some((m) => m.g.position.distanceToSquared(player.position) < 64);
    if (near && (chat -= dt) <= 0) { chat = 22 + Math.random() * 15; const k = W.rainIntensity > .75 ? 'tempestade' : W.aurora > .35 ? 'aurora' : W.weatherState === 'degelo' ? 'degelo' : W.timeOfDay > 20 || W.timeOfDay < 5 ? 'noite' : 'dia', p = LINES[k]; onMessage(p[Math.floor(Math.random() * p.length)]); }
    if (villain.state.state === 'CONJURAR' && state.plano >= PLANS.length && (help -= dt) <= 0) {
      help = config.apoioBrasa.intervalo; const m = members[Math.floor(Math.random() * members.length)]; if (m) {
        const v = villain.state, how = [() => { status.warm(40); return 'lança uma brasa: o calor volta ao seu corpo!'; }, () => { v.stun = Math.max(v.stun, 2); return 'prende o Regente com uma corda de fogo!'; }, () => { status.state.vida = Math.min(config.jogadorStatus.vida, status.state.vida + 15); return 'grita do pátio e joga um curativo!'; }, () => { v.hp -= 1; return 'dispara do alto: acertou o Regente!'; }][m.i % 4];
        cue('apoio'); onMessage(`${m.h.nome} ${how()}`); } }
    fieldSkills(dt, player);
    if (near && (pairAt -= dt) <= 0) { pairAt = 60 + Math.random() * 40; const pr = PAIRS[Math.floor(Math.random() * PAIRS.length)]; onMessage(pr[0]); chatLater = pr[1]; chatT = 4; }
    if (chatT > 0 && (chatT -= dt) <= 0 && chatLater) { onMessage(chatLater); chatLater = ''; }
    if ((next -= dt) <= 0) { const [a, b] = c.imprevistosSegundos; next = a + Math.random() * (b - a); unexpected(); }
    if (eventT > 0 && (eventT -= dt) <= 0) state.imprevisto = '';
    for (const m of members) {
      m.talk = Math.max(0, m.talk - dt); decide(m);
      if (m.talk > 0) { m.walking = false; m.g.rotation.y = Math.atan2(player.position.x - m.g.position.x, player.position.z - m.g.position.z); } else move(m, dt);
      const r = m.model, t = time + m.i * 1.7, still = !m.walking && m.talk <= 0, sleep = still && m.place === 'cama';
      r.g.rotation.order = 'YXZ'; r.g.rotation.x = sleep ? -Math.PI / 2 : 0;
      if (sleep) { const bed = at('ancora_res_cama_' + m.bed); if (bed) { m.g.position.copy(bed); m.g.rotation.y = bed.z < 64 ? 0 : Math.PI; m.g.position.z += bed.z < 64 ? .7 : -.7; } }
      else if (m.g.position.y < -5) m.g.position.y = walkHeight(m.g.position.x, m.g.position.z, m.g.position.y);
      const s = m.walking ? Math.sin(time * 7.5 + m.i) * .55 : 0, act = still && !sleep ? m.activity : '';
      let a0 = s, a1 = -s;
      if (m.talk > 0) a1 = -.8 + Math.sin(t * 6) * .35;
      else if (act.includes('céu') || act.includes('guarda')) a1 = -1.8;
      else if (act.includes('luto')) { a0 = a1 = -.3; r.head.rotation.x = .55; }
      else if (act.includes('alimentando')) { a0 = -.7 + Math.sin(t * 3) * .5; a1 = -.3; r.head.rotation.x = .35; }
      else if (act.includes('brincando') || act.includes('dançando') || act.includes('roubando')) { a0 = Math.sin(t * 7) * 1.2; a1 = -Math.sin(t * 7) * 1.2; r.rig.position.y = Math.abs(Math.sin(t * 6)) * .14; }
      else if (act.includes('tricotando') || act.includes('chá') || act.includes('desenhando') || act.includes('ouvindo')) { a0 = a1 = -.9 + Math.sin(t * 3) * .12; r.head.rotation.x = .3; }
      else if (act.includes('trein') || act.includes('afiando') || act.includes('instru')) { a0 = -1.2 + Math.sin(t * 5) * .8; a1 = -.6; }
      else if (act.includes('lenha') || act.includes('consert')) a0 = a1 = -1.1 + Math.sin(t * 4) * .8;
      else if (act) { a0 = -.8 + Math.sin(t * 2) * .25; a1 = -.8 + Math.cos(t * 2.4) * .25; }
      r.arms[0].rotation.x = a0; r.arms[1].rotation.x = a1; r.legs[0].rotation.x = s; r.legs[1].rotation.x = -s;
      r.head.rotation.y = still ? Math.sin(t * .6) * .35 : 0;
      m.g.visible = m.g.position.distanceToSquared(player.position) < 110 * 110;
    }
    // vínculos: duplas que, parados e perto, se viram um para o outro e gesticulam
    for (const [a, b] of BONDS) {
      const A = members.find((q) => q.h.nome === a), B = members.find((q) => q.h.nome === b);
      if (!A || !B || A.walking || B.walking || A.talk > 0 || B.talk > 0 || A.place === 'cama' || B.place === 'cama') continue;
      if (A.g.position.distanceTo(B.g.position) > 3.2) continue;
      A.g.rotation.y = Math.atan2(B.g.position.x - A.g.position.x, B.g.position.z - A.g.position.z);
      B.g.rotation.y = Math.atan2(A.g.position.x - B.g.position.x, A.g.position.z - B.g.position.z);
      A.model.arms[1].rotation.x = -.9 + Math.sin(time * 2.3) * .35; B.model.arms[0].rotation.x = -.9 + Math.cos(time * 2.1) * .35;
      if (!A.bond || time > A.bond) { A.bond = time + 70 + Math.random() * 50; onMessage(`${A.h.nome} e ${B.h.nome} trocam um olhar cúmplice.`); }
    }
    for (const t of totems) {
      const dead = state.totens.includes(t.i); t.body.material = dead ? deadMat : totemMat; t.eye.visible = !dead;
      t.fall = dead ? Math.min(1, t.fall + dt) : 0; t.g.rotation.z = t.fall * 1.35;
      t.eye.position.y = 4.1 + Math.sin(time * 2 + t.i) * .2; t.eye.scale.setScalar(1 + Math.sin(time * 5) * .15);
    }
  }
  const PERS = {
    Veda: { dia: 'Planos se fazem na mesa. Coragem se faz lá fora.', noite: 'Quem vigia à noite vê o que o dia esconde.', tempestade: 'Nevasca cega os totens. Cada tempestade é um presente cruel.', degelo: 'Degelo amolece o inimigo e a nossa moral.', aurora: 'Já vi essa luz uma vez. Foi na noite em que tudo começou.', bruma: 'Sem ver a três passos, só confiança nos guia.', batida: 'Silêncio. Respire como se não existisse.' },
    Rurik: { dia: 'Armadura dele racha com calor, não com força.', noite: 'Forja quente, mão firme, ouvido atento.', tempestade: 'Ferro tem medo de nevasca. Eu, não.', degelo: 'Goteira na oficina! Quem pagou por esta toca?', aurora: 'Bonito. Mas não aquece a bigorna.', bruma: 'Se o aço chorar, é umidade. Não é medo.', batida: 'Tenho dois martelos e nenhuma paciência.' },
    Mimi: { dia: 'Vi o navio preso a leste. Ele brilha por dentro.', noite: 'As estrelas dizem onde o inimigo não está.', tempestade: 'Nevasca apaga pegadas. Boa para eles, ruim para mim.', degelo: 'Pegadas frescas na lama. Contei seis.', aurora: 'Verde, rosa, verde... lembra os olhos dele.', bruma: 'Na bruma, escute: o vento diz quem se move.', batida: 'Dois à esquerda. Um atrás de mim. Não me olhe.' },
    Tobe: { dia: 'Meu povo diz que ninguém nasce gelado.', noite: 'De madrugada os feridos confessam o que não dizem de dia.', tempestade: 'Mantenha os pés secos e o coração, mais ainda.', degelo: 'O degelo traz tosse. Chá de musgo para todos!', aurora: 'Dizem que a aurora cura. Eu mantenho o chá também.', bruma: 'Bruma é pesada nos pulmões. Respire devagar.', batida: 'Alguém vai se machucar. Deixem espaço na enfermaria.' },
    Pira: { dia: 'Prove isto. Não, não faça careta, é pimenta e saudade.', noite: 'Quem tem fome à noite tem alguma coisa na cabeça.', tempestade: 'Panela grande, fogo alto, sopa para todos.', degelo: 'Neve derretida dá o melhor caldo. Segredo de família.', aurora: 'Na aurora, a sopa fica mais doce. Pergunte ao Rurik.', bruma: 'Cheiro de sopa atravessa até bruma. Estratégia militar.', batida: 'Se entrarem aqui, levam a concha na testa.' },
    Juno: { dia: 'Você é o adulto novo? Quer ver meu boneco de neve?', noite: 'Eu devia estar dormindo. Mas não estou. Shh!', tempestade: 'Eu adoro tempestade! A Pira que não gosta.', degelo: 'Poça! Poça! Posso pular na poça?', aurora: 'Olha, olha, olha! A luz está dançando!', bruma: 'Dá para esconder um urso na bruma. Já tentei.', batida: 'Eu sei um atalho que os adultos não conhecem.' },
    Bruna: { dia: 'Tudo tem um mecanismo. Até o Regente. Só não achei ainda.', noite: 'Desenho melhor sem sol. Distrai.', tempestade: 'Vento forte: ótimo para testar o gatilho da armadilha.', degelo: 'Mola enferruja. Maldita água.', aurora: 'Se a luz fosse um mecanismo, eu o desmontava.', bruma: 'Calculei o raio da armadilha. Não pise ali.', batida: 'Tem uma armadilha atrás de você. Não se mexa. Agora, ande.' },
    Odo: { dia: 'Fui guarda dele. Conheço cada passo, cada grito. E me envergonho.', noite: 'Noite é hora de guarda. Meus joelhos protestam, mas obedeço.', tempestade: 'Na guarda dele, tempestade era folga. Aqui, é trabalho.', degelo: 'O inverno dele afrouxa no degelo. Ataquem agora.', aurora: 'Ele odiava a aurora. Mandava cobrir as janelas.', bruma: 'Fique perto. Sentinelas se confundem na bruma, mas eu também.', batida: 'Atrás de mim. Eu sei onde eles batem primeiro.' },
    Nika: { dia: 'Rastro fresco de rena. A despensa agradece.', noite: 'Lobos cantam. Eles não me incomodam, o Regente sim.', tempestade: 'Neve apaga rastros. Hoje eu só ouço.', degelo: 'Lama mostra tudo: botas, patas, garras.', aurora: 'Os animais param para olhar. Eu também.', bruma: 'Na bruma até rastro some.', batida: 'Silêncio. Estão perto.' },
    Gael: { dia: 'Madeira boa é paciente. Eu aprendo com ela.', noite: 'Serro de dia. De noite, só penso nas vigas.', tempestade: 'A torre range. Vou reforçar quando passar.', degelo: 'Madeira inchou. Tudo range.', aurora: 'Minha esposa gostava dessas luzes.', bruma: 'Não vejo o prego. Vou esperar.', batida: 'Largo a serra. Pego o martelo.' },
    Sela: { dia: 'Todo dia desenho as celas. Para ninguém esquecer.', noite: 'À noite ainda ouço as correntes. Aqui o fogo cobre.', tempestade: 'Na cela, a nevasca entrava pela grade. Aqui é casa.', degelo: 'Gotas! Na cela eu contava as gotas.', aurora: 'Da cela eu via só um pedaço dessa luz.', bruma: 'A bruma me lembra o corredor dos presos.', batida: 'Não me levem de volta!' },
  };
  function talk(m) {
    m.talk = 4;
    if (state.ferido === m.i) { if (herbs() > 0) { spend(1); state.ferido = -1; state.imprevisto = ''; state.moral = Math.min(100, state.moral + 15); onMessage(`${m.h.nome}: "Obrigado. Já sinto os dedos."`); } else onMessage(`${m.h.nome} treme. Falta uma erva.`); return; }
    const w = weather.state;
    const per = PERS[m.h.nome], key = state.imprevisto === 'batida' ? 'batida' : w.rainIntensity > .75 ? 'tempestade' : w.weatherState === 'degelo' ? 'degelo' : w.weatherState === 'bruma' ? 'bruma' : w.aurora > .35 ? 'aurora' : w.timeOfDay > 20 || w.timeOfDay < 5 ? 'noite' : 'dia';
    if (per) { cue(m.h.voz === 'aguda' ? 'fala_aguda' : m.h.voz === 'grave' ? 'fala_grave' : 'fala'); onMessage(`${m.h.nome} (${m.h.papel}): "${per[key] ?? per.dia}" · ${m.activity}`); return; }
    const line = state.imprevisto === 'batida' ? 'Fale baixo. Eles estão lá em cima.' : w.rainIntensity > .75 ? 'Nevasca é cobertura: os totens enxergam pior.' : w.weatherState === 'degelo' ? 'Degelo! O Regente fica irritado, e nós aproveitamos.'
      : ({ Veda: 'Planos se fazem na mesa. Coragem se faz lá fora.', Rurik: 'Armadura dele racha com calor, não com força.', Mimi: 'Vi o navio preso a leste. Ele brilha por dentro.', Tobe: 'Meu povo diz que ninguém nasce gelado.' })[m.h.nome] ?? '...';
    onMessage(`${m.h.nome} (${m.h.papel}): "${line}" · ${m.activity}`);
  }
  function nearest(player) {
    const p = player.position, near = (v, r) => Math.abs(v.y - (p.y - config.jogador.altura)) < 2.5 && Math.hypot(v.x - p.x, v.z - p.z) < r;
    for (const t of totems) if (!state.totens.includes(t.i) && near(t.g.position, 3)) return { label: 'Derrubar o totem de vigia', run: () => { state.totens.push(t.i); state.moral = Math.min(100, state.moral + 10); cue('totem'); onMessage(`O totem tomba (${state.totens.length}/${totems.length}).`); if (state.totens.length < totems.length) summon(player); } };
    for (const m of members) if (near(m.g.position, 2.2)) return { label: `Falar com ${m.h.nome}`, run: () => talk(m) };
    const table = at('ancora_res_mesa');
    if (table && near(table, 3.2)) {
      const plan = PLANS[state.plano];
      if (!plan) return { label: 'Olhar o mapa da Brasa', run: () => onMessage(`Todos os planos cumpridos. Moral da Brasa: ${state.moral}.`) };
      return { label: !state.aceito ? `Ouvir o plano: ${plan.nome}` : `Relatar o plano: ${plan.nome}`, run: () => {
        if (!state.aceito && state.confianca < NEED[state.plano]) onMessage(`Veda: "Ainda não confio o bastante." (confiança ${state.confianca}/${NEED[state.plano]}) Ajude a Brasa com as tarefas.`);
        else if (!state.aceito) { state.aceito = true; journey.reveal(`Plano "${plan.nome}": ${plan.pedido}`); cue('plano'); onMessage('Veda: "' + plan.pedido + '"'); }
        else if (!plan.pronto()) onMessage('Ainda não. ' + plan.pedido);
        else { onMessage('Veda: "' + plan.premio() + '"'); state.plano++; state.aceito = false; state.confianca = Math.min(100, state.confianca + 6); state.moral = Math.min(100, state.moral + 15); cue('plano'); }
      } };
    }
    return null;
  }
  return {
    state, members, totems, lines: LINES, personalities: PERS, abilities: Object.keys(SKILLS), update, nearest, unexpected, onEvent, all,
    /** Morte de um membro: sai da rotina, deixa luto. Devolve o membro. */
    kill(m) { const k = members.indexOf(m); if (k < 0) return null; members.splice(k, 1); m.ativo = false; m.morto = true; m.g.visible = false; if (state.ferido === m.i) state.ferido = -1; return m; },
    /** Chegada de um novo membro (reserva); ocupa uma cama livre. */
    recruit(nome) {
      const m = all.find((q) => q.h.nome === nome && !q.ativo && !q.morto); if (!m) return null;
      const used = new Set(members.map((q) => q.bed)); let b = 0; while (used.has(b) && b < 8) b++; m.bed = b % 8; m.ativo = true; m.g.visible = true;
      m.g.position.copy(at('ancora_res_porta') ?? at('ancora_res_fogo')); members.push(m); return m;
    },
    ceremony(pos, secs = 40) { ceremony = pos ? { pos, until: time + secs } : null; },
    ceremonyActive: () => !!ceremony,
    now: () => time, feeding: () => { const j = members.find((q) => q.h.nome === 'Juno'); return j && !j.walking && j.activity === 'alimentando os animais' ? j.g.position : null; }, plans: PLANS, need: NEED, events: Object.keys(EVENTS),
    snapshot: () => ({ confianca: state.confianca, altares: state.altares ?? 0, plano: state.plano, aceito: state.aceito, moral: state.moral, totens: [...state.totens], ativos: members.map((q) => q.h.nome), mortos: all.filter((q) => q.morto).map((q) => q.h.nome) }),
    restore(d) {
      if (d.ativos) { members.length = 0; const used = new Set(); for (const m of all) { m.morto = (d.mortos ?? []).includes(m.h.nome); m.ativo = d.ativos.includes(m.h.nome); m.g.visible = m.ativo; if (m.ativo) { members.push(m); if (used.has(m.bed)) m.bed = [0, 1, 2, 3, 4, 5, 6, 7].find((b) => !used.has(b)) ?? 0; used.add(m.bed); } } }
      Object.assign(state, d, { totens: [...(d.totens ?? [])], imprevisto: '', ferido: -1 }); if (state.plano >= PLANS.length) disarm(); },
    dispose() { scene.remove(root); for (const o of [totemGeo, eyeGeo, totemMat, deadMat, eyeMat]) o.dispose(); },
  };
}
