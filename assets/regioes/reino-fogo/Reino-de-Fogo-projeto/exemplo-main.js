// exemplo-main.js — como plugar o Reino de Fogo no jogo Bloco 404 (Three.js)
// Estrutura esperada (sirva a pasta por http, ex.: `npx serve .`):
//   reino_fogo.glb · reino_fogo_lod_externo.glb · modulos/*.js · exemplo-main.js
import * as THREE from 'three';
import { mountRegion } from './modulos/sceneLoaderAndMount.js';
import { regionConfig } from './modulos/regionConfig.reinoFogo.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, 2600);

// Qualquer objeto com `.position` serve como jogador (o seu personagem, uma câmera, etc.).
const player = new THREE.Object3D();
scene.add(player);

// Opcional: passe suas luzes. Sem `lights`, o clima cria sol + hemisfério e controla fog/céu.
// const lights = { sun: meuDirectionalLight, hemi: minhaHemisphereLight };

const region = await mountRegion({
  scene,
  glbUrl: './reino_fogo.glb',
  lodUrl: './reino_fogo_lod_externo.glb', // opcional (mostrar de longe: region.showLod(true))
  config: {                                // sobrescreve só o que quiser (mesclado ao padrão)
    callbacks: {
      onInteract: (i) => console.log('interação', i),
      onEventTrigger: (e) => console.log('evento', e.eventId, e.mensagem),
      onWeatherChange: (w) => console.log('clima', w.nome),
    },
  },
  playerRef: player,
  camera,
});

player.position.copy(region.spawn);       // ancora_spawn

// colisões: raycast para baixo/horizontal contra region.colliders (colisao_chao + colisao_parede)
// region.groundAt(x, z) → altura barata do terreno natural;  region.isLava(x, z) → está sobre lava?

region.on('toast', (t) => console.log(`[${t.title}] ${t.text}`));
region.on('shake', (s) => { /* balance sua câmera: s.amp, s.dur */ });
region.on('sfx', (s) => { /* toque seu áudio: s.name */ });

// Estado do clima para a UI: region.weather.state  (hour, clock, weatherName, wet, exposure, sheltered, lavaPct …)
// Controle: region.weather.setWeather('tempestade_vulcanica') · toggleDayNight() · setTime(18)
// Eventos:  region.life.triggerEvent('forja_ancestral') · region.life.simulateInteract()

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = (now - last) / 1000; last = now;
  region.update(dt);
  renderer.render(scene, camera);
});

// Ao sair do mapa: region.dispose();
