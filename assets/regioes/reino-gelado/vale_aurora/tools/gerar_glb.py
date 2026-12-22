import json,struct,io,math,random,numpy as np
from PIL import Image
random.seed(11); rng=np.random.default_rng(11)

# texturas = detalhe quase neutro; a cor vem do material (se a textura falhar, a arte se mantém)
def tex(kind,n=256):
    def noise(c):
        a=rng.random((c,c)); return np.asarray(Image.fromarray((np.tile(a,(2,2))*255).astype(np.uint8)).resize((2*n,2*n),Image.BICUBIC),float)[n//2:n//2+n,n//2:n//2+n]/255-.5
    v=235+noise(8)*22+noise(32)*14+noise(128)*8
    y,x=np.mgrid[0:n,0:n]
    if kind=='madeira': v=v+np.sin(y/3+noise(8)*14)*9-((x%32)<2)*70-(((y+(x//32)*77)%128)<2)*60
    if kind=='bloco':
        row=y//32; bx=(x+(row%2)*32)%64; v=v+((row*7+((x+(row%2)*32)//64)*13)%5-2)*7-((y%32<2)|(bx<2))*45+((y%32==2)|(bx==2))*18
    if kind=='gelo': v=v+(np.abs(noise(8))<.014)*22+(np.abs(noise(16))<.01)*14-8
    if kind=='rocha': v=v+noise(16)*60-(np.abs(noise(8))<.02)*50
    if kind=='tecido': v=v-((x%8<1)|(y%8<1))*18
    if kind=='neve': v=v+8+(rng.random((n,n))>.996)*20
    b=io.BytesIO(); Image.fromarray(np.clip(v,0,255).astype(np.uint8)).convert('RGB').save(b,'PNG',optimize=True); return b.getvalue()
T={k:tex(k) for k in ['neve','gelo','rocha','madeira','bloco','tecido']}
def lin(c): return [((v/255)/12.92 if v<=10 else (((v/255)+.055)/1.055)**2.4) for v in c]
MATS={ # nome: (cor sRGB, textura, rugosidade, metal, emissivo sRGB)
 'neve':((240,246,255),'neve',.92,0,None),
 'bloco':((158,205,238),'bloco',.35,.05,(8,22,40)),
 'bloco_escuro':((92,138,196),'bloco',.4,.05,(4,10,26)),
 'gelo':((175,224,246),'gelo',.12,.1,(10,30,48)),
 'sombrio':((38,44,78),'bloco',.35,.2,(8,6,30)),
 'telhado':((44,46,104),'bloco',.45,.15,None),
 'cristal':((140,240,255),None,.1,0,(60,190,215)),
 'vitral':((255,214,140),None,.4,0,(235,165,80)),
 'vitral_frio':((170,140,255),None,.4,0,(110,90,220)),
 'rocha':((112,118,138),'rocha',.9,0,None),
 'madeira':((140,96,66),'madeira',.8,0,None),
 'tecido':((150,38,58),'tecido',.9,0,None),
 'tecido_azul':((52,34,104),'tecido',.9,0,None),
 'ouro':((226,184,96),None,.3,.7,None),
 'metal':((62,68,82),None,.45,.5,None),
 'folha':((44,92,80),'tecido',.9,0,None),
 'seco':((176,150,112),None,.9,0,None),
 'fruta':((205,52,62),None,.6,0,None),
 'luz':((255,196,110),None,.6,0,(255,150,60)),
}
MATS['pintado']=((255,255,255),'bloco',.45,.1,None); MATS['pano']=((255,255,255),'tecido',.9,0,None); MATS['liso']=((255,255,255),None,.6,.2,None)
FUSAO={'pintado':('bloco_escuro','telhado','sombrio'),'pano':('tecido','tecido_azul','folha'),'liso':('metal','ouro','seco','fruta')}
G={} # (grupo,material) -> [pos,nor,uv,idx,cor]
def setor(P):
    x=sum(p[0] for p in P)/3; y=min(p[1] for p in P); z=sum(p[2] for p in P)/3
    if y<-7 and max(p[1] for p in P)<-7: return 'subsolo'
    if abs(x)<31 and -29<z<34: return 'castelo'
    return 'ext_s' if z>0 else 'ext_n'
def tri_add(group,mat,P,sh=(1,1,1)):
    if group=='decoracao_visual':
        group='decor:'+setor(P)
        # materiais parecidos viram um só, com a cor gravada no vértice (menos draw calls)
        for destino,fontes in FUSAO.items():
            if mat in fontes:
                c=lin(MATS[mat][0]); sh=[tuple(np.array((k,k,k*.5+.5) if np.isscalar(k) else k)*c) for k in sh]; mat=destino; cor_pronta=True; break
        else: cor_pronta=False
    else: cor_pronta=False
    g=G.setdefault((group,mat),[[],[],[],[],[]])
    a,b,c=map(np.array,P); n=np.cross(b-a,c-a); l=np.linalg.norm(n)
    if l<1e-9: return
    n/=l; base=len(g[0])
    for p,k in zip((a,b,c),sh):
        g[0].append(p); g[1].append(n)
        ax=int(np.argmax(np.abs(n))); u,v=[(p[2],-p[1]),(p[0],p[2]),(p[0],-p[1])][ax]; g[2].append((u/4,v/4))
        g[4].append(k if cor_pronta else (k,k,k*.5+.5))
    g[3]+= [base,base+1,base+2]
def quad(gr,m,a,b,c,d,sh=(1,1,1,1)): tri_add(gr,m,(a,b,c),(sh[0],sh[1],sh[2])); tri_add(gr,m,(a,c,d),(sh[0],sh[2],sh[3]))
def box(gr,m,cx,cy,cz,sx,sy,sz):
    x0,x1,y0,y1,z0,z1=cx-sx/2,cx+sx/2,cy-sy/2,cy+sy/2,cz-sz/2,cz+sz/2
    k=.72 if sy>.8 else .92; s=(k,k,1,1)
    quad(gr,m,(x0,y1,z0),(x0,y1,z1),(x1,y1,z1),(x1,y1,z0))
    quad(gr,m,(x0,y0,z0),(x1,y0,z0),(x1,y0,z1),(x0,y0,z1))
    quad(gr,m,(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1),s)
    quad(gr,m,(x1,y0,z0),(x0,y0,z0),(x0,y1,z0),(x1,y1,z0),s)
    quad(gr,m,(x1,y0,z1),(x1,y0,z0),(x1,y1,z0),(x1,y1,z1),s)
    quad(gr,m,(x0,y0,z0),(x0,y0,z1),(x0,y1,z1),(x0,y1,z0),s)
def cone(gr,m,cx,y,cz,r,h,seg=7,jit=0,top=0,rot=0,lean=(0,0),low=.75):
    ring=[]
    for i in range(seg):
        a=-i/seg*math.tau+rot; k=r*(1+random.uniform(-jit,jit)); ring.append((cx+math.cos(a)*k,y,cz+math.sin(a)*k))
    ap=(cx+lean[0],y+h,cz+lean[1])
    up=[(ap[0]+(p[0]-cx)*top,y+h,ap[2]+(p[2]-cz)*top) for p in ring]
    for i in range(seg):
        j=(i+1)%seg
        if top: quad(gr,m,ring[i],ring[j],up[j],up[i],(low,low,1,1)); tri_add(gr,m,(up[i],up[j],ap))
        else: tri_add(gr,m,(ring[i],ring[j],ap),(low,low,1))
def blob(gr,m,cx,cy,cz,rx,ry,rz,seg=8,rings=4,jit=.18):
    V=[[(cx+math.cos(-i/seg*math.tau)*math.cos(l)*rx*k,cy+math.sin(l)*ry*k,cz+math.sin(-i/seg*math.tau)*math.cos(l)*rz*k) for i in range(seg) for k in [1+random.uniform(-jit,jit)]] for l in [-.35+(1.92)*t/rings for t in range(rings)]]
    for t in range(rings-1):
        for i in range(seg):
            j=(i+1)%seg; a=.7+.3*t/rings; b=.7+.3*(t+1)/rings
            quad(gr,m,V[t][i],V[t][j],V[t+1][j],V[t+1][i],(a,a,b,b))
    for i in range(seg): tri_add(gr,m,(V[-1][i],V[-1][(i+1)%seg],(cx,cy+ry*1.02,cz)))
# ---------- relevo ----------
SIZE=400; N=161
def smooth(a,b,x): t=min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t)
LAKE=(-66,20,22); HILL=(62,-52,38,14)
PLANOS=[(-82,-88,16),(44,98,5),(-48,-52,5),(72,8,5),(-70,82,8),(80,-38,8),(90,45,12),(-94,-49,11),(50,-98,12),(0,-108,11),(-70,82,8),(-84,70,5)]
def height(x,z):
    h=relevo(x,z)
    for a,b,r in PLANOS:  # terraplena os locais construídos
        d=math.hypot(x-a,z-b)
        if d<r+7: k=1-smooth(r,r+7,d); h=h*(1-k)+relevo(a,b)*k
    return h
def relevo(x,z):
    r=math.hypot(x,z)
    h=math.sin(x*.045)*math.cos(z*.038)*2.2+math.sin(x*.11+z*.07)*.7
    h*=smooth(44,72,r)
    d=math.hypot(x-HILL[0],z-HILL[1])
    if d<HILL[2]: 
        k=1-smooth(5,HILL[2],d); h=h*(1-k)+HILL[3]*k
    d=math.hypot(x-LAKE[0],z-LAKE[1])
    if d<LAKE[2]+12:
        k=1-smooth(LAKE[2]*.45,LAKE[2]+12,d); h=h*(1-k)-4*k
    e=smooth(125,185,max(r,max(abs(x),abs(z))))
    if abs(x)<=15 and abs(z)<=11: h=-.12
    h+=e*(18+14*abs(math.sin(x*.063+1)*math.cos(z*.057))+8*abs(math.sin(x*.17-z*.13)))
    return h
xs=np.linspace(-SIZE/2,SIZE/2,N)
H=np.array([[height(x,z) for x in xs] for z in xs],np.float32)
def terrain():
    pos=np.array([(xs[i],H[j,i],xs[j]) for j in range(N) for i in range(N)],np.float32)
    gz,gx=np.gradient(H,SIZE/(N-1))
    nor=np.dstack([-gx,np.ones_like(H),-gz]).reshape(-1,3); nor/=np.linalg.norm(nor,axis=1)[:,None]
    uv=pos[:,[0,2]]/8
    idx=[]
    for j in range(N-1):
        for i in range(N-1):
            a=j*N+i; idx+=[a,a+N,a+1,a+1,a+N,a+N+1]
    return [pos,nor,uv,idx]
t_=terrain()
cor=[]
for p,n in zip(t_[0],t_[1]):
    rocha=smooth(.34,.62,1-n[1]); fundo=smooth(0,-3.5,p[1]); caminho=1.0 if (abs(p[0])<5 and 10<p[2]<90) else 0
    m=1+random.uniform(-.03,.03)
    c=np.array([1,1,1.0])*(1-rocha)+np.array([.26,.29,.40])*rocha
    c=c*(1-fundo*.55)+np.array([.25,.5,.75])*fundo*.55
    c=c*(1-caminho*.22)+np.array([.55,.58,.66])*caminho*.22
    cor.append(np.clip(c*m,0,1))
G[('colisao_chao','neve')]=t_+[np.array(cor,np.float32)]
# fundação fechada
B=-22
edge=[(i,0) for i in range(N)]+[(N-1,j) for j in range(1,N)]+[(i,N-1) for i in range(N-2,-1,-1)]+[(0,j) for j in range(N-2,0,-1)]
for k in range(len(edge)):
    (i,j),(p,q)=edge[k],edge[(k+1)%len(edge)]
    quad('decoracao_visual','rocha',(xs[i],B,xs[j]),(xs[i],float(H[j,i]),xs[j]),(xs[p],float(H[q,p]),xs[q]),(xs[p],B,xs[q]))
s=SIZE/2; quad('decoracao_visual','rocha',(-s,B,-s),(s,B,-s),(s,B,s),(-s,B,s))

# ---------- castelo ----------
walls=[]; PISOS=[]; TOCHAS=[]; FUMACA=[]
D='decoracao_visual'
def col(cx,y,cz,sx,sy,sz): walls.append((cx,y+sy/2,cz,sx,sy,sz))
def wall(cx,cz,sx,sz,h=8,y=0,m='bloco'):
    box(D,m,cx,y+h/2,cz,sx,h,sz); col(cx,y,cz,sx,h,sz)
def solid(m,cx,y,cz,sx,sy,sz):
    box(D,m,cx,y+sy/2,cz,sx,sy,sz); col(cx,y,cz,sx,sy,sz)
def icicles(x0,z0,x1,z1,y,n,L=1.1):
    for i in range(n):
        t=(i+random.random()*.6)/n; h=random.uniform(.25,L); x,z=x0+(x1-x0)*t,z0+(z1-z0)*t
        cone(D,'gelo',x,y,z,.13,-h,4,low=1) if False else inv(x,y,z,.12,h)
def inv(x,y,z,r,h):
    ring=[(x+math.cos(i/4*math.tau)*r,y,z+math.sin(i/4*math.tau)*r) for i in range(4)]
    for i in range(4): tri_add(D,'gelo',(ring[i],ring[(i+1)%4],(x,y-h,z)))
def cluster(x,y,z,s=1,n=6,m='cristal'):
    for i in range(n):
        a=random.uniform(0,math.tau); d=random.uniform(0,.8)*s if i else 0
        cone(D,m if i%2==0 else 'gelo',x+math.cos(a)*d,y-.2,z+math.sin(a)*d,(.28 if i else .45)*s,random.uniform(.8,2)*s*(1 if i else 1.5),6,0,.65,lean=(math.cos(a)*d*.7,math.sin(a)*d*.7))
def tower(x,z,r,h,seg=8,y=0,solid_=True):
    cone(D,'bloco_escuro',x,y,z,r*1.18,1.4,seg,0,.87)
    cone(D,'bloco',x,y,z,r,h,seg,0,.9)
    for k in (h*.48,h*.97): cone(D,'neve',x,y+k,z,r*1.12,.45,seg,0,1)
    cone(D,'bloco_escuro',x,y+h,z,r*1.14,.9,seg,0,1.04)
    for i in range(seg):
        a=(i+.5)/seg*math.tau; px,pz=x+math.cos(a)*r*1.1,z+math.sin(a)*r*1.1
        box(D,'bloco',px,y+h+1.25,pz,.55,.75,.55); box(D,'neve',px,y+h+1.7,pz,.65,.18,.65); inv(px,y+h,pz,.13,random.uniform(.5,1.4))
    cone(D,'telhado',x,y+h+.9,z,r*1.02,r*3.1,seg,0,0)
    cone(D,'neve',x,y+h+.9+r*2.05,z,r*.39,r*1.1,seg,.08,0)
    cone(D,'ouro',x,y+h+.7+r*3.1,z,.12,1.3,4); blob(D,'cristal',x,y+h+2.1+r*3.1,z,.32,.5,.32,6,3,0)
    for lvl in (.28,.66):
        for i in range(4):
            a=i/4*math.tau+math.pi/4*0; rr=r*(1-.1*lvl)*math.cos(math.pi/seg)+.03
            wx,wz=x+math.cos(a)*rr,z+math.sin(a)*rr; wy=y+h*lvl
            sx,sz=(.14,.62) if abs(math.cos(a))>.5 else (.62,.14)
            box(D,'vitral',wx,wy+.6,wz,sx,1.2,sz); cone(D,'vitral',wx,wy+1.2,wz,.31,.5,4,rot=math.pi/4)
            box(D,'neve',wx,wy-.08,wz,sx*1.5,.16,sz*1.25)
    if solid_: col(x,y,z,r*1.8,h,r*1.8)
def arch(cx,cz,w,spring,rise,axis='x',m='gelo',th=.5,dp=.8):
    n=14
    def P(i,dy,d):
        t=i/n*2-1; u=t*w/2; yy=spring+rise*(1-abs(t)**1.7)+dy
        return (cx+u,yy,cz+d) if axis=='x' else (cx+d,yy,cz+u)
    for i in range(n):
        a_,b_,c_,e_=-th/2,th/2,-dp/2,dp/2
        faces=[(P(i,a_,e_),P(i+1,a_,e_),P(i+1,b_,e_),P(i,b_,e_)),(P(i+1,a_,c_),P(i,a_,c_),P(i,b_,c_),P(i+1,b_,c_)),(P(i,b_,e_),P(i+1,b_,e_),P(i+1,b_,c_),P(i,b_,c_)),(P(i,a_,c_),P(i+1,a_,c_),P(i+1,a_,e_),P(i,a_,e_))]
        for f in faces: quad(D,m,*(f if axis=='x' else f[::-1]))
def window(x,y,z,face,m='vitral'):
    along=face=='z'
    def b(mm,du,dy,w,h,d): box(D,mm,x+(du if along else 0),y+dy,z+(0 if along else du),w if along else d,h,d if along else w)
    b(m,0,1.1,1.1,2.2,.12); b('metal',0,1.1,.07,2.2,.18); b('metal',0,1.3,1.1,.07,.18)
    for s_ in(-1,1): b('gelo',s_*.66,1.1,.18,2.3,.3)
    for i in range(4): b(m,0,2.3+i*.2,1.0-i*.26,.2,.12); b('gelo',-(.66-i*.14),2.35+i*.2,.2,.22,.3); b('gelo',(.66-i*.14),2.35+i*.2,.2,.22,.3)
    b('neve',0,-.08,1.7,.2,.5)
def banner(x,y,z,face,m='tecido_azul'):
    a=face=='z'
    def b(mm,du,dy,w,h): box(D,mm,x+(du if a else 0),y+dy,z+(0 if a else du),w if a else .07,h,.07 if a else w)
    b('ouro',0,.05,1.5,.12); b(m,0,-1.3,1.2,2.6)
    for s_ in(-.36,.36): b(m,s_,-2.8,.45,.45)
    for i in range(5): w=.5-abs(i-2)*.2; b('ouro',0,-.8-i*.16,w+.06,.16)
def tocha(x,y,z):
    box(D,'metal',x,y-.25,z,.14,.5,.14); box(D,'ouro',x,y+.02,z,.28,.12,.28); TOCHAS.append((x,y+.25,z))

box(D,'madeira',0,-.07,0,28,.18,20)
wall(0,-10,28.6,.6); wall(-14,0,.6,20); wall(14,0,.6,20)
wall(-8.2,10,12.2,.6); wall(8.2,10,12.2,.6); box(D,'bloco',0,6,10,4.2,4,.6)
for s_ in(-1,1): solid('gelo',s_*1.85,0,10.1,.5,4,.8)
arch(0,10.35,3.4,3.1,1.1,'x','ouro',.22,.3); arch(0,10.45,4.4,3.3,1.7,'x','gelo',.45,.5)
blob(D,'cristal',0,5.7,10.5,.35,.55,.25,6,3,0)
for x in(-5,5):
    wall(x,-7.5,.4,5); wall(x,0,.4,6); wall(x,7.5,.4,5)
    for zc in(-4,4):
        box(D,'bloco',x,6,zc,.4,4,2); arch(x,zc,2.2,3.1,.8,'z','ouro',.14,.55)
wall(9.5,0,9,.4)
# teto, nervuras, lustres
box(D,'madeira',0,8.15,0,29.4,.3,21.4)
for z in(-6,-1,4,8.5):
    arch(0,z,9.6,5.6,2.1,'x','gelo',.28,.35)
    for s_ in(-4.65,4.65): box(D,'gelo',s_,2.8,z,.3,5.6,.35)
for x in(-4.35,4.35):
    for z in(-1.6,1.6): cone(D,'bloco_escuro',x,0,z,.45,.5,8,0,.8); cone(D,'gelo',x,.4,z,.28,5.4,8,0,.85); cone(D,'ouro',x,5.7,z,.45,.35,8,0,1.2); col(x,0,z,.6,6,.6)
for z in(-3.5,4.5):
    box(D,'metal',0,7.2,z,.07,1.7,.07)
    for i in range(10):
        a=i/10*math.tau; px,pz=math.cos(a)*1.2,z+math.sin(a)*1.2
        box(D,'ouro',px,6.35,pz,.42,.1,.42); box(D,'luz',px,6.55,pz,.09,.26,.09); inv(px,6.3,pz,.1,random.uniform(.3,.7))
    blob(D,'cristal',0,6.1,z,.3,.45,.3,6,3,0)
# janelas externas e internas
for x in(-11,-7.5,7.5,11):
    window(x,2.6,10.35,'z'); window(x,2.6,9.66,'z'); window(x,2.6,-10.35,'z','vitral_frio'); window(x,2.6,-9.66,'z','vitral_frio')
for z in(-6.5,0,6.5):
    for x in(-14,14): window(x+.35*(1 if x>0 else -1),2.6,z,'x'); window(x-.34*(1 if x>0 else -1),2.6,z,'x')
for x in(-3.2,3.2): banner(x,6,-9.62,'z'); tocha(x,2.4,-9.5)
for z in(-1,1.2): banner(-4.74,4.9,z*5.8,'x','tecido'); banner(4.74,4.9,z*5.8,'x','tecido')
for x in(-2.8,2.8): banner(x,6.6,10.4,'z'); tocha(x,2.4,10.75)
# salão: lareira, trono, mesa posta, estante
solid('rocha',0,0,-9.2,3.6,1.5,1); box(D,'rocha',0,4.8,-9.45,1.8,6.6,.5); box(D,'madeira',0,1.6,-9,4,.22,1.2)
box(D,'metal',0,.6,-8.7,2,.9,.06)
for i in range(7): cone(D,'luz',-.65+i*.22,.25,-8.62,.13,random.uniform(.3,.75),4)
for i in range(3): box(D,'madeira',-.4+i*.4,.2,-8.6,.55,.16,.2)
blob(D,'cristal',0,2.05,-9,.22,.36,.22,6,3,0)
box(D,'bloco_escuro',3,.08,-8.7,2.2,.16,1.8); solid('gelo',3,0,-9.15,1.1,.75,.8); box(D,'tecido_azul',3,.8,-9.05,.95,.1,.65); box(D,'gelo',3,1.7,-9.5,1.25,2,.2)
for i,hh in enumerate([.7,1.2,.7]): cone(D,'cristal',2.55+i*.45,2.6,-9.5,.18,hh,5)
for s_ in(-.62,.62): box(D,'ouro',3+s_,.95,-9.05,.16,.12,.8)
box(D,'tecido',0,.04,-4.5,5.4,.03,3.8); box(D,'ouro',0,.045,-4.5,4.8,.03,3.2); box(D,'tecido',0,.05,-4.5,4.5,.03,2.9)
box(D,'tecido_azul',0,.035,6.8,2,.03,6)
box(D,'madeira',0,.82,2,3.8,.12,1.5); box(D,'tecido',0,.89,2,3.9,.02,.55)
for x in(-1.6,1.6):
    for z in(1.5,2.5): box(D,'madeira',x,.4,z,.16,.8,.16)
col(0,0,2,3.6,.9,1.4)
for z in(.65,3.35):
    box(D,'madeira',0,.48,z,3.6,.1,.45)
    for x in(-1.5,1.5): box(D,'madeira',x,.22,z,.12,.44,.4)
for i in range(8):
    x=-1.5+i*.43; z=1.55 if i%2 else 2.45
    cone(D,'metal',x,.88,z,.17,.04,8,0,1.1); cone(D,'ouro',x+.18,.88,z+(.12 if i%2 else -.12),.055,.17,6,0,1.2)
for x in(-.9,0,.9): box(D,'ouro',x,.92,2,.12,.06,.12); box(D,'luz',x,1.12,2,.07,.32,.07)
blob(D,'seco',.45,1,2,.28,.17,.2,7,3,.1); blob(D,'fruta',-.45,.97,2.05,.14,.13,.14,6,3,.2)
def estante(x,z,face):
    a=face=='x'; solid('madeira',x,0,z,.6 if a else 3,3,3 if a else .6)
    s_=1 if (x<0 if a else z<0) else -1
    for i in range(44):
        u=-1.3+(i%11)*.25; yy=.35+(i//11)*.65; h=random.uniform(.3,.5)
        box(D,random.choice(['tecido','folha','tecido_azul','seco','ouro']),x+(s_*.32 if a else u),yy+h/2,z+(u if a else s_*.32),.08 if a else .18,h,.18 if a else .08)
estante(-4.5,-7.4,'x'); estante(-8,9.35,'z')
# dormitório
CAMAS=(-7.6,-4.6,-1.6,1.4,4.4)
for z in CAMAS:
    solid('madeira',-12,0,z,2.5,.42,1.35); box(D,'neve',-12,.5,z,2.35,.16,1.25); box(D,random.choice(['tecido','tecido_azul','folha']),-11.6,.62,z,1.65,.14,1.3); box(D,'neve',-12.9,.66,z,.42,.18,.85)
    box(D,'madeira',-13.28,.8,z,.14,1.4,1.4); box(D,'madeira',-10.75,.55,z,.12,.75,1.4)
    solid('madeira',-13.1,0,z+1.25,.7,.65,.6); box(D,'luz',-13.1,.84,z+1.25,.12,.28,.12)
    box(D,'tecido',-9.7,.03,z,1.4,.03,1.1)
solid('madeira',-13.1,0,7.5,.9,2.6,2); box(D,'ouro',-12.62,1.3,7.35,.05,.2,.08); box(D,'ouro',-12.62,1.3,7.65,.05,.2,.08)
box(D,'madeira',-8,.95,8.4,2.4,.12,1)
for x in(-9,-7): box(D,'madeira',x,.45,8.4,.14,.9,.8)
col(-8,0,8.5,2.4,1,1); box(D,'seco',-8.1,1.03,8.2,.7,.05,.5); box(D,'luz',-7.2,1.2,8.5,.12,.3,.12); blob(D,'cristal',-8.8,1.2,8.5,.18,.22,.18,6,3,0)
# cozinha
solid('rocha',13,0,-6,1.4,1,4); box(D,'rocha',13.4,4.6,-5,.7,6.8,1.4); box(D,'luz',12.28,.5,-5,.06,.4,.8)
for z in(-7.2,-6.2): cone(D,'metal',12.9,1,z,.36,.55,9,0,1.15); cone(D,'ouro',12.9,1.55,z,.4,.07,9,0,1)
box(D,'madeira',8.5,.86,-5,2.5,.14,1.5); col(8.5,0,-5,2.4,.9,1.4)
for x in(7.5,9.5):
    for z in(-5.55,-4.45): box(D,'madeira',x,.4,z,.14,.8,.14)
for i in range(5): blob(D,random.choice(['fruta','seco','folha']),7.7+i*.4,1.04,-5+random.uniform(-.4,.4),.15,.13,.15,6,3,.2)
for i in range(6):
    x=6.2+i*1.1; solid('madeira',x,0,-9.2,.95,.95,.9); box(D,'ouro',x,.65,-8.73,.25,.07,.05)
    cone(D,'seco',x,.95,-9.2,.25,.5,8,0,.7); box(D,'madeira',x,2.4,-9.55,1,.08,.35); blob(D,'tecido',x,2.56,-9.55,.13,.15,.13,6,3,.05)
for i in range(16): x=6+i*.45; box(D,'seco',x,6.7,-4,.03,1,.03); inv(x,6.3,-4,.0,0); blob(D,random.choice(['folha','fruta','seco']),x,5.95,-4,.14,.3,.14,5,3,.35)
box(D,'madeira',9.4,7.2,-4,7.6,.12,.12)
# estufa
for x in(7.5,10,12.5):
    solid('madeira',x,0,5.5,1.2,.55,6); box(D,'rocha',x,.57,5.5,1,.06,5.8)
    for k in range(12):
        zz=2.8+k*.49; cx=x+random.uniform(-.25,.25); h=random.uniform(.25,.7)
        cone(D,'folha',cx,.55,zz,.24,h,5,.3); 
        for l in range(2): blob(D,random.choice(['fruta','ouro','vitral_frio','folha']),cx+random.uniform(-.2,.2),.65+random.random()*h*.7,zz+random.uniform(-.15,.15),.07,.07,.07,5,2,0)
    box(D,'luz',x,3.6,5.5,.12,.08,5)
    for zz in(3,8): box(D,'metal',x,5.8,zz,.04,4.4,.04)
# torre central e torres do castelo principal
cone(D,'neve',0,8.3,0,17.7,.5,4,0,.97,math.pi/4) if False else box(D,'neve',0,8.45,0,29.2,.3,21.2)
for x in range(-14,15,2):
    for z in(-10.55,10.55): box(D,'bloco',x,9,z,1,.9,.5); box(D,'neve',x,9.52,z,1.1,.16,.6)
for z in range(-8,9,2):
    for x in(-14.55,14.55): box(D,'bloco',x,9,z,.5,.9,1); box(D,'neve',x,9.52,z,.6,.16,1.1)
icicles(-14.5,10.75,14.5,10.75,8.1,60); icicles(-14.5,-10.75,14.5,-10.75,8.1,40); icicles(14.75,-10,14.75,10,8.1,30); icicles(-14.75,-10,-14.75,10,8.1,30)
for sx in(-1,1):
    tower(sx*14.6,10.4,2.1,16); tower(sx*14.6,-10.4,2.5,22)
    tower(sx*8,-3,2.4,15,8,8,False); tower(sx*5.2,5,1.4,10,6,8,False)
tower(0,-2,5.2,18,10,8,False); tower(0,-2,3,11,8,28,False)
for sx,sz in[(-1,-1),(-1,1),(1,-1),(1,1)]: tower(sx*5.2,-2+sz*5.2*.7,1.05,12 if sz<0 else 9,6,17,False)
CRISTAL_Y=64
blob(D,'cristal',0,CRISTAL_Y,-2,1.4,2.6,1.4,8,4,0); inv(0,CRISTAL_Y-.6,-2,.9,2.4)
for i in range(8):
    a=i/8*math.tau; cone(D,'cristal',math.cos(a)*3.4,CRISTAL_Y-2.5,-2+math.sin(a)*3.4,.35,2.2,5,lean=(math.cos(a)*1.1,math.sin(a)*1.1))
for s_ in(-1,1):
    for z in(-6,0,6):
        cone(D,'bloco',s_*15.4,0,z+3.2,.8,6.8,4,0,.35,math.pi/4,(-s_*.9,0)); cluster(s_*16.6,0,z+3.2,.5,4)
FUMACA+= [(13.4,9.4,-5),(0,9.2,-9.4)]
box(D,'rocha',13.4,8.9,-5,.9,1.2,.9); box(D,'rocha',0,8.9,-9.4,1,1.1,.8)
# escadaria de entrada
for i,w in enumerate([5.6,4.8]): box(D,'gelo',0,-.06+i*.03,11.6-i*.6,w,.14,.8)
# ---------- muralha, portão, passadiços ----------
def rampart(cx,cz,sx,sz,crest):
    wall(cx,cz,sx,sz,4.5,0,'bloco'); box(D,'neve',cx,4.52,cz,sx-.2,.05,sz-.2)
    PISOS.append((cx-sx/2,cx+sx/2,cz-sz/2,cz+sz/2,4.5,4.5,'x'))
    ax,v=crest
    n=int((sx if ax=='x' else sz)/1.6)
    for i in range(n):
        t=-(sx if ax=='x' else sz)/2+.8+i*1.6
        if ax=='x': box(D,'bloco',cx+t,5.35,v,.9,.7,.35); box(D,'neve',cx+t,5.76,v,1,.14,.45)
        else: box(D,'bloco',v,5.35,cz+t,.35,.7,.9); box(D,'neve',v,5.76,cz+t,.45,.14,1)
    if ax=='x': wall(cx,v,sx,.3,.55,4.5,'bloco_escuro'); icicles(cx-sx/2,v+.25,cx+sx/2,v+.25,4.5,int(sx*1.4),.9)
    else: wall(v,cz,.3,sz,.55,4.5,'bloco_escuro'); s_=1 if v>0 else -1; icicles(v+.25*s_,cz-sz/2,v+.25*s_,cz+sz/2,4.5,int(sz),.9)
rampart(25.75,2,2.5,52,('z',27)); rampart(-25.75,2,2.5,52,('z',-27))
rampart(-14.75,26.75,19.5,2.5,('x',28)); rampart(14.75,26.75,19.5,2.5,('x',28))
box(D,'bloco',0,4.2,26.75,10,.6,2.5); col(0,3.9,26.75,10,.6,2.5); box(D,'neve',0,4.52,26.75,9.8,.05,2.3); PISOS.append((-5,5,25.5,28,4.5,4.5,'x'))
for x in range(-4,5,2): box(D,'bloco',x,5.35,28,.9,.7,.35); box(D,'neve',x,5.76,28,1,.14,.45)
wall(0,28,10,.3,.55,4.5,'bloco_escuro')
wall(0,-24.5,54,1.4,5.5,0,'bloco')
for x in range(-26,27,2): box(D,'bloco',x,5.9,-24.5,1,.8,1.4); box(D,'neve',x,6.36,-24.5,1.1,.16,1.5)
icicles(-26,-23.7,26,-23.7,5.4,60)
for x in(-27.5,27.5): tower(x,-25,3,12); tower(x,28.5,3,12,8,0,False); col(x+(1.5 if x>0 else -1.5),0,29,2.5,12,4)
for s_ in(-1,1):
    tower(s_*6.4,29.4,1.7,9,8,0,False); col(s_*6.4,0,29.6,2.6,9,2.4)
    solid('gelo',s_*4.8,0,28.2,.7,4,1); banner(s_*6.4,7,31.2,'z'); tocha(s_*4.3,2.8,28.9)
arch(0,28.4,9,3.2,1.2,'x','ouro',.25,.4)
for i in range(11): inv(-4+i*.8,3.9+1.2*(1-abs(i/5-1)**1.7)-.2,28.3,.14,random.uniform(.3,.8))
blob(D,'cristal',0,5.9,28.4,.45,.7,.35,6,3,0)
# escada leste até o passadiço
PISOS.append((22.4,24.6,-14,4,4.5,0,'z')); PISOS.append((22.4,24.6,-17,-14,4.5,4.5,'x'))
for i in range(24):
    z=4-(i+.5)*.75; h=4.5*(i+1)/24
    box(D,'bloco_escuro',23.4,h/2,z,2.2,h,.76); box(D,'neve',23.4,h+.02,z,2.1,.04,.5)
    if h>1.1: col(23.4,0,z,2.2,h-.8,.75)
box(D,'bloco_escuro',23.4,2.25,-15.5,2.2,4.5,3); col(23.4,0,-15.5,2.2,4,3)
for z in(-20,-6,10,20):
    for x in(-24.4,24.4):
        if not(x>0 and -17<z<5): banner(x,4,z,'x'); tocha(x+(-.15 if x>0 else .15),2.4,z+2)
for x in(-18,-10,10,18): banner(x,4,25.4,'z','tecido'); tocha(x+2,2.4,25.3)
# ---------- portão levadiço (nó separado) ----------
for i in range(17): x=-4.2+i*.525; box('porta_portao','metal',x,2.1,28.2,.16,3.9,.18); cone('porta_portao','gelo',x,.02,28.2,.1,.3,4)
for y in(.7,1.9,3.1): box('porta_portao','sombrio',0,y,28.2,8.8,.22,.26)
for s_ in(-1,1): cone('porta_portao','cristal',s_*.5,1.7,28.4,.35,1.2,5,lean=(s_*.5,0))
blob('porta_portao','cristal',0,2,28.4,.5,.7,.3,8,4,0)
# ---------- pátio ----------
for i in range(15): solid('madeira',-17,(i//5)*.32,-3+(i%5)*.9,2,.3,.4)
box(D,'neve',-17,1.0,-1.2,2.1,.12,4.4); cone(D,'madeira',-19.5,0,1.2,.4,.55,8,0,.9); box(D,'metal',-19.4,.72,1.2,.35,.18,.06); box(D,'madeira',-19.6,.66,1.2,.5,.05,.05)
solid('madeira',8,0,16,3,.5,1.1); box(D,'metal',8,.06,15.4,3.6,.12,.1); box(D,'metal',8,.06,16.6,3.6,.12,.1); blob(D,'tecido',7.4,.65,16,.7,.35,.45,7,3,.2); box(D,'seco',8.8,.75,16,.8,.5,.8)
solid('madeira',-7,0,16,.3,3,.3); box(D,'madeira',-7,3,16.2,.3,.2,.8); cone(D,'ouro',-7,2.3,16.45,.35,.55,9,0,.45)
# poço
for i in range(12): a=i/12*math.tau; box(D,'rocha',-13+math.cos(a)*1.1,.45,21+math.sin(a)*1.1,.55,.9,.55)
col(-13,0,21,2.2,.9,2.2); box(D,'metal',-13,.3,21,1.6,.1,1.6)
for s_ in(-1.2,1.2): box(D,'madeira',-13+s_,1.4,21,.18,2.8,.18)
cone(D,'telhado',-13,2.7,21,1.9,1.2,4,rot=math.pi/4); cone(D,'neve',-13,3.35,21,.93,.6,4,rot=math.pi/4); box(D,'madeira',-13,2.2,21,2.4,.12,.12)
# fonte congelada
cone(D,'bloco',13,0,21,2.2,.6,12,0,1.05); cone(D,'gelo',13,.6,21,2.05,.04,12,0,1); cone(D,'bloco',13,.6,21,.4,1.4,8,0,.8); cone(D,'bloco',13,2,21,1,.25,10,0,1.2); cluster(13,2.4,21,.65,7); col(13,0,21,3.8,1,3.8)
for i in range(18): a=i/18*math.tau; inv(13+math.cos(a)*1.1,2.05,21+math.sin(a)*1.1,.11,random.uniform(.4,1.3))
# barraca e lanternas de gelo
solid('madeira',19,0,-20,3.4,1,1.2)
for x in(17.4,20.6): box(D,'madeira',x,1.4,-19.4,.14,2.8,.14); box(D,'madeira',x,1.5,-21,.14,3,.14)
for i in range(7): box(D,'tecido' if i%2 else 'neve',17.5+i*.5,2.85,-20.2,.5,.12,2.1)
for i in range(9): blob(D,random.choice(['fruta','seco','folha','cristal']),17.7+i*.33,1.13,-20,.14,.14,.14,6,3,.15)
for x,z in[(-10,23),(-20,15),(20,15),(18,23)]: cluster(x,0,z,.8,6); col(x,0,z,1.2,1.5,1.2)
# esculturas de gelo
for x,z in[(-6,22.5),(6,22.5)]:
    solid('bloco_escuro',x,0,z,1.4,.8,1.4); blob(D,'gelo',x,1.4,z,.5,.75,.5,8,4,.05); blob(D,'gelo',x,2.4,z,.34,.34,.34,8,4,0)
    for s_ in(-1,1): cone(D,'gelo',x+s_*.3,1.6,z,.25,1.5,4,lean=(s_*.9,0))
# caminho com lampiões
for z in range(34,92,9):
    for x in(-5,5):
        y=height(x,z); cone(D,'rocha',x,y-.2,z,.35,.5,6,0,.7); box(D,'metal',x,y+1.2,z,.12,2.2,.12); box(D,'vitral',x,y+2.45,z,.32,.42,.32); cone(D,'metal',x,y+2.66,z,.32,.28,4,rot=math.pi/4); cone(D,'neve',x,y+2.84,z,.14,.14,4,rot=math.pi/4); col(x,y,z,.3,2.5,.3)
        if z%2==0: TOCHAS.append((x,y+2.45,z))
# ---------- mirante ----------
hx,hz,hy=HILL[0],HILL[1],HILL[3]
for a in range(0,360,30):
    if a in(120,150): continue
    px,pz=hx+math.cos(math.radians(a))*5.5,hz+math.sin(math.radians(a))*5.5
    cone(D,'bloco',px,hy-.4,pz,.45,1.8,6,0,.8); blob(D,'neve',px,hy+1.35,pz,.45,.28,.45,6,3,.1); col(px,hy,pz,.8,1.4,.8)
    if a%90==0: cluster(px,hy+1.4,pz,.35,3)
solid('bloco_escuro',hx,hy,hz,.8,.5,.8); box(D,'metal',hx,hy+.9,hz,.16,1,.16)
for i in range(7): box(D,'ouro' if i%3==0 else 'metal',hx,hy+1.35+i*.1,hz+.5-i*.22,.34-i*.015,.34-i*.015,.26)
for i in range(24): a=i/24*math.tau; box(D,'ouro',hx+math.cos(a)*3,hy+.04,hz+math.sin(a)*3,.3,.04,.3)
# ---------- gruta ----------
gx,gz=48,55; gy=height(gx,gz)
NT,NP=40,8
def dome(i,j,k):
    a=i/NT*math.tau; e=j/NP*math.pi/2
    n=1+.09*math.sin(a*5+j*1.7)+.06*math.sin(a*11-j*3.1)
    r=(8.6*k)*n
    return (gx+math.cos(a)*math.cos(e)*r, gy-.6+math.sin(e)*(7.4*k)*n, gz+math.sin(a)*math.cos(e)*r)
def aberto(i,j): return 65<=((i+.5)/NT*360)<=115 and j<4
for i in range(NT):
    for j in range(NP):
        if aberto(i,j): continue
        o=[dome(i,j,1.18),dome(i+1,j,1.18),dome(i+1,j+1,1.18),dome(i,j+1,1.18)]
        n_=[dome(i,j,1),dome(i+1,j,1),dome(i+1,j+1,1),dome(i,j+1,1)]
        quad(D,'neve' if j>=4 else 'rocha',o[0],o[3],o[2],o[1])
        quad(D,'rocha',n_[0],n_[1],n_[2],n_[3],(.55,.55,.7,.7))
        for di,e0,e1 in[(-1,0,3),(1,2,1)]:
            if aberto((i+di)%NT,j): quad(D,'gelo',o[e0],o[e1],n_[e1],n_[e0]); quad(D,'gelo',n_[e0],n_[e1],o[e1],o[e0])
        if j==4 and aberto(i,3): quad(D,'gelo',o[0],o[1],n_[1],n_[0]); quad(D,'gelo',n_[0],n_[1],o[1],o[0])
    if not aberto(i,0):
        p=dome(i+.5,0,1.09); walls.append((p[0],gy+2,p[2],1.7,6,1.7))
    if aberto(i,3):
        p=dome(i+.5,4,1.1); inv(p[0],p[1],p[2],.22,random.uniform(.6,1.7))
for s_ in(-1,1):
    x=gx+s_*4.6; z=gz+8.6; blob(D,'rocha',x,gy+.6,z,1.3,2,1.3,9,5,.2); blob(D,'neve',x,gy+2.4,z,.9,.5,.9,9,3,.15); cluster(x+s_*1.4,gy,z+.6,.7,5); col(x,gy,z,2,3,2)
    tocha(gx+s_*3,gy+2.1,gz+8.2)
for i in range(26): a=random.uniform(0,math.tau); r=random.uniform(1,5.5); inv(gx+math.cos(a)*r,gy+5.1-r*.15,gz+math.sin(a)*r,.16,random.uniform(.5,1.5))
for x,z,s_ in[(-5,-2,.9),(-3,-5,.7),(0,-6,1.1),(3.5,-4.5,.7),(5,-1,.9)]: cluster(gx+x,gy,gz+z,s_,6); col(gx+x,gy,gz+z,.9,2,.9)
for i in range(9): a=random.uniform(0,math.tau); blob(D,'rocha',gx+math.cos(a)*6,gy,gz+math.sin(a)*6 if math.sin(a)<.5 else gz-4,.5,.35,.5,7,3,.3)
solid('madeira',gx-5,gy,gz+1.5,1,.5,1); blob(D,'luz',gx-5,gy+.7,gz+1.5,.15,.22,.15,6,3,0)

# píer
for i in range(15): x=-46.2+i*.62; box(D,'madeira',x,-.72,20,.56,.14,2.2)
for x in(-46,-42,-38):
    for z in(19,21): cone(D,'madeira',x,-3.6,z,.18,3.4,6,0,1)
box(D,'madeira',-45.5,.1,20.9,.09,1.6,.09); box(D,'seco',-39,-.45,19.4,.5,.4,.5)
# ---------- domínio do Regente ----------
def espinho(x,z,s,lx,lz,y=None):
    y=height(x,z) if y is None else y
    cone(D,'sombrio',x,y-.5,z,.9*s,4.6*s,5,.25,0,lean=(lx*s,lz*s),low=.45)
    for k in range(2):
        a=random.uniform(0,math.tau); cone(D,'cristal' if k else 'sombrio',x+math.cos(a)*s,y-.4,z+math.sin(a)*s,.35*s,2*s,5,.2,0,lean=(math.cos(a)*s,math.sin(a)*s))
for i in range(64):
    a=i/64*math.tau; x,z=math.cos(a)*40+random.uniform(-2,2),2+math.sin(a)*40+random.uniform(-2,2)
    if (abs(x)<9 and z>0) or math.hypot(x+66,z-20)<34: continue
    s=random.uniform(.7,1.5); espinho(x,z,s,math.cos(a)*1.6,math.sin(a)*1.6); col(x,height(x,z),z,1.2*s,3,1.2*s)
for z in(38,48,58):
    for s_ in(-1,1):
        x=s_*8; y=height(x,z); solid('sombrio',x,y,z,1.2,1,1.2); blob(D,'gelo',x,y+1.7,z,.45,.75,.38,8,4,.12); blob(D,'gelo',x,y+2.6,z,.3,.32,.3,8,4,.1); espinho(x+s_*1.6,z,.55,s_,0)
for x,z in[(-12,15),(12,15),(-21,23),(21,23),(-21,-21),(21,-21)]: espinho(x,z,.7,(1 if x>0 else -1)*.5,0,0); col(x,0,z,1,3,1)
for i in range(13): a=i/12*math.pi; box(D,'sombrio',3+math.cos(a)*1.35,1.6+math.sin(a)*2.4,-9.6,.35,.5,.25); cone(D,'cristal',3+math.cos(a)*1.55,1.6+math.sin(a)*2.65,-9.6,.12,.7,4,lean=(math.cos(a)*.6,0))
for x,z in[(1.4,-9.1),(4.7,-9.1)]: cluster(x,0,z,.5,5)
# acampamento dos rebeldes (zona segura)
def tenda(x,z,m):
    y=height(x,z); cone(D,m,x,y,z,2.1,2.6,6,0,0); cone(D,'neve',x,y+1.8,z,.68,.85,6,0,0); box(D,'sombrio',x,y+.7,z+1.65,.8,1.4,.1); col(x,y,z,2.8,2.4,2.8)
tenda(-9,72,'seco'); tenda(9,74,'tecido'); tenda(-7,82,'folha')
cy_=height(0,72)
for i in range(9): a=i/9*math.tau; blob(D,'rocha',math.cos(a)*.9,cy_,72+math.sin(a)*.9,.28,.22,.28,6,3,.2)
for i in range(5): cone(D,'luz',random.uniform(-.35,.35),cy_,72+random.uniform(-.35,.35),.22,random.uniform(.5,1.1),5)
TOCHAS.append((0,cy_+.8,72)); FUMACA.append((0,cy_+1.2,72))
for x,z in[(-3,72),(3,72),(0,75)]: box(D,'madeira',x,height(x,z)+.25,z,1.8 if x==0 else .5,.4,.5 if x==0 else 1.8)
# arco de entrada do reino
for s_ in(-1,1):
    x=s_*6.5; y=height(x,92); cone(D,'sombrio',x,y-.5,92,1.5,9,6,.1,.45); cluster(x,y+8.5,92,.8,5); col(x,y,92,2.2,8,2.2); tocha(x-s_*1.2,y+3,93)
arch(0,92,12,height(0,92)+7,3,'x','gelo',.7,1); blob(D,'cristal',0,height(0,92)+10.6,92,.7,1.1,.5,8,4,0)

# ---------- prisão, laboratório e lago: detalhes ----------
Y=-16
def corrente(x,z,n=9,y=Y+6):
    for i in range(n): box(D,'metal',x,y-i*.28,z,.12 if i%2 else .05,.2,.05 if i%2 else .12)
    box(D,'metal',x,y-n*.28-.1,z,.4,.1,.4)
for x in(-3.4,3.4):
    for z in(9,12.5,16,19.5): corrente(x,z,random.randint(7,12))
for x in(-10.6,10.6):
    for z in(9,11,16,18):
        for k in range(5): box(D,'neve',x*1.07,Y+1.4+random.uniform(-.1,.1),z+k*.16,.02,.45,.04)
        cone(D,'seco',x*.93,Y,z+.6,.2,.3,8,0,1.2); blob(D,'neve',x*.95,Y+.12,z-.5,.22,.1,.18,7,3,.2)
solid('madeira',0,Y,19.6,2.2,.85,1); box(D,'ouro',.4,Y+.9,19.5,.35,.08,.12); box(D,'seco',-.4,Y+.88,19.7,.55,.02,.4); box(D,'luz',.8,Y+1.1,19.8,.1,.3,.1)
for x in(-10.8,10.8): blob(D,'gelo',x,Y+1,20.6,.55,1,.5,9,5,.1); blob(D,'gelo',x,Y+2.2,20.6,.33,.35,.33,9,4,.05); cone(D,'cristal',x,Y,20.6,.9,.35,7,.3,.6)
for i in range(40): inv(random.uniform(-11,11),Y+6,random.uniform(7,21),.1,random.uniform(.2,.9))
for x,z in[(-31,3),(-15.5,3),(-15.5,-11.5)]:
    cone(D,'metal',x,Y,z,.9,.4,10,0,.9); cone(D,'gelo',x,Y+.4,z,.65,2.8,10,0,1); blob(D,'folha' if x<-20 else 'vitral_frio',x,Y+1.7,z,.25,.5,.25,8,4,.3); cone(D,'metal',x,Y+3.2,z,.9,.35,10,0,.9); col(x,Y,z,1.6,3.6,1.6)
    for k in range(6): box(D,'cristal',x,Y+3.6+k*.4,z,.1,.36,.1)
box(D,'sombrio',-23,Y+3,-13.65,6,2.8,.08); box(D,'madeira',-23,Y+1.55,-13.55,6.3,.12,.25)
for i in range(46): box(D,'neve',-25.7+random.uniform(0,5.4),Y+1.9+random.uniform(0,2.2),-13.58,random.choice([.35,.18,.04]),.035 if i%3 else .28,.02)
for x in(-27,-19): 
    box(D,'ouro',x,Y+3.4,-10.8,.05,.05,1.8)
    for k in range(4): blob(D,random.choice(['cristal','fruta','vitral_frio']),x,Y+3.05,-11.5+k*.45,.14,.18,.14,7,4,0); box(D,'metal',x,Y+3.28,-11.5+k*.45,.03,.2,.03)
for i in range(24): box(D,'seco',random.uniform(-28,-17),Y+.012,random.uniform(-8,3),.34,.01,.26,)
for k,(x,z) in enumerate([(-20,2.5),(-26,3),(-21.5,-8)]): barril(0,0,0) if False else (cone(D,'madeira',x,Y,z,.45,1,10,0,1),cone(D,'cristal' if k else 'folha',x,Y+1,z,.4,.05,10,0,1),col(x,Y,z,.9,1,.9))
# lago: ilhotas, barco preso, cristais na margem e juncos gelados
for x,z,r in[(-72,12,2.6),(-77,29,3.4),(-62,33,1.8)]:
    blob(D,'rocha',x,-1.7,z,r,1.6,r,11,5,.15); blob(D,'neve',x,-.45,z,r*.8,.45,r*.8,11,4,.15); cluster(x,-.1,z,r*.4,6); walls.append((x,0,z,r*1.5,2,r*1.5))
cone(D,'madeira',-77,-.1,29,.2,3,6,0,.5); 
for a in range(7): q=a*.9; cone(D,'cristal',-77+math.cos(q),2.2,29+math.sin(q),.12,.9,5,lean=(math.cos(q),math.sin(q)))
for i in range(9):
    z=6+i*.42; w=2*math.sin((i+.5)/9*math.pi)
    box(D,'madeira',-56,-.9,z,w,.14,.4); box(D,'madeira',-56-w/2,-.65,z,.14,.55,.44); box(D,'madeira',-56+w/2,-.65,z,.14,.55,.44)
box(D,'madeira',-56,.5,8,.14,2.8,.14); box(D,'tecido',-55.6,1.2,8,.75,.9,.05)
for i in range(46):
    a=random.uniform(0,math.tau); x,z=-66+math.cos(a)*random.uniform(27,31),20+math.sin(a)*random.uniform(27,31)
    if x>-46 and 10<z<32: continue
    cluster(x,height(x,z),z,random.uniform(.25,.6),4,'gelo')

# ---------- detalhes dos cômodos ----------
def barril(x,z,s=1):
    cone(D,'madeira',x,0,z,.4*s,.45*s,10,0,1.18); cone(D,'madeira',x,.45*s,z,.47*s,.45*s,10,0,.85)
    for y in(.12,.45,.78): cone(D,'metal',x,y*s,z,.485*s,.05,10,0,1)
    col(x,0,z,.9*s,.9*s,.9*s)
def vaso(x,y,z,m='tecido_azul'):
    cone(D,m,x,y,z,.16,.22,8,0,1.35); cone(D,m,x,y+.22,z,.215,.2,8,0,.5); cluster(x,y+.5,z,.14,3)
def pele(x,z,w,d): blob(D,'seco',x,.035,z,w/2,.03,d/2,12,3,.12)
barril(13.1,-1,1); barril(13.1,-2,.8); barril(6,-1,.9)
for i in range(5):
    box(D,'madeira',13.55,3.9,-9+i*.9,.35,.07,.8); vaso(13.5,3.94,-9+i*.9,random.choice(['tecido','folha','seco']))
for i in range(7): box(D,'metal',12.2,3.2,-8+i*.35,.05,.5,.05); blob(D,'metal',12.2,2.85,-8+i*.35,.13,.11,.13,7,3,0)
pele(-9,5.5,2.6,1.8); pele(2.8,-6.8,2,1.4)
for z in(-6.1,-3.1,-.1,2.9):
    box(D,'tecido',-13.55,3.4,z,.08,1.1,.9); box(D,'ouro',-13.5,3.4,z,.06,.5,.4)
for x,z in[(-6,-9.2),(-13.2,-9.2),(-6,3.5),(13.2,9.2),(6,9.2),(-4.4,9.2),(4.4,9.2)]: vaso(x,0,z)
for i in range(30):
    x=-9.6+(i%10)*.28; box(D,random.choice(['tecido','folha','tecido_azul','ouro']),x,1.1+(i//10)*.07,8.2+(i//10)*.02,.22,.06,.3) if i<12 else None
for x in(-12,-10,-8,-6): box(D,'metal',x,6.9,0,.04,2.2,.04); blob(D,'vitral',x,5.7,0,.2,.28,.2,8,4,0)
for x in(6.5,8.8,11.2,13): 
    for k in range(9): blob(D,'folha',x+random.uniform(-.15,.15),6.6-k*.22,9.4,.13,.15,.1,5,3,.4)
for i in range(9): box(D,'ouro',-1.6+i*.4,5.2,-9.62,.1,.1+.08*(4-abs(i-4)),.05)

# ---------- subsolo secreto (y = -16) ----------
SY=-16
def sala(x0,x1,z0,z1,m,portas=()):
    cx,cz,w,d=(x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0
    box(D,m,cx,SY-.2,cz,w,.4,d); box(D,'rocha',cx,SY+6.2,cz,w+1,.4,d+1)
    PISOS.append((x0,x1,z0,z1,SY,SY,'x'))
    def seg(ax,fix,a,b):
        if b-a<=.1: return
        if ax=='x': wall((a+b)/2,fix,b-a,.6,6,SY,m)
        else: wall(fix,(a+b)/2,.6,b-a,6,SY,m)
    for lado,ax,fix,a,b in[('n','x',z0,x0,x1),('s','x',z1,x0,x1),('o','z',x0,z0,z1),('l','z',x1,z0,z1)]:
        if lado in portas: mid=(a+b)/2; seg(ax,fix,a,mid-1.8); seg(ax,fix,mid+1.8,b)
        else: seg(ax,fix,a,b)
sala(-12,12,-14,6,'bloco_escuro',('l','s','o','n'))
sala(12,28,-6.5,-1.5,'rocha',('o','l'))
sala(28,52,-18,10,'rocha',('o',))
# prisão (sul) e laboratório (oeste)
sala(-12,12,6,22,'sombrio',('n',))
for x in(-7.5,7.5):
    for z in(10,16):
        for k in range(11): box(D,'metal',x+(2.6 if x<0 else -2.6),SY+1.6,z-2.5+k*.5,.1,3.2,.1)
        box(D,'metal',x+(2.6 if x<0 else -2.6),SY+3.2,z,.16,.16,5.2); col(x+(2.6 if x<0 else -2.6),SY,z,.3,3.2,5.2)
        box(D,'madeira',x*1.35,SY+.35,z,1,.25,2); pele(0,0,0,0) if False else box(D,'seco',x*1.1,SY+.06,z+1.4,1.2,.1,.8)
    wall(x*1.12,13,6.6,.3,3.4,SY,'sombrio')
for x in(-3,3): tocha(x,SY+2.4,21.4)
sala(-34,-12,-14,6,'bloco_escuro',('l','o'))
for x in(-29,-18):
    solid('madeira',x,SY,-11,3,.9,1.3)
    for k in range(7): cone(D,random.choice(['cristal','vitral_frio','folha','fruta']),x-1.2+k*.4,SY+.9,-11,.13,random.uniform(.25,.55),7,0,.4)
cone(D,'metal',-23,SY,-3,1.3,1.4,12,0,1.15); cone(D,'cristal',-23,SY+1.35,-3,1.38,.08,12,0,1); col(-23,SY,-3,2.6,1.5,2.6)
for k in range(14): blob(D,'cristal',-23+random.uniform(-1,1),SY+1.6+random.random()*1.6,-3+random.uniform(-1,1),.09,.09,.09,6,3,0)
for z in(-10.5,2.5): solid('madeira',-33.3,SY,z,.8,3,3); [box(D,random.choice(['tecido','folha','ouro','tecido_azul']),-32.85,SY+.4+(k//8)*.7,z-1.2+(k%8)*.33,.1,.45,.2) for k in range(32)]
for x in(-30,-17): tocha(x,SY+2.4,5.4)
for x in(-8,8):
    for z in(-10,2): cone(D,'gelo',x,SY,z,.6,6,8,0,.75); cone(D,'ouro',x,SY+5.2,z,.75,.3,8,0,1.1); col(x,SY,z,1,6,1)
box(D,'bloco',0,SY+.3,-10,5,.6,3); solid('gelo',0,SY+.6,-10,1.2,1,1.2); blob(D,'cristal',0,SY+2.4,-10,.55,.85,.55,8,4,0)
for i in range(70):
    x=random.uniform(-11,-6) if i%2 else random.uniform(6,11); z=random.uniform(-13,-11.5); blob(D,'ouro',x,SY+.06,z,.14,.07,.14,6,2,0)
for x in(-9,9): solid('madeira',x,SY,-12,1.6,.9,1); box(D,'ouro',x,SY+.95,-12,1.7,.12,1.1)
for x in(-11.6,11.6):
    for z in(-10,-4,2): banner(x,SY+5,z,'x'); tocha(x*.98,SY+2.4,z+1.5)
for x in(16,22): tocha(x,SY+2.4,-6)
for i in range(34):
    x,z=random.uniform(29.5,50.5),random.uniform(-16.5,8.5)
    if abs(z+4)<3 and x<36: continue
    s=random.uniform(.5,1.4); cluster(x,SY,z,s,6); col(x,SY,z,.7*s,2,.7*s)
for i in range(45): inv(random.uniform(29,51),SY+6,random.uniform(-17,9),.2,random.uniform(.4,1.8))
cluster(48,SY,-4,2.4,12); col(48,SY,-4,3,4,3)

# ---------- salão dos espelhos e arquivo proibido ----------
sala(-12,12,-34,-14,'sombrio',('s',))
for z in(-31,-26,-21):
    for x in(-11.55,11.55):
        box(D,'ouro',x,Y+2.2,z,.14,3.8,2.5); box(D,'vitral_frio',x*.992,Y+2.2,z,.1,3.4,2.1); cone(D,'cristal',x*.97,Y+4.15,z,.28,.9,6); col(x,Y,z,.4,4,2.5)
for x in(-5,5):
    for z in(-30,-20): cone(D,'sombrio',x,Y,z,.75,6,6,0,.7); cluster(x,Y,z,.45,5); col(x,Y,z,1.1,6,1.1)
box(D,'tecido_azul',0,Y+.02,-24,3.4,.03,19)
for i in range(16): a=i/16*math.tau; box(D,'cristal',math.cos(a)*3,Y+.05,-25+math.sin(a)*3,.5,.05,.5)
solid('sombrio',0,Y,-33,3,.7,1.2); blob(D,'vitral_frio',0,Y+2.3,-33.3,1.1,1.6,.2,12,6,0)
for i in range(50): inv(random.uniform(-11,11),Y+6,random.uniform(-33,-15),.12,random.uniform(.3,1.1))
sala(-56,-34,-14,6,'bloco_escuro',('l',))
for x in(-52,-47,-42):
    for z in(-9.5,1.5):
        solid('madeira',x,Y,z,.8,3.6,5)
        for s_ in(-.43,.43):
            for k in range(56): box(D,random.choice(['tecido','folha','tecido_azul','ouro','seco']),x+s_,Y+.35+(k//14)*.8,z-2.3+(k%14)*.35,.07,random.uniform(.4,.65),.24)
solid('madeira',-54,Y,-4,1.6,.9,3); box(D,'seco',-54,Y+.93,-4,1,.05,1.5); blob(D,'cristal',-54,Y+1.3,-5,.2,.3,.2,8,4,0)
for i in range(60): box(D,'seco',random.uniform(-55,-35),Y+.015+i*.0004,random.uniform(-13,5),.3,.01,.22)
for x in(-55.4,-38):
    for z in(-13.4,5.4): tocha(x,Y+2.4,z)
# quarta cela
for k in range(11): box(D,'metal',4.9,Y+1.6,13.5+k*.5,.1,3.2,.1)
box(D,'seco',8.25,Y+.06,17.4,1.2,.1,.8)

# ---------- anexos do pátio ----------
def casa(x0,x1,z0,z1,porta,m='bloco_escuro'):
    cx,cz,w,d=(x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0
    box(D,'rocha',cx,.02,cz,w,.05,d)
    for lado in 'nsol':
        horiz=lado in 'ns'; fix={'n':z0,'s':z1,'o':x0,'l':x1}[lado]; a,b=(x0,x1) if horiz else (z0,z1)
        seg=[(a,b)] if lado!=porta else [(a,(a+b)/2-1.4),((a+b)/2+1.4,b)]
        for p,q in seg:
            if horiz: wall((p+q)/2,fix,q-p,.4,3.4,0,m)
            else: wall(fix,(p+q)/2,.4,q-p,3.4,0,m)
    box(D,'madeira',cx,3.5,cz,w+.6,.2,d+.6); cone(D,'telhado',cx,3.6,cz,math.hypot(w,d)/2+.5,2.4,4,0,0,math.pi/4) if abs(w-d)<2 else box(D,'telhado',cx,3.95,cz,w+.4,.7,d+.4)
    box(D,'neve',cx,4.35,cz,w*.75,.14,d*.75)
    icicles(x0,z1+.25,x1,z1+.25,3.4,int(w*1.5),.6); TOCHAS.append((cx,2.5,cz))
# quartel
casa(-23.2,-15.6,-22.6,-13,'l')
for z in(-21,-18.6,-14.6):
    solid('madeira',-21.9,0,z,2,.45,1); box(D,'tecido_azul',-21.7,.52,z,1.5,.12,.9)
solid('madeira',-18,0,-22.1,3,.9,.6)
for i in range(8): box(D,'metal',-19.2+i*.34,1.5,-22.3,.07,2.2,.07); cone(D,'cristal',-19.2+i*.34,2.55,-22.3,.1,.4,4)
# forja
casa(-11,-2,-23,-14,'s','rocha')
solid('rocha',-9.2,0,-21.4,2.4,1.1,1.8); box(D,'luz',-9.2,1.14,-21.4,1.7,.08,1.2); box(D,'rocha',-9.2,3,-22.2,1.2,2.6,.5); FUMACA.append((-9.2,4.8,-22.2))
cone(D,'metal',-6,0,-19,.35,.6,8,0,.8); solid('metal',-6,.6,-19,1.1,.25,.45)
solid('madeira',-3.2,0,-21,1,.8,2.4)
for i in range(9): box(D,'metal',-3.2,.86,-22+i*.27,.8,.08,.1)
for i in range(6): box(D,'metal',-10.65,2.1,-19+i*.5,.08,1.1,.1); cone(D,'gelo',-10.65,1.2,-19+i*.5,.12,.35,4)
# viveiro das feras
casa(2,13,-23,-14,'s','madeira')
for x in(4.6,7.4,10.2): 
    wall(x,-21.2,.2,3.4,1.4,0,'madeira')
for x in(3.2,6,8.8,11.6): blob(D,'seco',x,.1,-21.3,1,.18,1.2,10,3,.3); barril(x,-22.5,.55)
# salões internos extras
for x in(-3,-1,1,3): box(D,'ouro',x,.05,8.6,.9,.02,.9)
for z in(-8,-3,2,7):
    for x in(-13.62,13.62): box(D,'metal',x,5.6,z,.1,.12,.8); blob(D,'cristal',x*.985,5.9,z,.14,.28,.14,6,3,0)
for i in range(14): box(D,random.choice(['ouro','metal']),-6.2-(i%7)*.3,1.08+(i//7)*.06,8.2,.2,.05,.2)

# ---------- natureza ----------
REFUGIOS={ # especie: (tipo, [(x,z),(x,z)])
 'lebre':('toca',[(12,50),(28,62)]),'pompom':('moita',[(30,40),(46,26)]),'esquilo':('tronco',[(-20,60),(-30,76)]),
 'raposa':('tronco',[(-22,-46),(-40,-58)]),'rena':('bosque',[(-4,-70),(22,-84)]),'boi':('bosque',[(36,-68),(16,-52)]),
 'foca':('laje',[(-40,40),(-52,52)]),'casco':('laje',[(-14,42),(-30,38)]),'garca':('laje',[(-30,52),(-62,56)]),
 'castor':('represa',[(-26,34),(-45,48)]),'coruja':('poleiro',[(34,-40),(22,-30)]),'traca':('cogumelo',[(-52,38),(-38,64)]),'morcego':None}
REFUGIOS.update({'pinguim':('laje',[(-30,64),(-80,62)]),'mamute':('bosque',[(-34,-92),(-6,-96)]),'lince':('tronco',[(66,78),(84,70)]),'cabra':('laje',[(100,-66),(84,-84)])})
LOCAIS=[(-70,90),(-62,80),(-75,96),(-66,84),(-82,-88),(-82,-76),(44,98),(-48,-52),(72,8),(-46,96),(24,-44),(104,20),(90,45),(-94,-46),(80,-38),(50,-95),(-70,82),(-84,70),(34,86),(-100,-5),(96,-8),(0,-108),(-80,72),(-20,-100),(30,-105)]
PONTOS=[p for v in REFUGIOS.values() if v for p in v[1]]+LOCAIS
def free(x,z,r):
    if any(math.hypot(x-a,z-b)<6+r for a,b in PONTOS): return False
    return not(abs(x)<31+r and -29-r<z<33+r) and math.hypot(x+66,z-20)>33+r and math.hypot(x-48,z-55)>12+r and math.hypot(x-hx,z-hz)>8+r and not(abs(x)<7 and z>0)
# ---------- locais da história ----------
def base(x,z): return height(x,z)
# navio preso no gelo
y=base(90,45)
for i in range(15):
    t=i/14; z=36+t*18; w=3.4*math.sin(math.pi*(.12+t*.8))
    for s_ in(-1,1): box(D,'madeira',90+s_*w,y+1.1+t*.5,z,.45,2.2,1.35); box(D,'neve',90+s_*w,y+2.35+t*.5,z,.6,.18,1.3)
    box(D,'madeira',90,y+.15+t*.5,z,w*2,.3,1.35) if i%4!=2 else None
    if abs(i-7)>1: walls.append((90+w,y+1,z,.6,2.4,1.3)); walls.append((90-w,y+1,z,.6,2.4,1.3))
cone(D,'madeira',90,y,45,.4,13,8,0,.5,lean=(1.8,.6)); box(D,'madeira',90.9,y+9,45.3,7,.25,.25); box(D,'tecido',89,y+7.2,45.3,3,3.2,.1); box(D,'tecido',92.6,y+8,45.3,2,1.6,.1)
for i in range(26): inv(87.5+random.random()*5.5,y+8.8,45.3,.1,random.uniform(.3,1.2))
cluster(95,y,52,1.4,7); cluster(85,y,37,1,6)
# memorial da grande nevasca
for i in range(18):
    x=-94+(i%6-2.5)*2.6+random.uniform(-.3,.3); z=-46+(i//6-1)*3.2; y=base(x,z)
    box(D,'rocha',x,y+.65,z,.9,1.4,.25); blob(D,'neve',x,y+1.4,z,.52,.2,.2,8,3,.15)
y=base(-94,-52); box(D,'rocha',-94,y+.4,-52,4,.8,2); cone(D,'gelo',-94,y+.8,-52,.8,2.6,8,0,.45); blob(D,'gelo',-94,y+3.8,-52,.45,.5,.45,9,5,.05)
for s_ in(-1,1): cone(D,'rocha',-94+s_*3,y-.2,-52,.4,4,6,0,.7); blob(D,'cristal',-94+s_*3,y+4.1,-52,.22,.35,.22,6,3,0)
# cabana da infância (em ruínas)
y=base(80,-38)
for dx,dz,sx,sz,h in[(0,-3,7,.4,2.8),(-3.5,0,.4,6,2.2),(3.5,-1.5,.4,3,1.4),(-2.4,3,2.2,.4,1)]:
    box(D,'madeira',80+dx,y+h/2,-38+dz,sx,h,sz); box(D,'neve',80+dx,y+h+.1,-38+dz,sx+.1,.2,sz+.1); walls.append((80+dx,y+h/2,-38+dz,sx,h,sz))
box(D,'rocha',82,y+.5,-40.2,1.6,1,.9); box(D,'rocha',82,y+2,-40.4,.8,3,.5); box(D,'madeira',78,y+.35,-39.5,1,.3,2); box(D,'tecido_azul',78,y+.55,-39.5,.95,.14,1.7)
for i in range(9): box(D,'madeira',80+random.uniform(-3,3),y+.15+i*.04,-37+random.uniform(-2,3),random.uniform(1,2.6),.18,.22)
# ossada colossal
for i in range(9):
    z=-102+i*1.9; y=base(50,z); r=4.2-abs(i-4)*.45
    for k in range(13):
        a=k/12*math.pi
        if 4<k<8 and i%3==1: continue
        blob(D,'neve',50+math.cos(a)*r,y+math.sin(a)*r*1.1,z,.28,.34,.25,6,3,.12)
    blob(D,'neve',50,y+r*1.1,z,.5,.4,.8,7,3,.1)
    for s_ in(-1,1): walls.append((50+s_*r,y+1,z,.5,2,.5))
blob(D,'neve',50,base(50,-106)+1.4,-106,2,1.5,2.4,12,6,.1); blob(D,'metal',48.9,base(50,-106)+1.9,-104,.45,.4,.3,8,4,0)
# primeiro farol (ruína) e pedras erguidas
for i in range(11):
    a=i/11*math.tau; x,z=math.cos(a)*8,-108+math.sin(a)*8; y=base(x,z); h=random.uniform(1.6,4.8)
    box(D,'rocha',x,y+h/2,z,1,h,.8); box(D,'neve',x,y+h+.1,z,1.15,.22,.95); walls.append((x,y+h/2,z,1,h,.9))
y=base(0,-108); cone(D,'bloco',0,y-.2,-108,2.2,1.2,10,0,.85); cone(D,'bloco',0,y+1,-108,1.4,3,9,.2,.75); blob(D,'luz',0,y+4.4,-108,.3,.3,.3,6,3,0); walls.append((0,y+2,-108,3,4,3))
# torre de vigia e posto da resistência
y=base(-70,82)
for a,b in[(-1,-1),(1,-1),(1,1),(-1,1)]: cone(D,'madeira',-70+a*1.5,y-.3,82+b*1.5,.18,7,6,0,.8,lean=(-a*.4,-b*.4)); walls.append((-70+a*1.4,y+1.5,82+b*1.4,.35,3,.35))
box(D,'madeira',-70,y+6.4,82,3,.25,3); cone(D,'tecido',-70,y+8.2,82,2.3,1.4,4,0,0,math.pi/4)
for a,b,c_,d in[(0,-1.4,3,.12),(0,1.4,3,.12),(-1.4,0,.12,3),(1.4,0,.12,3)]: box(D,'madeira',-70+a,y+7,82+b,c_,.12,d)
for x,z in[(-76,76),(-66,75)]: y=base(x,z); barril(x,z,.8) if False else None; box(D,'madeira',x,y+.45,z,1.1,.9,1.1); box(D,'neve',x,y+.98,z,1.15,.14,1.15)
y=base(-84,70); cone(D,'madeira',-84,y-.2,68.6,1.4,3.2,10,.12,.75); blob(D,'metal',-84,y+.8,69.8,.65,.9,.25,9,5,0); blob(D,'neve',-84,y+3.1,68.6,1.2,.4,1.2,9,3,.2); walls.append((-84,y+1.5,68.4,2.2,3,1.6))
# bases dos totens de geada
for x,z in[(34,86),(-100,-5),(96,-8)]:
    y=base(x,z)
    for i in range(7): a=i/7*math.tau; cone(D,'rocha',x+math.cos(a)*2,y-.2,z+math.sin(a)*2,.3,random.uniform(.5,1.1),5,.2,.4)
# Toca da Brasa (esconderijo subterrâneo da resistência)
sala(-40,-18,52,76,'rocha',('l','n','s','o')); sala(-18,0,54,74,'madeira',('o',))
solid('madeira',-29,SY,64,4,.9,2.6); box(D,'seco',-29,SY+.93,64,3.4,.05,2.1)
for i in range(14): cone(D,random.choice(['fruta','cristal','ouro']),-29+random.uniform(-1.5,1.5),SY+.96,64+random.uniform(-.9,.9),.07,.2,5)
solid('rocha',-37,SY,55,2,1,1.6); box(D,'luz',-37,SY+1.03,55,1.4,.07,1); solid('metal',-34,SY,54.4,1.2,.8,.7)
for i in range(10): box(D,'metal',-39.4,SY+2,66+i*.5,.08,2,.08); cone(D,'cristal',-39.4,SY+3,66+i*.5,.1,.35,4)
for x in(-16.5,-13,-9,-5): 
    for z in(56,72): solid('madeira',x,SY,z,1.2,.5,2.2); box(D,'tecido',x,SY+.57,z,1.1,.13,1.8); blob(D,'neve',x,SY+.7,z+(-.75 if z<64 else .75),.4,.14,.28,8,3,0)
for i in range(9): a=i/9*math.tau; blob(D,'rocha',-8+math.cos(a)*.9,SY+.15,64+math.sin(a)*.9,.28,.22,.28,6,3,.2)
cone(D,'luz',-8,SY+.05,64,.5,1,7,.2,0); TOCHAS.append((-8,SY+1,64))
for x,z in[(-39.2,60),(-39.2,74),(-21,52.8),(-21,75.2),(-1,56),(-1,72)]: tocha(x,SY+2.4,z)
for z in(58,70): banner(-39.5,SY+5,z,'x','tecido')
for x,z in[(-23,54.5),(-24.4,54.4),(-2,64),(-2,65.4),(-22,74.4)]: barril(x,z,.8) if False else solid('madeira',x,SY,z,.9,1,.9)
# enfermaria (norte) e sala de treino (sul) da Toca
sala(-38,-20,36,52,'madeira',('s',)); sala(-38,-20,76,92,'rocha',('n',))
for x in(-36,-33,-25,-22):
    solid('madeira',x,SY,38.4,1.4,.5,2.4); box(D,'neve',x,SY+.56,38.8,1.3,.12,1.5); blob(D,'neve',x,SY+.7,37.6,.45,.14,.3,8,3,0)
for z in(41,45,49): solid('madeira',-37.2,SY,z,.8,2,1.6); [cone(D,random.choice(['cristal','fruta','folha','vitral_frio']),-36.7,SY+.5+(k//3)*.65,z-.5+(k%3)*.5,.11,.3,6,0,.5) for k in range(9)]
cone(D,'metal',-22,SY,48,.6,.8,10,0,1.2); blob(D,'cristal',-22,SY+.95,48,.55,.15,.55,8,3,.1)
for x,z in[(-34,82),(-29,86),(-24,82)]:
    cone(D,'madeira',x,SY,z,.14,1.7,7,0,.8); box(D,'madeira',x,SY+1.4,z,1.3,.16,.16); blob(D,'seco',x,SY+1.2,z,.35,.55,.3,9,5,.15); blob(D,'seco',x,SY+2,z,.25,.25,.25,8,4,.1); walls.append((x,SY+1,z,.6,2,.6))
for i in range(5): z=79+i*2.6; cone(D,'tecido',-37.6,SY+2,z,.55,.08,10,0,1); box(D,'metal',-20.5,SY+1.8,z,.1,2.6,.1); cone(D,'cristal',-20.5,SY+3.1,z,.14,.45,4)
box(D,'tecido',-29,SY+.03,84,10,.04,10)
for x,z in[(-37.4,37),(-20.6,37),(-37.4,91),(-20.6,91),(-37.4,77),(-20.6,51)]: tocha(x,SY+2.4,z)
box(D,'seco',-39.45,SY+3,70.5,.08,2.4,4.4)
for i in range(22): blob(D,random.choice(['fruta','cristal','ouro']),-39.35,SY+2.1+random.random()*1.8,68.6+random.random()*3.8,.07,.07,.07,5,2,0)
for z in(56,64,72): box(D,'madeira',-29,SY+5.7,z,21.4,.35,.35); blob(D,'luz',-29,SY+5.2,z,.2,.28,.2,6,3,0)
# bastião do Arauto (noroeste)
bx,bz=-82,-88; y=base(bx,bz)
for i in range(30):
    a=i/30*math.tau
    if 6<=i<=8: continue
    x,z=bx+math.cos(a)*11,bz+math.sin(a)*11; h=3.4+(i%3)*.5
    box(D,'bloco_escuro',x,y+h/2,z,2.1,h,1.2) if abs(math.sin(a))>.7 else box(D,'bloco_escuro',x,y+h/2,z,1.2,h,2.1)
    cone(D,'gelo',x,y+h,z,.45,1.4,5,0,0); walls.append((x,y+h/2,z,1.7,h,1.7))
for a in(.9,2.3,3.9,5.5): tower(bx+math.cos(a)*11.5,bz+math.sin(a)*11.5,1.3,6,7,y)
tower(bx,bz-5,2.2,9,8,y)
for s_ in(-4,4): banner(bx+s_,y+4,bz-4,'z'); cluster(bx+s_*1.6,y,bz+2,1,6)
# altares de vigília
for x,z in[(44,98),(-48,-52),(72,8)]:
    y=base(x,z); cone(D,'bloco',x,y-.2,z,2.4,.5,8,0,.9); cone(D,'rocha',x,y+.3,z,.7,1.1,8,0,.7); cone(D,'metal',x,y+1.4,z,.55,.45,8,0,1.4)
    for i in range(4):
        a=i/4*math.tau+.78; px,pz=x+math.cos(a)*3.2,z+math.sin(a)*3.2; box(D,'rocha',px,y+1.4,pz,.6,2.9,.6); box(D,'neve',px,y+2.95,pz,.75,.2,.75); blob(D,'cristal',px,y+3.35,pz,.18,.32,.18,6,3,0); walls.append((px,y+1.4,pz,.6,2.9,.6))
    walls.append((x,y+.8,z,1.2,1.6,1.2))
# cercas, lanternas e restos
y=base(-94,-46)
for i in range(15):
    x=-104+i*1.45
    for z in(-39,): 
        if abs(x+94)>2: box(D,'metal',x,base(x,z)+.6,z,.1,1.2,.1); box(D,'metal',x+.7,base(x,z)+.9,z,1.4,.08,.08)
for x,z in[(-10,92),(-30,90),(-52,86),(-80,76),(8,96),(26,100)]:
    y=base(x,z); cone(D,'madeira',x,y-.2,z,.1,2.4,6,0,.8); box(D,'madeira',x+.3,y+2.15,z,.7,.1,.1); blob(D,'luz',x+.55,y+1.85,z,.16,.22,.16,6,3,0)
for x,z in[(24,-44),(104,20),(-46,96)]:
    y=base(x,z)
    for i in range(14): box(D,'madeira',x+random.uniform(-2,2),y+.15+random.random()*.3,z+random.uniform(-2,2),random.uniform(.5,2),.16,.2)
    blob(D,'rocha',x+1,y+.2,z-1,.8,.6,.7,7,4,.2); tenda(x-2,z+1,'tecido') if False else cone(D,'tecido',x-2,y,z+1,1.5,1.6,5,.1,0)
# cripta de Neva
sala(70,94,-48,-28,'bloco_escuro')
for z in(-45,-31):
    for x in(75,80,85,90): cone(D,'gelo',x,SY,z,.5,6,8,0,.7); walls.append((x,SY+3,z,.8,6,.8))
box(D,'tecido_azul',80,SY+.03,-38,18,.04,2.6); solid('rocha',89,SY,-38,2,.9,3.4); blob(D,'gelo',89,SY+1.35,-38,.7,.45,1.5,12,5,.04)
for i in range(30): cluster(random.choice([71.2,92.8]),SY,random.uniform(-47,-29),.3,3) if i%2 else inv(random.uniform(71,93),SY+6,random.uniform(-47,-29),.15,random.uniform(.4,1.5))
for x in(72,92):
    for z in(-47,-29): tocha(x,SY+2.4,z)
for esp,v in REFUGIOS.items():
    if not v: continue
    tipo,pts=v
    for x,z in pts:
        y=height(x,z); b=z-3.4  # estrutura fica atrás (norte) das vagas
        if tipo=='toca':
            blob(D,'neve',x,y-.2,b,2.2,1.4,1.7,11,4,.12); blob(D,'metal',x,y+.25,b+1.55,.5,.45,.25,9,4,0); blob(D,'metal',x+1.1,y+.15,b+1.25,.32,.3,.2,8,3,0)
        elif tipo=='moita':
            for i in range(7): px=x-2.4+i*.8; blob(D,'folha',px,y+.5,b+math.sin(i)*.4,.75,.8,.7,8,4,.35); blob(D,'neve',px,y+1.1,b+math.sin(i)*.4,.55,.3,.5,8,3,.25)
        elif tipo=='tronco':
            for i in range(10):
                a=i/9*math.pi; box(D,'madeira',x+math.cos(a)*1.3,y+math.sin(a)*1.15,b,.48,.42,3.2)
                box(D,'neve',x+math.cos(a)*1.45,y+math.sin(a)*1.35,b,.4,.14,3) if 2<i<7 else None
        elif tipo=='bosque':
            for i in range(7):
                px=x-5+i*1.7; pz=b-1.5-math.sin(i/6*math.pi)*1.6; py=height(px,pz)
                cone(D,'madeira',px,py-.3,pz,.3,2,6,0,.6)
                for t in range(4): cone(D,'folha',px,py+1.1+t*.95,pz,2-t*.4,1.5,8,.2); cone(D,'neve',px,py+1.7+t*.95,pz,1.3-t*.27,.9,8,.2)
        elif tipo=='laje':
            for s_ in(-1,1): blob(D,'rocha',x+s_*2.4,y,b,.9,1.8,1,9,5,.2)
            box(D,'gelo',x,y+1.9,b+.3,6,.45,2.6); box(D,'neve',x,y+2.2,b+.3,5.6,.25,2.4)
            for i in range(10): inv(x-2.6+i*.57,y+1.7,b+1.5,.11,random.uniform(.2,.6))
        elif tipo=='represa':
            for i in range(60):
                a=random.uniform(0,math.pi); k=random.uniform(0,1); box(D,'madeira',x+math.cos(a)*(2.1-k)+random.uniform(-.2,.2),y+k*1.3,b+random.uniform(-.8,.8),random.uniform(.6,1.4),.16,.18)
            blob(D,'neve',x,y+1.4,b,1,.4,.8,9,3,.2); blob(D,'metal',x,y+.25,b+.95,.5,.42,.2,9,4,0)
        elif tipo=='poleiro':
            cone(D,'madeira',x,y-.3,b,.55,7.5,8,0,.4)
            for k,(dx,h) in enumerate([(-1,3.4),(1,4.6),(-1,5.8)]): box(D,'madeira',x+dx*1.2,y+h,b,2.4,.2,.25); box(D,'neve',x+dx*1.2,y+h+.14,b,2.2,.08,.28)
            blob(D,'folha',x,y+7.4,b,2,1,1.8,10,4,.3); blob(D,'neve',x,y+8,b,1.5,.6,1.3,10,3,.25)
        elif tipo=='cogumelo':
            for i in range(5):
                px=x-2.4+i*1.2; h=1+(i%3)*.5; cone(D,'gelo',px,y-.2,b,.18,h,7,0,.7); blob(D,'vitral_frio' if i%2 else 'cristal',px,y+h,b,.75,.35,.75,10,3,.1)
        walls.append((x,y+1,b-.3,3 if tipo!='bosque' else 9,2.5,1.2 if tipo!='poleiro' else .8))
def spots(n,r,lim=135):
    c=0
    while c<n:
        x,z=random.uniform(-lim,lim),random.uniform(-lim,lim)
        if free(x,z,r): c+=1; yield x,z,height(x,z)
for x,z,y in spots(200,3):
    k=random.uniform(.65,1.6); seg=random.choice([7,8,9]); ln=(random.uniform(-.25,.25),random.uniform(-.25,.25))
    cone(D,'madeira',x,y-.3,z,.3*k,2*k,6,0,.6)
    for t in range(4):
        yy=y+(1+t*1.0)*k; r=(2-t*.42)*k; ro=random.uniform(0,6)
        cone(D,'folha',x+ln[0]*t*.2,yy,z+ln[1]*t*.2,r,1.35*k,seg,.2,0,ro,low=.5)
        cone(D,'neve',x+ln[0]*t*.2,yy+.54*k,z+ln[1]*t*.2,r*.66,.86*k,seg,.2,0,ro,low=.9)
    walls.append((x,y+1.5,z,.6*k,3,.6*k))
for x,z,y in spots(45,2):
    cone(D,'madeira',x,y-.2,z,.25,3.4,6,0,.35,lean=(random.uniform(-.4,.4),random.uniform(-.4,.4)))
    for i in range(6):
        a=random.uniform(0,math.tau); yy=y+random.uniform(1.3,2.8); l=random.uniform(.7,1.6)
        cone(D,'madeira',x,yy,z,.1,random.uniform(.4,1.1),4,lean=(math.cos(a)*l,math.sin(a)*l))
    walls.append((x,y+1.5,z,.4,3,.4))
for x,z,y in spots(80,2):
    r=random.uniform(.5,2.1); blob(D,'rocha',x,y+r*.1,z,r,r*.75,r*.85); blob(D,'neve',x,y+r*.55,z,r*.75,r*.35,r*.65,7,3,.2)
    walls.append((x,y+.4,z,r*1.5,r*1.5,r*1.5))
for x,z,y in spots(55,1):
    for i in range(3):
        px,pz=x+random.uniform(-.7,.7),z+random.uniform(-.7,.7); blob(D,'folha',px,y+.15,pz,.4,.35,.4,6,3,.35); blob(D,'neve',px,y+.38,pz,.27,.14,.27,6,2,.2)
        for k in range(2): blob(D,'fruta',px+random.uniform(-.35,.35),y+.25+random.random()*.2,pz+random.uniform(-.35,.35),.065,.065,.065,5,2,0)
for x,z,y in spots(28,2): cluster(x,y,z,random.uniform(.6,1.8),6)
for x,z,y in spots(110,1): blob(D,'neve',x,y-.1,z,random.uniform(1,3),random.uniform(.2,.6),random.uniform(1,2.4),9,3,.2)
for i in range(300):
    a=random.uniform(0,math.tau); r=random.uniform(24,29); x,z=-66+math.cos(a)*r,20+math.sin(a)*r
    if x>-48 and 14<z<27: continue
    cone(D,'seco',x,height(x,z)-.1,z,.045,random.uniform(.5,1.4),3,lean=(random.uniform(-.25,.25),random.uniform(-.25,.25)))
# arco de gelo natural e tronco caído
for i in range(22):
    t=i/21*math.pi; x=-30+math.cos(t)*8; y=height(-30,62)+math.sin(t)*7-.5; blob(D,'gelo',x,y,62,1.1,.9,1.2,7,4,.25)
    if i%3==0: inv(x,y-.4,62,.25,1.4)
for x in(-38,-22): walls.append((x,2,62,2,5,2))
# cascata congelada
for i in range(34):
    x=-18+random.uniform(0,16); z=-150+random.uniform(-1,1); cone(D,'gelo' if i%5 else 'cristal',x,height(x,z)-2,z+4,random.uniform(.7,1.6),random.uniform(10,26),6,.1,.3)
for _ in range(120):
    a,r=random.uniform(0,math.tau),random.uniform(138,192)
    x,z=math.cos(a)*r,math.sin(a)*r; y=height(x,z)-4; R=random.uniform(6,14); h=R*random.uniform(1.8,3.3); ro=random.uniform(0,6); m=random.choice(['bloco_escuro','gelo','rocha','rocha'])
    cone(D,m,x,y,z,R,h,7,.25,.12,ro,low=.55); cone(D,'neve',x,y+h*.66,z,R*.43,h*.45,7,.25,0,ro,low=.95)
    for k in range(2): q=random.uniform(0,6); cone(D,m,x+math.cos(q)*R*.7,y,z+math.sin(q)*R*.7,R*.55,h*.55,6,.3,0,low=.55)

# detalhes: retrato oculto, relicário, relógio do salão
box(D,'ouro',-54.6,SY+2.1,-13.6,2.3,3,.15); box(D,'vitral_frio',-54.6,SY+2.1,-13.52,1.9,2.6,.05); blob(D,'cristal',-54.6,SY+2.2,-13.4,.35,.5,.12,8,4,0)
solid('rocha',8,SY,-13,1.8,1.2,1); box(D,'ouro',8,SY+1.25,-13,1.5,.1,.8); cone(D,'cristal',8,SY+1.3,-13,.2,.5,6)
cone(D,'madeira',-12.5,0,-2,.45,3.4,8,0,.9); box(D,'ouro',-12.5,2.6,-2,.7,.7,.12); blob(D,'luz',-12.5,2.6,-1.9,.2,.2,.05,8,4,0)

# ---- v12: navio, despensa, castelo
yn=base(90,45)
def convés(t): return yn+.2+t*.5
for i,(dx,dz) in enumerate([(-1.2,47),(.9,48.5),(-.6,50.5)]):
    t=(dz-36)/18; box(D,'madeira',90+dx,convés(t)+.4,dz,.9,.8,.9); box(D,'metal',90+dx,convés(t)+.85,dz,.95,.08,.95)
for dx,dz in[(1.2,43),(-1.3,41.5)]:
    t=(dz-36)/18; cone(D,'madeira',90+dx,convés(t),dz,.45,.9,9,0,.9); box(D,'metal',90+dx,convés(t)+.4,dz,.95,.06,.95)
t=(39-36)/18; cone(D,'madeira',90,convés(t),39,.07,2.4,6,0,.9); blob(D,'luz',90,convés(t)+2.45,39,.2,.28,.2,6,3,0); TOCHAS.append((90,convés(t)+2,39))
t=(52-36)/18; box(D,'madeira',90,convés(t)+.9,52.6,1.6,1.8,.12); box(D,'madeira',90,convés(t)+1.85,52.2,1.9,.12,1.2); box(D,'seco',90,convés(t)+.2,51.6,.9,.04,.7)
cone(D,'madeira',90,yn+.3,35,.18,1.9,6,0,.3,lean=(0,-1.3)); blob(D,'ouro',90,yn+2,34.2,.28,.3,.28,8,4,0)
for i in range(7): blob(D,'neve',89+i*.4,yn+1.5+i*.08,40+i*1.6,.55,.12,.4,7,3,.2)
# castelo: candelabro de cristal, marcas nas celas, gaveta do trono
for i in range(8):
    a=i/8*math.tau; blob(D,'cristal',math.cos(a)*1.6,6.3,2+math.sin(a)*1.6,.14,.5,.14,6,3,0); box(D,'ouro',math.cos(a)*1.6,6.8,2+math.sin(a)*1.6,.08,.9,.08)
box(D,'ouro',0,6.9,2,3.4,.1,3.4); blob(D,'cristal',0,6.3,2,.5,.7,.5,8,4,0)
for k in range(36): box(D,'seco',-11.7,SY+1+(k//12)*.35+random.uniform(0,.05),9.3+(k%12)*.26,.02,.22,.05)
box(D,'ouro',5.3,.5,-9.4,.7,.5,.5); box(D,'tecido_azul',5.3,.78,-9.4,.3,.04,.15)
# ---- v13: upgrade da base da Brasa
sala(-58,-40,52,76,'rocha',('l',))
for z in(54.4,56.8,59.2,61.6): solid('madeira',-57.1,SY,z,.8,2.3,1.8); [box(D,random.choice(['seco','fruta','folha','ouro','tecido']),-56.65,SY+.35+k*.55,z+random.uniform(-.6,.6),.12,.3,.34) for k in range(4)]
for x,z in[(-52,54.6),(-50.4,55.4),(-51.3,57),(-48.8,54.5),(-54,54.8)]: cone(D,'madeira',x,SY,z,.42,.85,9,0,.9); box(D,'metal',x,SY+.87,z,.8,.06,.8)
for x,z in[(-46,54.2),(-44.7,54.8),(-45.4,56.2)]: box(D,'seco',x,SY+.4,z,1.1,.8,.9)
for k in range(12): box(D,random.choice(['folha','fruta','seco']),-56+k*1.2,SY+4.3,58.5,.28,.9,.08); 
box(D,'madeira',-48,SY+5.3,58.5,17,.12,.12)
solid('madeira',-50,SY,67,5,.2,1.4); [solid('madeira',-50+k,SY,68.4,.6,.4,.5) for k in(-1.6,0,1.6)]; [solid('madeira',-50+k,SY,65.6,.6,.4,.5) for k in(-1.6,0,1.6)]
box(D,'tecido_azul',-50,SY+.25,67,5.4,.03,2.6)
box(D,'rocha',-45,SY+.7,70.4,.95,1.4,.3); blob(D,'neve',-45,SY+1.45,70.4,.55,.2,.2,8,3,.15); col(-45,SY,70.4,1,1.4,.4)
solid('madeira',-55,SY,72,1,.7,.7); box(D,'ouro',-55,SY+.74,72,.5,.1,.5); box(D,'ouro',-54.5,SY+.4,71.64,.18,.2,.06)
for x,z in[(-57.4,53),(-57.4,75),(-41,53),(-41,75),(-49,52.8)]: tocha(x,SY+2.4,z)
box(D,'tecido',-49,SY+.03,64,8,.03,6)
# quarto: camas 6 e 7 já saem do laço; lenha, tapetes e lampiões
box(D,'tecido',-9,SY+.03,64,14,.03,7)
for x in(-16.5,-13,-9,-5): box(D,'ouro',x,SY+1.4,64-3,.04,.04,.04) if False else None
for x,z in[(-3,66),(-3.6,67.2),(-2.6,67.4)]: box(D,'madeira',x,SY+.2+(.2 if x>-3.4 else 0),z,1.1,.3,.3)
# panela e bancos junto ao fogo
cone(D,'metal',-10.2,SY,65.6,.7,.9,10,0,1.1); blob(D,'cristal',-10.2,SY+.95,65.6,.55,.1,.55,10,3,0); col(-10.2,SY,65.6,1.4,1,1.4)
for a in(.5,2,3.7,5.2): box(D,'madeira',-8+math.cos(a)*2.6,SY+.25,64+math.sin(a)*2.6,1.4,.3,.5)
# quadro de tarefas e bancada na sala comum
solid('madeira',-31,SY,59.2,2,2.2,.2); box(D,'seco',-31,SY+1.5,59.05,1.7,1.5,.03); [box(D,'tecido' if k%2 else 'folha',-31.6+k*.4,SY+1.7,59,.3,.4,.02) for k in range(5)]
# posto da Brasa na superfície
yp=base(-70,82)
for x,z,m in[(-76,88,'tecido'),(-64,91,'tecido_azul'),(-71,96,'seco')]:
    y=base(x,z); cone(D,m,x,y,z,2.2,2.4,4,0,0,math.pi/4); cone(D,'neve',x,y+1.7,z,.7,.8,4,0,0,math.pi/4); box(D,'sombrio',x,y+.7,z+1.5,.8,1.4,.1); walls.append((x,y+1,z,3,2.2,3))
y=base(-70,91)
for i in range(9): a=i/9*math.tau; blob(D,'rocha',-70+math.cos(a)*1,y+.1,91+math.sin(a)*1,.3,.22,.3,6,3,.2)
for i in range(6): cone(D,'luz',-70+random.uniform(-.3,.3),y,91+random.uniform(-.3,.3),.2,random.uniform(.5,1.2),5)
for a in(.3,1.9,3.5,5.1): box(D,'madeira',-70+math.cos(a)*2.2,y+.25,91+math.sin(a)*2.2,1.4,.3,.5)
y=base(-66,84); cone(D,'madeira',-66,y-.1,84,.1,2.6,6,0,.8); box(D,'madeira',-66,y+2.5,84,1.2,.1,.1); blob(D,'ouro',-66,y+2.2,84,.22,.28,.22,8,4,0)
y=base(-74,84)
for dx in(-.7,.7): cone(D,'madeira',-74+dx,y-.1,84,.07,1.7,6,0,.9)
box(D,'madeira',-74,y+1.1,84,1.6,.08,.08); [cone(D,'cristal',-74.6+k*.3,y+1.15,84,.08,.7,4) for k in range(5)]
y=base(-67,92); solid('madeira',-67,y,92,2,1.8,.2); box(D,'seco',-67,y+1.2,91.85,1.7,1.1,.03)
y=base(-78,92); box(D,'madeira',-78,y+.3,92,2.4,.15,1); box(D,'madeira',-78,y+.45,92,2.3,.3,.9); walls.append((-78,y+.4,92,2.4,.8,1))
# easter eggs: boneco de neve e escultura de gelo
y=base(-62,80); blob(D,'neve',-62,y+.5,80,.7,.55,.7,9,5,.05); blob(D,'neve',-62,y+1.3,80,.5,.4,.5,9,5,.05); blob(D,'neve',-62,y+1.95,80,.35,.32,.35,9,5,.05)
box(D,'tecido_azul',-62,y+1.65,80,.62,.1,.62); box(D,'tecido_azul',-61.7,y+1.35,80.2,.12,.5,.08); cone(D,'fruta',-62,y+1.95,80.32,.07,.4,5,0,.2,lean=(0,.5)); blob(D,'luz',-61.3,y+1.1,80,.12,.16,.12,6,3,0); walls.append((-62,y+1,80,1.4,2,1.4))
y=base(-75,92) if False else base(-75,96)
blob(D,'gelo',-75,y+.6,96,.9,.5,.5,9,5,.05); blob(D,'gelo',-74,y+.9,96,.35,.35,.35,8,4,.05); [box(D,'gelo',-73.2+k*.5,y+1.4+k*.35,96,.3,.04,.04) for k in range(3)]
# ---- v14: baú de estoque, estante de livros, caixa de música, quadro de turnos, estátua de neve ----
y=base(-55,74); solid('madeira',-55,y,74,1.4,.8,.9); box(D,'ouro',-55,y+.82,74,1.5,.08,1); box(D,'ouro',-55,y+.45,73.53,.2,.2,.06)
y=base(-49,75.4); solid('madeira',-49,y,75.4,3,2.2,.5)
for k in range(3): box(D,'tecido_azul',-50+k*.45,y+1.0+k%2*.4,75.12,.3,.5,.1); box(D,'seco',-49+k*.4,y+1.9,75.12,.3,.35,.1)
y=0; solid('pedra',16,y,18,1.2,.9,1.2) if 'pedra' in MATS else solid('madeira',16,y,18,1.2,.9,1.2)
box(D,'ouro',16,y+.95,18,1.3,.1,1.3); blob(D,'ouro',16,y+1.15,18,.28,.22,.28,8,4,0); box(D,'cristal',16.2,y+1.35,18,.05,.3,.05)
y=0; box(D,'madeira',-9,y+1.2,17.9,2.2,1.5,.12); box(D,'seco',-9,y+1.2,17.82,2.0,1.3,.03); [box(D,'ouro',-9.7+k*.7,y+1.5-(k%2)*.4,17.79,.4,.05,.02) for k in range(3)]
y=0; blob(D,'neve',-21,y+.5,6,.7,.5,.7,9,5,.05); blob(D,'neve',-21,y+1.2,6,.45,.45,.45,9,5,.05); box(D,'tecido_azul',-21,y+1.0,6,.55,.1,.55); blob(D,'cristal',-21,y+1.75,6,.15,.2,.15,6,3,0)
# ---- v15: cairns, segredos ao ar livre e Livro do Vale ----
CAIRNS=[(40,56),(-33,41),(52,18)]; OVOS={'gnomo':(30,44),'garrafa':(-38,30),'espantalho':(-18,46),'pedra':(46,34)}
for (cx,cz) in CAIRNS:
    y=base(cx,cz)
    for k,(r,h) in enumerate([(.7,.35),(.5,.3),(.32,.28)]): blob(D,'pedra_clara' if 'pedra_clara' in MATS else 'neve',cx,y+.15+k*.3,cz,r,h,r,8,4,.06)
y=base(*OVOS['gnomo']); blob(D,'gelo',OVOS['gnomo'][0],y+.35,OVOS['gnomo'][1],.3,.35,.3,8,4,.05); cone(D,'tecido_azul',OVOS['gnomo'][0],y+.6,OVOS['gnomo'][1],.22,.45,6,0,0)
y=base(*OVOS['garrafa']); blob(D,'cristal',OVOS['garrafa'][0],y+.2,OVOS['garrafa'][1],.12,.22,.12,6,3,0)
x,z=OVOS['espantalho']; y=base(x,z); box(D,'madeira',x,y+.9,z,.1,1.8,.1); box(D,'madeira',x,y+1.4,z,1.2,.08,.08); blob(D,'neve',x,y+1.9,z,.28,.28,.28,8,4,0); box(D,'tecido_azul',x,y+1.55,z,.35,.1,.35)
x,z=OVOS['pedra']; y=base(x,z); blob(D,'gelo',x,y+.5,z,.6,.7,.5,8,4,.1); blob(D,'luz',x,y+.9,z,.1,.12,.1,6,3,0)
y=base(-39.2,58); box(D,'madeira',-39.2,y+1.3,58,.15,1.4,1.6); box(D,'seco',-39.12,y+1.3,58,.05,1.2,1.4); [blob(D,'ouro',-39,y+1.7-k*.3,58,.05,.05,.05,5,3,0) for k in range(4)]
# ---------- escrita ----------
bin_=bytearray(); views=[]; acc=[]; meshes=[]; nodes=[]
def view(data,target=None):
    while len(bin_)%4: bin_.append(0)
    v={'buffer':0,'byteOffset':len(bin_),'byteLength':len(data)}
    if target: v['target']=target
    bin_.extend(data); views.append(v); return len(views)-1
def accessor(a,typ,ct,target):
    d={'bufferView':view(a.tobytes(),target),'componentType':ct,'count':len(a),'type':typ}
    if typ=='VEC3': d['min']=a.min(0).tolist(); d['max']=a.max(0).tolist()
    acc.append(d); return len(acc)-1
images=[];textures=[];materials=[];mi={};ti={}
for k,data in T.items():
    images.append({'name':k,'bufferView':view(data),'mimeType':'image/png'}); textures.append({'source':len(images)-1,'sampler':0}); ti[k]=len(textures)-1
for name,(col,t,rough,metal,em) in MATS.items():
    m={'name':name,'pbrMetallicRoughness':{'baseColorFactor':[*lin(col),1],'metallicFactor':metal*.5,'roughnessFactor':rough}}
    if t: m['pbrMetallicRoughness']['baseColorTexture']={'index':ti[t]}
    if em: m['emissiveFactor']=lin(em)
    mi[name]=len(materials); materials.append(m)
def accq(a,typ,ct,normalized,target=34962):
    acc.append({'bufferView':view(a.tobytes(),target),'componentType':ct,'count':len(a),'type':typ,'normalized':normalized}); return len(acc)-1
def prim(g,m,grade=False):
    p,n,u,i,c=[np.array(v) for v in g]
    p=np.ascontiguousarray(p,np.float32); u=np.ascontiguousarray(u,np.float32)
    nq=np.zeros((len(p),4),np.int8); nq[:,:3]=np.round(n*127)
    cq=np.full((len(p),4),255,np.uint8); cq[:,:3]=np.round(np.clip(c,0,1)*255)
    rec=np.concatenate([p.view(np.uint8).reshape(len(p),12),nq.view(np.uint8),u.view(np.uint8).reshape(len(p),8),cq],1)
    _,first,inv_=np.unique(rec.view([('k','V28')]).ravel(),return_index=True,return_inverse=True)
    idx=inv_.ravel()[i.astype(np.int64)]
    if grade: first=np.arange(len(p)); idx=i.astype(np.int64)  # o terreno mantém a ordem da grade
    small=len(first)<65535
    # normais em int8 precisam de passo de 4 bytes
    na=accq(nq[first],'VEC3',5120,True); views[acc[na]['bufferView']]['byteStride']=4
    return {'attributes':{'POSITION':accessor(p[first],'VEC3',5126,34962),'NORMAL':na,'TEXCOORD_0':accessor(u[first],'VEC2',5126,34962),'COLOR_0':accq(cq[first],'VEC4',5121,True)},'indices':accessor(idx.astype(np.uint16 if small else np.uint32),'SCALAR',5123 if small else 5125,34963),'material':mi[m]}
def node(name,**k): nodes.append({'name':name,**k}); return len(nodes)-1
roots=[]
meshes.append({'name':'chao','primitives':[prim(G[('colisao_chao','neve')],'neve',True)]})
roots.append(node('colisao_chao',mesh=0,extras={'grade':N,'tamanho':SIZE}))
setores=sorted({gr for gr,m in G if gr.startswith('decor:')}); filhos=[]
for nome in setores:
    meshes.append({'name':nome,'primitives':[prim(g,m) for (gr,m),g in G.items() if gr==nome]})
    filhos.append(node('setor_'+nome[6:],mesh=len(meshes)-1))
roots.append(node('decoracao_visual',children=filhos))
meshes.append({'name':'porta','primitives':[prim(g,m) for (gr,m),g in G.items() if gr=='porta_portao']})
roots.append(node('porta_portao',mesh=len(meshes)-1))
# paredes: um cubo unitário reutilizado
G.clear(); box('c','metal',0,0,0,1,1,1)
CUBO=len(meshes)
meshes.append({'name':'cubo_colisao','primitives':[prim(G[('c','metal')],'metal')]})
kids=[node(f'parede_{k:03d}',mesh=CUBO,translation=[w[0],w[1],w[2]],scale=[w[3],w[4],w[5]]) for k,w in enumerate(walls)]
roots.append(node('colisao_parede',children=kids))
def anc(name,x,z,y=None,**ex):
    roots.append(node(name,translation=[x,float(height(x,z) if y is None else y),z],extras=ex))
anc('ancora_spawn',0,52)
anc('ancora_agua',-66,20,-.9,raio=31)
anc('ancora_abrigo_refugio',0,0,0,largura=28,profundidade=20,altura=8)
anc('ancora_abrigo_gruta',48,55,largura=11,profundidade=11,altura=5)
anc('ancora_mirante',hx,hz+2.5,hy)
for nome,x,z in [('lebre',18,54),('raposa',-30,-52),('rena',6,-74),('foca',-46,34),('coruja',30,-46)]: anc('ancora_fauna_'+nome,x,z)
for nome,x,z in [('cama',-9.5,-2.5),('cozinha',10.5,-4),('estufa',8.8,7),('salao',2.5,-5),('lenha',-19.5,0),('pesca',-38,20),('patio',3,18),('mirante',hx-2,hz+2),('portao',3,30),('biblioteca',-6.5,6),('poco',-13,18)]:
    anc('ancora_npc_'+nome,x,z,0 if (abs(x)<14 and abs(z)<10) else None)
for nome,x,z,y in [('lareira',0,-7.9,0),('sino',-7,17.2,None),('telescopio',hx,hz+1.2,hy),('pesca',-37.5,20,None),('cama',-10,-7,0),('diario',-8,7.4,0),('colheita',8.8,4,0),('trono',3,-7.2,0),('poco',-13,19.9,None),('fonte',13,22.6,None)]:
    anc('ancora_interacao_'+nome,x,z,y)
for k,(x,y,z) in enumerate(TOCHAS): anc('ancora_tocha_%02d'%k,x,z,y)
for k,(x,y,z) in enumerate(FUMACA): anc('ancora_fumaca_%02d'%k,x,z,y)
for nome,x,y,z in [('biblioteca',-3,0,-7.4),('cofre',-10,SY,-4),('gruta',48,None,51.5),('cristais',33,SY,4)]:
    anc('ancora_passagem_'+nome,x,z,y)
anc('ancora_abrigo_cofre',20,20,SY,largura=200,profundidade=180,altura=6)
anc('ancora_luz_cofre',0,-6,SY+4); anc('ancora_luz_cristais',42,-4,SY+4)
anc('ancora_interacao_reliquia',0,-8,SY); anc('ancora_interacao_nucleo',45.5,-4,SY); anc('ancora_interacao_flor',9,34)
anc('ancora_fauna_casco',-20,48); anc('ancora_fauna_pompom',34,34); anc('ancora_fauna_traca',-44,44)
anc('ancora_hostil_espreitador',-60,-60); anc('ancora_hostil_bruto',80,10); anc('ancora_hostil_estilhaco',40,-6,SY)
for i,z in enumerate(CAMAS): anc('ancora_cama_%d'%i,-10.95,z,.8)
anc('ancora_portao',0,28.2,0); anc('ancora_trono',3,-7.9,0); anc('ancora_acampamento',0,74)
anc('ancora_interacao_acampamento',0,73.2); anc('ancora_interacao_prisioneiro',-4.2,13,SY); anc('ancora_interacao_caldeirao',-23,-.9,SY)
anc('ancora_interacao_portao',0,30)
anc('ancora_selo_gruta',48,53); anc('ancora_selo_lago',-47,22.5); anc('ancora_selo_mirante',hx-3,hz,hy)
anc('ancora_fauna_boi',26,-58); anc('ancora_fauna_garca',-38,40); anc('ancora_fauna_esquilo',-24,66)
anc('ancora_hostil_sentinela',0,19,0); anc('ancora_luz_lab',-23,-3,SY+3); anc('ancora_luz_prisao',0,13,SY+4)
for n,x,z in [('1',2.4,75.5),('2',-37,20.8),('3',44,57),('4',hx+3,hz+2),('5',31,-1),('6',-26,-6),('7',-9,20)]:
    y= hy if n=='4' else (SY if n in('5','6') else None)
    anc('ancora_pista_'+n,x,z,y)
for n,x,z in [('grave',44.5,53),('medio',48,49.5),('agudo',51.5,53)]: anc('ancora_nota_'+n,x,z)
for n,x,z in [('lua',-12,19),('peixe',0,17),('coroa',12,17)]: anc('ancora_braseiro_'+n,x,z,0)
anc('ancora_barreira',0,10.5,0)
for i,(x,z) in enumerate([(-8.6,10),(8.6,10),(-8.6,16),(8.6,16)]): anc('ancora_cela_%d'%i,x,z,SY)
anc('ancora_fauna_castor',-34,40); anc('ancora_fauna_morcego',40,-4,SY)
anc('ancora_hostil_arqueiro',0,-18,0); anc('ancora_hostil_diabrete',-48,-30); anc('ancora_hostil_carcereiro',0,13,SY)
for esp,v in REFUGIOS.items():
    if v:
        for i,(x,z) in enumerate(v[1]): anc('ancora_refugio_%s_%d'%(esp,i),x,z)
anc('ancora_interacao_forja',-6,-17.8,0); anc('ancora_interacao_quartel',-18,-20.6,0); anc('ancora_interacao_viveiro',7.4,-17,0)
anc('ancora_interacao_espelho',0,-31,SY); anc('ancora_interacao_res_enfermaria',-33,40,SY); anc('ancora_interacao_res_treino',-29,84,SY); anc('ancora_interacao_res_mural',-38,70.5,SY)
anc('ancora_interacao_retrato',-54.6,-11,SY); anc('ancora_interacao_relicario',8,-12.5,SY); anc('ancora_interacao_relogio',-11,-2,0); anc('ancora_interacao_res_mapa_tatico',-27,62,SY)
for i,(x,z,y) in enumerate([(0,-27,SY),(-10,-6,SY),(40,3,SY),(-44,-12,SY),(0,18,SY),(-20,68,None),(40,72,None),(-40,40,None),(60,75,None),(-30,-30,None),(-36,45,SY),(-24,88,SY),(10,-3,0),(-3,-14,0)]): anc('ancora_diario_%d'%(14+i),x,z,y)
anc('ancora_interacao_arquivo',-52.4,-4,SY)
anc('ancora_interacao_navio_diario',90,52,None); anc('ancora_interacao_navio_porao',91,47.5,None); anc('ancora_interacao_farol',0,-105.5,None); anc('ancora_interacao_res_despensa',-48,56.4,SY); anc('ancora_interacao_res_panela',-10.2,66.8,SY); anc('ancora_interacao_res_quadro',-31,58.2,SY); anc('ancora_interacao_res_oficina',-35.5,57,SY)
anc('ancora_interacao_res_posto_fogo',-70,92.5,None); anc('ancora_interacao_res_sino',-66,85,None)
anc('ancora_interacao_ovo_boneco',-62,81.4,None); anc('ancora_interacao_ovo_sopa',-45,69.4,SY); anc('ancora_interacao_ovo_cofre',-55,70.9,SY); anc('ancora_interacao_ovo_gelo',-75,97.2,None); anc('ancora_interacao_ovo_lenha',-3.4,67.8,SY)
anc('ancora_res_panela',-9.2,67.6,SY); anc('ancora_res_posto',-70,87,None); anc('ancora_luz_despensa',-49,64,SY+4)
for i,(x,z) in enumerate([(-9,72),(-5,72),(-16.5,56),(-16.5,72)]): anc('ancora_res_cama_%d'%(4+i),x,z,SY+.7)
anc('ancora_interacao_celas_marcas',-10.5,11,SY); anc('ancora_interacao_trono_oculto',5.3,-8.6,0); anc('ancora_interacao_candelabro',0,0,0)
anc('ancora_res_enfermaria',-30.5,45,SY); anc('ancora_res_treino',-28,84,SY); anc('ancora_res_despensa',-49,59,SY); anc('ancora_interacao_cairn_a',40,56,None); anc('ancora_interacao_cairn_b',-33,41,None); anc('ancora_interacao_cairn_c',52,18,None); anc('ancora_interacao_ovo_gnomo',30,44,None); anc('ancora_interacao_ovo_garrafa',-38,30,None); anc('ancora_interacao_ovo_espantalho',-18,46,None); anc('ancora_interacao_ovo_pedra',46,34,None); anc('ancora_interacao_registro_vale',-38.4,58,SY); anc('ancora_interacao_res_estoque',-55,72.8,SY); anc('ancora_interacao_res_livros',-49,73.8,SY); anc('ancora_interacao_caixa_de_musica',16,16.6,0); anc('ancora_interacao_quadro_turnos',-9,16.5,0); anc('ancora_interacao_estatua_neva',-21,4.8,0)
anc('ancora_forja',-6,-19,1); anc('ancora_luz_espelhos',0,-25,SY+4.5); anc('ancora_luz_arquivo',-45,-4,SY+4.5)
anc('ancora_cristal_torre',0,-2,CRISTAL_Y)
for i,(x,z,y) in enumerate([(80,-37,None),(90,45,None),(-94,-49.5,None),(4,-104,None),(-45,-12,SY),(85,-38,SY)]): anc('ancora_eco_%d'%i,x,z,y)
anc('ancora_lanterna',87,-38,SY)
for i,(x,z) in enumerate([(34,86),(-100,-5),(96,-8)]): anc('ancora_totem_%d'%i,x,z)
anc('ancora_passagem_oco',-84,71.4); anc('ancora_passagem_toca',-37,64,SY); anc('ancora_passagem_memorial',-94,-54.5); anc('ancora_passagem_cripta',73,-38,SY)
anc('ancora_res_mesa',-29,66.4,SY); anc('ancora_res_fogo',-8,61.8,SY); anc('ancora_res_oficina',-36,57.4,SY); anc('ancora_res_porta',-18,64,SY)
anc('ancora_res_vigia',-72.5,79); anc('ancora_res_estrada',-14,86); anc('ancora_res_trilha',-60,66)
for i,x in enumerate([-13,-9,-5,-13]): anc('ancora_res_cama_%d'%i,x,56 if i<3 else 72,SY+.7)
anc('ancora_luz_enfermaria',-29,44,SY+4); anc('ancora_luz_treino',-29,84,SY+4)
for i,(x,z,y) in enumerate([(5,77,None),(-67,84,None),(3,36,None),(-33,57,SY),(-24,42,SY),(-23,89,SY),(-80,-74,None),(86,50,None),(78,-35.5,None),(-90,-40,None),(-45,-49,None),(52,-92,None),(76,-31,SY),(-82,-81,None)]): anc('ancora_diario_%d'%i,x,z,y)
anc('ancora_item_ferramentas',90,42); anc('ancora_item_estandarte',34,-104); anc('ancora_item_haste',0,-103.5); anc('ancora_item_ponta',82,-33,SY)
for i,(x,z) in enumerate([(-46,96),(24,-44),(104,20)]): anc('ancora_marco_%d'%i,x+1,z+2)
for i,(x,z) in enumerate([(44,98),(-48,-52),(72,8)]): anc('ancora_altar_%d'%i,x,z)
anc('ancora_perdido',-14,-106); anc('ancora_hostil_arauto',-82,-86); anc('ancora_hostil_vigia',-82,-74)
anc('ancora_fantasma_memorial',-94,-45); anc('ancora_fantasma_farol',0,-108); anc('ancora_fantasma_navio',90,45); anc('ancora_fantasma_neva',80,-34)
anc('ancora_luz_toca',-20,64,SY+4); anc('ancora_luz_cripta',82,-38,SY+4)
anc('ancora_fauna_pinguim',-52,56); anc('ancora_fauna_mamute',-18,-88); anc('ancora_fauna_lince',70,64); anc('ancora_fauna_cabra',84,-68)
anc('ancora_hostil_golem',30,-106); anc('ancora_hostil_tecela',80,-33,SY); anc('ancora_hostil_cavaleiro',0,24,0); anc('ancora_hostil_corvo',94,-6)
roots.append(node('colisao_piso',children=[node('piso_%02d'%k,extras=dict(zip(['x0','x1','z0','z1','y0','y1'],p[:6]),eixo=p[6])) for k,p in enumerate(PISOS)]))
while len(bin_)%4: bin_.append(0)
j={'extensionsUsed':['KHR_mesh_quantization'],'extensionsRequired':['KHR_mesh_quantization'],'asset':{'version':'2.0','generator':'vale_aurora'},'scene':0,'scenes':[{'nodes':roots}],'nodes':nodes,'meshes':meshes,'materials':materials,'textures':textures,'images':images,'samplers':[{'wrapS':10497,'wrapT':10497,'magFilter':9729,'minFilter':9987}],'accessors':acc,'bufferViews':views,'buffers':[{'byteLength':len(bin_)}]}
js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
open('assets/vale_aurora.glb','wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(bin_))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(bin_),0x004E4942)+bin_)
tris=sum(acc[p['indices']]['count']//3 for m in meshes for p in m['primitives'])
print('tris',tris,'draws',sum(len(m['primitives']) for m in meshes),'paredes',len(walls),'bytes',len(bin_))
