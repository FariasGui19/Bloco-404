// Colisor leve com grade espacial (JS puro): chão = colisao_chao, paredes = colisao_parede.
export function createCollider(floorArrays,wallArrays,cell=6){
 const grid=arrs=>{const g=new Map();for(const P of arrs)for(let i=0;i<P.length;i+=9){const t=Array.from(P.slice(i,i+9));const x0=Math.floor(Math.min(t[0],t[3],t[6])/cell-.1),x1=Math.floor(Math.max(t[0],t[3],t[6])/cell+.1),z0=Math.floor(Math.min(t[2],t[5],t[8])/cell-.1),z1=Math.floor(Math.max(t[2],t[5],t[8])/cell+.1);
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const k=x+','+z;(g.get(k)||g.set(k,[]).get(k)).push(t)}}return g};
 const F=grid(floorArrays),W=grid(wallArrays),at=(g,x,z)=>g.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[];
 function groundAt(x,z,maxY){let best=null;for(const t of at(F,x,z)){const d=(t[5]-t[8])*(t[0]-t[6])+(t[6]-t[3])*(t[2]-t[8]);if(Math.abs(d)<1e-8)continue;
   const a=((t[5]-t[8])*(x-t[6])+(t[6]-t[3])*(z-t[8]))/d,b=((t[8]-t[2])*(x-t[6])+(t[0]-t[6])*(z-t[8]))/d,c=1-a-b;if(a<-1e-5||b<-1e-5||c<-1e-5)continue;
   const y=a*t[1]+b*t[4]+c*t[7];if(y<=maxY&&(best===null||y>best))best=y}return best}
 // paredes são verticais: tratadas como segmentos em XZ com faixa de altura
 function pushOut(p,r){for(let it=0;it<3;it++){const seen=new Set();for(let ox=-1;ox<=1;ox++)for(let oz=-1;oz<=1;oz++)for(const t of at(W,p.x+ox*r,p.z+oz*r)){if(seen.has(t))continue;seen.add(t);
    const lo=Math.min(t[1],t[4],t[7]),hi=Math.max(t[1],t[4],t[7]);if(hi<p.y+.55||lo>p.y+1.7)continue;
    for(const[i,j]of[[0,3],[3,6],[6,0]]){const ax=t[i],az=t[i+2],dx=t[j]-ax,dz=t[j+2]-az,l=dx*dx+dz*dz;if(l<1e-8)continue;const u=Math.max(0,Math.min(1,((p.x-ax)*dx+(p.z-az)*dz)/l));
     const qx=p.x-ax-dx*u,qz=p.z-az-dz*u,d=Math.hypot(qx,qz);if(d<r&&d>1e-6){p.x+=qx/d*(r-d);p.z+=qz/d*(r-d)}}}}}
 function move(p,dx,dz,r=.45){const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.2));for(let i=0;i<n;i++){const ox=p.x,oz=p.z;p.x+=dx/n;p.z+=dz/n;pushOut(p,r);if(groundAt(p.x,p.z,p.y+.7)===null){p.x=ox;p.z=oz}}}
 return{groundAt,move,pushOut}
}
