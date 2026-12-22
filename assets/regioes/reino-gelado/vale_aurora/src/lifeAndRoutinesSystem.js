import * as THREE from 'three';
import { createCharacterFactory } from './characterFactory.js';
import { createEventsSystem } from './eventsSystem.js';
import { createHostileSystem } from './hostileSystem.js';
import { createShelterSystem } from './shelterSystem.js';
import { createCastleSystem } from './castleSystem.js';
import { createProjectiles } from './projectiles.js';
import { createJourneySystem } from './journeySystem.js';
import { createPrisonSystem } from './prisonSystem.js';
import { createLakeSystem } from './lakeSystem.js';
import { createQuestSystem } from './questSystem.js';
import { createVillainSystem } from './villainSystem.js';
import { createMissionSystem } from './missionSystem.js';
import { createGhostSystem } from './ghostSystem.js';
import { createLoreSystem } from './loreSystem.js';
import { createWorldCycleSystem } from './worldCycleSystem.js';
import { createResistanceSystem } from './resistanceSystem.js';
import { createInterferenceSystem } from './interferenceSystem.js';

const TICK = 0.2;

export function createLifeSystem({ scene, config, anchors, weather, groundY, walkHeight, collide, status, gate, barrier, cue = () => {}, worldFx = () => {}, onMessage = () => {} }) {
  const root = new THREE.Group(); root.name = 'vida'; scene.add(root);
  const factory = createCharacterFactory();
  const tmp = new THREE.Vector3(), prev = new THREE.Vector3();
  const anchor = (n, fx = 0, fz = 0) => anchors[n]?.position ?? new THREE.Vector3(fx, groundY(fx, fz), fz);

  const refuges = createShelterSystem({ anchors, config });
  const agents = [];
  for (const [kind, s] of Object.entries(config.fauna.especies)) {
    const home = anchor('ancora_fauna_' + kind);
    const n = Math.round(s.qtd * config.fauna.densidade);
    for (let i = 0; i < n; i++) {
      const model = factory.animal(kind, s.cor), g = model.g;
      g.scale.setScalar(s.escala ?? 1);
      g.position.set(home.x + (Math.random() - .5) * 8, home.y, home.z + (Math.random() - .5) * 8);
      root.add(g);
      agents.push({ stuck: 0, turn: 0, slot: null, sheltered: false, kind, s, g, model, home, target: g.position.clone(), state: 'IDLE', timer: Math.random() * 4, phase: Math.random() * 9, fed: 0 });
    }
  }

  // filhotes: menores, seguem um adulto da própria espécie
  for (const [kind, n] of Object.entries(config.fauna.filhotes ?? {})) {
    const adults = agents.filter((a) => a.kind === kind); if (!adults.length) continue;
    for (let i = 0; i < Math.round(n * config.fauna.densidade); i++) {
      const mother = adults[i % adults.length], s = { ...mother.s, tam: mother.s.tam * .55, vel: mother.s.vel * 1.15, baixar: (mother.s.baixar ?? .1) * .55 };
      const model = factory.animal(kind, s.cor), g = model.g; g.scale.setScalar((mother.s.escala ?? 1) * .55);
      g.position.copy(mother.g.position); g.position.x += 1; root.add(g);
      agents.push({ stuck: 0, turn: 0, slot: null, sheltered: false, mother, kind, s, g, model, home: mother.home, target: g.position.clone(), state: 'IDLE', timer: Math.random() * 3, phase: Math.random() * 9, fed: 0 });
    }
  }

  const people = config.habitantes.map((h) => {
    const model = factory.person(h), g = model.g;
    g.position.copy(h.patrulha ? new THREE.Vector3(h.patrulha[0][0], 0, h.patrulha[0][1]) : anchor('ancora_npc_cama', -9.5, -2.5)); root.add(g);
    return { lying: 0, h, g, model, path: [], activity: '', place: '', state: 'REST', phase: Math.random() * 9, talk: 0, line: 0, step: 0 };
  });

  // rotas: portas do refúgio para os habitantes não atravessarem paredes
  const V = (x, z) => new THREE.Vector3(x, 0, z);
  const inside = (p) => Math.abs(p.x) < 14 && Math.abs(p.z) < 10;
  const roomPath = (p) => {
    const hub = V(p.x < -5 ? -3 : 3, 6);
    if (p.x < -5) return [V(-6, -4), V(-4, -4), hub];
    if (p.x > 5) return p.z < 0 ? [V(6, -4), V(4, -4), hub] : [V(8.8, 1.4), V(6.3, 1.8), V(6, 4), V(4, 4), hub];
    return [V(2.8, p.z < 0 ? -4 : p.z), hub];
  };
  // contorno do refúgio para quem vai às áreas laterais
  const yard = (p) => Math.abs(p.x) > 14 && Math.abs(p.x) < 27 && p.z > -24 && p.z < 11 ? [V(p.x < 0 ? -19 : 19, 13)] : [];
  const inCourt = (p) => Math.abs(p.x) < 27 && p.z > -24 && p.z < 28;
  const viaPortao = (p) => [V(0, 24), V(0, 32), ...(Math.abs(p.x) > 27 ? [V(p.x < 0 ? -33 : 33, 33)] : [])];
  function route(from, to) {
    const path = [], a = inside(from), b = inside(to);
    if (a) path.push(...roomPath(from)); else path.push(...yard(from));
    if (a !== b) { const door = [V(0, 8), V(0, 13)]; path.push(...(a ? door : door.reverse())); }
    if (b) path.push(...roomPath(to).reverse()); else path.push(...yard(to));
    if (inCourt(from) !== inCourt(to)) {
      const g = viaPortao(inCourt(from) ? to : from), tail = b ? path.splice(path.length - (roomPath(to).length + 2)) : path.splice(path.length - yard(to).length);
      if (inCourt(from)) path.push(...g, ...tail); else path.push(...g.reverse(), ...tail);
    }
    path.push(to.clone()); return path;
  }
  const slot = (hour, r) => { let cur = r[r.length - 1]; for (const e of r) if (hour >= e[0]) cur = e; return cur; };

  function think(a, player) {
    const w = weather.state, p = a.g.position, d = p.distanceTo(player.position);
    const night = w.timeOfDay < 6 || w.timeOfDay > 19, storm = w.rainIntensity > .75;
    a.timer -= TICK; a.fed = Math.max(0, a.fed - TICK);
    if (ghosts.near && a.state !== 'FLEE' && Math.random() < .03) { a.state = 'ALERT'; a.timer = 3; }
    else if (w.aurora > .5 && !storm && a.state === 'WANDER' && Math.random() < .01) { a.state = 'IDLE'; a.timer = 5; } // param para olhar o céu
    if (!storm) { refuges.release(a); a.sheltered = false; }
    if (d < (storm && a.slot ? 2.2 : a.s.medo) && a.fed <= 0) {
      a.sheltered = false;
      a.state = 'FLEE'; a.timer = 2;
      tmp.subVectors(p, player.position).setY(0).normalize().multiplyScalar(14);
      a.target.copy(p).add(tmp);
    } else if (storm) {
      const slot = refuges.claim(a);
      if (slot) { if (a.state !== 'SEEK_SHELTER') { a.state = 'SEEK_SHELTER'; a.target.set(slot.x, 0, slot.z); a.stuck = 0; } }
      else if (a.state !== 'REST') { a.state = 'REST'; a.timer = 8; } // sem vaga: encolhe onde está
    } else if (a.timer <= 0 || a.state === 'SEEK_SHELTER') {
      const r = Math.random(), asleep = night !== a.s.noturno;
      a.state = asleep && r < .8 ? 'REST' : r < .3 ? 'IDLE' : r < .65 ? 'WANDER' : r < .85 ? 'SEEK_FOOD' : 'EAT';
      if (a.kind === 'foca' && r > .9) a.state = 'DRINK';
      a.timer = 3 + Math.random() * 7;
      if (a.state === 'WANDER' || a.state === 'SEEK_FOOD') a.target.set(a.home.x + (Math.random() - .5) * a.s.raio * 2, 0, a.home.z + (Math.random() - .5) * a.s.raio * 2);
      { const fd = resistance?.feeding?.(); if (fd && ['lebre', 'pompom', 'esquilo', 'casco'].includes(a.kind) && Math.hypot(a.g.position.x - fd.x, a.g.position.z - fd.z) < 70 && Math.random() < .6) { a.state = 'SEEK_FOOD'; a.target.set(fd.x + (Math.random() - .5) * 5, 0, fd.z + (Math.random() - .5) * 5); } }
      if (a.state === 'DRINK') a.target.set(config.agua.centro[0] + 19, 0, config.agua.centro[1] + 8);
    }
    if (a.mother && !storm && a.state !== 'FLEE') {
      const q = a.mother.g.position, far = (q.x - p.x) ** 2 + (q.z - p.z) ** 2 > 5;
      if (far) { a.state = 'WANDER'; a.target.set(q.x + Math.sin(a.phase) * 1.2, 0, q.z + Math.cos(a.phase) * 1.2); }
      else if (a.mother.state === 'REST' || a.mother.state === 'EAT') a.state = a.mother.state;
    }
    const l = config.limites;
    a.target.x = THREE.MathUtils.clamp(a.target.x, l.minX, l.maxX); a.target.z = THREE.MathUtils.clamp(a.target.z, l.minZ, l.maxZ);
  }

  function walk(g, target, speed, dt) {
    const dx = target.x - g.position.x, dz = target.z - g.position.z, d = Math.hypot(dx, dz);
    if (d < .3) return false;
    const step = Math.min(d, speed * dt);
    g.position.x += dx / d * step; g.position.z += dz / d * step;
    g.rotation.y = Math.atan2(dx, dz);
    return true;
  }

  const cairn = (k) => { const st = cycle.state; if (st.cairns.includes(k)) return 'Você já deixou uma pedra aqui.'; st.cairns.push(k); cue('reacao'); if (st.cairns.length === 3) { status.give('amuleto de cairn'); resistance.state.moral = Math.min(100, resistance.state.moral + 10); return 'Três cairns completos. Algo quente cai na sua mão: um amuleto de cairn.'; } return `Cairn ${st.cairns.length}/3. Alguém sussurra: continue.`; };
  let clk = 0, estoqueAt = 0, livroI = -1;
  const SKYEV = ['aurora', 'eclipse', 'meteorito', 'cometa', 'chuva_de_brasas', 'farol_fantasma'], HIDEEV = ['olho', 'granizo', 'cacada', 'avalanche', 'meteorito', 'ira', 'tremor', 'eclipse', 'sopro_do_trono'];
  /** Servos do castelo reagem a eventos: olham o céu no pátio ou correm para dentro. */
  const reactPeople = (name) => {
    const sky = SKYEV.includes(name), hide = HIDEEV.includes(name); if (!sky && !hide) return;
    for (const n of people) { if (n.h.patrulha) continue; n.react = hide ? { place: 'salao', activity: 'se escondendo do ' + name.replace('_', ' '), until: clk + 20 } : { place: 'patio', activity: 'olhando o céu', until: clk + 30 }; }
  };
  const evCue = (n) => { cue(n); resistance?.onEvent?.(n); reactPeople(n); };
  const shots = createProjectiles({ scene, status });
  const hostiles = createHostileSystem({ scene, config, anchors, weather, factory, walkHeight, collide, status, shots, cue, onMessage });
  let journey = null;
  let lastPlayer = null, teleport = null;
  const events = createEventsSystem({ scene, config, anchors, weather, groundY, factory, agents, anchor, onMessage, world: (k) => worldFx(k, lastPlayer), cue: evCue,
    pack: () => { if (lastPlayer) hostiles.summonPack(lastPlayer); } });
  const quest = createQuestSystem({ scene, config, anchors, status, gate, onMessage, blocked: (id) => journey.sealBlock(id) });
  const summon = (player) => hostiles.summonPack(player);
  const villain = createVillainSystem({ scene, config, anchors, weather, factory, status, shots, summon, cue, onMessage });
  journey = createJourneySystem({ scene, config, anchors, status, quest, villain, weather, barrier, summon, trigger: (n) => events.trigger(n), onMessage });
  const prison = createPrisonSystem({ scene, config, anchors, factory, quest, status, walkHeight, onMessage, reveal: (t) => journey.reveal(t) });
  const castle = createCastleSystem({ scene, config, anchors, weather, factory, status, summon, cue, onMessage });
  const lore = createLoreSystem({ scene, config, anchors, status, journey, villain, cue, onMessage });
  const resistance = createResistanceSystem({ scene, config, anchors, weather, factory, status, walkHeight, collide, quest, journey, lore, villain, hostiles, summon, cue, onMessage });
  const missions = createMissionSystem({ scene, config, anchors, status, journey, resistance, hostiles, summon, cue, onMessage });
  const ghosts = createGhostSystem({ scene, config, anchors, weather, factory, journey, status, cue, onMessage });
  const meddle = createInterferenceSystem({ scene, config, anchors, weather, status, walkHeight, agents, villain, resistance, summon, cue: evCue, onMessage });
  const cycle = createWorldCycleSystem({ scene, config, anchors, weather, status, resistance, villain, hostiles, agents, missions, lore, journey, trigger: (n, pl) => events.trigger(n, pl ?? lastPlayer), cue, onMessage });
  const lake = createLakeSystem({ scene, config, weather, status, onMessage });
  const storm = () => weather.state.rainIntensity > .75, night = () => weather.state.timeOfDay > 19.5 || weather.state.timeOfDay < 5.5;
  const allowed = (r) => !r || (r === 'senha' && missions.state.senha) || (r === 'barreira' && journey.state.barreiraAberta) || (r === 'noite' && night()) || (r === 'tempestade' && storm());

  // cada interação reage ao clima/hora do momento: [rótulo(), ação()]
  const W = () => weather.state;
  let sinoAt = 0; const eggCount = { boneco: 0, cofre: 0 };
  const EGGS = { boneco: ['Um boneco de neve de cachecol azul. A plaquinha diz: "Guardião do posto (Juno, 11 anos)".', 'O nariz de cenoura está meio mordido. Alguém jura que não foi ele.', 'Alguém deixou uma lanterninha acesa na mão dele.'] };
  const INTERACTIONS = {
    lareira: [() => storm() ? 'Reforçar o fogo contra a nevasca' : 'Aquecer-se na lareira', () => { W().wetness = 0; status.warm(storm() ? 120 : 60); return 'O fogo estala. Você está seco e aquecido.'; }],
    sino: [() => storm() ? 'Tocar o sino de alerta' : 'Tocar o sino', () => { for (const a of agents) { a.fed = 0; a.state = 'ALERT'; a.timer = 3; } for (const h of hostiles.list) if (h.m.g.position.distanceTo(anchor('ancora_interacao_sino')) < 60) { h.state = 'FLEE'; h.timer = 8; } return 'O sino ecoa. Os hostis próximos recuam.'; }],
    telescopio: [() => 'Usar o telescópio', () => night() && W().cloud < .5 ? (weather.boostAurora(60), 'Você acompanha a aurora se formando.') : night() ? 'As nuvens escondem tudo.' : 'Ainda há luz demais para observar.'],
    pesca: [() => weather.isIceWalkable() ? 'Pescar pelo buraco no gelo' : 'Lançar a linha na água aberta', () => { if (storm()) return 'O vento arranca a linha. Impossível pescar agora.'; if (Math.random() < (weather.isIceWalkable() ? .45 : .75)) { status.give('peixe'); return 'Você fisgou um peixe prateado!'; } return 'Nada mordeu desta vez.'; }],
    cama: [() => storm() ? 'Dormir até a tempestade passar' : 'Dormir 8 horas', () => { if (storm()) weather.setWeather('limpo', 4); weather.setTime(W().timeOfDay + 8); W().wetness = 0; status.state.vida = config.jogadorStatus.vida; status.warm(30); return 'Você acorda descansado.'; }],
    diario: [() => 'Ler o diário', () => storm() ? '"Quando o vento grita, o sino afasta os espreitadores."' : night() ? '"À noite, a parede da gruta deixa de ser parede."' : '"Um dos livros da estante do salão brilha quando tocado."'],
    colheita: [() => 'Colher ervas', () => { status.give('erva'); return 'Você colheu um punhado de hortelã.'; }],
    trono: [() => W().aurora > .35 ? 'Sentar no trono sob a aurora' : 'Sentar no trono de gelo', () => W().aurora > .35 ? (status.warm(180), 'O trono pulsa com a luz do céu. O frio quase não te toca.') : 'É frio, imponente e nada confortável.'],
    poco: [() => W().temperature < -18 ? 'Quebrar o gelo do poço' : 'Puxar água do poço', () => W().temperature < -18 ? 'A água congelou por inteiro. Você arranca só uma lasca.' : 'O balde sobe com água e lascas de gelo.'],
    fonte: [() => 'Fazer um pedido na fonte', () => { events.trigger(night() ? 'estrela' : 'cristais'); return 'Você faz um pedido…'; }],
    flor: [() => W().weatherState === 'degelo' ? 'Colher a flor de degelo' : W().rainIntensity > .2 ? 'Colher a flor de geada' : 'Examinar o broto fechado', () => { if (W().weatherState === 'degelo') { status.give('flor de degelo'); status.state.vida = config.jogadorStatus.vida; return 'A flor aquece suas mãos.'; } if (W().rainIntensity > .2) { status.give('flor de geada'); return 'Ela só abre quando neva.'; } return 'O broto espera por neve ou degelo.'; }],
    portao: [() => quest.isOpen() ? 'Examinar o portão aberto' : `Abrir o portão (${quest.count()}/${config.portao.selosNecessarios} selos)`, () => quest.tryOpen()],
    acampamento: [() => storm() ? 'Abrigar-se junto à fogueira rebelde' : 'Descansar no acampamento', () => { status.warm(90); status.state.vida = config.jogadorStatus.vida; return `Os rebeldes sussurram: "Encontre os selos: ${quest.hint()}"`; }],
    prisioneiro: [() => 'Soltar os prisioneiros', () => quest.free()],
    caldeirao: [() => 'Mexer o caldeirão', () => { const i = status.state.inventario; const herb = ['erva', 'flor de geada', 'flor de degelo'].find((k) => i[k] > 0); if (!herb) return 'Falta uma erva ou uma flor.'; i[herb]--; status.warm(240); if ((i.fragmento ?? 0) >= 2) { i.fragmento -= 2; status.give('elixir de brasa'); return 'Elixir de brasa! Seus golpes agora ferem o dobro o Regente.'; } return 'Você prepara um tônico. O frio recua por um bom tempo.'; }],
    forja: [() => status.state.inventario['lâmina temperada'] ? 'A forja ainda crepita' : 'Temperar uma lâmina (2 fragmentos)', () => { const i = status.state.inventario; if (i['lâmina temperada']) return 'Sua lâmina já está pronta.'; if ((i.fragmento ?? 0) < 2) return 'Faltam fragmentos de lacaios.'; i.fragmento -= 2; status.give('lâmina temperada'); return 'Lâmina temperada: seus golpes ferem o dobro os lacaios.'; }],
    quartel: [() => 'Sabotar o arsenal', () => { for (const h of hostiles.list) if (h.kind === 'sentinela' || h.kind === 'arqueiro') h.hp = 1; return 'Cordas cortadas, lanças rachadas. Os guardas ficaram frágeis.'; }],
    viveiro: [() => 'Abrir as baias das feras', () => { events.trigger('migracao'); return 'Os animais presos escapam para o vale.'; }],
    espelho: [() => 'Encarar o grande espelho', () => { castle.trigger('aparicao', lastPlayer); return journey.state.barreiraAberta ? 'O reflexo hesita. Ele tem medo.' : 'Seu reflexo sorri antes de você.'; }],
    arquivo: [() => 'Folhear o arquivo proibido', () => { journey.reveal('Arquivo: "Quando erguer espelhos, o verdadeiro Regente é o único que projeta brilho no peito."'); return 'Você anota o segredo dos espelhos.'; }],
    res_enfermaria: [() => 'Descansar na enfermaria', () => { if (resistance.state.confianca < 20) return 'Tobe: "Ainda não te conheço. Ajude a Brasa primeiro."'; if (status.state.vida >= config.jogadorStatus.vida && status.state.calor > 90) return 'Você não precisa de cuidados.'; status.state.vida = config.jogadorStatus.vida; status.warm(120); W().wetness = 0; return 'Tobe enfaixa suas queimaduras. Você está novo.'; }],
    res_treino: [() => 'Observar o treino da Brasa', () => { resistance.state.moral = Math.min(100, resistance.state.moral + 1); journey.reveal('Treino: "Esquive de lado, nunca para trás. O círculo dourado é seu amigo."'); return 'Os novatos repetem esquivas. Veda corrige a postura de cada um.'; }],
    registro_vale: [() => 'Ler o Livro do Vale', () => cycle.registro()],
    cairn_a: [() => 'Colocar uma pedra no cairn', () => cairn('a')], cairn_b: [() => 'Colocar uma pedra no cairn', () => cairn('b')], cairn_c: [() => 'Colocar uma pedra no cairn', () => cairn('c')],
    ovo_gnomo: [() => 'Olhar o gnomo de gelo', () => { cycle.mark('gnomo'); return 'O gnomo de gelo segura um cartaz: "Não sou o Regente. Só moro aqui."'; }],
    ovo_garrafa: [() => 'Abrir a garrafa na margem', () => { cycle.mark('garrafa'); return 'Bilhete: "Se achou isto, o vale é maior do que parece. Procure três pilhas de pedras."'; }],
    ovo_espantalho: [() => 'Conversar com o espantalho de neve', () => { cycle.mark('espantalho'); cue('reacao'); return 'O espantalho de neve não responde, mas usa o cachecol de Juno.'; }],
    ovo_pedra: [() => 'Bater na pedra que canta', () => { cycle.mark('pedra'); return 'A pedra solta uma nota longa. Em dia de aurora, ela canta sozinha.'; }],
    res_estoque: [() => 'Abrir o baú de estoque', () => { if (resistance.state.confianca < 25) return 'Bruna: "Esse baú é da Brasa. Ganhe nossa confiança primeiro."'; if (performance.now() < estoqueAt) return 'O baú está vazio por ora. Pira repõe aos poucos.'; estoqueAt = performance.now() + 120000; status.warm(60); status.heal?.(10); return 'Mantas, ervas secas e pão de mel. Você se reabastece.'; }],
    res_livros: [() => 'Folhear a estante da Brasa', () => { const L = ['"Manual do Fogo Pequeno", anotado por Pira: "sopa nunca falha".', 'Diário de Tobe: "A tosse de Veda piora com a bruma. Ela finge que não."', 'Caderno de Bruna: desenhos de uma lança que fura o véu de gelo.', 'Cartas de Juno nunca enviadas, todas para uma mãe no sul.', 'Livro de rondas de Odo, com um nome riscado: o seu antigo capitão.']; livroI = (livroI + 1) % L.length; return L[livroI]; }],
    caixa_de_musica: [() => 'Girar a caixa de música', () => { for (const n of people) if (!n.h.patrulha) n.react = { place: 'patio', activity: 'ouvindo a caixa de música', until: clk + 25 }; return 'Uma melodia antiga enche o pátio. Os servos param para ouvir.'; }],
    quadro_turnos: [() => 'Ler o quadro de turnos', () => 'Turnos: ' + people.filter((n) => !n.h.patrulha).slice(0, 5).map((n) => `${n.h.nome}: ${n.activity || '...'}`).join(' · ')],
    estatua_neva: [() => 'Tocar a estátua de neve', () => (villain.state.redimido ? 'A estátua sorri. Alguém a esculpiu com carinho.' : 'Uma figura de neve com uma flor de cristal. Quem a esculpiu ainda lembra de Neva.')],
    res_despensa: [() => 'Vasculhar a despensa', () => { if (resistance.state.confianca < 10) return 'Rurik: "Mãos fora dos mantimentos, forasteiro."'; if (status.state.calor > 85) return 'Você não está com fome.'; status.warm(90); return 'Pão duro, queijo de rena e mel. Você se aquece por dentro.'; }],
    navio_diario: [() => 'Ler o diário de bordo', () => { journey.reveal('Diário de bordo: "Dia 41. O gelo fechou o lago. Ilvar caminha no convés repetindo: o farol, o farol."'); return night() ? 'À luz fraca, a tinta parece fresca.' : 'Páginas coladas pelo gelo. Uma ainda se lê.'; }],
    navio_porao: [() => lore.state.oleo ? 'O porão está vazio' : 'Abrir o porão do navio', () => { if (lore.state.oleo) return 'Só restou umidade.'; lore.state.oleo = true; status.give('óleo de farol'); return 'Um barril de óleo de farol, selado há anos. Ainda serve.'; }],
    farol: [() => lore.state.farol ? 'O farol arde' : status.state.inventario['óleo de farol'] ? 'Reabastecer o primeiro farol' : 'Examinar a lanterna do farol', () => { if (lore.state.farol) return 'A chama dança, mansa.'; if (!status.state.inventario['óleo de farol']) return 'A lâmpada está seca. Falta óleo.'; status.state.inventario['óleo de farol']--; lore.state.farol = true; villain.weaken(2); journey.reveal('O primeiro farol voltou a arder. O Regente sentiu.'); cue('farol_aceso'); return 'A chama sobe. Em algum lugar do castelo, algo estremece.'; }],
    celas_marcas: [() => 'Contar os riscos na parede', () => { journey.reveal('Riscos na cela: 412 dias. No último, uma lanterna desenhada.'); return 'Quatrocentos e doze riscos. Depois, uma lanterna.'; }],
    trono_oculto: [() => 'Apalpar atrás do trono', () => { journey.reveal('Atrás do trono: uma gaveta com uma fita azul de criança. Não é dele.'); return 'Uma fita azul, guardada como relíquia por quem diz não sentir nada.'; }],
    candelabro: [() => 'Acender o grande candelabro', () => { if (W().aurora > .35) { status.warm(120); return 'Sob a aurora, os cristais do lustre cantam e aquecem o salão.'; } return 'As velas de gelo não acendem. Talvez com outra luz no céu.'; }],

    res_mural: [() => night() ? 'Ler o mural à luz de tocha' : 'Ler o mural da Brasa', () => { journey.reveal(night() ? 'Mural (noite): "Os nomes dos quarenta e um estão sob a estátua do memorial."' : 'Mural: "A Brasa já resgatou trinta pessoas do frio."'); return night() ? 'Você lê nomes. Um deles é o de Neva.' : 'Trinta pessoas. Você sente o peso disso.'; }],
    res_mapa_tatico: [() => 'Estudar o mapa tático', () => { const r = resistance.state; return `Mapa: confiança ${r.confianca}, moral ${r.moral}, plano ${Math.min(r.plano + 1, 6)}/6, ecos ${lore.state.ecos.length}/6, altares ${missions.state.altares.length}/3.`; }],
    retrato: [() => 'Examinar o retrato oculto', () => { if (!journey.state.pistas.includes('Retrato: Neva sorria como quem guarda uma lanterna.')) { journey.reveal('Retrato: Neva sorria como quem guarda uma lanterna.'); villain.weaken(1); } return 'Uma jovem sorri na tinta. O rosto que o Regente esqueceu.'; }],
    relicario: [() => 'Abrir o relicário', () => { status.warm(120); return lore.state.lanterna ? 'Vazio. Você já tem a lanterna.' : 'Lascas da primeira lanterna. Uma delas ainda está morna.'; }],
    relogio: [() => 'Olhar o relógio parado', () => { const h = Math.floor(W().timeOfDay); journey.reveal('O relógio do salão parou às 23h07, a hora em que o farol apagou.'); return `O relógio marca 23h07 há anos. Lá fora são ${h}h.`; }],
    res_panela: [() => 'Provar o caldo de Pira', () => { if (resistance.state.confianca < 5) return 'Pira: "Só depois de dizer seu nome e lavar as mãos."'; status.warm(night() ? 150 : 100); W().wetness = 0; return night() ? 'Caldo da madrugada: forte, picante, com uma pitada de segredo.' : 'Sopa de brasa. Seus dedos voltam à vida.'; }],
    res_quadro: [() => 'Ler o quadro de tarefas', () => { const t = config.missoes.tarefas, d = missions.state.tarefas; return 'Quadro: ' + t.map((x, i) => `${d.includes(i) ? '✔' : missions.state.aceitas.includes(i) ? '…' : '·'} ${x.nome}`).join(' | '); }],
    res_oficina: [() => 'Examinar a bancada de Rurik', () => { const p = resistance.plans[resistance.state.plano]; journey.reveal('Bancada: esboços da Lança de Brasa, marcados com a letra de Rurik: "o véu se fura com haste e ponta".'); return p ? `Esboços e ferramentas. No quadro: "${p.pedido}"` : 'A bancada está limpa. Tudo foi usado.'; }],
    res_posto_fogo: [() => 'Aquecer-se na fogueira do posto', () => { status.warm(100); W().wetness = 0; return 'A fogueira do posto crepita. Juno deixou migalhas.'; }],
    res_sino: [() => 'Tocar o sino do posto', () => { if (performance.now() < sinoAt) return 'O sino ainda vibra. Espere.'; sinoAt = performance.now() + 60000; cue('sino'); resistance.unexpected('ronda'); return 'O som se espalha. A Brasa sai em ronda.'; }],
    ovo_boneco: [() => 'Examinar o boneco de neve', () => EGGS.boneco[eggCount.boneco++ % 3], () => EGGS.boneco[0]],
    ovo_sopa: [() => 'Ler a lápide', () => 'Lápide: "Aqui jaz a última sopa de Rurik. Morreu quente."'],
    ovo_cofre: [() => lore.state.receita ? 'O cofrinho de Pira está vazio' : 'Bater no cofrinho de Pira', () => { if (lore.state.receita) return 'Só restou uma migalha.'; eggCount.cofre++; if (eggCount.cofre < 3) return eggCount.cofre === 1 ? 'Toc. Nada.' : 'Toc toc. Algo mexeu lá dentro.'; lore.state.receita = true; status.give('receita de Pira'); status.warm(100); journey.reveal('Receita de Pira: "Sopa de brasa: pimenta, mel e saudade. Servir antes que alguém lembre de ter medo."'); return 'Toc toc toc! A tampa abre: uma receita antiga e um pote de mel.'; }],
    ovo_gelo: [() => 'Examinar a escultura de gelo', () => 'Uma escultura tosca de Rurik dormindo, com "ZZZ" esculpido. Quem fez morreu de rir.'],
    ovo_lenha: [() => 'Mexer na pilha de lenha', () => 'Um bilhete de Bruna: "NÃO É LENHA, É ARMADILHA." Você recolhe a mão devagar.'],
    reliquia: [() => 'Tocar a relíquia do cofre', () => { status.warm(300); return 'Uma onda morna percorre seu corpo.'; }],
    nucleo: [() => night() ? 'Ouvir o núcleo de cristal' : 'Tocar o núcleo de cristal', () => { weather.boostAurora(90); status.give('canto de cristal'); return 'O cristal canta, e o céu lá em cima responde.'; }],
  };

  function nearest(player) {
    const p = player.position; let best = null, bd = 2.8;
    const boss = villain.nearest(player); if (boss) return { label: `Golpear o ${config.vilao.nome}`, boss };
    const pr = prison.nearest(player); if (pr) return { label: pr.label, journey: pr };
    const story = cycle.nearest(player) ?? lore.nearest(player) ?? missions.nearest(player) ?? ghosts.nearest(player) ?? resistance.nearest(player); if (story) return { label: story.label, journey: story };
    const jr = journey.nearest(player); if (jr) return { label: jr.label, journey: jr };
    const seal = quest.nearest(player); if (seal) return { label: 'Recolher o selo de geada', seal };
    const foe = hostiles.nearest(player); if (foe) return { label: `Golpear ${foe.kind}`, foe };
    const feet = p.y - config.jogador.altura;
    for (const pg of config.passagens) { const a = anchors['ancora_passagem_' + pg.de]; if (!a || Math.abs(a.position.y - feet) > 3) continue; const d = Math.hypot(a.position.x - p.x, a.position.z - p.z); if (d < bd) { bd = d; best = { label: allowed(pg.requer) ? pg.rotulo : 'Uma parede fria. Talvez em outro momento…', passage: pg }; } }
    for (const n of people) { if (Math.abs(n.g.position.y - feet) > 3) continue; const d = n.g.position.distanceTo(tmp.set(p.x, n.g.position.y, p.z)); if (d < bd) { bd = d; best = { label: n.lying > .5 ? `${n.h.nome} está dormindo` : `Conversar com ${n.h.nome} (${n.activity})`, npc: n }; } }
    for (const k in INTERACTIONS) { const a = anchors['ancora_interacao_' + k]; if (!a || Math.abs(a.position.y - feet) > 3) continue; const d = Math.hypot(a.position.x - p.x, a.position.z - p.z); if (d < bd) { bd = d; best = { label: INTERACTIONS[k][0](), key: k }; } }
    for (const a of agents) { if (a.s.voa || Math.abs(a.g.position.y - feet) > 3) continue; const d = a.g.position.distanceTo(tmp.set(p.x, a.g.position.y, p.z)); if (d < bd) { bd = d; best = { label: `Oferecer comida (${a.kind})`, animal: a }; } }
    const v = events.visitor(); if (v && Math.hypot(v.position.x - p.x, v.position.z - p.z) < bd) best = { label: 'Negociar com o mercador', visitor: true };
    return best;
  }
  function interact(player) {
    const t = nearest(player); if (!t) return;
    if (t.journey) t.journey.run();
    else if (t.boss) villain.strike();
    else if (t.seal) quest.take(t.seal);
    else if (t.foe) hostiles.strike(t.foe);
    else if (t.passage) { const a = anchors['ancora_passagem_' + t.passage.para]; if (!allowed(t.passage.requer)) onMessage('Nada acontece agora.'); else if (a) { teleport = a.position; cue('passagem'); onMessage('Uma passagem secreta se abre.'); } }
    else if (t.visitor) onMessage(events.trade());
    else if (t.npc) { const n = t.npc; if (n.lying > .5) { onMessage(`${n.h.nome} está dormindo. Zzz…`); return; } n.talk = 4; onMessage(`${n.h.nome}: "${n.h.falasClima?.[weather.state.weatherState] ?? n.h.falas[n.line++ % n.h.falas.length]}"`); }
    else if (t.animal) { if (storm()) { onMessage('Assustado pela tempestade, o animal recusa a comida.'); return; } t.animal.fed = 30; t.animal.state = 'EAT'; t.animal.timer = 6; onMessage(`O animal (${t.animal.kind}) aceitou a comida.`); }
    else { onMessage(INTERACTIONS[t.key][1]()); cue(t.key); }
  }

  let acc = 0, time = 0, eventIn = 30, g_ = null;
  function update(dt, player) {
    clk += dt;
    time += dt; acc += dt; lastPlayer = player;
    const w = weather.state;
    while (acc >= TICK) {
      acc -= TICK;
      for (const a of agents) if (!a.off) think(a, player);
      for (let i = 0; i < agents.length; i++) for (let j = i + 1; j < agents.length; j++) {
        const p = agents[i].g.position, q = agents[j].g.position, min = (agents[i].s.tam + agents[j].s.tam) * .55;
        const dx = q.x - p.x, dz = q.z - p.z, d2 = dx * dx + dz * dz;
        if (d2 > min * min || agents[i].s.voa || agents[j].s.voa) continue;
        const d = Math.sqrt(d2) || .01, k = (min - d) * .25, ux = d2 ? dx / d : 1, uz = d2 ? dz / d : 0;
        if (!agents[i].sheltered) { p.x -= ux * k; p.z -= uz * k; }
        if (!agents[j].sheltered) { q.x += ux * k; q.z += uz * k; }
      }
      for (const n of people) {
        const storm = w.rainIntensity > .75;
        if (n.h.patrulha && !storm) {
          n.activity = 'em ronda na muralha'; n.state = n.talk > 0 ? 'INTERACT' : 'PATROL';
          if (!n.path.length) {
            const r = n.h.patrulha;
            if (n.place !== 'ronda') { n.place = 'ronda'; n.step = 0; n.path = route(n.g.position, V(r[0][0], r[0][1])); }
            else { n.step = (n.step + 1) % r.length; n.path = [V(r[n.step][0], r[n.step][1])]; }
          }
          continue;
        }
        let [, place, activity] = n.h.patrulha ? [0, 'salao', 'abrigado da nevasca'] : slot(w.timeOfDay, n.h.rotina);
        if (storm && !inside(anchor('ancora_npc_' + place))) { place = 'salao'; activity = 'abrigado da nevasca'; }
        n.state = storm ? 'SEEK_SHELTER' : n.talk > 0 ? 'INTERACT' : n.path.length ? 'PATROL' : activity === 'dormindo' ? 'REST' : 'IDLE';
        // com o portão fechado, os servos não saem do castelo
        if (!gate.isOpen() && !inCourt(anchor('ancora_npc_' + place))) { place = 'patio'; activity = 'consertando o portão por dentro'; }
        if (n.react && clk < n.react.until && !n.h.patrulha) { place = n.react.place; activity = n.react.activity; }
        n.activity = activity;
        if (place !== n.place) {
          const dest = anchor('ancora_npc_' + place).clone(), i = people.indexOf(n);
          if (place === 'cama') { const bed = anchors['ancora_cama_' + i]; if (bed) dest.set(-9.5, 0, bed.position.z); } else if (place === 'salao') dest.x -= i * .9;
          // quem está na muralha desce pela escada antes de seguir
          const down = n.g.position.y > 2 && Math.abs(n.g.position.x) < 28 && Math.abs(n.g.position.z) < 29 ? [V(25.7, -15.5), V(23.4, -15.5), V(23.4, 6)] : [];
          if (down.length && n.g.position.x < 24) down.unshift(V(Math.max(-25.7, Math.min(25.7, n.g.position.x)), 26.7), V(25.7, 26.7));
          if (down.length && n.g.position.x < -24) down.unshift(V(-25.7, n.g.position.z));
          if (n.lying > 0) { g_ = n.g; g_.position.set(-9.5, .02, g_.position.z); n.lying = 0; g_.rotation.x = 0; }
          n.place = place; n.path = [...down, ...route(down.length ? down[down.length - 1] : n.g.position, dest)];
        }
      }
      if ((eventIn -= TICK) <= 0) {
        const [lo, hi] = config.eventos.intervaloSegundos; eventIn = lo + Math.random() * (hi - lo);
        events.random();
      }
    }
    for (const a of agents) {
      if (a.off) { a.g.visible = false; continue; }
      const moving = (a.state === 'WANDER' || a.state === 'FLEE' || a.state === 'SEEK_FOOD' || a.state === 'SEEK_SHELTER' || a.state === 'DRINK');
      const g = a.g; prev.copy(g.position);
      const speed = a.state === 'FLEE' || a.state === 'SEEK_SHELTER' ? a.s.fuga : a.s.vel;
      let walked = false;
      if (moving && a.turn > 0) { // contornando um obstáculo
        a.turn -= dt; const h = g.rotation.y; g.position.x += Math.sin(h) * speed * dt; g.position.z += Math.cos(h) * speed * dt; walked = true;
      } else if (moving) walked = walk(g, a.target, speed, dt);
      if (!a.s.voa && walked) {
        collide(g.position, Math.min(.6, a.s.tam * .5));
        const moved = Math.hypot(g.position.x - prev.x, g.position.z - prev.z);
        if (moved < speed * dt * .35) { a.stuck++; a.turn = .7; g.rotation.y += (a.stuck % 2 ? 1 : -1) * (1.2 + (a.stuck % 5) * .25); } 
        if (a.stuck > 8) { a.stuck = 0; a.turn = 0; refuges.release(a); a.state = 'REST'; a.timer = 6; }
      }
      if (a.state === 'SEEK_SHELTER') { a.sheltered = !walked && a.turn <= 0; if (a.sheltered) g.rotation.y += (0 - g.rotation.y) * Math.min(1, dt * 3); } else a.sheltered = false;
      let y = groundY(g.position.x, g.position.z);
      if (y < w.waterLevel) { if (a.kind === 'foca' || weather.isIceWalkable()) y = w.waterLevel - (weather.isIceWalkable() ? 0 : .3); else { g.position.copy(prev); a.timer = 0; y = prev.y; } }
      if (a.s.voa) {
        const perched = a.sheltered && a.kind === 'coruja', want = walked ? a.s.voa + Math.sin(time * 1.3 + a.phase) * .5 : perched ? 4.7 : 0;
        const wet = y <= w.waterLevel + .01 && !weather.isIceWalkable();
        a.alt = a.alt ?? 0; const goal = wet ? Math.max(want, 1.2) : want;
        a.alt += Math.max(-2.4 * dt, Math.min(3.2 * dt, goal - a.alt)); y += a.alt;
      }
      g.position.y = y;
      const m = a.model, t = time + a.phase, run = a.state === 'FLEE' || a.state === 'SEEK_SHELTER';
      g.visible = g.position.distanceToSquared(player.position) < 130 * 130;
      if (!g.visible) continue;
      const hop = a.kind === 'lebre' && walked ? Math.abs(Math.sin(t * (run ? 13 : 8))) : 0;
      const resting = a.state === 'REST' || a.sheltered;
      m.rig.position.y = hop * .28 + (resting && m.legs.length ? -(a.s.baixar ?? .1) : 0);
      m.rig.rotation.x = hop ? Math.cos(t * 8) * .16 : 0;
      m.rig.scale.y = 1 + Math.sin(t * (a.state === 'REST' ? 1.5 : 2.6)) * .018;
      for (let i = 0; i < m.legs.length; i++) {
        const l = m.legs[i];
        l.visible = !resting;
        l.rotation.x = walked ? Math.sin(t * a.s.vel * (run ? 11 : 6) + (i === 1 || i === 2 ? Math.PI : 0)) * (run ? .8 : .45) : 0;
      }
      const air = a.s.voa && a.alt > .25, flap = a.kind === 'traca' ? 14 : a.kind === 'morcego' ? 16 : 8;
      for (let i = 0; i < m.wings.length; i++) {
        const side = i ? -1 : 1, fold = a.s.voa ? 1.3 : 0, ruffle = !walked && Math.sin(t * .37) > .965 ? Math.sin(t * 18) * .5 : 0;
        m.wings[i].rotation.z = side * (air ? Math.sin(t * flap) * .7 : a.s.voa ? fold - ruffle : walked ? Math.sin(t * 6) * .35 : -ruffle);
      }
      if (a.s.voa) m.rig.rotation.x = air ? .12 : 0;
      for (let i = 0; i < m.legs.length; i++) if (air) m.legs[i].visible = false;
      const eating = !walked && (a.state === 'EAT' || a.state === 'DRINK');
      const pitch = eating ? (a.kind === 'rena' ? 1.15 : .6) + Math.sin(t * 7) * .08 : a.state === 'REST' ? .35 : a.state === 'ALERT' || run ? -.18 : Math.sin(t * .8) * .06;
      m.head.rotation.x += (pitch - m.head.rotation.x) * Math.min(1, dt * 5);
      m.head.rotation.y = a.state === 'IDLE' || a.state === 'ALERT' ? Math.sin(t * .9) * .6 : 0;
      const g1 = Math.sin(t * .23 + a.phase * 3);
      if (!walked && !resting && !air) {
        if (g1 > .93) m.rig.rotation.z = Math.sin(t * 22) * .09; // sacode a neve
        else m.rig.rotation.z = 0;
        if (g1 < -.95) m.head.rotation.x = -.7; // fareja o ar
        if (a.mother && Math.sin(t * .5) > .8) m.rig.position.y += Math.abs(Math.sin(t * 9)) * .22; // filhote brincando
        if (a.kind === 'pinguim') m.rig.rotation.z = Math.sin(t * 2.4) * .08;
      } else m.rig.rotation.z = walked && a.kind === 'pinguim' ? Math.sin(t * 9) * .2 : 0;
      if (m.tail) m.tail.rotation.y = Math.sin(t * (walked ? 8 : 2)) * .3;
    }
    for (const n of people) {
      const g = n.g; n.talk = Math.max(0, n.talk - dt);
      let walked = false;
      if (n.talk > 0) g.rotation.y = Math.atan2(player.position.x - g.position.x, player.position.z - g.position.z);
      else if (n.path.length) { walked = walk(g, n.path[0], w.rainIntensity > .75 ? 3.2 : 1.4, dt); if (!walked) n.path.shift(); }
      if (n.lying > 0 && !walked && !n.path.length) { /* na cama */ }
      else g.position.y = inside(g.position) ? .02 : walkHeight(g.position.x, g.position.z, g.position.y);
      const m = n.model, t = time + n.phase, still = !walked && !n.path.length && n.talk <= 0;
      const sleeping = still && n.activity === 'dormindo' && n.place === 'cama', act = still ? n.activity : '';
      n.lying = Math.max(0, Math.min(1, n.lying + (sleeping ? dt : -dt * 1.5)));
      g.rotation.order = 'YXZ'; g.rotation.x = -Math.PI / 2 * n.lying;
      if (n.lying > 0) {
        const bed = anchors['ancora_cama_' + people.indexOf(n)]?.position;
        if (bed) { const k = n.lying * n.lying * (3 - 2 * n.lying); g.rotation.y = Math.PI / 2; g.position.x += (bed.x - g.position.x) * k; g.position.y += (bed.y - g.position.y) * k; g.position.z += (bed.z - g.position.z) * k; }
      }
      let l = 0, r = 0, lz = 0, lean = 0, hx = 0, hy = Math.sin(t * .6) * .35;
      if (walked) { l = Math.sin(time * 7.5) * .55; r = -l; hy = 0; }
      else if (n.talk > 0) { r = -.8 + Math.sin(t * 6) * .35; hy = 0; }
      else if (act.includes('lenha')) { l = r = -1.3 + Math.sin(t * 4) * 1.25; lean = .15 + Math.sin(t * 4) * .15; hy = 0; }
      else if (act.includes('cozinh') || act.includes('café')) { r = -1 + Math.sin(t * 5) * .18; l = -.5; hx = .3; g.rotation.y = Math.PI / 2; }
      else if (act.includes('pescando')) { r = -.9 + Math.sin(t * .9) * .08; l = -.7; g.rotation.y = -Math.PI / 2; hx = .2; hy = 0; }
      else if (act.includes('céu')) { r = -1.9; hx = -.45; }
      else if (act.includes('col') || act.includes('regando') || act.includes('consert')) { l = r = -.7 + Math.sin(t * 2.5) * .25; lean = .45; hx = .2; }
      else if (act.includes('lendo') || act.includes('anotando') || act.includes('catalog')) { l = r = -.85; hx = .42; hy = 0; }
      else if (act.includes('histórias')) { l = -.6 + Math.sin(t * 2.3) * .6; r = -.6 + Math.cos(t * 1.7) * .6; }
      else if (act.includes('aquecendo')) { l = r = -1.15 + Math.sin(t * 9) * .06; }
      else if (!sleeping) { l = Math.sin(t * 1.4) * .06; r = -l; }
      const k = Math.min(1, dt * 12);
      m.arms[0].rotation.x += (l - m.arms[0].rotation.x) * k; m.arms[1].rotation.x += (r - m.arms[1].rotation.x) * k; lz = Math.sin(t * 2) * .02;
      m.arms[0].rotation.z = -.07 - lz; m.arms[1].rotation.z = .07 + lz;
      m.rig.rotation.x += (lean - m.rig.rotation.x) * k; m.rig.position.y = walked ? Math.abs(Math.sin(time * 7.5)) * .045 : 0;
      m.rig.scale.y = 1 + Math.sin(t * 2.1) * .008;
      m.head.rotation.set(hx, hy, 0);
      for (let i = 0; i < 2; i++) m.legs[i].rotation.x = walked ? Math.sin(time * 7.5 + i * Math.PI) * .6 : 0;
    }
    if (villain.state.redimido) for (const h of hostiles.list) if (!h.cicloVivo) { h.down = 1e9; h.m.g.visible = false; } cycle.update(dt, player); missions.update(dt, player); ghosts.update(dt, player); lore.update(dt); resistance.update(dt, player); meddle.update(dt, player); events.update(dt, player); hostiles.update(dt, player); quest.update(dt); villain.update(dt, player); shots.update(dt, player); journey.update(dt); prison.update(dt, player); lake.update(dt, player); castle.update(dt, player, villain.state.redimido);
  }
  function dispose() { cycle.dispose(); missions.dispose(); ghosts.dispose(); lore.dispose(); resistance.dispose(); meddle.dispose(); castle.dispose(); lake.dispose(); prison.dispose(); journey.dispose(); shots.dispose(); villain.dispose(); quest.dispose(); hostiles.dispose(); events.dispose(); scene.remove(root); factory.dispose(); }
  return { cycle, missions, ghosts, lore, resistance, meddle, update, dispose, nearest, interact, journey, castle, refuges, prison, hostiles, quest, villain, events, takeTeleport: () => { const t = teleport; teleport = null; return t; }, trigger: (n, player) => { if (n.startsWith('brasa:')) resistance.unexpected(n.slice(6)); else if (!meddle.trigger(n, player ?? lastPlayer)) events.trigger(n); }, eventNames: [...events.names, ...meddle.names, ...resistance.events.map((n) => 'brasa:' + n)], agents, people, getShake: () => events.getShake() + meddle.getShake() };
}
