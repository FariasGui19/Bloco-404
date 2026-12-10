// Configuração central da região "Ninho do Eco".
const st = (label, o) => ({ label, aurora: 0, blood: 0, rain: 0, wind: .3, fog: .0045, light: 1, sky: 1, lightning: false, ...o });
export const regionConfig = {
  id: 'ninho_do_eco',
  dayNight: { duration: 300, startHour: 17 },
  weather: {
    states: {
      nevoa_calma:   st('Névoa Calma',   { wind: .25, fog: .0062, light: .9 }),
      brisa_sombria: st('Brisa Sombria', { wind: .8, fog: .0042 }),
      nublado:       st('Nublado Fechado', { wind: .55, fog: .0055, light: .65, sky: .75 }),
      chuva_fina:    st('Chuva Fina',    { rain: .4, wind: .7, fog: .0068, light: .6, sky: .65 }),
      aurora_fantasma: st('Aurora Fantasma', { wind: .2, fog: .0034, light: 1.05, sky: 1.1, aurora: 1 }),
      neblina_rubra: st('Névoa Rubra', { wind: .3, fog: .0095, light: .75, sky: .85, blood: 1 }),
      granizo:       st('Granizo', { rain: .8, wind: 1.3, fog: .0075, light: .5, sky: .55, rainColor: 0xe8f4ff }),
      tempestade_seca: st('Tempestade Seca', { wind: 1.5, fog: .006, light: .45, sky: .5, lightning: true }),
      tempestade:    st('Tempestade Sombria', { rain: 1, wind: 1.8, fog: .0085, light: .42, sky: .45, lightning: true })
    },
    order: ['nevoa_calma', 'brisa_sombria', 'aurora_fantasma', 'nublado', 'chuva_fina', 'granizo', 'neblina_rubra', 'tempestade_seca', 'tempestade'],
    initial: 'nevoa_calma',
    pick: { auto: true, minSeconds: 50, maxSeconds: 110,
      weights: { nevoa_calma: 3, brisa_sombria: 3, nublado: 2, chuva_fina: 2, tempestade: 1, aurora_fantasma: 1, granizo: 1, neblina_rubra: 1, tempestade_seca: 1 } },
    water: { color: 0x245a8c, opacity: .72, baseY: .06, maxRise: .55, riseRate: .014, drainRate: .006, ripples: 5 },
    wind: { direction: [1, .35], gust: .45, caveFactor: .25 },
    wet: { rainRate: 7, waterRate: 25, dryRate: 3, shelterDryRate: 6 },
    rain: { drops: 1700, radius: 45, height: 34, speed: 32 },
    sky: { day: 0x6c6fb4, dusk: 0x6b3b78, night: 0x0b0a1f }
  },
  fauna: {
    density: 1,
    species: {
      morcego:           { label: 'Morcego', count: 3, speed: 6, flee: 6, fleeRadius: 6, flies: true, nocturnal: true },
      besouro_luminoso:  { label: 'Besouro luminoso', count: 2, speed: 1.2, flee: 3.5, fleeRadius: 4, flies: false, glow: 0x7dffc4 },
      sombra_pequena:    { label: 'Sombra pequena', count: 1, speed: 1.6, flee: 6.5, fleeRadius: 7, flies: false },
      gato_preto:        { label: 'Miau Distorção (gato)', count: 1, speed: 1.8, flee: 6, fleeRadius: 5, flies: false, follows: true },
      esquilo_planador:  { label: 'Esquilo planador', count: 1, speed: 3.2, flee: 6, fleeRadius: 6, flies: true },
      coruja_cinzenta:   { label: 'Coruja cinzenta', count: 1, speed: 3, flee: 7, fleeRadius: 8, flies: true, nocturnal: true },
      rato_cantor:       { label: 'Rato cantor', count: 2, speed: 1.8, flee: 4.5, fleeRadius: 4, flies: false },
      peixe_luminoso:    { label: 'Peixe luminoso', count: 2, speed: 1.6, flee: 4, fleeRadius: 3, flies: false, aquatic: true, glow: 0x59e0ff },
      mariposa_lunar:    { label: 'Mariposa lunar', count: 4, speed: 2.2, flee: 3.5, fleeRadius: 3, flies: true, nocturnal: true, phototropic: true, glow: 0xcfd8ff },
      lesma_cristal:     { label: 'Lesma de cristal', count: 1, speed: .5, flee: 1.2, fleeRadius: 2.5, flies: false, glow: 0xb98cff },
      aranha_lustrosa:   { label: 'Aranha lustrosa', count: 1, speed: 2.2, flee: 5.5, fleeRadius: 5, flies: false },
      fantasminha:       { label: 'Fantasminha', count: 1, speed: 1.5, flee: 7, fleeRadius: 4.5, flies: true, nocturnal: true },
      sapo_roqueiro:     { label: 'Sapo de moicano', count: 2, speed: 1, flee: 4, fleeRadius: 3.5, flies: false },
      caranguejo_pedra:  { label: 'Caranguejo de pedra', count: 2, speed: 1.1, flee: 3.2, fleeRadius: 3, flies: false },
      fogo_fatuo:        { label: 'Fogo-fátuo guia', count: 1, speed: 2.4, flee: 2, fleeRadius: 0, flies: true, guide: true, glow: 0x7dffd8 },
      vagalume_noturno:  { label: 'Vagalume noturno', count: 4, speed: 1.4, flee: 2.5, fleeRadius: 2.5, flies: true, nocturnal: true, glow: 0xfff27a }
    },
    interactRadius: 4.5
  },
  events: {
    baixo_amplificado: { label: 'Tocar o baixo amplificado', message: 'Um grave profundo faz a caverna vibrar.' },
    diario_casa:       { label: 'Ler o diário', message: '"No círculo lá fora: três, um, quatro, dois. E ela odeia quando o palco está alto."' },
    camara_profunda:   { label: 'Investigar a câmara profunda', message: 'Os cristais respondem ao seu passo.' },
    fogao:             { label: 'Aquecer-se no fogão', message: 'O fogão estala e o calor seca suas roupas.' },
    vitrola:           { label: 'Ligar a vitrola', message: 'A vitrola gira um lofi sombrio.' },
    cha:               { label: 'Tomar o chá', message: 'Um chá quente. Coragem restaurada.' },
    telescopio:        { label: 'Olhar no telescópio', message: 'O céu parece diferente daqui.' },
    estante_secreta:   { label: 'Puxar o livro torto', message: 'Um clique! Uma gaveta secreta se abre atrás da estante.' },
    palco:             { label: 'Subir o volume do palco', message: 'O PA explode num acorde. Vesper tapa os ouvidos!' },
    porta_404:         { label: 'Examinar o neon 404', message: 'Bloco não encontrado... ou encontrado demais.' },
    jukebox:           { label: 'Trocar a faixa da jukebox', message: 'A agulha pula para outra faixa.' },
    sapo_roqueiro:     { label: 'Pedir um solo ao sapo', message: 'CROAC-N-ROLL!' },
    runa_1: { label: 'Tocar a runa de 1 ponto', message: 'Dó.' }, runa_2: { label: 'Tocar a runa de 2 pontos', message: 'Mi.' },
    runa_3: { label: 'Tocar a runa de 3 pontos', message: 'Sol.' }, runa_4: { label: 'Tocar a runa de 4 pontos', message: 'Si.' },
    circulo_de_pedras: { label: 'Tocar o círculo de pedras', message: 'As runas piscam em sequência.' }
  },
  lights: { max: 6, intensity: 1.0 },
  graphics: { shadows: true, shadowMapSize: 1024, shadowRange: 55, caveDarkness: .62, mist: true, shafts: true, dust: 260 },
  // vilã: Vesper Distorção, vampira roqueira
  villain: {
    enabled: true, name: 'Vesper Distorção', aggression: 1, graceSeconds: 30, cooldown: [9, 18],
    speed: 7, chaseSpeed: 9.5, sightRadius: 38, courageRegen: 3, stunSeconds: 4.5, retreatSeconds: 22,
    lightStunTime: 1.2, lightRange: 24, lightAngle: .28, safeSpawnRadius: 45, fleesSunlight: true, rainFear: .25, stormBoost: 1.5, bloodMoonBoost: 1.6, caveSpeed: 1.15, mistSight: 1.25, provokeSeconds: 25,
    attacks: {
      choque_na_agua:  { zones: ['tunel', 'salao', 'camara_central', 'tunel_oeste', 'tunel_leste', 'lago', 'profunda'], when: 'alagado', weight: 5, damage: 14, radius: 6, delay: 1.2, knockback: 3, shout: 'Água e eletricidade: adoro essa dupla!' },
      raio:            { zones: ['externo'], when: 'tempestade', weight: 4, damage: 20, radius: 3.5, delay: 1.4, knockback: 6, shout: 'Trovão, me empresta a bateria!' },
      bote_sombrio:    { zones: ['externo', 'tunel', 'salao', 'camara_central', 'tunel_oeste', 'tunel_leste', 'profunda', 'lago'], when: 'noite', weight: 2, damage: 12, radius: 2.6, delay: 1.1, knockback: 5, shout: 'Atrás de você.' },
      riff_em_linha:   { zones: ['salao', 'camara_central', 'tunel', 'tunel_oeste', 'tunel_leste', 'lago'], weight: 2, damage: 11, radius: 2.2, delay: .8, knockback: 6, shout: 'Solo de guitarra!' },
      nevoa_sombria:   { zones: ['externo', 'lago', 'salao', 'tunel'], weight: 1, damage: 0, radius: 0, delay: .5, knockback: 0, fog: 9, shout: 'Apaga a luz do mundo.' },
      voo_rasante:     { zones: ['externo'], weight: 3, damage: 14, radius: 3.2, delay: 1.3, knockback: 8, shout: 'Olha por cima!' },
      enxame:          { zones: ['externo', 'tunel', 'tunel_oeste', 'tunel_leste'], weight: 2, damage: 9, radius: 5, delay: 1.6, knockback: 2, shout: 'Meus fãs querem um autógrafo.' },
      estalactite:     { zones: ['tunel', 'salao', 'camara_central', 'tunel_oeste', 'tunel_leste', 'profunda'], weight: 3, damage: 22, radius: 2.8, delay: 1.5, knockback: 4, shout: 'Cuidado com a cabeça!' },
      onda_sonora:     { zones: ['salao', 'camara_central', 'profunda', 'externo'], weight: 2, damage: 16, radius: 11, delay: 1.7, knockback: 13, shout: 'Sinta o GRAVE!' },
      discos:          { zones: ['casa', 'salao', 'camara_central'], weight: 3, damage: 10, radius: 1.7, delay: .9, knockback: 5, shout: 'Lado B na sua cara!' },
      feedback:        { zones: ['casa', 'profunda'], weight: 2, damage: 8, radius: 14, delay: 1.2, knockback: 0, shake: 1, shout: 'MICROFONIAAA!' },
      apagao:          { zones: ['tunel', 'salao', 'casa', 'tunel_oeste', 'tunel_leste', 'camara_central'], weight: 2, damage: 0, radius: 0, delay: .5, knockback: 0, blackout: 7, shout: 'Quem pagou a conta de luz?' },
      poca_pegajosa:   { zones: ['lago', 'externo', 'tunel_leste'], weight: 3, damage: 6, radius: 4, delay: 1.2, knockback: 0, slow: 5, shout: 'Fica mais um pouco...' }
    },
    taunts: ['Esse é o MEU bloco.', 'Seu gosto musical me ofende.', 'Corre, que eu gosto de bis.', 'Ninguém mexe nas minhas fitas!']
  },
  director: {
    enabled: true, interval: [22, 45],
    events: {
      chuva_de_morcegos: { label: 'Revoada de morcegos', weight: 3 },
      olhos_no_escuro:   { label: 'Olhos no escuro', weight: 3, zones: 'caverna' },
      tremor:            { label: 'Tremor na caverna', weight: 2, zones: 'caverna' },
      banda_fantasma:    { label: 'Ensaio da banda fantasma', weight: 1 },
      lua_de_sangue:     { label: 'Lua de sangue', weight: 2, night: true },
      cristais_cantores: { label: 'Cristais cantores', weight: 2 },
      queda_de_energia:  { label: 'Queda de energia', weight: 1, zones: 'caverna' },
      sussurro:          { label: 'Sussurros', weight: 3 },
      coro_de_sapos:     { label: 'Coro de sapos roqueiros', weight: 2, night: true },
      mariposas_lunares: { label: 'Mariposas lunares', weight: 2, night: true },
      inundacao_sobe:    { label: 'A água sobe nos túneis', weight: 3, rain: true },
      dica:              { label: 'Um brilho de papel ao longe', weight: 2 },
      visitante_estranho: { label: 'Vulto na janela', weight: 1, night: true },
      aurora_ecoa:       { label: 'A aurora faz a caverna cantar', weight: 3, aurora: true },
      passos_na_casa:    { label: 'Passos no andar de cima', weight: 2, zones: 'casa' },
      vilao_canta:       { label: 'A vilã canta ao longe', weight: 2, mood: 'ensaio' },
      goteiras:          { label: 'Goteiras da chuva', weight: 3, rain: true },
      vento_uivante:     { label: 'Vento uivante', weight: 2 },
      sinos_tocam:       { label: 'Sinos sem vento', weight: 2, zones: 'externo' },
      luzes_em_sequencia: { label: 'Luzes em código', weight: 1, zones: 'casa' },
      violao_fantasma:   { label: 'Violão fantasma', weight: 2, zones: 'casa' },
      estrela_cadente:   { label: 'Estrela cadente', weight: 2, night: true, zones: 'externo' }
    }
  },
  lore: {
    entries: [
      { id: 'entrada', title: 'Aviso na entrada', text: 'PROPRIEDADE DE VESPER DISTORÇÃO. Entrada permitida só com bons ouvidos. Visitas sem aviso serão tratadas como plateia.' },
      { id: 'origem', title: 'Recorte de jornal amarelado', text: '"Há mil anos, a banda As Fitas Perdidas tocou na Caverna do Eco e a montanha devolveu cada nota. Na manhã seguinte, só restava a vocalista." O resto está rasgado.' },
      { id: 'maldicao', title: 'Bilhete no palco', text: 'Não sou vilã. Sou a única que ainda ouve o que a caverna responde. Toda noite ela devolve a música um tom abaixo, e eu preciso corrigir.' },
      { id: 'sol', title: 'Página de diário: o sol', text: 'O sol queima, a chuva abafa o som e eu perco o tempo. Só a tempestade me deixa feliz: os trovões são a bateria que não tenho mais.' },
      { id: 'fitas', title: 'Etiqueta de cassete', text: 'Sete fitas gravadas na última noite. Eu as escondi para que ninguém as apagasse. Quem juntar as sete ouve a banda voltar.' },
      { id: 'runas', title: 'Partitura rabiscada', text: 'No círculo de pedras do oeste: três, um, quatro, dois. É o refrão. Se tocar na ordem certa, a montanha acorda e canta junto.' },
      { id: 'fraqueza', title: 'Lembrete colado no amplificador', text: 'Lembrar: odeio luz na cara, grave alto demais e quando alguém mexe no meu palco sem pedir. (Principalmente o grave.)' },
      { id: 'casa', title: 'Diário, última página', text: 'Construí a casa porque a caverna era silenciosa demais. Cada janela acesa é um convite. Ninguém nunca aceitou.' },
      { id: 'bloco', title: 'Cartaz do neon', text: 'BLOCO 404: um pedaço do mundo que ninguém encontrou, até a música abrir a porta. Se você chegou até aqui, a porta funcionou.' },
      { id: 'estudio', title: 'Mesa de mixagem', text: 'Todas as faixas estão no mudo, menos a oito. A faixa oito é só a caverna respondendo, um tom abaixo.' },
      { id: 'relogio', title: 'Relógio de pêndulo', text: 'Parou às 4:04. Foi a hora em que a banda sumiu e a porta do bloco se abriu pela primeira vez.' },
      { id: 'fotos', title: 'Mural de fotos', text: 'Quatro silhuetas num palco. Três riscadas de caneta. Atrás: "Quem ouve vira plateia; quem some vira eco."' },
      { id: 'receita', title: 'Receita no carrinho de chá', text: 'Chá gelado de beterraba, para quem não bebe mais nada, mas finge direitinho. Anotado: visitas gostam de biscoito.' },
      { id: 'caixao', title: 'Dentro da tampa do caixão', text: 'Arranhado: "Em dia de chuva eu durmo na casa. O teto de lá abafa a goteira. Na tempestade, nem durmo."' },
      { id: 'lago', title: 'Bilhete no lago subterrâneo', text: 'Os peixes luminosos afinam quando chove. Ela os chama de coro de reserva. Não os assuste.' },
      { id: 'segredo', title: 'Gaveta atrás da estante', text: 'Demos antigas e um bilhete: "Se achou isso, já é da banda."' },
      { id: 'correio', title: 'Carta na caixa de correio', text: 'Querida plateia: se a carta chegou, ninguém a leu antes de você. A porta da casa nunca fica trancada.' },
      { id: 'gato', title: 'Coleira com plaquinha', text: 'Miau Distorção. Se encontrar um gato preto sem dono, ele é meu. Se ele gostar de você, eu também vou gostar (um pouco).' },
      { id: 'final', title: 'Carta sem destinatário', text: 'Se você leu tudo isso, não precisa me derrotar. Só fica para o bis. Eu perdoo a invasão.' }
    ],
    bonus: {
      entrada: 'A região tem duas partes: a encosta lá fora e a caverna. A casa fica no fundo da câmara central.',
      origem: 'Há 7 fitas escondidas: círculo de pedras, palco, lago, trono, casa, mirante e câmara profunda.',
      maldicao: 'O palco do salão afasta a vilã. Suba o volume com E.',
      sol: 'Ela evita sol e chuva fraca fora da caverna, mas a tempestade a deixa mais forte.',
      fitas: 'Pegar uma fita a enfurece por 25 s. Pegue quando ela estiver longe.',
      runas: 'Ordem das runas: 3, 1, 4, 2 pontos.',
      fraqueza: 'Aponte a lanterna (F) nela por cerca de 1,2 s para atordoá-la. Graves do baixo também a afastam.',
      casa: 'A casa tem duas portas: a da frente e a rampa lateral para o andar de cima.',
      bloco: 'Digite ROCK a qualquer momento: o show secreto começa.',
      estudio: 'Quando alaga, a vilã ensaia dentro da casa, junto ao baixo.',
      relogio: 'Ao meio-dia (12h às 14h) ela toma chá na casa e não ataca.',
      fotos: 'Quatro silhuetas: três bandas fantasmas aparecem no show secreto.',
      receita: 'Ao meio-dia dá para conversar com ela (E) sem perigo.',
      caixao: 'Dias secos: ela dorme na câmara profunda. Dias de chuva: no caixão da casa.',
      lago: 'Peixes luminosos sobem à superfície quando chove forte.',
      correio: 'Há uma 17ª pista atrás da estante da casa.',
      gato: 'O gato preto segue quem ele aprova. Aperte E perto dele.'
    },
    finale: { truceSeconds: 90, line: 'Você leu tudo. Ninguém nunca leu tudo. Fica para o bis?' },
    villainLines: {
      sono: ['Zzz... mais cinco minutos de silêncio...', '...não é hora de visita...'],
      ensaio: ['Quieto, estou afinando.', 'Se vai ficar, bate palma no tempo.', 'Esse riff está quase certo.'],
      cha: ['Aceita um chá? Não, eu também não bebo.', 'Os biscoitos são só pra visitas. Pode pegar.', 'Fala baixo: o chá escuta.'],
      melancolia: ['O amanhecer sempre apaga o eco.', 'Você ouve? Está um tom abaixo de novo.'],
      cacada: ['Fugir não vai te salvar.', 'Cada passo seu é um metrônomo.']
    }
  },
  routine: [
    { from: 6, to: 12, mood: 'sono', label: 'Dorme no caixão' },
    { from: 12, to: 14, mood: 'cha', label: 'Toma chá de beterraba na casa' },
    { from: 14, to: 17, mood: 'sono', label: 'Cochila de novo' },
    { from: 17, to: 20, mood: 'ensaio', label: 'Ensaia no palco' },
    { from: 20, to: 28, mood: 'cacada', label: 'Caça no escuro' },
    { from: 4, to: 6, mood: 'melancolia', label: 'Vigia o lago' }
  ],
  easter: { runeOrder: ['runa_3', 'runa_1', 'runa_4', 'runa_2'], secretWord: 'ROCK', tapes: 7 },
  audio: { enabled: true, volume: .7, music: .5, sfx: .8, ambience: .6 },
  // usados quando alguma âncora não existir no GLB: [x, y, z]
  fallbacks: {
    ancora_spawn: { position: [2, 6, 252], userData: { radius: 3, type: 'spawn' } },
    ancora_agua_1: { position: [-82, .06, 205], userData: { radius: 19, type: 'lago' } },
    ancora_abrigo_1: { position: [0, 1.2, -96], userData: { radius: 11, type: 'casa' } },
    ancora_mirante: { position: [150, 13, 100], userData: { radius: 11, type: 'mirante' } },
    ancora_vilao_ninho: { position: [-118, 2, -147], userData: { radius: 6, type: 'vilao' } },
    ancora_pista_1: { position: [0, 0, 165], userData: { loreId: 'entrada', type: 'pista' } },
    ancora_cha_casa: { position: [.8, 1.2, -87.6], userData: { radius: 3, type: 'cha' } },
    ancora_caixao_casa: { position: [-9.2, 6.4, -93.6], userData: { radius: 3, type: 'caixao' } },
    ancora_show: { position: [-14, .55, 38], userData: { radius: 6, type: 'show' } },
    cavernMouth: [0, 0, 128]
  }
};
export default regionConfig;
