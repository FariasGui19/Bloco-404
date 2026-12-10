import*as THREE from 'three';
const SOFT=()=>{const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d'),g=x.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,32,32);return new THREE.CanvasTexture(c)};
export function createLife({scene,anchors,config,weather,playerRef,glass=[],groundAt=()=>null,onInteract=()=>{},onEventTrigger=()=>{},onRandomEvent=()=>{}}){
const F=config.fauna,S=F.species,RE=config.randomEvents||{},root=new THREE.Group(),mats=[],ag=[],fl=[],foods=[],hi=[],sh=[],evs=[],P=playerRef.position,tmp=new THREE.Vector3(),PI=Math.PI,rn=Math.random,rr=a=>a[0]+rn()*(a[1]-a[0]),GRD=new Set(['coelho','sapo','geleia','tartaruga','veado','caracol','gato','esquilo','raposa']);
const wp=(n,d)=>anchors[n]?anchors[n].getWorldPosition(new THREE.Vector3()):new THREE.Vector3(...d),CP=wp('ancora_copa',[0,38,0]),CH=wp('ancora_chamine',[9.5,61.5,1]),lake=anchors.ancora_agua_1,lc=lake?lake.getWorldPosition(new THREE.Vector3()):null;
root.name='fauna';scene.add(root);
const mt=(c,o={})=>{const m=new THREE.MeshLambertMaterial({color:c,...o});mats.push(m);return m},bm=c=>{const m=new THREE.MeshBasicMaterial({color:c});mats.push(m);return m};
const M={coelho:[0xefe6d2,0xc9a37a,0x9a9aa6].map(c=>mt(c)),passaro:[0x4a8cff,0xff6b6b,0xffc43d].map(c=>mt(c)),bor:[0xff9ad5,0xffd84a,0x8ad0ff].map(c=>mt(c,{side:THREE.DoubleSide})),gel:[0x7cf06a,0xff7ad9,0x7ad0ff,0xffd36a].map(c=>mt(c,{transparent:true,opacity:.85})),ros:mt(0xffb0b8),amar:mt(0xffc020),verde:mt(0x5fc84a),cor:mt(0x8a6a4a),preto:mt(0x222222),peixe:mt(0xff8a2a),ouro:mt(0xffd23a),olho:bm(0xffe14a),pato:mt(0xf6f0d8),azulc:mt(0x2a9ad8),asa:mt(0xbfeaff,{transparent:true,opacity:.6,side:THREE.DoubleSide}),casco:mt(0x6a8a3a),pele:mt(0x9ac35a),cervo:mt(0xb07a48),claro:mt(0xf2e8d0),chifre:mt(0xd8c8a0),noite:mt(0x3a3550),abelha:mt(0xf2c230),gato:mt(0xe8a050),rubro:mt(0xd0302a),branco:mt(0xf4f0e8),raposa:mt(0xd8702a),esq:mt(0xa86a3a),cinza:mt(0x9aa0a8)};
const sph=new THREE.SphereGeometry(1,8,6),box=new THREE.BoxGeometry(1,1,1),part=(par,g,m,p,s)=>{const o=new THREE.Mesh(g,m);o.position.set(...p);if(s)o.scale.set(...s);par.add(o);return o};
const wings=(g,c,k0,w,l)=>g.userData.wings=[1,-1].map(k=>{const q=new THREE.Group();q.position.set(.18*k0*k,.05,0);part(q,box,c,[w*k/2,0,0],[w,.03,l]);g.add(q);return q});
const legs=(g,mat,pts,r,h)=>{g.userData.legs=pts.map(([x,y,z])=>{const q=new THREE.Group();q.position.set(x,y,z);part(q,box,mat,[0,-h/2,0],[r,h,r]);g.add(q);return q})};
const build={
coelho(v){const g=new THREE.Group(),c=M.coelho[v%3];part(g,sph,c,[0,.35,0],[.35,.3,.5]);g.userData.head=part(g,sph,c,[0,.55,.45],[.2,.2,.2]);part(g,box,M.ros,[.08,.85,.42],[.06,.3,.08]);part(g,box,M.ros,[-.08,.85,.42],[.06,.3,.08]);part(g,sph,M.coelho[0],[0,.4,-.5],[.1,.1,.1]);legs(g,c,[[.12,.2,.28],[-.12,.2,.28],[.12,.2,-.28],[-.12,.2,-.28]],.07,.2);return g},
passaro(v){const g=new THREE.Group(),c=M.passaro[v%3];part(g,sph,c,[0,0,0],[.2,.18,.32]);part(g,sph,c,[0,.1,.3],[.13,.13,.13]);part(g,box,M.amar,[0,.08,.44],[.05,.05,.12]);part(g,box,c,[0,0,-.42],[.14,.03,.22]);wings(g,c,1,.6,.3);return g},
sapo(){const g=new THREE.Group();g.userData.body=part(g,sph,M.verde,[0,.18,0],[.22,.15,.28]);part(g,sph,M.verde,[.1,.34,.12],[.06,.06,.06]);part(g,sph,M.verde,[-.1,.34,.12],[.06,.06,.06]);legs(g,M.verde,[[.14,.12,-.15],[-.14,.12,-.15]],.06,.16);return g},
borboleta(v){const g=new THREE.Group();part(g,box,M.preto,[0,0,0],[.03,.03,.2]);wings(g,M.bor[v%3],.2,.24,.2);g.scale.setScalar(1.3);return g},
coruja(){const g=new THREE.Group();part(g,sph,M.cor,[0,.3,0],[.28,.38,.26]);part(g,sph,M.cor,[0,.72,.02],[.24,.22,.22]);g.userData.eyes=[.1,-.1].map(x=>part(g,sph,M.olho,[x,.76,.2],[.07,.07,.04]));part(g,box,M.cor,[.12,.95,.02],[.05,.12,.05]);part(g,box,M.cor,[-.12,.95,.02],[.05,.12,.05]);return g},
geleia(v){const g=new THREE.Group();g.userData.body=part(g,sph,M.gel[v%4],[0,.4,0],[.5,.42,.5]);part(g,sph,M.preto,[.15,.5,.42],[.06,.06,.06]);part(g,sph,M.preto,[-.15,.5,.42],[.06,.06,.06]);return g},
peixe(){const g=new THREE.Group();g.userData.body=part(g,sph,M.peixe,[0,0,0],[.12,.1,.3]);g.visible=false;return g},
pato(){const g=new THREE.Group();part(g,sph,M.pato,[0,.18,0],[.22,.16,.32]);g.userData.head=part(g,sph,M.pato,[0,.42,.28],[.12,.14,.12]);part(g,box,M.amar,[0,.4,.45],[.07,.03,.12]);part(g,box,M.pato,[0,.28,-.32],[.12,.1,.1]);return g},
libelula(){const g=new THREE.Group();part(g,box,M.azulc,[0,0,0],[.03,.03,.4]);wings(g,M.asa,.3,.45,.1);return g},
tartaruga(){const g=new THREE.Group();g.userData.body=part(g,sph,M.casco,[0,.2,0],[.38,.2,.46]);g.userData.head=part(g,sph,M.pele,[0,.17,.5],[.12,.1,.14]);for(const x of[-.25,.25])for(const z of[-.25,.25])part(g,sph,M.pele,[x,.06,z],[.08,.06,.08]);return g},
veado(){const g=new THREE.Group();part(g,sph,M.cervo,[0,.95,0],[.5,.4,.85]);part(g,box,M.cervo,[0,1.35,.8],[.22,.55,.26]).rotation.x=.5;g.userData.head=part(g,sph,M.cervo,[0,1.7,1.05],[.2,.18,.3]);part(g,sph,M.claro,[0,.8,-.85],[.14,.14,.14]);
for(const s of[-1,1]){part(g,box,M.chifre,[s*.12,2.0,1.0],[.04,.5,.04]).rotation.z=-s*.4;part(g,box,M.chifre,[s*.26,2.15,1.0],[.04,.3,.04]).rotation.z=-s*.9}
legs(g,M.cervo,[[.2,.8,.5],[-.2,.8,.5],[.2,.8,-.5],[-.2,.8,-.5]],.09,.8);return g},
morcego(){const g=new THREE.Group();part(g,sph,M.noite,[0,0,0],[.1,.1,.18]);part(g,sph,M.noite,[0,.06,.18],[.08,.08,.08]);part(g,box,M.noite,[.04,.16,.2],[.02,.06,.02]);part(g,box,M.noite,[-.04,.16,.2],[.02,.06,.02]);wings(g,M.noite,.5,.5,.18);return g},
abelha(){const g=new THREE.Group();part(g,sph,M.abelha,[0,0,0],[.06,.06,.1]);part(g,sph,M.preto,[0,0,-.08],[.055,.055,.05]);wings(g,M.asa,.4,.12,.06);g.scale.setScalar(1.4);return g},
caracol(){const g=new THREE.Group();part(g,sph,M.pele,[0,.05,0],[.06,.05,.2]);g.userData.body=part(g,sph,M.casco,[0,.18,-.04],[.14,.14,.14]);g.userData.head=part(g,box,M.pele,[0,.12,.22],[.04,.12,.04]);return g},
gato(){const g=new THREE.Group();g.userData.body=part(g,sph,M.gato,[0,.3,0],[.2,.2,.4]);g.userData.head=part(g,sph,M.gato,[0,.5,.38],[.16,.15,.15]);for(const s of[-1,1])part(g,box,M.gato,[s*.1,.65,.36],[.05,.1,.04]);part(g,box,M.gato,[0,.4,-.45],[.05,.05,.4]).rotation.x=.9;legs(g,M.gato,[[.1,.2,.22],[-.1,.2,.22],[.1,.2,-.22],[-.1,.2,-.22]],.06,.2);return g},
picapau(){const g=new THREE.Group();part(g,sph,M.noite,[0,0,0],[.11,.26,.11]);part(g,sph,M.branco,[0,-.02,.07],[.08,.2,.05]);g.userData.head=part(g,sph,M.noite,[0,.3,.04],[.1,.1,.1]);part(g,sph,M.rubro,[0,.36,0],[.09,.05,.09]);g.userData.beak=part(g,box,M.cinza,[0,.3,.2],[.04,.04,.16]);part(g,box,M.noite,[0,-.3,-.05],[.05,.2,.03]).rotation.x=.3;return g},
esquilo(){const g=new THREE.Group();part(g,sph,M.esq,[0,.25,0],[.16,.18,.28]);g.userData.head=part(g,sph,M.esq,[0,.38,.26],[.11,.11,.12]);part(g,sph,M.esq,[0,.55,-.3],[.14,.3,.14]);part(g,box,M.esq,[.06,.5,.26],[.03,.06,.02]);part(g,box,M.esq,[-.06,.5,.26],[.03,.06,.02]);legs(g,M.esq,[[.07,.12,.15],[-.07,.12,.15],[.07,.12,-.15],[-.07,.12,-.15]],.05,.12);return g},
raposa(){const g=new THREE.Group();part(g,sph,M.raposa,[0,.4,0],[.2,.2,.5]);g.userData.head=part(g,sph,M.raposa,[0,.55,.5],[.14,.13,.2]);for(const s of[-1,1])part(g,box,M.raposa,[s*.08,.72,.45],[.05,.12,.03]);part(g,sph,M.raposa,[0,.4,-.7],[.14,.14,.4]);part(g,sph,M.branco,[0,.4,-1],[.1,.1,.14]);legs(g,M.cinza,[[.1,.32,.3],[-.1,.32,.3],[.1,.32,-.3],[-.1,.32,-.3]],.06,.32);return g},
garca(){const g=new THREE.Group();part(g,sph,M.branco,[0,.9,0],[.18,.2,.4]);g.userData.neck=part(g,box,M.branco,[0,1.25,.35],[.07,.6,.07]);g.userData.neck.rotation.x=.5;g.userData.head=part(g,sph,M.branco,[0,1.5,.55],[.08,.08,.1]);part(g,box,M.amar,[0,1.5,.8],[.04,.04,.3]);part(g,box,M.cinza,[.08,.4,0],[.03,.8,.03]);part(g,box,M.cinza,[-.08,.6,.05],[.03,.5,.03]);return g}};
const fm=new THREE.PointsMaterial({color:0xd8ff5a,size:.5,map:SOFT(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}),fgs=[];let n0=0;
for(const k in anchors){const a=anchors[k],p=a.getWorldPosition(new THREE.Vector3());
if(k.startsWith('ancora_abrigo'))sh.push({p,gr:a.userData.ground!==false});
else if(k.startsWith('ancora_evento_'))evs.push(a);
else if(k.startsWith('ancora_fauna_comida'))foods.push(p);
else if(k.startsWith('ancora_refugio_alto'))hi.push(p);
else{const q=k.match(/^ancora_fauna_([a-z]+)_\d+$/);if(!q||(F.density<1&&rn()>F.density))continue;const sp=q[1];
if(sp==='vagalume'){const g=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(36),3)),pt=new THREE.Points(g,fm);pt.frustumCulled=false;root.add(pt);fgs.push(g);fl.push({pt,g,home:p.clone(),ph:rn()*6})}
else if(build[sp]){const o=build[sp](n0++);o.position.copy(p);root.add(o);ag.push({px:p.x,pz:p.z,sp,o,home:p.clone(),gy:p.y,gt:0,t:rn()*8,tgt:p.clone(),a:rn()*6,hop:null,ph:rn()*6,perch:false,fly:false,st:0,b:0,wob:0})}}}
for(const g of glass)g.emissive.set(0xffd27a);
const lts=Object.values(anchors).filter(a=>a.name.startsWith('ancora_luz_')).map(a=>({u:a.userData,p:a.getWorldPosition(new THREE.Vector3())})),LPN=Math.min(8,lts.length),lpool=[...Array(LPN)].map(()=>{const q=new THREE.PointLight(0xffc477,0,30,2);root.add(q);return{l:q,e:null}});
const pa=new Float32Array(90);for(let i=0;i<30;i++)pa.set([CP.x+(rn()-.5)*50,CP.y-30+rn()*50,CP.z+(rn()-.5)*50],i*3);
const pet=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(pa,3)),new THREE.PointsMaterial({color:0xffb6d5,size:.5,map:SOFT(),transparent:true,depthWrite:false}));pet.frustumCulled=false;pet.visible=false;root.add(pet);
const gold=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(3),3)),new THREE.PointsMaterial({color:0xffd34a,size:1.6,map:SOFT(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));gold.frustumCulled=false;gold.visible=false;root.add(gold);const gp=new THREE.Vector3();
const puffs=[...Array(8)].map(()=>{const o=new THREE.Mesh(sph,mt(0xffffff,{transparent:true,opacity:.5,depthWrite:false}));root.add(o);return o});
const star=new THREE.Mesh(new THREE.BoxGeometry(.5,.5,30),new THREE.MeshBasicMaterial({color:0xffffff,fog:false})),sdir=new THREE.Vector3(1,-.35,.5).multiplyScalar(140);star.visible=false;scene.add(star);
function mv(a,g,sp,dt,fly){const o=a.o,dx=g.x-o.position.x,dz=g.z-o.position.z,dy=fly?g.y-o.position.y:0,d=Math.hypot(dx,dy,dz);if(d>.05){const s=Math.min(d,sp*dt)/d;o.position.x+=dx*s;o.position.z+=dz*s;if(fly)o.position.y+=dy*s;o.rotation.y=Math.atan2(dx,dz)}return d}
const near=a=>{let b=null,d=1e9;for(const s of sh){if(a.sp!=='passaro'&&a.sp!=='coruja'&&a.sp!=='morcego'&&!s.gr)continue;const e=a.o.position.distanceTo(s.p);if(e<d){d=e;b=s.p}}return b};
let lightT=0,dawnF=false,flock=null,rf=[],ev=null,evT=rr(RE.intervalo||[50,120]),lastTh=weather.thunder||0,clk=0;
function pickEvent(any){const night=weather.isNight,c=[];for(const[id,e]of Object.entries(RE.lista||{})){if(!any){if(e.quando==='dia'&&(night||weather.rain>.3))continue;if(e.quando==='noite'&&(!night||weather.rain>.5))continue}for(let i=0;i<(e.peso||1);i++)c.push(id)}return c[(rn()*c.length)|0]}
function start(id){const e=RE.lista[id];if(!e)return;ev={id,t:0,dur:e.dur||15,label:e.label};
if(id==='estrela_cadente'||id==='cometa_verde'){star.material.color.set(id==='cometa_verde'?0x7dff9a:0xffffff);star.position.set(P.x-250,230,P.z-220);star.lookAt(star.position.clone().add(sdir));star.visible=true}
if(id==='peixe_dourado')for(const a of ag)if(a.sp==='peixe')a.t=rn()*2;
if(id==='tempestade_subita')weather.setState('tempestade');if(id==='neblina_misteriosa')weather.setState('neblina');if(id==='chuva_torrencial'){weather.setState('tempestade');weather.boost=2}
if(id==='migracao_aves'){flock=new THREE.Group();for(let i=0;i<9;i++){const b=build.passaro(i),k=(i+1)>>1,sg=i%2?1:-1;b.position.set(i?sg*k*4:0,0,-k*5);flock.add(b)}flock.rotation.y=PI/2;flock.position.set(P.x-350,P.y+90,P.z-60);root.add(flock)}
if(id==='chuva_de_sapos')for(let i=0;i<10;i++){const o=build.sapo();o.position.set(P.x+(rn()-.5)*36,P.y+30+rn()*25,P.z+(rn()-.5)*36);o.scale.setScalar(1.6);root.add(o);rf.push({o,vy:0,age:0,land:false,fl:0})}
onRandomEvent(id,ev)}
const L={agents:ag,near:null,prompt:'',event:null,
update(dt){clk+=dt;const storm=weather.rain>.5,night=weather.isNight,wl=weather.waterLevel;
if(weather.thunder!==lastTh){lastTh=weather.thunder;for(const a of ag)a.st=.9}
evT-=dt;if(!ev&&evT<=0){const id=pickEvent();if(id)start(id);evT=rr(RE.intervalo||[50,120])}
if(!ev&&weather.hour>5.6&&weather.hour<6.4&&!dawnF){dawnF=true;start('amanhecer_cantado')}if(weather.hour>9)dawnF=false;
if(ev){ev.t+=dt;if(ev.t>ev.dur){ev=null;weather.boost=0}}
const e=ev&&ev.id;L.event=ev?{id:ev.id,label:ev.label,left:Math.max(0,ev.dur-ev.t)}:null;
if(e==='chuva_meteoros'&&!star.visible&&rn()<dt*1.5){star.material.color.set(0xffffff);star.position.set(P.x-250+rn()*80,230,P.z-220+rn()*120);star.lookAt(star.position.clone().add(sdir));star.visible=true}
if(star.visible){star.position.addScaledVector(sdir,dt);if(star.position.x>P.x+320||(e!=='estrela_cadente'&&e!=='cometa_verde'&&e!=='chuva_meteoros'))star.visible=false}
weather.dimTarget=e==='eclipse'?1:0;weather.windBoost=e==='ventania_repentina'?2.2:0;weather.auroraBoost=e==='aurora_boreal'?1:0;
if(flock){flock.position.x+=dt*700/(ev?ev.dur:20);flock.children.forEach(b=>b.userData.wings.forEach((w2,i)=>w2.rotation.z=(i?-1:1)*Math.sin(clk*9+b.position.x)*.7));if(!ev||e!=='migracao_aves'){root.remove(flock);flock=null}}
for(let i=rf.length-1;i>=0;i--){const f=rf[i],o=f.o;f.age+=dt;if(!f.land){f.vy-=15*dt;o.position.y+=f.vy*dt;const g=groundAt(o.position.x,o.position.z,o.position.y+2),fl=Math.max(g===null?-99:g,weather.flood>.02?weather.floodY:-99);if(o.position.y<=fl){f.land=true;o.position.y=fl;f.fl=fl}}else{o.position.y=f.fl+Math.abs(Math.sin(clk*5+i))*.25*(f.age<16?1:0);o.rotation.y+=dt*(i%2?1:-1)}if(f.age>20){root.remove(o);rf.splice(i,1)}}
for(const a of ag){const o=a.o,pos=o.position,cfg=S[a.sp]||{},sp=cfg.speed||3,dP=Math.hypot(pos.x-P.x,pos.z-P.z)||1;a.t-=dt;a.ph+=dt;a.st=Math.max(0,a.st-dt);a.b=0;
const fy=weather.floodY,sub=weather.flood>.02&&fy>a.gy+.1;
if(sub&&GRD.has(a.sp)&&a.sp!=='sapo'&&a.sp!=='tartaruga'){let r=null,bd=1e9;for(const q of hi){const d=Math.hypot(q.x-pos.x,q.z-pos.z);if(d<bd){bd=d;r=q}}if(r)mv(a,r,sp*1.8,dt);pos.y=fy-.12+Math.sin(a.ph*5)*.05;a.gt-=dt;if(a.gt<=0){const g=groundAt(pos.x,pos.z,pos.y+3);if(g!==null)a.gy=g;a.gt=.4}continue}
switch(a.sp){
case'passaro':{let d=0;const calm=weather.wind>1.5&&!storm;
if(a.st>0){tmp.set(a.home.x,a.home.y+10,a.home.z);d=mv(a,tmp,sp*2,dt,true)}
else if(e==='revoada'){a.a+=dt*1.4;tmp.set(CP.x+Math.cos(a.a)*9,CP.y+6+Math.sin(a.ph*2)*2,CP.z+Math.sin(a.a)*9);d=mv(a,tmp,sp*1.8,dt,true)}
else if(storm){const s=near(a);if(s)d=mv(a,s,sp,dt,true)}
else if(night||calm)d=mv(a,a.home,sp,dt,true);
else{if(a.t<=0){a.perch=!a.perch;a.t=a.perch?6+rn()*5:15+rn()*10}
if(a.perch)d=mv(a,a.home,sp,dt,true);else{a.a+=dt*.5;tmp.set(a.home.x+Math.cos(a.a)*12,a.home.y+6+Math.sin(a.ph*.7)*2,a.home.z+Math.sin(a.a)*12);d=mv(a,tmp,sp,dt,true)}}
o.userData.wings.forEach((w,i)=>w.rotation.z=(i?-1:1)*(d>.5?Math.sin(a.ph*18)*.8:.1));break}
case'coelho':{let m=false;
if(a.st>0||dP<(cfg.flee||7)){tmp.set(pos.x+(pos.x-P.x)/dP*8,0,pos.z+(pos.z-P.z)/dP*8);if(Math.hypot(tmp.x-a.home.x,tmp.z-a.home.z)>28)tmp.copy(a.home);m=mv(a,tmp,cfg.fleeSpeed||7,dt)>.3}
else if(weather.heat>.6&&lc){tmp.set(lc.x-5.4,0,lc.z+((a.ph|0)%5-2)*1.5);m=mv(a,tmp,sp,dt)>.3}
else if(weather.rain>.3){const s=near(a);if(s)m=mv(a,s,sp*2.5,dt)>.3}
else if(night)m=mv(a,a.home,sp,dt)>.3;
else{if(a.t<=0){if(rn()<.5&&foods.length)a.tgt.copy(foods[(rn()*foods.length)|0]);else a.tgt.set(a.home.x+(rn()-.5)*16,0,a.home.z+(rn()-.5)*16);a.t=3+rn()*5}m=mv(a,a.tgt,sp*.7,dt)>.3}
o.scale.y=night&&!m&&!storm?.7:1;a.b=m?Math.abs(Math.sin(a.ph*12))*.3:0;if(o.userData.head)o.userData.head.position.y=.55-(m||night?0:.12*Math.max(0,Math.sin(a.ph*1.4)));break}
case'sapo':{if(a.hop){const h=a.hop;h.t+=dt/.6;const k=Math.min(1,h.t);pos.x=h.f.x+(h.to.x-h.f.x)*k;pos.z=h.f.z+(h.to.z-h.f.z)*k;a.b=Math.sin(k*PI)*.6;if(k>=1)a.hop=null}
else if(a.t<=0&&!night){a.t=(weather.rain>.3||e==='banda_dos_sapos'||e==='coro_noturno')?.8+rn()*1.5:2+rn()*4;const to=new THREE.Vector3(a.home.x+(rn()-.5)*6,0,a.home.z+(rn()-.5)*6),s=weather.rain>.5&&near(a);
if(s){const dx=s.x-pos.x,dz=s.z-pos.z,d=Math.hypot(dx,dz)||1,m=Math.min(3,d);to.set(pos.x+dx/d*m,0,pos.z+dz/d*m)}
o.rotation.y=Math.atan2(to.x-pos.x,to.z-pos.z);a.hop={t:0,f:pos.clone(),to}}
o.userData.body.scale.y=.15+((weather.rain>.2||night)&&!a.hop?.04*Math.sin(a.ph*10):0);break}
case'borboleta':{const hide=night||weather.rain>.1||weather.wind>1.4;o.visible=!hide;if(hide)break;
if(a.t<=0){a.tgt.set(a.home.x+(rn()-.5)*12,a.home.y+1+rn()*2.5,a.home.z+(rn()-.5)*12);a.t=1+rn()*2}
mv(a,a.tgt,sp,dt,true);o.userData.wings.forEach((w,i)=>w.rotation.z=(i?-1:1)*Math.sin(a.ph*25)*.9);break}
case'coruja':{let d=0;const awake=night&&!storm;o.userData.eyes.forEach(x=>x.scale.y=awake?.07:.01);
if(storm){const s=near(a);if(s)d=mv(a,s,sp,dt,true)}
else if(awake&&a.fly){a.a+=dt*.6;tmp.set(a.home.x+Math.cos(a.a)*10,a.home.y+4+Math.sin(a.ph)*1.5,a.home.z+Math.sin(a.a)*10);d=mv(a,tmp,sp,dt,true);if(a.t<=0){a.fly=false;a.t=15+rn()*20}}
else{d=mv(a,a.home,sp,dt,true);if(a.t<=0){if(awake){a.fly=true;a.t=8+rn()*8}else a.t=5}}
if(d<.3)o.rotation.y+=Math.sin(a.ph*.5)*dt*.6;break}
case'geleia':{const party=e==='festa_geleia',curious=dP<14&&dP>3.5&&!night&&!storm;let m=false;
if(weather.rain>.3){const s=near(a);if(s)m=mv(a,s,sp*2,dt)>.3}
else if(night&&!party)m=mv(a,a.home,sp,dt)>.3;
else if(party){a.a+=dt*.8;tmp.set(P.x+Math.cos(a.a)*3.5,0,P.z+Math.sin(a.a)*3.5);m=mv(a,tmp,sp*2.5,dt)>.3}
else if(curious)m=mv(a,P,sp,dt)>.3;
else{if(a.t<=0){a.tgt.set(a.home.x+(rn()-.5)*20,0,a.home.z+(rn()-.5)*20);a.t=3+rn()*5}m=mv(a,a.tgt,sp*.6,dt)>.3}
const sq=Math.sin(a.ph*(m?7:2))*(m?1:.4),w=a.wob>0?(a.wob=Math.max(0,a.wob-dt),Math.sin(a.ph*20)):0;
o.userData.body.scale.set(.5-.05*sq-.04*w,.42+.06*sq+.08*w,.5-.05*sq-.04*w);
a.b=m?Math.abs(sq)*(party?.6:.3):0;o.scale.y=night&&!m&&!party?.75:1;break}
case'pato':{if(!lc)break;const wlv=Math.max(wl,weather.flood>.02?weather.floodY:-99),fl2=weather.flood>.02&&weather.floodY>wl+.3;
if(a.t<=0){const b=rn()*6.28;a.tgt.set(fl2?pos.x+(rn()-.5)*30:lc.x+Math.cos(b)*rn()*3.2,0,fl2?pos.z+(rn()-.5)*30:lc.z+Math.sin(b)*rn()*7);a.t=night?12:4+rn()*6}
mv(a,a.tgt,night&&!fl2?0:sp*.4,dt);pos.y=wlv+.02+Math.sin(a.ph*2)*.02;o.userData.head.rotation.x=night?.9:Math.sin(a.ph*.8)*.1;break}
case'libelula':{const hide=night||weather.rain>.15||weather.wind>1.8;o.visible=!hide;if(hide||!lc)break;
if(a.t<=0){a.tgt.set(lc.x+(rn()-.5)*8,wl+1+rn()*1.8,lc.z+(rn()-.5)*14);a.t=.5+rn()*1.2}mv(a,a.tgt,sp*2.5,dt,true);o.userData.wings.forEach((w2,i)=>w2.rotation.z=(i?-1:1)*Math.sin(a.ph*60)*.5);break}
case'tartaruga':{const scared=dP<3.5,sleepy=night||storm;if(!scared&&!sleepy){if(a.t<=0){a.tgt.set(a.home.x+(rn()-.5)*10,0,a.home.z+(rn()-.5)*10);a.t=6+rn()*8}mv(a,a.tgt,sp*.18,dt)}o.userData.head.visible=!(scared||sleepy);break}
case'veado':{let m=false;const fr=dP<(cfg.flee||14);
if(e==='travessia_de_veados'&&dP>6&&a.st<=0){tmp.set(-a.home.x*.9,0,-a.home.z*.9);m=mv(a,tmp,sp*1.2,dt)>.3}
else if(a.st>0||fr){tmp.set(pos.x+(pos.x-P.x)/dP*10,0,pos.z+(pos.z-P.z)/dP*10);if(Math.hypot(tmp.x-a.home.x,tmp.z-a.home.z)>45)tmp.copy(a.home);m=mv(a,tmp,cfg.fleeSpeed||9,dt)>.3}
else if(weather.rain>.5||weather.heat>.7){const s=near(a);if(s)m=mv(a,s,sp,dt)>.3}
else if(night)m=mv(a,a.home,sp,dt)>.3;
else{if(a.t<=0){a.tgt.set(a.home.x+(rn()-.5)*30,0,a.home.z+(rn()-.5)*30);a.t=6+rn()*10}m=mv(a,a.tgt,sp*.5,dt)>.3}
o.scale.y=night&&!m&&!storm?.8:1;if(o.userData.head)o.userData.head.position.y=1.7-(m||night?0:.55*Math.max(0,Math.sin(a.ph*.5)));a.b=0;break}
case'morcego':{const act=(night||e==='eclipse')&&!storm;o.visible=act;if(!act)break;if(a.t<=0){a.tgt.set(CP.x+(rn()-.5)*40,CP.y-6+rn()*14,CP.z+(rn()-.5)*40);a.t=.4+rn()*.8}mv(a,a.tgt,sp*1.3,dt,true);o.userData.wings.forEach((w2,i)=>w2.rotation.z=(i?-1:1)*Math.sin(a.ph*22)*.9);break}
case'abelha':{const hide=night||weather.rain>.1||weather.wind>1.8;o.visible=!hide;if(hide)break;if(a.t<=0){a.tgt.set(a.home.x+(rn()-.5)*5,a.home.y+rn()*1.5,a.home.z+(rn()-.5)*5);a.t=.3+rn()*.6}mv(a,a.tgt,sp*2,dt,true);o.userData.wings.forEach((w2,i)=>w2.rotation.z=(i?-1:1)*Math.sin(a.ph*70)*.5);break}
case'caracol':{const out=(weather.rain>.1||weather.envWet>.3)&&!night&&weather.heat<.5&&weather.flood<.02;o.visible=out;if(!out)break;if(a.t<=0){a.tgt.set(a.home.x+(rn()-.5)*5,0,a.home.z+(rn()-.5)*5);a.t=8+rn()*8}mv(a,a.tgt,sp*.05,dt);o.userData.head.rotation.x=Math.sin(a.ph*2)*.2;break}
case'gato':{let m=false;
if(a.st>0){tmp.set(a.home.x,0,a.home.z);m=mv(a,tmp,sp*3,dt)>.3}
else if(storm||weather.rain>.3){const s=near(a);if(s)m=mv(a,s,sp*1.6,dt)>.3}
else if(night){if(a.t<=0){a.tgt.set(a.home.x+(rn()-.5)*30,0,a.home.z+(rn()-.5)*30);a.t=5+rn()*8}m=mv(a,a.tgt,sp*.8,dt)>.3}
else if(dP<7&&dP>1.8)m=mv(a,P,sp*.7,dt)>.3;else if(dP>=7)m=mv(a,a.home,sp*.4,dt)>.3;
const sl=!m&&!night&&dP>5;o.userData.body.scale.set(.2,sl?.14:.2,sl?.34:.4);o.userData.head.position.y=sl?.36:.5;a.b=0;break}
case'picapau':{o.visible=!night;if(night)break;o.rotation.y=Math.atan2(CP.x-pos.x,CP.z-pos.z);if(a.t<=0){a.peck=!a.peck&&weather.rain<.3;a.t=a.peck?1.5+rn()*2:2+rn()*4}o.userData.head.rotation.x=a.peck?Math.sin(a.ph*30)*.5:Math.sin(a.ph*.8)*.1;break}
case'esquilo':{const hide=night||storm;o.visible=!hide;if(hide){mv(a,a.home,sp*2,dt);break}let m=false;
if(a.st>0||dP<(cfg.flee||7)){tmp.set(pos.x+(pos.x-P.x)/dP*8,0,pos.z+(pos.z-P.z)/dP*8);if(Math.hypot(tmp.x-a.home.x,tmp.z-a.home.z)>20)tmp.copy(a.home);m=mv(a,tmp,sp*3,dt)>.3}
else{if(a.t<=0){a.tgt.set(a.home.x+(rn()-.5)*14,0,a.home.z+(rn()-.5)*14);a.t=2+rn()*5}m=mv(a,a.tgt,sp,dt)>.3}
a.b=m?Math.abs(Math.sin(a.ph*16))*.2:0;o.userData.head.position.y=.38+(m?0:.04*Math.sin(a.ph*14));break}
case'raposa':{const act=night||weather.dim>.5;o.visible=act;if(!act){mv(a,a.home,sp,dt);break}let m=false;const cur2=e==='raposa_curiosa';
if(a.st>0||(!cur2&&dP<10)){tmp.set(pos.x+(pos.x-P.x)/dP*10,0,pos.z+(pos.z-P.z)/dP*10);m=mv(a,tmp,sp*3,dt)>.3}
else if(cur2){if(dP>4){tmp.set(P.x,0,P.z);m=mv(a,tmp,sp*1.4,dt)>.3}}
else{if(a.t<=0){a.tgt.set(a.home.x+(rn()-.5)*50,0,a.home.z+(rn()-.5)*50);a.t=5+rn()*8}m=mv(a,a.tgt,sp*.8,dt)>.3}
a.b=0;break}
case'garca':{const scare=dP<6||a.st>0;if(scare&&!a.fly){a.fly=true;a.t=14}
if(a.fly){a.a+=dt*.5;tmp.set(a.home.x+Math.cos(a.a)*14,a.home.y+9,a.home.z+Math.sin(a.a)*14);mv(a,tmp,sp*1.5,dt,true);o.userData.neck.rotation.x=1.2;if(a.t<=0&&dP>14)a.fly=false;break}
mv(a,a.home,sp*.2,dt);pos.y=a.home.y;a.strike=Math.max(0,(a.strike||0)-dt);const k=a.strike>0?Math.sin(a.strike*3.5):0;o.userData.neck.rotation.x=(night?1.3:.5+k+Math.sin(a.ph*.7)*.05);o.userData.head.position.z=.55+k*.35;o.userData.head.position.y=1.5-k*.5;break}
case'peixe':{if(!lc)break;const gold=e==='peixe_dourado';
if(a.hop){const h=a.hop;h.t+=dt/.9;const k=Math.min(1,h.t);pos.x=h.f.x+(h.to.x-h.f.x)*k;pos.z=h.f.z+(h.to.z-h.f.z)*k;pos.y=wl+Math.sin(k*PI)*(gold?1.8:1.1);o.rotation.x=Math.cos(k*PI)*.9;if(k>=1){a.hop=null;o.visible=false;a.t=(gold||e==='cardume_pulando')?.6+rn()*1.2:(weather.rain>.2?3:8)+rn()*8}}
else if(a.t<=0){const gh=ag.find(q=>q.sp==='garca');if(gh&&rn()<.6)gh.strike=.9;const b=rn()*6.28,r=rn()*(lake.userData.radius||14)*.6;a.hop={t:0,f:new THREE.Vector3(lc.x+Math.cos(b)*r,wl,lc.z+Math.sin(b)*r),to:new THREE.Vector3(lc.x+Math.cos(b+.5)*(r+2),wl,lc.z+Math.sin(b+.5)*(r+2))};pos.copy(a.hop.f);o.visible=true;o.userData.body.material=gold?M.ouro:M.peixe;o.rotation.y=b+PI*.6}
break}}
{const dd=Math.hypot(pos.x-a.px,pos.z-a.pz)/(dt||1);a.px=pos.x;a.pz=pos.z;const lg=o.userData.legs;if(lg)lg.forEach((q,i)=>{q.rotation.x=Math.sin(a.ph*(5+dd*1.6)+(i%2)*PI+(i>1?.6:0))*Math.min(.9,dd*.22)})}
if(GRD.has(a.sp)){a.gt-=dt;if(a.gt<=0){const g=groundAt(pos.x,pos.z,pos.y+3);if(g!==null)a.gy=g;a.gt=.3}pos.y=(sub&&(a.sp==='sapo'||a.sp==='tartaruga')?fy-.1+Math.sin(a.ph*3)*.04:a.gy)+a.b}}
const boost=e==='enxame_vagalumes'||e==='coro_noturno',on=(night||boost)&&!storm,RR=boost?6:3;fm.size=boost?.9:.5;fm.opacity=.7+.3*Math.sin(clk*3);
for(const f of fl){f.pt.visible=on;if(!on)continue;f.ph+=dt;const p=f.g.attributes.position;for(let i=0;i<12;i++)p.setXYZ(i,f.home.x+Math.cos(f.ph*.5+i*1.3)*RR,f.home.y+1.2+Math.sin(f.ph*1.7+i)*1,f.home.z+Math.sin(f.ph*.6+i*2.1)*RR);p.needsUpdate=true}
const lit=night||weather.state==='tempestade'||weather.rain>.4;
for(const g of glass)g.emissiveIntensity+=((lit?1.3:0)-g.emissiveIntensity)*Math.min(1,dt*1.5);for(const g of glass)g.emissiveIntensity=Math.max(g.emissiveIntensity,weather.flash*2.2);
lightT-=dt;if(lightT<=0){lightT=.3;const sd=[...lts].sort((a,b)=>a.p.distanceToSquared(P)-b.p.distanceToSquared(P)).slice(0,LPN);lpool.forEach((s,i)=>{const e2=sd[i];if(e2&&s.e!==e2){s.e=e2;s.l.position.copy(e2.p);s.l.color.set(e2.u.color||0xffc477);s.l.distance=e2.u.distance||30}})}
for(const s of lpool){if(!s.e)continue;const u=s.e.u,f=u.flicker?(.8+.2*Math.sin(clk*17)*Math.sin(clk*7.3)):1;s.l.intensity+=(((u.sempre||lit)?(u.intensity||60):0)*f-s.l.intensity)*Math.min(1,dt*3)}
pet.visible=e==='chuva_de_petalas';if(pet.visible){for(let i=0;i<30;i++){let y=pa[i*3+1]-(1.1+i%3*.3)*dt;pa[i*3]+=(weather.wind+Math.sin(clk+i))*dt*1.2;if(y<CP.y-35){y=CP.y+15;pa[i*3]=CP.x+(rn()-.5)*50}pa[i*3+1]=y}pet.geometry.attributes.position.needsUpdate=true}
gold.visible=e==='vagalume_dourado';if(gold.visible){gp.set(CP.x+Math.cos(clk*.25)*26,CP.y-33.5+Math.sin(clk)*1,CP.z+Math.sin(clk*.25)*26);gold.geometry.attributes.position.setXYZ(0,gp.x,gp.y,gp.z);gold.geometry.attributes.position.needsUpdate=true;gold.material.size=1.6+.5*Math.sin(clk*5)}
puffs.forEach((o,i)=>{const t=(clk/5+i/8)%1;o.position.set(CH.x+weather.wind*5*t,CH.y+7*t,CH.z+Math.sin(clk+i)*.5*t);o.scale.setScalar((.6+t*1.8)*(lit?1.5:1));o.material.opacity=(1-t)*.5});
let nr=null,best=3.5;for(const a of ag){if(!a.o.visible)continue;const d=a.o.position.distanceTo(tmp.set(P.x,P.y+1,P.z));if(d<best){best=d;nr={kind:'fauna',a,text:(S[a.sp]&&S[a.sp].label)||'Interagir: '+a.sp}}}
if(!nr)for(const x of evs){if(x.getWorldPosition(tmp).distanceTo(P)<(x.userData.radius||4)){const id=x.userData.eventId||x.name.slice(14);nr={kind:'event',e:x,id,text:(config.events&&config.events[id]&&config.events[id].text)||id};break}}
if(!nr&&gold.visible&&gp.distanceTo(P)<4)nr={kind:'event',id:'vagalume_dourado',e:null,text:(config.events.vagalume_dourado||{}).text||'Pegar'};L.near=nr;L.prompt=nr?'[E] '+nr.text:''},
interact(){const n=L.near;if(!n)return;if(n.kind==='fauna'){n.a.st=n.a.sp==='coelho'?.5:0;if(n.a.sp==='geleia')n.a.wob=1.2;onInteract({species:n.a.sp,agent:n.a})}else{if(n.id==='vagalume_dourado')ev=null;onEventTrigger(n.id,n.e)}},
triggerRandom(id){id=id||pickEvent(true);if(id)start(id)},
dispose(){removeEventListener('keydown',key);lpool.forEach(q=>q.l.dispose());pet.geometry.dispose();pet.material.dispose();gold.geometry.dispose();gold.material.dispose();scene.remove(root,star);star.geometry.dispose();star.material.dispose();sph.dispose();box.dispose();fgs.forEach(g=>g.dispose());fm.dispose();mats.forEach(m=>m.dispose())}};
const key=e=>{if(e.code==='KeyE')L.interact()};addEventListener('keydown',key);
return L}
