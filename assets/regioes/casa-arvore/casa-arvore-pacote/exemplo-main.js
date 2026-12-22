import*as THREE from 'three';
import config from './modulos/regionConfig.casaArvore.js';
import{mountRegion}from './modulos/sceneLoaderAndMount.js';

const renderer=new THREE.WebGLRenderer({antialias:true});renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(),player=new THREE.Object3D();      // playerRef: qualquer objeto com .position
const sun=new THREE.DirectionalLight(0xffffff,2);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-85,right:85,top:85,bottom:-85,near:10,far:700});sun.shadow.camera.updateProjectionMatrix();
const lights={sun,hemi:new THREE.HemisphereLight(0xbfe6ff,0x4a6a2a,.8)};scene.add(sun,sun.target,lights.hemi);

const region=await mountRegion({scene,glbUrl:'./casa_arvore.glb',config,playerRef:player,lights,
  onInteract:i=>console.log('interação:',i.species),
  onEventTrigger:(id,a)=>console.log('evento/easter egg:',id),
  onRandomEvent:(id,e)=>console.log('aleatório:',id,e.label)});
player.position.copy(region.anchors.ancora_spawn.position);
addEventListener('pointerdown',()=>region.audio&&region.audio.resume());   // navegadores exigem um gesto para liberar o áudio

// loop do jogo:   region.update(dt)
// física do jogador:
//   chão:     region.groundAt(x,z,y+1)         (raycast em colisao_chao)     paredes: region.walls (raycast)
//   enchente: region.weather.floodY / region.waterDepthAt(x,z)  -> nadar/vadear
//   terreno:  region.terrainAt(x,z)            (distingue madeira x grama para passos)
//   passos:   region.audio.play('step_grass'|'step_wood'|'step_water')
// descarregar a região: region.dispose()

// v6: region.moveXZ(pos,dx,dz,{radius}) · region.groundAtAny(x,z,y) · region.world.heightAt(x,z) · region.world.describe(x,z)
// câmera: new THREE.PerspectiveCamera(70, aspect, 0.3, 40000)
