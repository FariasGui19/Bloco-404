import*as THREE from 'three';
const SOFT=()=>{const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d'),g=x.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,32,32);return new THREE.CanvasTexture(c)};
export function createWeather({scene,lights={},config,playerRef,anchors,roofs=[],waterMesh,mats=[],puddles=[],floodMesh,floaters=[],zoneFn}){
const C=config.weather,S=C.states,rnd=()=>C.changeEvery[0]+Math.random()*(C.changeEvery[1]-C.changeEvery[0]);
const cl=(x,a,b)=>Math.min(b,Math.max(a,x)),sw=[],rc=new THREE.Raycaster(),UP=new THREE.Vector3(0,1,0),v=new THREE.Vector3();
let time=C.startHour/24,key='ensolarado',timer=rnd(),t=0,rise=0;const cur={cloud:0,rain:0,wind:.3,fog:.0006,storm:0,heat:0};
const sh=Object.values(anchors).filter(a=>a.name.startsWith('ancora_abrigo')).map(a=>({p:a.getWorldPosition(new THREE.Vector3()),r:a.userData.radius||5}));
scene.fog=scene.fog||new THREE.FogExp2(0x88bbee,.001);scene.background=scene.background||new THREE.Color(0x88bbee);
const skyD=new THREE.Color(0x73c0ff),skyG=new THREE.Color(0x8e99a3),skyN=new THREE.Color(0x050a1a),sky=new THREE.Color();
const N=2200,rp=new Float32Array(N*3),lp=new Float32Array(N*6),rg=new THREE.BufferGeometry();
for(let i=0;i<N;i++){rp[i*3]=(Math.random()-.5)*60;rp[i*3+1]=Math.random()*30;rp[i*3+2]=(Math.random()-.5)*60}
rg.setAttribute('position',new THREE.BufferAttribute(lp,3));
const rain=new THREE.LineSegments(rg,new THREE.LineBasicMaterial({color:0xaec8ff,transparent:true,opacity:.45}));rain.frustumCulled=false;rain.visible=false;scene.add(rain);
const lake=anchors.ancora_agua_1,lr=lake?lake.userData.radius||14:14,lp0=lake?lake.getWorldPosition(new THREE.Vector3()):new THREE.Vector3(),rings=[];
for(let i=0;i<C.water.ripples;i++){const m=new THREE.Mesh(new THREE.RingGeometry(.85,1,24).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false}));m.userData.age=Math.random()*1.2;scene.add(m);rings.push(m)}
const white=new THREE.Color(0xffffff),wc=new THREE.Color(0x2e5a6a);let env=0,rbT=0,lt=6;
const cg=new THREE.Group(),cm=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.92,fog:false,depthWrite:false}),cp=[],sg=new THREE.SphereGeometry(1,7,5);
for(let i=0;i<14;i++){const g=new THREE.Group();for(let j=0;j<4;j++){const s=new THREE.Mesh(sg,cm);s.position.set(j*14-20+Math.random()*6,Math.random()*5,Math.random()*8);s.scale.set(16+Math.random()*10,8+Math.random()*4,12);g.add(s)}
const b=Math.random()*6.28,r=150+Math.random()*250;g.position.set(Math.cos(b)*r,95+Math.random()*50,Math.sin(b)*r);g.userData.r=r;g.userData.b=b;cg.add(g);cp.push(g)}
const sps=new Float32Array(1500);for(let i=0;i<500;i++){const u=Math.random()*6.28,v=Math.acos(Math.random()*.95+.05);sps.set([Math.sin(v)*Math.cos(u)*700,Math.cos(v)*700,Math.sin(v)*Math.sin(u)*700],i*3)}
const stars=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(sps,3)),new THREE.PointsMaterial({color:0xffffff,size:2.2,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false,depthTest:false}));stars.frustumCulled=false;
const sunM=new THREE.Mesh(new THREE.SphereGeometry(18,12,8),new THREE.MeshBasicMaterial({color:0xfff3b0,fog:false,depthTest:false,depthWrite:false})),moonM=new THREE.Mesh(new THREE.SphereGeometry(12,12,8),new THREE.MeshBasicMaterial({color:0xdfe8ff,fog:false,depthTest:false,depthWrite:false}));
const rb=new THREE.Group(),rbm=[0xff4040,0xffa040,0xffe040,0x60d060,0x4090ff,0x9060d0].map((c,i)=>{const m=new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:0,fog:false,depthWrite:false});rb.add(new THREE.Mesh(new THREE.TorusGeometry(300-i*3.5,1.8,4,48,Math.PI),m));return m});
const LN=C.wind.leaves?C.wind.leaves.max:60,lv=new Float32Array(LN*3),ca=anchors.ancora_copa?anchors.ancora_copa.getWorldPosition(new THREE.Vector3()):new THREE.Vector3(0,38,0);
for(let i=0;i<LN;i++){const b=Math.random()*6.28;lv.set([ca.x+Math.cos(b)*15,ca.y-8+Math.random()*14,ca.z+Math.sin(b)*15],i*3)}
const lf=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(lv,3)),new THREE.PointsMaterial({color:0x6fd04a,size:.8,transparent:true,opacity:.95,map:SOFT(),depthWrite:false}));lf.frustumCulled=false;lf.geometry.setDrawRange(0,0);
let fdl=0,dryv=0,fAx=1,fAz=2.5,zmode='';const zs={gelo:0,doce:0,floresta:0,fogo:0,deserto:0,oceano:0},ZT={gelo:new THREE.Color(0xcfe3f2),doce:new THREE.Color(0xf5b8d8),fogo:new THREE.Color(0xc04a2a),floresta:new THREE.Color(0x2a3a3a),deserto:new THREE.Color(0xe6c890),oceano:new THREE.Color(0x6ab4e0)};const tint=new THREE.Color(),mud=new THREE.Color(0x8a7050),warmS=new THREE.Color(0xff9a55),duskC=new THREE.Color(0xf79ab8),duskO=new THREE.Color(0xffc27a),duskZ=new THREE.Color(0x7a5aa8),hz=new THREE.Color(),zn=new THREE.Color(),tmpc=new THREE.Color();
const domeG=new THREE.SphereGeometry(900,24,14),dc=new Float32Array(domeG.attributes.position.count*3);domeG.setAttribute('color',new THREE.BufferAttribute(dc,3));
const domeM=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false}),dome=new THREE.Mesh(domeG,domeM);dome.renderOrder=-10;dome.frustumCulled=false;
const DN=60,dv=new Float32Array(DN*3),dg=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(dv,3)),drips=new THREE.Points(dg,new THREE.PointsMaterial({color:0xbfe0ff,size:.18,transparent:true,opacity:.8}));drips.frustumCulled=false;drips.visible=false;
for(let i=0;i<DN;i++){const b=Math.random()*6.28;dv.set([ca.x+Math.cos(b)*10.2,ca.y-15.4-Math.random()*3,ca.z+Math.sin(b)*10.2],i*3)}
const bolt=new THREE.Line(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(30),3)),new THREE.LineBasicMaterial({color:0xe8f0ff,fog:false}));bolt.visible=false;bolt.frustumCulled=false;
const mkBolt=()=>{const bx=ca.x+(Math.random()-.5)*160,bz=ca.z+(Math.random()-.5)*160,P=bolt.geometry.attributes.position;for(let i=0;i<10;i++){const j=i>0&&i<9?14:0;P.setXYZ(i,bx+(Math.random()-.5)*j,ca.y-36+260*(1-i/9),bz+(Math.random()-.5)*j)}P.needsUpdate=true;bolt.visible=true};
const au=[0x46ffa0,0x40c8ff,0xa070ff].map(c=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(260,36,24,1),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:0,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,depthWrite:false,fog:false}));m.rotation.y=Math.PI/2;m.visible=false;return m});
const mp=anchors.ancora_minichuva?anchors.ancora_minichuva.getWorldPosition(new THREE.Vector3()):null,mrv=new Float32Array(72),mrg=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(mrv,3));
for(let i=0;i<24&&mp;i++)mrv.set([mp.x+(Math.random()-.5)*1.4,mp.y-Math.random()*2.2,mp.z+(Math.random()-.5)*1.4],i*3);
const mrp=mp?new THREE.Points(mrg,new THREE.PointsMaterial({color:0xaad4ff,size:.22,map:SOFT(),transparent:true,depthWrite:false})):null;if(mrp)mrp.frustumCulled=false;
sunM.renderOrder=moonM.renderOrder=stars.renderOrder=-9;
const ZN=160,zv=new Float32Array(ZN*3),zc=new Float32Array(ZN*3),zg=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(zv,3)).setAttribute('color',new THREE.BufferAttribute(zc,3)),zp=new THREE.Points(zg,new THREE.PointsMaterial({size:.5,map:SOFT(),vertexColors:true,transparent:true,depthWrite:false}));zp.frustumCulled=false;zp.visible=false;
for(let i=0;i<ZN;i++)zv.set([(Math.random()-.5)*44,Math.random()*16,(Math.random()-.5)*44],i*3);
const extra=[dome,cg,stars,sunM,moonM,rb,lf,drips,bolt,...au,...(mrp?[mrp]:[]),zp];scene.add(...extra);
const wb=waterMesh?waterMesh.position.y:C.water.baseY;const w={zone:zs,dim:0,dimTarget:0,windBoost:0,heat:0,dry:0,floodY:(C.flood||{min:-14}).min,flood:0,boost:0,thunder:0,flash:0,envWet:0,state:key,label:S[key].label,hour:C.startHour,isNight:false,wet:0,sheltered:false,waterLevel:wb,wind:.3,rain:0,
registerSway(obj,{amp=.02,axis='z',freq=1}={}){sw.push({obj,amp,axis,freq,ph:Math.random()*6.28,b:obj.rotation[axis]})},
setState(k){if(!S[k])return;if(C.rainbow.after.includes(key)&&C.rainbow.to.includes(k))rbT=C.rainbow.duration;key=k;w.state=k;w.label=S[k].label;timer=rnd()},
next(){const o=C.order;w.setState(o[(o.indexOf(key)+1)%o.length])},
setHour(h){time=(((h%24)+24)%24)/24},advance(h){time=(time+h/24)%1},toggleDayNight(){time=w.isNight?.35:.8},
update(dt){t+=dt;const wnd=cur.wind*(1+.3*Math.sin(t*.37)+.15*Math.sin(t*1.3))+(w.windBoost||0);w.dim+=((w.dimTarget||0)-w.dim)*cl(dt*.6,0,1);time=(time+dt/C.dayDuration)%1;timer-=dt;if(timer<=0){w.setState(C.pick(key))}
const T=S[key];for(const k in cur)cur[k]+=((T[k]||0)-cur[k])*cl(dt*.4,0,1);
{const Z=zoneFn?zoneFn(playerRef.position.x,playerRef.position.z):null;for(const k in zs)zs[k]+=((Z?Z[k]:0)-zs[k])*cl(dt*.5,0,1)}
const hE=Math.max(cur.heat,zs.fogo,zs.deserto*.9),cold=zs.gelo;
const a=(time-.25)*6.2832,sa=Math.sin(a),day=cl(sa*3+.35,0,1)*(1-w.dim)*(1-.35*zs.floresta);
sky.copy(skyD).lerp(skyG,cur.cloud*.8).lerp(skyN,1-day);for(const k in ZT)sky.lerp(ZT[k],zs[k]*.45*(.3+.7*day));scene.background.copy(sky);scene.fog.color.copy(sky);scene.fog.density=cur.fog*(C.fogScale||1)*(1+zs.floresta*5+zs.deserto*1.5+zs.gelo);
const L=lights;if(L.sun){{const q=playerRef.position;L.sun.position.set(q.x+Math.cos(a)*300,Math.abs(sa)*300+10,q.z+80);if(L.sun.target)L.sun.target.position.copy(q);L.sun.color.set(sa>0?0xfff0d0:0x6f8fff);if(sa>0)L.sun.color.lerp(warmS,1-cl(sa*4,0,1))}L.sun.intensity=(sa>0?2.4*sa*(1-.75*cur.cloud)*(1+.25*hE)+.1:.4*(1-.6*cur.cloud))*(1-.9*w.dim)}
if(L.hemi){L.hemi.intensity=.2+.8*day*(1-.4*cur.cloud);L.hemi.color.copy(sky)}
const p=playerRef.position,rE=cl(cur.rain*(1-zs.deserto*.9-zs.fogo*.8)+zs.gelo*.3,0,1),n=Math.floor(N*rE);rain.visible=n>10;rain.material.color.setHex(cold>.4?0xffffff:0xaec8ff);
if(n>10){const wx=wnd*.4;rg.setDrawRange(0,n*2);for(let i=0;i<n;i++){let y=rp[i*3+1]-(26+i%7)*(1-.7*cold)*dt;if(y<0){y+=30;rp[i*3]=(Math.random()-.5)*60;rp[i*3+2]=(Math.random()-.5)*60}rp[i*3+1]=y;const X=p.x+rp[i*3],Y=p.y-4+y,Z=p.z+rp[i*3+2];lp.set([X,Y,Z,X+wx*.3,Y+.9,Z],i*6)}rg.attributes.position.needsUpdate=true}
rise=cl(rise+((cur.rain>.1?cur.rain*C.water.riseRate:(rise>0?-C.water.fallRate:(hE<.2?.002:0)))-hE*.003)*dt,-.3,C.water.maxRise);w.waterLevel=wb+rise;if(waterMesh)waterMesh.position.y=w.waterLevel;
for(const m of rings){m.userData.age+=dt;const g=m.userData.age;if(g>1.2){if(Math.random()<cur.rain*.3){const fo=fdl>.02&&w.floodY>w.waterLevel+.2,r=fo?Math.sqrt(Math.random())*28:Math.sqrt(Math.random())*lr*.85,b=Math.random()*6.28,cx=fo?playerRef.position.x:lp0.x,cz=fo?playerRef.position.z:lp0.z;m.position.set(cx+Math.cos(b)*r,(fo?w.floodY:w.waterLevel)+.03,cz+Math.sin(b)*r);m.userData.age=0}else m.material.opacity=0}else{m.scale.setScalar(.2+g*2.2);m.material.opacity=(1-g/1.2)*.6}}
let s=false;for(const e of sh)if(e.p.distanceTo(p)<e.r){s=true;break}
if(!s&&roofs.length){v.set(p.x,p.y+1.6,p.z);rc.set(v,UP);rc.far=14;s=rc.intersectObjects(roofs,false).length>0}
w.sheltered=s;w.wet=cl(w.wet+(cur.rain>.1&&!s?cur.rain*14:-(sa>0&&cur.cloud<.5?6:3))*dt,0,100);
for(const q of sw)q.obj.rotation[q.axis]=q.b+Math.sin(t*q.freq*(.6+wnd*.5)+q.ph)*q.amp*(.4+wnd);
cm.color.setScalar((.25+.75*day)*(1-.55*cur.cloud));
cp.forEach((g,i)=>{g.visible=i<2+cur.cloud*12;g.userData.b+=dt*(.004+.01*cur.wind);g.position.x=Math.cos(g.userData.b)*g.userData.r;g.position.z=Math.sin(g.userData.b)*g.userData.r});
cg.position.set(p.x,0,p.z);stars.position.copy(p);stars.rotation.y=time*6.28;stars.material.opacity=Math.max(0,(1-day)*(1-cur.cloud)*1.2);
sunM.position.set(p.x+Math.cos(a)*500,Math.sin(a)*500,p.z+80);moonM.position.set(p.x-Math.cos(a)*500,-Math.sin(a)*500,p.z-80);sunM.visible=moonM.visible=cur.cloud<.85;
rbT=Math.max(0,rbT-dt);const ro=Math.min(1,rbT/10)*.55*day;rbm.forEach(m=>m.opacity=ro);rb.visible=ro>.01;rb.position.set(p.x-120,-30,p.z-380);
if(cur.storm>.5){lt-=dt;if(lt<=0){w.flash=1;w.thunder++;mkBolt();lt=C.lightning.minGap+Math.random()*(C.lightning.maxGap-C.lightning.minGap)}}
w.flash=Math.max(0,w.flash-dt*4);if(w.flash>0){if(L.hemi)L.hemi.intensity+=w.flash*3;scene.background.lerp(white,w.flash*.6)}
const nl=Math.floor(LN*cl((wnd-.5)/1.5,0,1));lf.geometry.setDrawRange(0,nl);
for(let i=0;i<nl;i++){let y=lv[i*3+1]-(1.2+i%3*.4)*dt,x=lv[i*3]+(wnd*2.5+Math.sin(t*2+i))*dt,z=lv[i*3+2]+Math.cos(t*1.7+i)*dt;if(y<.2||Math.abs(x-ca.x)>60){const b=Math.random()*6.28;x=ca.x+Math.cos(b)*15;z=ca.z+Math.sin(b)*15;y=ca.y-8+Math.random()*14}lv[i*3]=x;lv[i*3+1]=y;lv[i*3+2]=z}
lf.geometry.attributes.position.needsUpdate=true;
env=cl(env+(cur.rain>.1?cur.rain*C.wet.gain:-C.wet.dry)*dt,0,1);w.envWet=env;for(const m of mats){if(!m.userData.c0)m.userData.c0=m.color.clone();m.color.copy(m.userData.c0).multiplyScalar(1-C.wet.darken*env).multiply(tint.setRGB(1,1-.14*dryv,1-.4*dryv));if(m.roughness!==undefined)m.roughness=.95-.5*env}
if(waterMesh)waterMesh.material.color.set(0x4cc9f0).lerp(wc,cur.cloud*.7);
{const dusk=cl(1-Math.abs(sa)*5,0,1)*(1-cur.cloud*.5);hz.copy(sky).lerp(duskC,dusk*.8).lerp(duskO,dusk*.25);zn.copy(sky).multiplyScalar(.82).lerp(duskZ,dusk*.35);
const dp=domeG.attributes.position;for(let i=0;i<dp.count;i++){const q=Math.pow(cl(dp.getY(i)/700,0,1),.7);tmpc.copy(hz).lerp(zn,q);dc[i*3]=tmpc.r;dc[i*3+1]=tmpc.g;dc[i*3+2]=tmpc.b}
domeG.attributes.color.needsUpdate=true;dome.position.copy(p);domeM.color.setScalar(1+w.flash*1.5);scene.fog.color.copy(hz);
const nd=Math.floor(DN*cl(env*1.6,0,1));dg.setDrawRange(0,nd);drips.visible=nd>2;
if(nd>2){for(let i=0;i<nd;i++){let y=dv[i*3+1]-(5+i%5)*dt;if(y<ca.y-36){y=ca.y-15.4-Math.random()*2;const b=Math.random()*6.28;dv[i*3]=ca.x+Math.cos(b)*10.2;dv[i*3+2]=ca.z+Math.sin(b)*10.2}dv[i*3+1]=y}dg.attributes.position.needsUpdate=true}
if(w.flash<.55)bolt.visible=false;
const ao=(1-day)*(1-cur.cloud)*(cur.rain<.05?1:0)*(1+(w.auroraBoost||0)*2);
au.forEach((m,i)=>{m.material.opacity+=(ao*.35-m.material.opacity)*cl(dt,0,1);m.visible=m.material.opacity>.01;if(!m.visible)return;const P=m.geometry.attributes.position;for(let k=0;k<P.count;k++)P.setY(k,(k<25?18:-18)+Math.sin(t*.4+P.getX(k)*.03+i)*8);P.needsUpdate=true;m.position.set(p.x-380,150+i*14,p.z-60+i*70)});
if(puddles.length)puddles[0].material.opacity=.62*cl(env*1.3,0,1)*(1-dryv)}
{const F=C.flood||{min:-14,max:5.5,rise:.03,thresh:.6,drain:.004};fdl=cl(fdl+(cur.rain>F.thresh?(cur.rain-F.thresh)*F.rise*(1+(w.boost||0)):-F.drain)*dt,0,1);w.flood=fdl;w.floodY=F.min+(F.max-F.min)*fdl;
if(floodMesh){floodMesh.visible=fdl>.002;floodMesh.position.y=w.floodY-8;floodMesh.material.color.set(0x4cc9f0).lerp(mud,.3+.5*fdl)}}
{dryv=cl(dryv+(hE*.01-(cur.rain>.05?.02:.0008))*dt,0,1);sunM.material.color.setHex(0xfff3b0).multiplyScalar(1-.95*w.dim);
const fo=fdl>.02&&w.floodY>w.waterLevel+.2,ax=fo?6:1,az=fo?9:2.5,amp=.04+cur.rain*.1+(fo?.08:0);fAx+=(ax-fAx)*cl(dt*.25,0,1);fAz+=(az-fAz)*cl(dt*.25,0,1);
for(const f of floaters){const u=f.userData;if(!u.h){u.h=f.position.clone();u.p=Math.random()*6.28}
f.position.set(u.h.x+Math.sin(t*.07+u.p)*fAx*.5+Math.sin(t*.031+u.p*2)*fAx*.5*(wnd>1?1.6:1),Math.max(w.waterLevel,fo?w.floodY:-99)+.02+Math.sin(t*1.3+u.p)*amp,u.h.z+Math.cos(t*.05+u.p)*fAz*.5);
f.rotation.y=u.p+t*.04*(1+wnd);f.rotation.z=Math.sin(t*1.1+u.p)*(.05+amp);f.rotation.x=Math.cos(t*.9+u.p)*(.05+amp)}
if(mrp){for(let i=0;i<24;i++){let y=mrv[i*3+1]-(2.5+i%3*.5)*dt;if(y<mp.y-2.3)y=mp.y-.3;mrv[i*3+1]=y}mrg.attributes.position.needsUpdate=true}}
{const zmx=Math.max(zs.fogo,zs.doce,zs.deserto),mode=zmx<.2?'':(zs.fogo===zmx?'cinza':zs.doce===zmx?'confete':'poeira');
if(mode!==zmode){zmode=mode;for(let i=0;i<ZN;i++){const c=mode==='cinza'?[.45,.42,.4]:mode==='poeira'?[.8,.7,.45]:[Math.random(),Math.random(),Math.random()];if(mode==='confete')c[(Math.random()*3)|0]=1;zc.set(c,i*3)}zg.attributes.color.needsUpdate=true}
zp.visible=mode!=='';if(mode){const q=playerRef.position;for(let i=0;i<ZN;i++){let x=zv[i*3],y=zv[i*3+1],z=zv[i*3+2];y-=(mode==='poeira'?0:mode==='cinza'?.7:1.1)*dt;x+=(mode==='poeira'?6:wnd*1.2)*dt+(mode==='confete'?Math.sin(t+i)*dt:0);if(y<q.y-1||Math.abs(x-q.x)>22||Math.abs(z-q.z)>22){x=q.x+(Math.random()-.5)*44;y=q.y+Math.random()*16;z=q.z+(Math.random()-.5)*44}zv[i*3]=x;zv[i*3+1]=y;zv[i*3+2]=z}zg.attributes.position.needsUpdate=true}}
w.hour=time*24;w.isNight=sa<.08||w.dim>.6;w.rain=cur.rain;w.wind=wnd;w.heat=hE;w.dry=dryv},
dispose(){extra.forEach(o=>{scene.remove(o);o.traverse(x=>{if(x.geometry)x.geometry.dispose();if(x.material)x.material.dispose()})});sg.dispose();scene.remove(rain);rg.dispose();rain.material.dispose();for(const m of rings){scene.remove(m);m.geometry.dispose();m.material.dispose()}}};
return w}
