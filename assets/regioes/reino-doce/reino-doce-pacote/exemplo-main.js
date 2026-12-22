// Fluxo de MAPA À PARTE: o mapa principal só tem o portão; o Reino Doce é carregado ao entrar e descartado ao sair.
// Requer um importmap: { "three": ".../three.module.js", "three/addons/": ".../examples/jsm/" }
import * as THREE from 'three';
import regionConfig from './modulos/regionConfig.reinoDoce.js';
import { mountRegion, createBus } from './modulos/sceneLoaderAndMount.js';
import { createGateSystem } from './modulos/gateSystem.js';

const scene = new THREE.Scene();
const sun = new THREE.DirectionalLight(0xfff2d8, .8), hemi = new THREE.HemisphereLight(0xfff4fa, 0xc79ac0, 1);
scene.add(sun, hemi);
const playerRef = { position: new THREE.Vector3() };           // seu jogador: qualquer objeto com .position

// âncoras do portão no MAPA PRINCIPAL (posições do seu mapa)
const hub = {
  all: [{ name: 'ancora_portao', x: 20.9, y: 0, z: 395, u: { width: 14, height: 9, yaw: 0 } }],
  spawn: new THREE.Vector3(14.7, 0, 375),                       // dentro do reino (será trocado pelo spawn do .glb)
  spawnOutside: new THREE.Vector3(20.9, 0, 403)                 // fora do portão
};
let region = null;
const bus = createBus();
const gate = createGateSystem({
  scene, playerRef, bus, anchors: hub, config: regionConfig,
  hooks: {
    async swap(to) {                                            // roda com a tela em fade (state.fade = 1)
      if (to === 'inside') {
        // não duplique o portão: o mapa do reino é montado sem ele
        const cfg = { ...regionConfig, systems: { ...regionConfig.systems, gate: false } };
        region = await mountRegion({ scene, glbUrl: '/assets/reino_doce.glb', config: cfg, playerRef, lights: { sun, hemi },
          onProgress: e => gate.setProgress(e.loaded / (e.total || 1)) });
        playerRef.position.copy(region.anchors.spawn);
      } else if (region) {                                      // sair: libera memória do reino
        region.dispose(); region = null; playerRef.position.copy(hub.spawnOutside);
      }
    }
  }
});

// seu loop (sem criar objetos aqui dentro):
// gate.update(dt); region?.update(dt);
// overlay de fade/carregamento: use gate.state.fade (0..1), gate.state.phase ('swap' = tela de loading) e gate.state.progress
// E perto do portão: if (gate.state.near) gate.interact();
// avisos na tela: region.bus.on('announce', e => mostrarBanner(e.text, e.kind));
