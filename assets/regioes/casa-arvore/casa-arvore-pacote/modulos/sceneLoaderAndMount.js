import*as THREE from 'three';
import{GLTFLoader}from 'three/addons/loaders/GLTFLoader.js';
import{createWeather}from './weatherSystem.js';
import{createLife}from './lifeAndRoutinesSystem.js';
import{createAudio}from './audioSystem.js';
import{createWorld}from './worldSystem.js';
const GR=['colisao_chao','colisao_parede','decoracao_visual','decoracao_visual_vidro'];
export async function mountRegion({scene,glbUrl,glbData,config,playerRef,lights,onInteract,onEventTrigger,onRandomEvent,audioContext}){
const ld=new GLTFLoader(),gltf=glbData?await ld.parseAsync(glbData,''):await ld.loadAsync(glbUrl),root=gltf.scene;scene.add(root);
const floaters=[],spin=[],puddles=[],vm=new Set(),anchors={},ground=[],walls=[],glass=new Set(),sway=[];let water=null,flood=null;
for(const[n,p]of Object.entries(config.fallbacks||{})){if(!root.getObjectByName(n)){const a=new THREE.Object3D();a.name=n;a.position.set(...p);a.userData={radius:5,type:'fallback'};root.add(a)}}
root.updateMatrixWorld(true);
root.traverse(o=>{if(o.name.startsWith('ancora_'))anchors[o.name]=o;
if(o.isMesh){let p=o,g=null;while(p){if(GR.includes(p.name)){g=p.name;break}p=p.parent}
if((g==='colisao_chao'||g==='decoracao_visual')&&o.material.vertexColors)vm.add(o.material);if(/^(contorno|forro)/.test(o.name))o.material.side=THREE.BackSide;if(g==='colisao_chao')ground.push(o);else if(g==='colisao_parede'){walls.push(o);o.visible=false}
else if(g==='decoracao_visual_vidro'){if(o.name==='agua')water=o;else if(o.name==='alagamento')flood=o;else if(o.name==='riacho'){}else if(o.name.startsWith('poca_'))puddles.push(o);else glass.add(o.material)}
if(g==='colisao_chao'){o.receiveShadow=true;o.castShadow=o.name!=='terreno'}else if(g==='decoracao_visual'&&!/^(contorno|forro)/.test(o.name)){o.castShadow=o.receiveShadow=true}
if(o.name.startsWith('flutua_'))floaters.push(o);if(o.name.startsWith('giro_'))spin.push(o);
if(o.name.startsWith('sway_'))sway.push(o)}});
const rc=new THREE.Raycaster(),dn=new THREE.Vector3(0,-1,0),org=new THREE.Vector3();
const groundAt=(x,z,fromY=300)=>{org.set(x,fromY,z);rc.set(org,dn);rc.far=600;const h=rc.intersectObjects(ground,false);return h.length?h[0].point.y:null};
let world=null;try{if(config.world&&config.world.enabled!==false)world=createWorld({scene,playerRef,config})}catch(e){console.error('worldSystem',e)}
if(world)for(const t of world.transitions){const a=new THREE.Object3D();a.name='ancora_transicao_'+t.id;a.position.set(t.x,world.heightAt(t.x,t.z)+1,t.z);a.userData={type:'transicao',bioma:t.id,rotulo:t.label,distanciaKm:t.km,centro:[t.cx,t.cz]};root.add(a);anchors[a.name]=a}
const weather=createWeather({scene,lights,config,playerRef,anchors,roofs:[...ground.filter(m=>m.name!=='terreno'),...sway.filter(m=>m.name==='sway_copa')],waterMesh:water,mats:[...vm],puddles,floodMesh:flood,floaters,zoneFn:world?world.zoneAt:null});
for(const o of sway){const c=config.weather.wind.sway[o.name.slice(5)];if(c)weather.registerSway(o,c)}
let audio=null;const EVS={vagalume_dourado:'sparkle',sino:'chime',gramofone:'melody',fogao:'sizzle',armadura:'clank',luva:'clank',cama:'snore',poltrona:'boing',sofa_vermelho:'boing',computador:'pip',lampada:'sparkle'};
const SND={coelho:'pip',passaro:'chirp',sapo:'croak',pato:'quack',geleia:'boing',coruja:'hoot',tartaruga:'plop',borboleta:'sparkle',veado:'pip',gato:'meow',morcego:'chirp',abelha:'plop',caracol:'plop',picapau:'knock',esquilo:'chit',raposa:'yip',garca:'croak'};
const life=createLife({scene,anchors,config,weather,playerRef,glass:[...glass],groundAt,onInteract:i=>{audio&&audio.play(SND[i.species]||'pip');onInteract&&onInteract(i)},onEventTrigger:(id,a)=>{audio&&audio.play(EVS[id]||'event');onEventTrigger&&onEventTrigger(id,a)},onRandomEvent:(id,e)=>{audio&&audio.play(id==='estrela_cadente'||id==='cometa_verde'?'star':'chime');onRandomEvent&&onRandomEvent(id,e)}});
audio=(config.audio&&config.audio.enabled===false)?null:createAudio({weather,life,playerRef,anchors,config,audioContext});
/* ---- colisão: deslizamento em paredes (raios em 3 alturas + empurrão anti-encaixe) ---- */
const wrc=new THREE.Raycaster(),wd=new THREE.Vector3(),wo=new THREE.Vector3(),NR=new THREE.Vector3(),NM=new THREE.Matrix3();
const hitWall=(ox,oy,oz,dx,dz,far)=>{wo.set(ox,oy,oz);wd.set(dx,0,dz);wrc.set(wo,wd);wrc.far=far;const h=wrc.intersectObjects(walls,false);return h.length?h[0]:null};
const moveXZ=(p,dx,dz,o)=>{o=o||{};const r=o.radius||.45,hs=o.heights||[.4,1,1.6];let rx=dx,rz=dz;
for(let it=0;it<2;it++){const l=Math.hypot(rx,rz);if(l<1e-6)break;const ux=rx/l,uz=rz/l;let best=null;for(const h of hs){const hit=hitWall(p.x,p.y+h,p.z,ux,uz,l+r);if(hit&&(!best||hit.distance<best.distance))best=hit}
if(!best){p.x+=rx;p.z+=rz;break}
const d=Math.max(0,best.distance-r);p.x+=ux*d;p.z+=uz*d;if(best.face){NM.getNormalMatrix(best.object.matrixWorld);NR.copy(best.face.normal).applyNormalMatrix(NM)}else NR.set(-ux,0,-uz);NR.y=0;if(NR.lengthSq()<1e-6)NR.set(-ux,0,-uz);NR.normalize();if(NR.x*ux+NR.z*uz>0)NR.negate();
const rem=l-d,dot=ux*rem*NR.x+uz*rem*NR.z;rx=ux*rem-NR.x*dot;rz=uz*rem-NR.z*dot}
for(let k=0;k<8;k++){const a=k*Math.PI/4,cx=Math.cos(a),cz=Math.sin(a),hit=hitWall(p.x,p.y+hs[1],p.z,cx,cz,r);if(hit&&hit.distance<r){p.x-=cx*(r-hit.distance);p.z-=cz*(r-hit.distance)}}
return p};
const BOXH=(config.world&&config.world.box)||350;
const groundAtAny=(x,z,y)=>(Math.abs(x)<BOXH&&Math.abs(z)<BOXH)?groundAt(x,z,y):(world?world.heightAt(x,z):null);
const terr=ground.filter(m=>m.name==='terreno'),terrainAt=(x,z)=>{org.set(x,300,z);rc.set(org,dn);rc.far=600;const h=rc.intersectObjects(terr,false);return h.length?h[0].point.y:null},waterDepthAt=(x,z)=>{const g=groundAt(x,z);return g===null?0:Math.max(0,weather.floodY-g)};
return{root,anchors,weather,life,audio,world,moveXZ,groundAtAny,terrainAt,waterDepthAt,puddles,ground,walls,groundAt,
update(dt){weather.update(dt);life.update(dt);for(const o of spin)o.rotation.y+=dt*((config.spin||{})[o.name.slice(5)]||2);if(audio)audio.update(dt);if(world)world.update(dt)},
dispose(){if(world)world.dispose();if(audio)audio.dispose();life.dispose();weather.dispose();scene.remove(root);root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose())})}}}
