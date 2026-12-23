// =====================================================================================================
//  Reino de Fogo — configuração central da região (Bloco 404)
//  Tudo que é "ajuste de design" mora aqui: clima, lava, vento, ciclo dia/noite, fauna, habitantes, eventos.
//  Os sistemas (weatherSystem / lifeAndRoutinesSystem) só leem este objeto; você pode passar uma cópia
//  modificada em mountRegion({ config }) — as chaves ausentes caem nos padrões (veja mergeConfig).
// =====================================================================================================

export const regionConfig = {
  id: 'reino_fogo',
  nome: 'Reino de Fogo',
  versao: 1,

  // nomes exatos que o loader procura no .glb
  grupos: { chao: 'colisao_chao', parede: 'colisao_parede', deco: 'decoracao_visual', vidro: 'decoracao_visual_vidro' },

  render: {
    groundVisible: true,      // colisao_chao É o piso visível (terreno + escadas + pontes). Ponha false só se você renderizar o piso por outro meio.
    wallsVisible: false,      // colisao_parede = proxies de colisão; ficam invisíveis, mas continuam raycastáveis.
    shadows: false,           // sombras do sol (caro em região de 850 m). Ative só se tiver orçamento.
    skyRadius: 700,
  },

  // ---------------------------------------------------------------------------------------------
  //  Ciclo dia/noite
  // ---------------------------------------------------------------------------------------------
  dayNight: {
    durationSec: 300,         // 5 min por dia completo
    startHour: 9.5,
    paused: false,
    nightStart: 19.5,         // para rotinas/fauna ("é noite?")
    nightEnd: 5.5,
  },

  // ---------------------------------------------------------------------------------------------
  //  Clima
  // ---------------------------------------------------------------------------------------------
  weather: {
    startState: 'calor_radiante',
    transitionSec: 9,         // tempo para o clima "derreter" de um estado para outro
    // pesos de transição (de -> para). O pick() abaixo usa isto; troque o pick() para lógica própria.
    transitions: {
      calor_radiante: { calor_radiante: 0, brisa_cinzas: 4, ceu_fumaca: 2, chuva_brasas: 0.5, tempestade_vulcanica: 0 },
      brisa_cinzas: { calor_radiante: 3, brisa_cinzas: 0, ceu_fumaca: 3, chuva_brasas: 1, tempestade_vulcanica: 0.3 },
      ceu_fumaca: { calor_radiante: 1, brisa_cinzas: 2, ceu_fumaca: 0, chuva_brasas: 3, tempestade_vulcanica: 1.4 },
      chuva_brasas: { calor_radiante: 1, brisa_cinzas: 2, ceu_fumaca: 3, chuva_brasas: 0, tempestade_vulcanica: 2 },
      tempestade_vulcanica: { calor_radiante: 0.2, brisa_cinzas: 1, ceu_fumaca: 3, chuva_brasas: 3, tempestade_vulcanica: 0 },
    },
    changeEverySec: [70, 150],        // quanto tempo (s) um estado dura antes de o pick() escolher o próximo
    autoChange: true,
    // pick(idAtual, { hour, rnd, states, transitions }) -> id do próximo estado
    pick(prev, ctx) {
      const row = (ctx.transitions && ctx.transitions[prev]) || {};
      let total = 0; const w = {};
      for (const id of Object.keys(ctx.states)) {
        let k = row[id] ?? ctx.states[id].weight ?? 1;
        if (id === 'tempestade_vulcanica' && (ctx.hour > 18 || ctx.hour < 5)) k *= 1.4;   // tempestades preferem a noite
        if (id === 'calor_radiante' && (ctx.hour > 19 || ctx.hour < 5)) k *= 0.3;     // calor radiante é coisa de dia
        w[id] = k; total += k;
      }
      let r = ctx.rnd() * total;
      for (const id of Object.keys(w)) { r -= w[id]; if (r <= 0) return id; }
      return prev;
    },

    // Cada estado: valores 0..1 (ou metros) que o sistema interpola suavemente.
    states: {
      calor_radiante: {
        nome: 'Calor Radiante', icone: '☀️', weight: 3,
        sunMul: 1.15, hemiMul: 1.0, fogNear: 320, fogFar: 1800, smoke: 0.04, darkness: 0,
        cinza: 0.04, brasa: 0.22, chuva: 0, wind: 0.22, lavaDelta: -0.7, waveAmp: 0.16, heat: 1.0, lightning: 0,
        tint: [0.06, 0.015, 0.0], wetRate: 0, ashRate: 0.2, heatRate: 9,
      },
      brisa_cinzas: {
        nome: 'Brisa de Cinzas', icone: '🌫️', weight: 3,
        sunMul: 0.9, hemiMul: 0.95, fogNear: 260, fogFar: 1500, smoke: 0.28, darkness: 0.05,
        cinza: 0.85, brasa: 0.14, chuva: 0, wind: 0.75, lavaDelta: 0, waveAmp: 0.24, heat: 0.55, lightning: 0,
        tint: [0.0, 0.0, 0.0], wetRate: 0, ashRate: 7, heatRate: 3,
      },
      ceu_fumaca: {
        nome: 'Céu de Fumaça', icone: '☁️', weight: 2,
        sunMul: 0.55, hemiMul: 0.85, fogNear: 140, fogFar: 950, smoke: 0.92, darkness: 0.25,
        cinza: 0.35, brasa: 0.1, chuva: 0, wind: 0.45, lavaDelta: 0.3, waveAmp: 0.28, heat: 0.35, lightning: 0,
        tint: [-0.02, -0.02, -0.01], wetRate: 0, ashRate: 2.5, heatRate: 1,
      },
      chuva_brasas: {
        nome: 'Chuva Escaldante', icone: '🌧️', weight: 1.6,
        sunMul: 0.42, hemiMul: 0.8, fogNear: 90, fogFar: 680, smoke: 0.88, darkness: 0.38,
        cinza: 0.1, brasa: 0.5, chuva: 0.85, wind: 0.8, lavaDelta: 0.95, waveAmp: 0.45, heat: 0.5, lightning: 0.0,
        tint: [0.03, -0.01, -0.02], wetRate: 9, ashRate: 0.6, heatRate: 2,
      },
      tempestade_vulcanica: {
        nome: 'Tempestade Vulcânica', icone: '⛈️', weight: 0.8,
        sunMul: 0.22, hemiMul: 0.65, fogNear: 55, fogFar: 430, smoke: 1.0, darkness: 0.62,
        cinza: 0.6, brasa: 0.95, chuva: 1.0, wind: 1.45, lavaDelta: 1.9, waveAmp: 0.85, heat: 0.4, lightning: 1.0,
        tint: [0.06, -0.02, -0.03], wetRate: 15, ashRate: 4, heatRate: 2,
      },
    },

    // Lava / "água" (os lagos e rios de lava têm mesh próprio: lava_<id> em decoracao_visual_vidro)
    water: {
      baseLevel: 0,            // deslocamento Y (m) em repouso
      minLevel: -0.8, maxLevel: 3.2,   // usado só para calcular o "%" mostrado na UI
      riseSpeed: 0.35,         // m/s com que o nível sobe/desce rumo ao alvo
      eruptionRise: 1.6,       // m extras durante uma erupção
      wave: { amp: 0.18, freq: 1.0, speed: 1.0 },   // base; cada clima soma seu waveAmp
      heatRadius: 55,          // até onde a lava aquece o jogador
    },

    // Vento e correntes térmicas
    wind: {
      base: 2.0,               // m/s com wind=1
      gust: 0.55,              // 0..1 variação de rajada
      dir: [0.85, 0.35],       // direção predominante em (x,z)
      swayScale: 1.0,          // multiplicador global do balanço registrado
      thermal: { strength: 0.6, nearLava: 1.0 },   // correntes quentes (aves planam em espiral perto da lava)
    },

    // Exposição do jogador
    exposure: { shelterCheckHz: 5, ceilingRay: 60, dryRate: 6, wetFadeCovered: 10, ashFade: 3 },

    // Raios (tempestade)
    lightning: { minGap: 3.5, maxGap: 11, flash: 1.0 },
  },

  // ---------------------------------------------------------------------------------------------
  //  Fauna
  // ---------------------------------------------------------------------------------------------
  fauna: {
    density: 1.0,               // 0 desliga, 1 normal, 2 dobro (limitado pelo nº de âncoras e por `maxTotal`)
    maxTotal: 80,
    cullDistance: 260,          // além disto a criatura nem é desenhada
    simDistance: 420,           // além disto nem é simulada
    fleeFromPlayer: true,
    species: {
      lagarto_brasa: {
        nome: 'Lagarto-de-Brasa', anchorPrefix: 'ancora_fauna_lagarto_brasa_', perAnchor: 2, scale: 1.0,
        activeHours: [6, 19], nocturnal: false, speed: 2.2, runSpeed: 7.5, fleeRadius: 9, calmRadius: 18, wander: 10,
        shelterOnStorm: true, eatsAt: 'ancora_fauna_comida_', sunbathe: true, rareVariant: { chance: 0.08, nome: 'Lagarto Dourado', evento: 'lagarto_dourado' },
        interact: { label: 'Afagar o lagarto', eventId: 'afago_lagarto', range: 3.2 },
      },
      ave_cinza: {
        nome: 'Ave-de-Cinza', anchorPrefix: 'ancora_fauna_ave_cinza_', perAnchor: 1, scale: 1.0,
        activeHours: [6.5, 18.5], nocturnal: false, speed: 11, fleeRadius: 0, circleRadius: [28, 70], altitude: [18, 46],
        shelterOnStorm: true, roostAtNight: true, thermalLover: true,
        interact: { label: 'Observar a ave', eventId: 'observar_ave', range: 4 },
      },
      escaravelho_forja: {
        nome: 'Escaravelho-da-Forja', anchorPrefix: 'ancora_fauna_escaravelho_forja_', perAnchor: 3, scale: 1.0,
        activeHours: [5, 21], speed: 1.6, runSpeed: 5, fleeRadius: 5.5, calmRadius: 11, wander: 7,
        shelterOnStorm: true, eatsAt: 'ancora_fauna_comida_', attractedToForge: true,
        interact: { label: 'Cutucar o escaravelho', eventId: 'cutucar_escaravelho', range: 2.6 },
      },
      faisca_noturna: {
        nome: 'Faísca-Noturna', anchorPrefix: 'ancora_fauna_faisca_noturna_', perAnchor: 4, scale: 1.0,
        activeHours: [19, 5.5], nocturnal: true, speed: 2.6, fleeRadius: 3.2, wander: 16, hover: [1.2, 5],
        shelterOnStorm: false, followsPlayerAtNight: true, glow: 1.0,
        interact: { label: 'Capturar a faísca', eventId: 'capturar_faisca', range: 3 },
      },
    },
    // criaturas raras / lendárias (aparecem por eventos)
    lendas: { fenix: { nome: 'Fênix de Cinzas', altitude: [90, 140], speed: 26 } },
  },

  // ---------------------------------------------------------------------------------------------
  //  Habitantes (Brasidianos) e rotinas
  // ---------------------------------------------------------------------------------------------
  habitantes: {
    enabled: true,
    density: 1.0,
    maxTotal: 40,
    cullDistance: 230,
    greetRange: 7,
    // schedule: [horaInicio, nóDeRota, atividade]; o último que já começou é o atual. 'nó' = nome em ancora_rota_<nó>.
    roles: {
      ferreiro: { cor: '#c25a2a', altura: 1.9, velocidade: 1.5, schedule: [[0, 'casa_v1', 'dormir'], [5.5, 'casa_v1_porta', 'acordar'], [6.5, 'forja_bigorna', 'forjar'], [12, 'forja_praca', 'comer'], [13, 'forja_salao', 'forjar'], [18, 'taverna_porta', 'beber'], [21.5, 'casa_v1', 'dormir']] },
      ferreira: { cor: '#b8472a', altura: 1.8, velocidade: 1.5, schedule: [[0, 'oficina1', 'dormir'], [6, 'oficina1_porta', 'acordar'], [7, 'forja_fornalha', 'forjar'], [12.5, 'forja_praca', 'comer'], [14, 'oficina1', 'forjar'], [19, 'taverna_dentro', 'beber'], [22, 'oficina1', 'dormir']] },
      guarda_portao: { cor: '#7a2a2a', altura: 2.0, velocidade: 1.7, armadura: true, schedule: [[0, 'portao', 'vigiar'], [6, 'portao_fora', 'vigiar'], [18, 'portao', 'vigiar'], [23, 'patio_c', 'patrulhar']] },
      guarda_patrulha: { cor: '#6a2630', altura: 2.0, velocidade: 1.9, armadura: true, patrol: ['patio_o', 'patio_no', 'escada_pe', 'patio_nl', 'patio_l', 'patio_c'], schedule: [[0, 'PATRULHA', 'patrulhar'], [24, 'PATRULHA', 'patrulhar']] },
      guarda_trono: { cor: '#4a1c26', altura: 2.1, velocidade: 1.4, armadura: true, schedule: [[0, 'porta_trono', 'vigiar'], [24, 'porta_trono', 'vigiar']] },
      rainha_chama: { cor: '#e0661a', altura: 2.0, velocidade: 1.1, realeza: true, schedule: [[0, 'trono_fundo', 'dormir'], [7, 'salao_c', 'passear'], [9, 'trono', 'governar'], [13, 'terraco', 'passear'], [15, 'trono', 'governar'], [19, 'salao_c', 'banquete'], [22, 'trono_fundo', 'dormir']] },
      mercador: { cor: '#d09030', altura: 1.8, velocidade: 1.4, schedule: [[0, 'casa_v2', 'dormir'], [6.5, 'merc_o', 'vender'], [18, 'taverna_porta', 'beber'], [21, 'casa_v2', 'dormir']] },
      mercadora: { cor: '#c07028', altura: 1.75, velocidade: 1.4, schedule: [[0, 'casa_v3', 'dormir'], [7, 'merc_l', 'vender'], [17.5, 'praca_o', 'passear'], [20, 'casa_v3', 'dormir']] },
      cozinheira: { cor: '#d65a3a', altura: 1.7, velocidade: 1.3, schedule: [[0, 'taverna_dentro', 'dormir'], [6, 'taverna_dentro', 'cozinhar'], [23, 'taverna_dentro', 'dormir']] },
      aldeao: { cor: '#a8482a', altura: 1.75, velocidade: 1.3, schedule: [[0, 'casa_v4', 'dormir'], [6, 'v_o', 'passear'], [9, 'praca_o', 'passear'], [12, 'v_l', 'comer'], [14, 'forja_leste', 'passear'], [18.5, 'taverna_porta', 'beber'], [21.5, 'casa_v4', 'dormir']] },
      aldeaoa: { cor: '#c46a3a', altura: 1.7, velocidade: 1.3, schedule: [[0, 'casa_v5', 'dormir'], [6.5, 'v_s', 'passear'], [10, 'praca_s', 'passear'], [13, 'v_n', 'comer'], [16, 'praca_l', 'passear'], [20, 'casa_v5', 'dormir']] },
      crianca: { cor: '#f08a3a', altura: 1.15, velocidade: 2.4, crianca: true, schedule: [[0, 'casa_v6', 'dormir'], [7.5, 'praca_o', 'brincar'], [12, 'v_l', 'comer'], [14, 'praca_s', 'brincar'], [18, 'casa_v6', 'dormir']] },
      mensageiro: { cor: '#e0a030', altura: 1.8, velocidade: 3.2, schedule: [[0, 'guarita', 'dormir'], [7, 'portal', 'passear'], [9, 'portao', 'passear'], [11, 'praca_n', 'passear'], [13, 'cruz', 'passear'], [15, 'portal', 'passear'], [20, 'guarita', 'dormir']] },
      sacerdote: { cor: '#8a2a5a', altura: 1.95, velocidade: 1.1, schedule: [[0, 'altar', 'orar'], [24, 'altar', 'orar']] },
      guia_mirante: { cor: '#c08a2a', altura: 1.8, velocidade: 1.3, schedule: [[0, 'mirante_fogueira', 'assar'], [7, 'mirante', 'observar'], [18, 'mirante_fogueira', 'assar']] },
      eremita: { cor: '#5a3a6a', altura: 1.85, velocidade: 1.0, schedule: [[0, 'gruta_fundo', 'meditar'], [24, 'gruta_fundo', 'meditar']] },
    },
    // quem aparece (role, quantidade, apelidos). O nome vira rótulo do diálogo.
    populacao: [
      { role: 'ferreiro', nomes: ['Brunhaldo'] }, { role: 'ferreira', nomes: ['Cinzia'] },
      { role: 'guarda_portao', nomes: ['Cap. Tizzo', 'Sgt. Carvoso'] }, { role: 'guarda_patrulha', nomes: ['Soldado Fagulha', 'Soldada Brasília'] },
      { role: 'guarda_trono', nomes: ['Guardião Obsidiano', 'Guardiã Basalta'] }, { role: 'rainha_chama', nomes: ['Rainha Chamalinda'] },
      { role: 'mercador', nomes: ['Seu Carvão'] }, { role: 'mercadora', nomes: ['Dona Pimenta'] }, { role: 'cozinheira', nomes: ['Vovó Tição'] },
      { role: 'aldeao', nomes: ['Tobias Cinza', 'Zeca Brasa'] }, { role: 'aldeaoa', nomes: ['Marta Fuligem', 'Nina Faísca'] },
      { role: 'crianca', nomes: ['Fagulhinha', 'Pipoca'] }, { role: 'mensageiro', nomes: ['Corre-Chama'] },
      { role: 'sacerdote', nomes: ['Sumo Vulcânico'] }, { role: 'guia_mirante', nomes: ['Tia Lunetta'] }, { role: 'eremita', nomes: ['Eremita 404'] },
    ],
    // reações: o que os habitantes fazem quando o clima / evento muda
    reacoes: { tempestade: 'abrigar', chuva: 'abrigar_leve', erupcao: 'fugir', festival: 'festa', noite: 'dormir' },
  },

  // ---------------------------------------------------------------------------------------------
  //  Eventos
  // ---------------------------------------------------------------------------------------------
  events: {
    interactRange: 5,           // distância máxima para a tecla E achar uma âncora de evento
    fixed: {
      portal_boas_vindas: { prompt: 'Ler a inscrição do Portal', efeito: 'brasas', cooldown: 8, mensagem: 'Gravado na pedra: "Bem-vindo ao Reino de Fogo. Cuidado onde pisa — o chão sempre lembra que é vulcão."' },
      ponte_incandescente: { prompt: 'Sentir o calor da ponte', efeito: 'pulso_calor', cooldown: 6, mensagem: 'A ponte vibra sob seus pés. A lava lá embaixo parece sussurrar seu nome.' },
      trono_fogo: { prompt: 'Sentar-se no Trono de Fogo', efeito: 'coroa', cooldown: 20, mensagem: 'Você se senta. Todo o salão faz uma reverência. A Rainha Chamalinda ergue uma sobrancelha... e sorri.', reacao: 'reverencia' },
      forja_ancestral: { prompt: 'Golpear a Bigorna Ancestral', efeito: 'martelada', cooldown: 8, mensagem: 'CLANG! Uma chuva de faíscas dourada sobe até as nuvens. Em algum lugar, um ferreiro assente em aprovação.', reacao: 'ferreiros_olham' },
      altar_vulcao: { prompt: 'Tocar o Altar do Vulcão', efeito: 'erupcao_menor', cooldown: 60, mensagem: 'O altar acorda. O vulcão ronca — você sentiu isso nos ossos.' },
      sala_cristais_404: { prompt: 'Tocar o cristal do pedestal', efeito: 'cristais', cooldown: 15, mensagem: 'Os cristais cantam. Na parede, brilha: 404. "Região não encontrada" — mas você está aqui, não está?' },
      pato_dourado: { prompt: 'Cumprimentar o Pato Dourado', efeito: 'quack', cooldown: 12, mensagem: 'QUACK. (O pato não se move. O pato sabe de tudo.)', segredo: true },
      telescopio_mirante: { prompt: 'Olhar pelo telescópio', efeito: 'zoom', cooldown: 8, mensagem: 'Lá longe, no cume do vulcão, algo minúsculo acena. Parece... um bloco?' },
      fogueira_marshmallow: { prompt: 'Tostar um marshmallow', efeito: 'marshmallow', cooldown: 10, mensagem: 'Você assa um marshmallow nas brasas do Reino. Crocante por fora, magma por dentro.' },
      poco_desejos: { prompt: 'Jogar uma moeda no poço', efeito: 'desejo', cooldown: 5, mensagem: 'Plim... a moeda cai. O poço devolve um eco: "{desejo}"' },
      taverna_brinde: { prompt: 'Brindar na Salamandra Dourada', efeito: 'brinde', cooldown: 10, mensagem: 'Saúde! Um caneco de néctar de brasa. O dono jura que tem pimenta de vulcão.' },
      obelisco_chama: { prompt: 'Tocar o Obelisco da Chama', efeito: 'obelisco', cooldown: 10, mensagem: 'O obelisco acende da base ao topo. A praça inteira ganha um brilho âmbar.' },
      afago_lagarto: { prompt: 'Afagar o lagarto', efeito: 'afago', cooldown: 3, mensagem: 'O lagarto fecha os olhos e esquenta a sua mão. Que quentinho!' },
      observar_ave: { prompt: 'Observar a ave', efeito: 'none', cooldown: 3, mensagem: 'A ave-de-cinza desliza numa corrente quente sem bater asa.' },
      cutucar_escaravelho: { prompt: 'Cutucar o escaravelho', efeito: 'none', cooldown: 3, mensagem: 'O escaravelho solta uma faísca indignada e segue o rumo dele.' },
      capturar_faisca: { prompt: 'Capturar a faísca', efeito: 'faisca', cooldown: 3, mensagem: 'A faísca pisca nos seus dedos e escapa, rindo em morse.' },
      lagarto_dourado: { prompt: 'Admirar o Lagarto Dourado', efeito: 'ouro', cooldown: 20, mensagem: 'Raríssimo! O Lagarto Dourado pisca. Dizem que quem o vê tem sorte por um dia inteiro.', segredo: true },
    },
    // eventos aleatórios (rodam sozinhos). when: restrições simples. weight: chance relativa.
    random: {
      enabled: true,
      minGapSec: 40, maxGapSec: 110,
      list: [
        { id: 'erupcao_menor', nome: 'Rugido do Vulcão', weight: 2, when: {}, duration: 22 },
        { id: 'fenix_passa', nome: 'A Fênix de Cinzas cruza o céu', weight: 2, when: { dayOnly: true }, duration: 40 },
        { id: 'caravana', nome: 'Caravana de mercadores chega ao portal', weight: 2, when: { dayOnly: true, notStorm: true }, duration: 90 },
        { id: 'chuva_meteoros', nome: 'Chuva de meteoros incandescentes', weight: 1.5, when: { nightOnly: true, notStorm: true }, duration: 45 },
        { id: 'festival_chamas', nome: 'Festival das Chamas na praça', weight: 1.2, when: { hours: [17.5, 22.5], notStorm: true }, duration: 120 },
        { id: 'mercador_misterioso', nome: 'Um mercador encapuzado surge na ponte', weight: 1, when: { nightOnly: true }, duration: 100 },
        { id: 'redemoinho_brasas', nome: 'Redemoinho de brasas', weight: 1.3, when: { notStorm: true }, duration: 30 },
        { id: 'alarme_guarda', nome: 'Toque de corneta: a guarda marcha', weight: 0.9, when: { dayOnly: true }, duration: 40 },
      ],
    },
    efeitos: {
      desejos: [
        'Que seu dia seja quente, mas nunca queimado.', 'A lava sobe para quem a respeita.', 'Cuidado com o pato.', 'Há um cômodo que o mapa esqueceu.',
        '404: desejo não encontrado. Tente de novo.', 'O vulcão tem um coração, e ele bate de noite.',
      ],
    },
  },

  // ---------------------------------------------------------------------------------------------
  //  Fallbacks (se faltar âncora no GLB)
  // ---------------------------------------------------------------------------------------------
  fallbacks: {
    spawn: [0, 0.5, 398],
    mirante: [258.5, 72.05, -14],
    abrigos: [{ nome: 'Salão do Trono', pos: [0, 46, -84], raio: 34 }],
    lava: [{ nome: 'Cratera do Vulcão', pos: [0, 170, -330], raio: 28 }],
    // se não houver âncoras de fauna, nasce em volta do spawn / nós
    faunaCenters: [[0, 0, 360], [-120, 12, 230], [120, 10, 225]],
    habitantesNo: 'portal',
  },

  // ---------------------------------------------------------------------------------------------
  //  Callbacks opcionais (também disponíveis via region.on('interact'|'event', fn))
  // ---------------------------------------------------------------------------------------------
  callbacks: { onInteract: null, onEventTrigger: null, onWeatherChange: null, onToast: null },
};

// merge profundo simples: usado pelo mountRegion para combinar o config do jogo com os padrões.
export function mergeConfig(base, extra) {
  if (!extra) return base;
  const out = Array.isArray(base) ? base.slice() : { ...base };
  for (const k of Object.keys(extra)) {
    const v = extra[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && typeof v !== 'function' && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) out[k] = mergeConfig(base[k], v);
    else out[k] = v;
  }
  return out;
}

export default regionConfig;
