import*as THREE from 'three';
import{mergeGeometries}from 'three/addons/utils/BufferGeometryUtils.js';
/* ============================================================================
   worldSystem — terreno infinito em "clipmap" ao redor da região (GLB central) +
   biomas distantes (início da transição para outros mapas) + clima por zona.
   Nada é baked em arquivo: tudo é gerado por funções determinísticas, então o jogo
   pode consultar heightAt()/zoneAt() para voo, montaria e mergulho.
   Bússola do lore: N = -X (atrás da casa), L = -Z, S = +X (frente), O = +Z.
   ========================================================================== */
const hs=(x,z)=>{const h=Math.sin(x*127.1+z*311.7)*43758.5453;return h-Math.floor(h)};
const vn=(x,z)=>{const xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi,u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf),a=hs(xi,zi),b=hs(xi+1,zi),c=hs(xi,zi+1),d=hs(xi+1,zi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v};
const fbm=(x,z,o=4)=>{let s=0,a=.5,f=1,n=0;for(let i=0;i<o;i++){s+=a*vn(x*f,z*f);n+=a;f*=2.03;a*=.5}return s/n};
const sm=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
export function createWorld({scene,playerRef,config}){
const W=config.world||{},S=W.scale||100,BOX=W.box||350,D2R=Math.PI/180,P=playerRef.position;
const BIO=(W.biomes||[]).map(b=>{const r=b.bearing*D2R,dx=-Math.cos(r),dz=-Math.sin(r);return{...b,dx,dz,cx:dx*b.km*S,cz:dz*b.km*S,R:(b.km-b.startKm)*S}});
const wts=(x,z)=>{const o={};let t=0;for(const b of BIO){const d=Math.hypot(x-b.cx,z-b.cz),w=sm(b.R,b.R*.35,d);o[b.id]=w;t+=w}if(t>1)for(const k in o)o[k]/=t;return o};
const zoneAt=(x,z)=>{const r={gelo:0,doce:0,floresta:0,fogo:0,deserto:0,oceano:0},o=wts(x,z);for(const k in o)r[k]=o[k];return r};
const fogoB=BIO.find(b=>b.id==='fogo');
const gH=(x,z)=>{const bd=Math.max(Math.abs(x),Math.abs(z))-BOX;return((fbm(x/380,z/380,4)-.5)*34+(fbm(x/90+50,z/90,3)-.5)*5)*sm(0,500,bd)};
const delta={
gelo:(x,z)=>{const m=1-Math.abs(2*fbm(x/650,z/650,5)-1);return 10+m*m*430},
doce:(x,z)=>(fbm(x/240,z/240,3)-.5)*50,
floresta:(x,z)=>(fbm(x/150,z/150,4)-.5)*70,
fogo:(x,z)=>{const r=1-Math.abs(2*fbm(x/300,z/300,5)-1),dv=fogoB?Math.hypot(x-fogoB.cx,z-fogoB.cz):1e9;return 40+r*r*170+520*Math.pow(Math.max(0,1-dv/1300),1.8)-Math.max(0,140-dv)*1.5},
deserto:(x,z)=>(Math.sin(x/60+fbm(x/200,z/200,2)*6)*.5+.5)*30+(fbm(x/500,z/500,3)-.5)*40,
oceano:(x,z)=>-70-30*fbm(x/800,z/800,3)};
const heightAt=(x,z)=>{let h=gH(x,z);const o=wts(x,z);for(const k in o)if(o[k]>.002)h+=o[k]*delta[k](x,z);return h};
/* trilhas de terra: do limite da região até o centro de cada bioma */
const trailA=(x,z)=>{let best=0;for(const b of BIO){const L=b.km*S,sx=b.dx*BOX,sz=b.dz*BOX,t=((x-sx)*b.dx+(z-sz)*b.dz)/(L-BOX);if(t<0||t>1)continue;const perp=(x-sx)*(-b.dz)+(z-sz)*b.dx,off=Math.sin(t*L/180)*25,d=Math.abs(perp-off),a=1-sm(3,9,d);if(a>best)best=a}return best};
const out=new THREE.Color(),tmp=new THREE.Color(),t2=new THREE.Color();
const biomeCol=(k,x,z,h,t)=>{
if(k==='gelo'){const n=fbm(x/80,z/80,3);t.setHex(h>260?0xffffff:0xe4eef8);if(n<.4)t.lerp(t2.setHex(0xa9cde8),.6)}
else if(k==='doce'){const p=fbm(x/45,z/45,2);t.setHex(p<.35?0xf7a6c8:p<.62?0xa8e6cf:0xd2b4f0)}
else if(k==='fogo'){const r=1-Math.abs(2*fbm(x/40,z/40,3)-1);t.setHex(0x2b2222).lerp(t2.setHex(0x4a4040),fbm(x/120,z/120,2));if(r>.92)t.lerp(t2.setHex(0xff6a1a),Math.min(1,(r-.92)/.08))}
else if(k==='floresta'){t.setHex(0x2a4a3a).lerp(t2.setHex(0x3a2a4a),fbm(x/90,z/90,2))}
else if(k==='deserto'){t.setHex(0xe5c882).lerp(t2.setHex(0xd2a45a),Math.sin(x/60+z/70)*.5+.5);if(fbm(x/150,z/150,2)>.62)t.lerp(t2.setHex(0xb0603a),.5)}
else{if(h>-4)t.setHex(0xe8d9a0);else t.setHex(0x3aa8b0).lerp(t2.setHex(0x1f5a8a),Math.min(1,(-4-h)/40))}};
const colorAt=(x,z,h)=>{const n=fbm(x/60,z/60,2),w=wts(x,z);out.setHex(0x4fc04a).lerp(tmp.setHex(0x92e04c),n);if(h<-3)out.lerp(tmp.setHex(0x3a9a6a),Math.min(1,(-3-h)/10));
for(const k in w){const a=w[k];if(a<.003)continue;biomeCol(k,x,z,h,tmp);out.lerp(tmp,Math.min(1,a*1.4))}
const ta=trailA(x,z);if(ta>0)out.lerp(tmp.setHex(0xb9894f),ta*.8);return out};
/* ---------- terreno em anéis (clipmap): 6 anéis de 64x64 células, 16 m até 512 m ---------- */
const N=64,H=N/2,CELLS=[16,32,64,128,256,512],NV=(N+1)*(N+1);
const rings=CELLS.map((c,k)=>{const g=new THREE.BufferGeometry(),pos=new Float32Array(NV*3),col=new Float32Array(NV*3);g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setIndex(new THREE.BufferAttribute(new Uint32Array(N*N*6),1));
const mat=new THREE.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:k+1,polygonOffsetUnits:k+1}),m=new THREE.Mesh(g,mat);m.frustumCulled=false;m.visible=false;m.name='mundo_anel_'+k;scene.add(m);
return{c,k,g,m,mat,pos,col,p2:new Float32Array(NV*3),c2:new Float32Array(NV*3),tx:1e9,tz:1e9,b:null}});
function finish(R){const{c,k}=R,b=R.b;R.pos.set(R.p2);R.col.set(R.c2);const idx=R.g.index.array,ir=k>0?rings[k-1]:null,hole=ir&&ir.m.visible,ihx=hole?Math.round(P.x/ir.c)*ir.c:0,ihz=hole?Math.round(P.z/ir.c)*ir.c:0,ih=hole?(H-3)*ir.c:0;let q=0;
for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x0=b.cx+(i-H)*c,z0=b.cz+(j-H)*c,x1=x0+c,z1=z0+c;
if(k===0){if(Math.abs(x0)<BOX-1&&Math.abs(x1)<BOX-1&&Math.abs(z0)<BOX-1&&Math.abs(z1)<BOX-1)continue}
else if(hole&&Math.abs(x0-ihx)<=ih&&Math.abs(x1-ihx)<=ih&&Math.abs(z0-ihz)<=ih&&Math.abs(z1-ihz)<=ih)continue;
const a=j*(N+1)+i,bb=a+N+1,c1=a+1,d=bb+1;idx[q++]=a;idx[q++]=bb;idx[q++]=c1;idx[q++]=c1;idx[q++]=bb;idx[q++]=d}
R.g.setDrawRange(0,q);R.g.index.needsUpdate=true;R.g.attributes.position.needsUpdate=true;R.g.attributes.color.needsUpdate=true;R.g.computeVertexNormals();R.b=null;R.m.visible=true}
function pump(budget){for(const R of rings){if(budget<=0)break;
if(!R.b){const sx=Math.round(P.x/R.c)*R.c,sz=Math.round(P.z/R.c)*R.c;if(sx===R.tx&&sz===R.tz)continue;R.tx=sx;R.tz=sz;R.b={cx:sx,cz:sz,i:0}}
const b=R.b;while(b.i<NV&&budget>0){const i=b.i%(N+1),j=(b.i/(N+1))|0,x=b.cx+(i-H)*R.c,z=b.cz+(j-H)*R.c,h=heightAt(x,z),o=colorAt(x,z,h);R.p2[b.i*3]=x;R.p2[b.i*3+1]=h;R.p2[b.i*3+2]=z;R.c2[b.i*3]=o.r;R.c2[b.i*3+1]=o.g;R.c2[b.i*3+2]=o.b;b.i++;budget--}
if(b.i>=NV)finish(R)}}
/* ---------- mar (com buraco sob a região central) ---------- */
const sea=(()=>{const s=new THREE.Shape(),E=40000,b=BOX+2;s.moveTo(-E,-E);s.lineTo(E,-E);s.lineTo(E,E);s.lineTo(-E,E);s.lineTo(-E,-E);const h=new THREE.Path();h.moveTo(-b,-b);h.lineTo(-b,b);h.lineTo(b,b);h.lineTo(b,-b);h.lineTo(-b,-b);s.holes.push(h);
const g=new THREE.ShapeGeometry(s);g.rotateX(-Math.PI/2);const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x2a85b8,transparent:true,opacity:.9,roughness:.25}));m.position.y=-4;m.name='mundo_mar';scene.add(m);return m})();
/* ---------- props instanciados (árvores, pinheiros, pedras, sucata pré-guerra) ---------- */
const col=(g,hex)=>{g=g.toNonIndexed();const c=new THREE.Color(hex),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b}g.setAttribute('color',new THREE.BufferAttribute(a,3));g.deleteAttribute('uv');return g};
const gRound=mergeGeometries([col(new THREE.CylinderGeometry(.3,.45,3,6).translate(0,1.5,0),0x7a4f2a),col(new THREE.IcosahedronGeometry(2.4,1).scale(1,1.2,1).translate(0,4.6,0),0xffffff)]);
const gPine=mergeGeometries([col(new THREE.CylinderGeometry(.3,.4,2,5).translate(0,1,0),0x5a3a2a),col(new THREE.ConeGeometry(2.6,3.4,7).translate(0,3.6,0),0xffffff),col(new THREE.ConeGeometry(2,3,7).translate(0,5.4,0),0xffffff),col(new THREE.ConeGeometry(1.3,2.6,7).translate(0,7,0),0xffffff)]);
const gRock=col(new THREE.IcosahedronGeometry(1,0),0xffffff),gScrap=col(new THREE.BoxGeometry(1,1,1),0xffffff);
const mkI=(g,n)=>{const m=new THREE.InstancedMesh(g,new THREE.MeshLambertMaterial({vertexColors:true}),n);m.setColorAt(0,new THREE.Color());m.count=0;m.frustumCulled=false;scene.add(m);return m};
const IM={round:mkI(gRound,2600),pine:mkI(gPine,2600),rock:mkI(gRock,1600),scrap:mkI(gScrap,500)},CAP={round:2600,pine:2600,rock:1600,scrap:500};
const DENS={grass:{round:.2,rock:.1,scrap:.03},gelo:{pine:.3,rock:.15},doce:{round:.28,rock:.05},fogo:{pine:.14,rock:.35},floresta:{pine:.55,round:.45},deserto:{rock:.14,pine:.05},oceano:{}};
const PC=48,PRAD=16,dummy=new THREE.Object3D(),cl=new THREE.Color();let pcx=1e9,pcz=1e9;
const TINT={round:{grass:[0x3fa83a,0x58b940,0x2f9a4e],doce:[0xf7a6c8,0xd2b4f0,0xa8e6cf],floresta:[0x1f4a3a,0x3a2a4a,0x2a5a3a]},pine:{gelo:[0xdcecf6,0xc4dcec],fogo:[0x241a1a,0x3a2a2a],floresta:[0x1f5a3a,0x174a30],deserto:[0x4a8a3a]},rock:{grass:[0x8e9aa6,0xa0a8b0],fogo:[0x2a2222],gelo:[0xdde6ee],deserto:[0xb8a070]},scrap:{grass:[0x8a4a2a,0x777a80,0x6a6a70]}};
function props(){const sx=Math.round(P.x/PC),sz=Math.round(P.z/PC);if(sx===pcx&&sz===pcz)return;pcx=sx;pcz=sz;const n={round:0,pine:0,rock:0,scrap:0};
for(let j=-PRAD;j<=PRAD;j++)for(let i=-PRAD;i<=PRAD;i++){const ci=sx+i,cj=sz+j,x0=ci*PC,z0=cj*PC;if(Math.abs(x0)<BOX+PC&&Math.abs(z0)<BOX+PC)continue;
const w=wts(x0,z0);let dom='grass',mw=.25;for(const k in w)if(w[k]>mw){mw=w[k];dom=k}
const rules=DENS[dom];if(!rules)continue;let ti=0;
for(const type in rules){ti++;if(hs(ci*5.1+ti,cj*3.7)>=rules[type]||n[type]>=CAP[type])continue;
const x=x0+hs(ci+ti,cj*1.3)*PC,z=z0+hs(ci*1.7,cj+ti)*PC,y=heightAt(x,z);if(y<-3.2)continue;
const pal=(TINT[type]||{})[dom]||(TINT[type]||{}).grass||[0xffffff],hex=pal[(hs(ci,cj)*pal.length)|0];
let s=.8+hs(ci*2,cj*3)*1.6,sx2=s,sy2=s,sz2=s;
if(type==='pine'&&dom==='deserto'){sx2=sz2=.35;sy2=1.2}else if(type==='pine'&&dom==='fogo'){sx2=sz2=.5}else if(type==='scrap'){sx2=3.2*s*.6;sy2=1.1*s*.6;sz2=1.6*s*.6}else if(type==='rock'){sy2=s*.7}
dummy.position.set(x,y+(type==='scrap'?.25:0),z);dummy.rotation.set(0,hs(ci,cj*7)*6.28,0);dummy.scale.set(sx2,sy2,sz2);dummy.updateMatrix();
const m=IM[type];m.setMatrixAt(n[type],dummy.matrix);m.setColorAt(n[type],cl.setHex(hex));n[type]++}}
for(const t in IM){IM[t].count=n[t];IM[t].instanceMatrix.needsUpdate=true;if(IM[t].instanceColor)IM[t].instanceColor.needsUpdate=true}}
const transitions=BIO.map(b=>{const d=b.km*S-b.R*.7;return{id:b.id,label:b.label,km:b.km,x:b.dx*d,z:b.dz*d,cx:b.cx,cz:b.cz}});
const describe=(x,z)=>{const w=zoneAt(x,z);let k='',m=.3;for(const q in w)if(w[q]>m){m=w[q];k=q}const b=BIO.find(q=>q.id===k);return(b?b.label:'Terras Gramadas')+' · '+(Math.hypot(x,z)/S).toFixed(1)+' km do lar'};
pump(9000);props();
return{heightAt,zoneAt,describe,transitions,biomes:BIO,scale:S,box:BOX,
update(dt){pump(500);props()},
dispose(){for(const R of rings){scene.remove(R.m);R.g.dispose();R.mat.dispose()}scene.remove(sea);sea.geometry.dispose();sea.material.dispose();for(const t in IM){scene.remove(IM[t]);IM[t].dispose()}}}}
