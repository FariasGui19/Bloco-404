export function createAudio({weather,life,playerRef,anchors,config,audioContext,volume}){
const A=(config&&config.audio)||{},P=playerRef.position,cl=(x,a,b)=>Math.min(b,Math.max(a,x));
let ctx=audioContext||null,master=null,NB=null,ready=false,K=1,vol=volume!=null?volume:(A.volume!=null?A.volume:.7),lastTh=weather.thunder||0;
const L={},T={bird:2,cricket:1,frog:3,owl:10,chime:8,drip:1,honk:1,knock:.15},api={muted:false};
const wpos=n=>anchors[n]?anchors[n].getWorldPosition(new P.constructor()):null,lakeP=wpos('ancora_agua_1'),fireP=wpos('ancora_luz_fogueira'),chimeP=wpos('ancora_evento_sino');
function init(){if(ready)return;try{ctx=ctx||new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
master=ctx.createGain();master.gain.value=api.muted?0:vol;master.connect(ctx.destination);
NB=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const d=NB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
const lay=(type,f,q)=>{const s=ctx.createBufferSource();s.buffer=NB;s.loop=true;const fi=ctx.createBiquadFilter();fi.type=type;fi.frequency.value=f;fi.Q.value=q;const g=ctx.createGain();g.gain.value=0;s.connect(fi);fi.connect(g);g.connect(master);s.start();return{s,f:fi,g}};
L.wind=lay('lowpass',500,.6);L.rain=lay('highpass',1800,.5);L.water=lay('bandpass',700,1.2);L.fire=lay('highpass',3500,.5);L.flood=lay('lowpass',300,.8);
const cs=ctx.createBufferSource();cs.buffer=NB;cs.loop=true;const cf=ctx.createBiquadFilter();cf.type='bandpass';cf.frequency.value=6500;cf.Q.value=3;const am=ctx.createGain();am.gain.value=.5;const lf=ctx.createOscillator();lf.frequency.value=34;const lg=ctx.createGain();lg.gain.value=.5;lf.connect(lg);lg.connect(am.gain);const cg=ctx.createGain();cg.gain.value=0;cs.connect(cf);cf.connect(am);am.connect(cg);cg.connect(master);cs.start();lf.start();L.cic={s:cs,g:cg};ready=true}
const tone=(f0,f1,dur,type,v,dl)=>{const t=ctx.currentTime+(dl||0),o=ctx.createOscillator(),g=ctx.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime((v||.1)*K,t+.01);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.05)};
const burst=(dur,f,q,v,type,dl)=>{const t=ctx.currentTime+(dl||0),s=ctx.createBufferSource();s.buffer=NB;const fi=ctx.createBiquadFilter();fi.type=type||'bandpass';fi.frequency.value=f;fi.Q.value=q;const g=ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime((v||.1)*K,t+.01);g.gain.exponentialRampToValueAtTime(.0008,t+dur);s.connect(fi);fi.connect(g);g.connect(master);s.start(t,Math.random());s.stop(t+dur+.05)};
const SFX={chirp:()=>{tone(2600+Math.random()*900,3600,.09,'sine',.07);tone(3200,2400,.08,'sine',.06,.11)},croak:()=>{tone(180,120,.18,'sawtooth',.07);tone(210,140,.15,'sawtooth',.05,.2)},quack:()=>{tone(520,300,.14,'square',.05);tone(480,280,.12,'square',.04,.16)},hoot:()=>{tone(380,330,.5,'sine',.12);tone(340,300,.7,'sine',.1,.7)},cricket:()=>{for(let i=0;i<4;i++)tone(4300,4300,.04,'sine',.025,i*.07)},
pip:()=>tone(900,1400,.08,'sine',.1),boing:()=>tone(200,600,.25,'sine',.12),plop:()=>tone(300,120,.12,'sine',.12),sparkle:()=>[0,.07,.14,.21].forEach((d,i)=>tone(1400+i*300,1400+i*300,.25,'triangle',.07,d)),chime:()=>[523,659,784,1047].forEach((f,i)=>tone(f,f,.7,'sine',.08,i*.12)),
interact:()=>tone(660,880,.1,'triangle',.1),event:()=>SFX.chime(),star:()=>tone(2200,400,.9,'sine',.05),splash:()=>burst(.3,1200,.7,.2),drip:()=>tone(1500,700,.06,'sine',.05),
thunder:()=>{burst(3,110,.5,.7,'lowpass');burst(2,260,.6,.25,'lowpass',.15)},honk:()=>{tone(420,320,.22,'sawtooth',.06);tone(400,300,.2,'sawtooth',.05,.28)},meow:()=>{tone(700,500,.3,'triangle',.08);tone(500,650,.2,'triangle',.05,.1)},knock:()=>burst(.05,1200,3,.12),melody:()=>[523,659,784,659,523,784,1047].forEach((f,i)=>tone(f,f,.35,'sine',.08,i*.22)),sizzle:()=>burst(1.2,6000,.5,.1,'highpass'),clank:()=>{tone(900,300,.2,'square',.07);burst(.15,3000,2,.1)},snore:()=>{tone(110,90,.8,'sawtooth',.05);tone(105,85,.8,'sawtooth',.05,1.2)},yip:()=>{tone(900,1300,.1,'triangle',.07);tone(1100,800,.12,'triangle',.06,.14)},chit:()=>{for(let i=0;i<3;i++)tone(2200,1800,.05,'square',.03,i*.07)},step_grass:()=>burst(.08,1800,.8,.05),step_wood:()=>{burst(.06,500,2,.12);tone(140,90,.06,'triangle',.08)},step_water:()=>burst(.18,900,.6,.1)};
const near=(sp,r)=>{let b=1e9;for(const a of life.agents)if(a.sp===sp&&a.o.visible!==false){const d=a.o.position.distanceTo(P);if(d<b)b=d}return b<r?1-b/r:0};
const fire=(n,k)=>{K=k;SFX[n]();K=1};
api.play=(n,k)=>{if(!ready||ctx.state!=='running')return;K=k==null?1:k;(SFX[n]||SFX.pip)();K=1};
api.resume=()=>{init();if(ctx&&ctx.state==='suspended')ctx.resume()};
api.setMuted=m=>{api.muted=m;if(master)master.gain.setTargetAtTime(m?0:vol,ctx.currentTime,.1)};
api.setVolume=v=>{vol=v;if(master&&!api.muted)master.gain.value=v};
api.update=dt=>{if(!ready||ctx.state!=='running')return;const w=weather,t=ctx.currentTime,sm=(g,v)=>g.gain.setTargetAtTime(v,t,.35),night=w.isNight,ev=life.event&&life.event.id;
sm(L.wind.g,cl(.03+w.wind*.09,0,.4)*(w.sheltered?.6:1)*(1+(w.zone?w.zone.gelo:0)*.8));L.wind.f.frequency.setTargetAtTime(280+w.wind*320,t,.4);
sm(L.rain.g,w.rain*.3*(w.sheltered?.45:1));L.rain.f.frequency.setTargetAtTime(w.sheltered?1000:1800,t,.4);
sm(L.water.g,.1*(lakeP?cl(1-P.distanceTo(lakeP)/34,0,1):0)+w.flood*.1+(w.zone?w.zone.oceano*.2:0));L.water.f.frequency.setTargetAtTime(600+w.rain*500,t,.5);
sm(L.fire.g,.12*(fireP?cl(1-P.distanceTo(fireP)/20,0,1):0)*(.4+Math.random()*1.2));sm(L.flood.g,w.flood*.35+(w.zone?w.zone.fogo*.12:0));sm(L.cic.g,night?0:(w.heat||0)*.06);
for(const k in T)T[k]-=dt;
if(T.bird<=0){T.bird=(ev==='amanhecer_cantado'?.4:1.5)+Math.random()*(ev==='amanhecer_cantado'?1:4);const v=near('passaro',45);if(v>0&&!night&&w.rain<.3)fire('chirp',v)}
if(T.cricket<=0&&night&&w.rain<.2){T.cricket=.5+Math.random()*.8;fire('cricket',.5)}
if(T.frog<=0){const fr=ev==='banda_dos_sapos'||ev==='coro_noturno';T.frog=(w.rain>.2||fr)?.8+Math.random():2+Math.random()*4;const v=near('sapo',40);if(v>0&&(night||w.rain>.2||fr))fire('croak',v)}
if(T.owl<=0){T.owl=(ev==='coro_noturno'?3:10)+Math.random()*(ev==='coro_noturno'?4:15);const v=near('coruja',60);if(v>0&&night&&w.rain<.4)fire('hoot',v)}
if(T.chime<=0){T.chime=(10-w.wind*3)+Math.random()*6;if(w.wind>.5&&chimeP)fire('chime',cl(1-P.distanceTo(chimeP)/25,0,1)*.5)}
if(T.drip<=0){T.drip=1+Math.random()*1.5;if(w.envWet>.2&&w.rain<.3)fire('drip',.5)}
if(T.knock<=0){T.knock=.14;for(const g of life.agents)if(g.sp==='picapau'&&g.peck&&g.o.visible){const d=g.o.position.distanceTo(P);if(d<40)fire('knock',1-d/40)}}
if(T.honk<=0){T.honk=.6+Math.random()*.8;if(ev==='migracao_aves')fire('honk',.5)}
if(w.thunder!==lastTh){lastTh=w.thunder;setTimeout(()=>{if(ready&&ctx.state==='running')fire('thunder',1)},(.2+Math.random()*2.4)*1000)}};
api.dispose=()=>{if(!ready)return;try{for(const k in L)L[k].s.stop()}catch(e){}if(!audioContext&&ctx)ctx.close();ready=false};
return api}
