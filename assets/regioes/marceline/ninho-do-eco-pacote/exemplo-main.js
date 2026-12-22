// Exemplo de integração. Requer importmap com "three" e "three/addons/".
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mountRegion } from './modulos/sceneLoaderAndMount.js';
import { createCollider } from './modulos/colisor.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight); document.body.appendChild(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping;
addEventListener('pointerdown', () => region?.audio.unlock()); // o navegador exige um gesto para o som
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, .2, 1500);
const player = { position: new THREE.Vector3() };

// à distância: apenas o LOD
const lod = (await new GLTFLoader().loadAsync('./ninho_do_eco_lod_externo.glb')).scene;
scene.add(lod);

// ao se aproximar: região completa
let region = null;
region = await mountRegion({
  scene, glbUrl: './ninho_do_eco.glb', playerRef: player,
  onEventTrigger: (id, anchor, info) => console.log('evento', id, info?.message),
  onInteract: creature => console.log('interagiu com', creature.species),
  hooks: {
    onAttack: a => { /* aplique dano, empurrão (a.knockback), lentidão (a.slow) e tremor (a.shake) */ },
    onVillainSay: (texto, nome) => console.log(nome, texto),
    onPlayerDown: () => player.position.copy(region.anchors.ancora_spawn.position),
    onCollect: (nome, n, total) => console.log('fita', n, '/', total),
    onSecret: titulo => console.log(titulo),
    onMessage: texto => console.log(texto)
  }
});
lod.visible = false;
player.position.copy(region.anchors.ancora_spawn.position);

// colisão: triângulos em coordenadas de mundo
const soup = meshes => meshes.map(m => {
  const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
  g.applyMatrix4(m.matrixWorld); const a = g.attributes.position.array.slice(); g.dispose(); return a;
});
const collider = region.collider; // já criado pelo mountRegion (mesmo colisor da fauna)

const keys = {}; addEventListener('keydown', e => keys[e.code] = true); addEventListener('keyup', e => keys[e.code] = false);
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05);
  const dx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), dz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
  collider.move(player.position, dx * 6 * dt, dz * 6 * dt);
  player.position.y = collider.groundAt(player.position.x, player.position.z, player.position.y + .7) ?? player.position.y;
  region.update(dt);
  camera.position.copy(player.position).add(new THREE.Vector3(0, 1.7, 0));
  renderer.render(scene, camera);
});
// ao descarregar: region.dispose();
