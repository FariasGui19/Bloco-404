/**
 * Configuração da região "Reino Doce". Unidades: metros, Y para cima, origem = centro do castelo.
 * Tudo que os sistemas precisam saber da região fica aqui (sem números mágicos nos módulos).
 */
import interiorsData from './interiorsData.reinoDoce.js';
import loreData from './loreData.reinoDoce.js';

const regionConfig = {
  id: 'reino_doce',
  scale: 1,                 // escala aplicada à raiz do .glb
  offset: [0, 0, 0],        // deslocamento aplicado à raiz do .glb
  groundY: 0,               // altura do piso principal
  bounds: { radius: 405 },  // limite jogável (círculo centrado na origem)
  groundMode: 'flat',       // 'flat' usa groundY | 'raycast' amostra a malha colisao_chao
  hideColliders: true,      // esconde colisao_parede ao montar (os dados de colisão continuam disponíveis)
  names: {                  // nomes esperados no .glb (prefixos para as âncoras)
    ground: 'colisao_chao', walls: 'colisao_parede', decor: 'decoracao_visual',
    spawn: 'ancora_spawn', water: 'ancora_agua', shelter: 'ancora_abrigo',
    fauna: 'ancora_fauna', lookout: 'ancora_mirante'
  },
  fallback: {               // usado (com aviso no console) se algum nome não existir no .glb
    spawn: [0, 0, 410],
    water: [{ pos: [-340, 0, -40], radius: 42, surface: true }],
    lookout: [0, 108, 0]
  },
  shelterHeight: 3.2,       // altura de abrigo padrão quando a âncora não informa Y
  weather: {
    start: 'clear', startHour: 10, dayLengthSec: 300, autoWeather: true, changeEverySec: [80, 140],
    states: {               // rain 0..1, wind 0..1, fog em metros, dim = escurecimento do céu
      clear:   { rain: 0,  wind: .25, fogNear: 250, fogFar: 1800, dim: 1 },
      drizzle: { rain: .6, wind: .5,  fogNear: 120, fogFar: 900,  dim: .75 },
      mist:    { rain: 0,  wind: .15, fogNear: 25,  fogFar: 320,  dim: .85 },
      storm:   { rain: 1,  wind: 1,   fogNear: 80,  fogFar: 600,  dim: .6 },
      snow:    { rain: .28, wind: .3, fogNear: 100, fogFar: 800, dim: .85, flake: true }   // neve de algodão doce
    },
    pick: { snow: ['clear', 'mist'], clear: ['clear', 'clear', 'drizzle', 'mist', 'snow'], drizzle: ['clear', 'storm', 'mist'], mist: ['clear', 'drizzle'], storm: ['drizzle', 'clear'] },
    palette: { day: 0x9bd3dc, night: 0x232048 },
    rainDrops: 500, rainArea: 35, rainHeight: 30, rainSpeed: 20,
    wind: { direction: [1, 0, .3], gust: .4, gustHz: .15 },
    water: { color: 0xe8a838, baseLevel: .08, rainRise: .35, riseRate: .004, dryRate: .002, ripples: 20 },
    wetness: { gainPerSec: .08, dryPerSec: .04 }
  },
  systems: { crowd: true, events: true, gate: true, giants: true, vegetation: true, world: true, transport: true, law: true, interior: true, lore: true, audio: true, social: true },   // desligue o que não quiser montar
  interiors: interiorsData,   // dados em interiorsData.reinoDoce.js
  lore: loreData,             // história, falas e códice em loreData.reinoDoce.js
  audio: { master: .8, music: .5, sfx: .9, amb: .8,   // volumes (0..1); layers = ambientes sonoros de cada interior
    rooms: { taverna: { mood: 'tavern', layers: ['murmur', 'crackle'] }, padaria: { mood: 'waltz', layers: ['crackle'] }, laboratorio: { mood: 'lab', layers: ['hum', 'bubble'] }, hospital: { mood: 'lab', layers: ['hum', 'beep'] },
      museu: { mood: 'night', layers: ['hum'] }, chocolateria: { mood: 'waltz', layers: ['bubble'] }, quartel: { mood: 'tension', layers: ['murmur'] }, calabouco: { mood: 'tension', layers: ['drip', 'chain'] }, sorveteria: { mood: 'day', layers: ['hum'] } } },
  social: { tickSec: 5, events: { protesto: { cooldown: [260, 480] }, ritual: { cooldown: [300, 520] }, concurso: { cooldown: [320, 560] } } },
  intensity: { events: 1, rain: 1, wind: 1 },   // multiplicadores em tempo real: frequência dos eventos (0 = pausa), chuva e vento
  law: { tickSec: 5, soldiers: 4, jailSec: [40, 60], shifts: [6, 18], events: { ladrao: { cooldown: [120, 260] }, briga: { cooldown: [140, 300] }, sonambulo: { cooldown: [160, 320] }, zumbis: { cooldown: [420, 700] } } },
  gate: { autoOpen: false, openSec: 1.6, closeDelaySec: 2.5, triggerRadius: 10, openAngle: 1.75, width: 14, height: 9, fadeSec: .6 },
  giants: { lookRadius: 120, waveRadius: 40, breathAmp: .015 },
  crowd: {                  // habitantes: rotina por hora do dia, colisão com colisao_parede, pânico em eventos
    count: 64, guards: 8, kids: 8, tickHz: 4, speed: [1.0, 1.7], talkDist: 4, circlePad: .6,
    schedule: { wake: 6.5, work: 8, lunch: 12, back: 13.5, social: 17, home: 21.5 }
  },
  events: {                 // laboratórios (castelo e praça) e easter eggs
    tickSec: 4, particles: 260,
    labs: { castelo: { cooldown: [50, 110], nightBoost: 2 }, praca: { cooldown: [40, 90], nightBoost: 1.5 } }
  },
  vegetation: {             // árvores variadas com balanço ao vento (zonas: ancora_vegetacao_*; trilha: ancora_trilha_*)
    density: 1, types: ['lollipop', 'cotton', 'gumdrop', 'peppermint', 'licorice', 'cinnamon'],
    sway: { amp: .03, freq: 1.3 }, maxRadius: 405, trailClear: 11
  },
  transport: { cartEverySec: 10, cartSpeed: 9, trainHours: [7, 9, 11, 13, 15, 17, 19, 21], trainSpeed: 12, dwellSec: 18 },
  world: {                  // eventos do mundo (dia/noite) e ambiente do cemitério
    tickSec: 5, particles: 300, bells: [6, 12, 18],
    events: { fogos: { cooldown: [150, 300] }, balloons: { cooldown: [120, 240] }, estrela: { cooldown: [60, 140] }, fantasma: { cooldown: [100, 220] }, carrinho: { cooldown: [100, 200] }, confete: { cooldown: [90, 200] }, feira: { cooldown: [150, 300] }, doces: { cooldown: [200, 400] } }
  },
  fauna: {
    density: 1, tickHz: 5,  // density multiplica as contagens; tickHz = frequência da IA (animação roda todo frame)
    species: {
      bunny:     { label: 'Coelho de marshmallow', info: 'Fofinho! Foge aos pulinhos se você chega perto.', kind: 'walker', count: 14, speed: 1.6, fleeMul: 2.2, fleeDist: 7, alertDist: 12, hop: .4, rainShelter: true, nightRest: true, eats: true, drinks: true, hungerRate: .012, thirstRate: .009 },
      snail:     { label: 'Caracol de goma', info: 'Deixa um rastro brilhante de calda e adora chuva.', kind: 'walker', count: 10, speed: .25, fleeMul: 1, rainBoost: 1.8, nightRest: true, eats: true, hungerRate: .008 },
      bird:      { label: 'Pássaro de algodão doce', info: 'Voa sobre o vale e pousa nos telhados quando chove.', kind: 'flyer', count: 12, speed: 5, altitude: [14, 35], roam: 60, rainShelter: true, nightRest: true },
      butterfly: { label: 'Borboleta de papel de bala', info: 'As asas parecem embalagens de bala.', kind: 'flyer', count: 26, speed: 1.6, altitude: [1.2, 4], roam: 12, rainShelter: true, nightRest: true, flapHz: 14 },
      bee:       { label: 'Abelha de caramelo', info: 'Zumbe entre as flores do jardim do castelo.', kind: 'flyer', count: 12, speed: 2.2, altitude: [1, 3], roam: 10, rainShelter: true, nightRest: true, flapHz: 30 },
      frog:      { label: 'Sapo de pirulito verde', info: 'Pula pela beira do lago.', kind: 'walker', count: 6, speed: 1.2, fleeMul: 2, fleeDist: 4, hop: .3, rainBoost: 1.4, nightRest: true, drinks: true, thirstRate: .02 },
      duck:      { label: 'Pato de manteiga', info: 'Passeia pela margem do lago e bebe água.', kind: 'walker', count: 6, speed: .9, fleeMul: 1.8, fleeDist: 3, hop: .08, rainBoost: 1.3, nightRest: true, drinks: true, thirstRate: .02 },
      mouse:     { label: 'Camundongo de goma', info: 'Corre rápido e se esconde de você.', kind: 'walker', count: 8, speed: 1.8, fleeMul: 2.5, fleeDist: 6, hop: .15, rainShelter: true, nightRest: true },
      bat:       { label: 'Morcego de alcaçuz', info: 'Dorme nos telhados de dia e sai à noite.', kind: 'flyer', count: 8, speed: 4, altitude: [8, 20], roam: 40, dayRest: true, flapHz: 16 },
      jelly:     { label: 'Peixe de gelatina', info: 'Salta do Lago Butterscotch.', kind: 'jumper', count: 6, rainBoost: 2, nightRest: true }
    }
  }
};
export default regionConfig;
