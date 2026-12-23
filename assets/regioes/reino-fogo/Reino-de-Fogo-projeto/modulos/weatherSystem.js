// =====================================================================================================
//  weatherSystem.js — Ciclo dia/noite, clima, partículas, lava viva, vento e exposição do jogador.
//  Depende apenas de 'three'. Sem texturas: céu, estrelas, nuvens de fumaça e partículas são shaders.
// =====================================================================================================
import * as THREE from 'three';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// emissor de eventos minimalista
class Emitter {
  constructor() { this._h = new Map(); }
  on(evt, fn) { if (!this._h.has(evt)) this._h.set(evt, new Set()); this._h.get(evt).add(fn); return () => this.off(evt, fn); }
  off(evt, fn) { this._h.get(evt)?.delete(fn); }
  emit(evt, data) { this._h.get(evt)?.forEach((fn) => { try { fn(data); } catch (e) { console.error('[weather] handler', evt, e); } }); }
  clear() { this._h.clear(); }
}

// ---- paleta do céu por hora (sRGB hex). Interpolada em espaço linear (THREE.Color). -------------------
const KEYS = [
  { h: 0, top: 0x05030c, mid: 0x2a0a10, bot: 0x120508, sun: 0x7080d0, sunI: 0.0, hemiSky: 0x2a2a58, hemiGround: 0x5a1c10, hemiI: 0.55, fog: 0x1c0a0e },
  { h: 5, top: 0x1a1030, mid: 0x80281e, bot: 0x2a0c0c, sun: 0xff6a3a, sunI: 0.15, hemiSky: 0x40305a, hemiGround: 0x5a2010, hemiI: 0.55, fog: 0x3a1410 },
  { h: 6.6, top: 0x4a2550, mid: 0xff7a3a, bot: 0x5a1c10, sun: 0xff9a50, sunI: 1.0, hemiSky: 0xd08a70, hemiGround: 0x5a2a18, hemiI: 0.8, fog: 0xa04a2e },
  { h: 9, top: 0x8a3a3a, mid: 0xffa860, bot: 0x6a2a1c, sun: 0xfff0d8, sunI: 2.0, hemiSky: 0xffb890, hemiGround: 0x703020, hemiI: 0.95, fog: 0xc0683a },
  { h: 13, top: 0x9a423a, mid: 0xffb468, bot: 0x6a2a1c, sun: 0xfff6e8, sunI: 2.3, hemiSky: 0xffc8a0, hemiGround: 0x703020, hemiI: 1.0, fog: 0xd07a44 },
  { h: 17.4, top: 0x7a2e3a, mid: 0xff8a40, bot: 0x5a2014, sun: 0xffc070, sunI: 1.6, hemiSky: 0xf0a078, hemiGround: 0x602818, hemiI: 0.85, fog: 0xb85a32 },
  { h: 19.2, top: 0x3a1a48, mid: 0xff4a22, bot: 0x3a1010, sun: 0xff5a2a, sunI: 0.55, hemiSky: 0x805060, hemiGround: 0x4a1c10, hemiI: 0.65, fog: 0x6a2418 },
  { h: 21, top: 0x0c0618, mid: 0x4a1418, bot: 0x180608, sun: 0x7080d0, sunI: 0.0, hemiSky: 0x303060, hemiGround: 0x5a1c10, hemiI: 0.55, fog: 0x241014 },
  { h: 24, top: 0x05030c, mid: 0x2a0a10, bot: 0x120508, sun: 0x7080d0, sunI: 0.0, hemiSky: 0x2a2a58, hemiGround: 0x5a1c10, hemiI: 0.55, fog: 0x1c0a0e },
];
const _c = (hex) => new THREE.Color(hex);
const KEYC = KEYS.map((k) => ({ h: k.h, top: _c(k.top), mid: _c(k.mid), bot: _c(k.bot), sun: _c(k.sun), sunI: k.sunI, hemiSky: _c(k.hemiSky), hemiGround: _c(k.hemiGround), hemiI: k.hemiI, fog: _c(k.fog) }));
function sampleKeys(hour, out) {
  let i = 0; while (i < KEYC.length - 2 && hour >= KEYC[i + 1].h) i++;
  const a = KEYC[i], b = KEYC[i + 1], t = smooth(0, 1, (hour - a.h) / (b.h - a.h));
  for (const k of ['top', 'mid', 'bot', 'sun', 'hemiSky', 'hemiGround', 'fog']) out[k].copy(a[k]).lerp(b[k], t);
  out.sunI = lerp(a.sunI, b.sunI, t); out.hemiI = lerp(a.hemiI, b.hemiI, t);
}

// ---- shaders ----------------------------------------------------------------------------------------
const SKY_VS = `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`;
const SKY_FS = `
varying vec3 vDir;
uniform vec3 uTop,uMid,uBot,uSunDir,uSunCol,uMoonDir; uniform float uNight,uTime,uSmoke,uSunVis,uFlash,uDark,uEruption;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*n(p); p=p*2.03+17.1; a*=.5; } return s; }
void main(){
  vec3 d = normalize(vDir); float y = d.y; float t = clamp(y,0.,1.);
  vec3 col = mix(uMid,uTop,pow(t,0.5));
  col = mix(uBot,col,smoothstep(-0.28,0.06,y));
  float sd = max(dot(d,uSunDir),0.);
  col += uSunCol*(pow(sd,900.)*4.0 + pow(sd,18.)*0.45 + pow(sd,4.)*0.08)*uSunVis*(1.-uSmoke*0.75);
  float md = max(dot(d,uMoonDir),0.);
  col += vec3(0.85,0.9,1.0)*pow(md,1400.)*2.2*uNight*(1.-uSmoke*0.8);
  if(y>0.0){ vec2 sp = d.xz/(d.y+0.4)*70.; float st = h(floor(sp)); float tw = step(0.988,st)*(0.55+0.45*sin(uTime*2.+st*60.)); col += vec3(tw)*uNight*smoothstep(0.0,0.35,y)*(1.-uSmoke*0.85); }
  vec2 cp = d.xz/(abs(d.y)+0.28)*1.3 + vec2(uTime*0.012, uTime*0.004);
  float c = fbm(cp*1.6); c = smoothstep(0.42,0.86,c)*smoothstep(-0.02,0.22,y);
  vec3 smokeCol = mix(uMid*0.55,uTop*0.55,0.5)*(0.55+0.45*(1.-uNight));
  col = mix(col,smokeCol*(1.-uDark*0.6),clamp(c*(0.22+0.9*uSmoke),0.,1.));
  col = mix(col, col*vec3(0.55,0.5,0.55), uDark*smoothstep(-0.1,0.5,y)*0.7);
  col = mix(col, vec3(1.0,0.35,0.08)*0.9, uEruption*0.35*smoothstep(0.1,0.6,1.-abs(y-0.15)));
  col += vec3(0.75,0.8,1.0)*uFlash*(0.5+0.5*c);
  gl_FragColor = vec4(col,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const PT_VS = `
attribute vec4 aSeed; uniform float uTime,uPx,uTurb,uRise; uniform vec3 uCenter,uSize,uVel; uniform vec2 uWind; varying float vA,vTw;
void main(){
  vec3 base = aSeed.xyz*uSize*7.31;
  vec3 v = uVel + vec3(uWind.x,0.,uWind.y)*(0.5+aSeed.w);
  vec3 p = base + v*uTime;
  p.x += sin(uTime*(0.6+aSeed.w)+aSeed.z*40.)*uTurb; p.z += cos(uTime*(0.5+aSeed.x)+aSeed.y*40.)*uTurb;
  vec3 rel = mod(p - uCenter + 0.5*uSize, uSize) - 0.5*uSize;
  vec3 world = uCenter + rel;
  vec4 mv = viewMatrix*vec4(world,1.0); gl_Position = projectionMatrix*mv;
  float d = max(-mv.z,1.0);
  gl_PointSize = clamp(uPx*(0.45+aSeed.w)*(260.0/d),1.0,38.0);
  float edge = 1.0 - smoothstep(0.35,0.5,length(rel.xz)/uSize.x) ; float vert = 1.0 - smoothstep(0.38,0.5,abs(rel.y)/uSize.y);
  vA = edge*vert*smoothstep(1.5,6.0,d); vTw = 0.55+0.45*sin(uTime*(2.+aSeed.x*4.)+aSeed.y*60.);
}`;
const PT_FS = `uniform vec3 uColor; uniform float uAlpha,uGlow; varying float vA,vTw;
void main(){
  vec2 c=gl_PointCoord-0.5; float d=length(c); if(d>0.5) discard;
  float a=smoothstep(0.5,0.05,d)*uAlpha*vA; gl_FragColor=vec4(uColor*(1.0+vTw*uGlow),a);
  #include <colorspace_fragment>
}`;

const RAIN_VS = `
attribute vec4 aSeed; attribute float aEnd; uniform float uTime,uLen; uniform vec3 uCenter,uSize,uVel; uniform vec2 uWind; varying float vA;
void main(){
  vec3 base = aSeed.xyz*uSize*5.77; vec3 v = uVel + vec3(uWind.x,0.,uWind.y)*0.6*(0.7+aSeed.w*0.6);
  vec3 p = base + v*uTime; vec3 rel = mod(p - uCenter + 0.5*uSize, uSize) - 0.5*uSize; vec3 world = uCenter + rel;
  world -= normalize(v)*uLen*aEnd*(0.6+aSeed.w*0.8);
  vec4 mv = viewMatrix*vec4(world,1.0); gl_Position = projectionMatrix*mv;
  vA = (1.0-aEnd*0.8)*(1.0-smoothstep(0.38,0.5,length(rel.xz)/uSize.x))*smoothstep(1.0,5.0,-mv.z);
}`;
const RAIN_FS = `uniform vec3 uColor; uniform float uAlpha; varying float vA;
void main(){
  gl_FragColor=vec4(uColor,uAlpha*vA);
  #include <colorspace_fragment>
}`;

const PLUME_VS = `
attribute vec4 aSeed; uniform float uTime,uH,uSpread,uRate,uPx,uBurst; uniform vec3 uOrigin; uniform vec2 uWind; varying float vLife; varying float vHot;
void main(){
  float spd = uRate*(0.6+aSeed.x*0.6); float life = fract(aSeed.w + uTime*spd); vLife = life;
  float hh = life*uH*(0.7+aSeed.y*0.5);
  vec3 p = uOrigin + vec3((aSeed.x-.5)*uSpread*(0.25+life*1.2), hh, (aSeed.y-.5)*uSpread*(0.25+life*1.2));
  p.xz += uWind*life*life*uH*0.9;
  p.xz += vec2(sin(uTime*0.7+aSeed.z*30.),cos(uTime*0.6+aSeed.x*30.))*life*6.0;
  vec4 mv = viewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv;
  float d = max(-mv.z,1.0); gl_PointSize = clamp(uPx*(0.4+life*2.2)*(0.7+aSeed.z*0.6)*(420.0/d),1.0,160.0);
  vHot = (1.0-life)*(0.4+uBurst);
}`;
const PLUME_FS = `uniform vec3 uColA,uColB; uniform float uAlpha; varying float vLife,vHot;
void main(){
  vec2 c=gl_PointCoord-0.5; float d=length(c); if(d>0.5) discard;
  float a=smoothstep(0.5,0.0,d)*sin(3.14159*clamp(vLife,0.,1.))*uAlpha; vec3 col=mix(uColA,uColB,clamp(vHot,0.,1.));
  gl_FragColor=vec4(col,a);
  #include <colorspace_fragment>
}`;

function mkPoints(n, size, vs, fs, uniforms, blending, extraAttr) {
  const g = new THREE.BufferGeometry(), seed = new Float32Array(n * 4), pos = new Float32Array(n * 3);
  for (let i = 0; i < n * 4; i++) seed[i] = Math.random();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  if (extraAttr) extraAttr(g);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, transparent: true, depthWrite: false, blending: blending || THREE.NormalBlending });
  return { geo: g, mat: m };
}

// =====================================================================================================
export class WeatherSystem extends Emitter {
  /**
   * @param {object} o { scene, root, config, anchors(Map), playerRef, lights?{sun,hemi}, ceilingTargets?, rng? }
   */
  constructor(o) {
    super();
    this.scene = o.scene; this.root = o.root; this.cfg = o.config; this.anchors = o.anchors || new Map(); this.player = o.playerRef;
    this.rng = o.rng || Math.random; this.camera = o.camera || null;
    this.W = this.cfg.weather; this.states = this.W.states;
    this.ceiling = o.ceilingTargets || []; this._ray = new THREE.Raycaster(); this._ray.far = this.W.exposure.ceilingRay;
    this._own = []; this._disposers = [];
    this.t = 0; this._ptTime = 0;
    this.hour = this.cfg.dayNight.startHour; this.dayPaused = !!this.cfg.dayNight.paused; this.timeScale = 1;
    this.current = this.W.startState; this.target = this.W.startState; this._nextChange = this._rollNext();
    this.cur = {}; this._copyState(this.cur, this.states[this.current]);
    this.sample = { top: new THREE.Color(), mid: new THREE.Color(), bot: new THREE.Color(), sun: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), fog: new THREE.Color(), sunI: 0, hemiI: 0 };
    this.eruption = 0; this._eruptT = 0; this._eruptDur = 0; this.flash = 0; this._nextBolt = 6;
    this.lavaLevel = this.W.water.baseLevel; this.lavaTarget = this.lavaLevel; this.waveAmp = this.cur.waveAmp;
    this.windVec = new THREE.Vector2(); this.windSpeed = 0; this.gustPhase = this.rng() * 100;
    this.sways = [];
    this.state = {
      hour: this.hour, clock: '', phase: 'day', isNight: false, weatherId: this.current, weatherName: this.states[this.current].nome, weatherIcon: this.states[this.current].icone,
      isRaining: false, isStorm: false, sunElevation: 0, lavaLevel: 0, lavaPct: 0, wind: 0, windX: 0, windZ: 0, erupting: false,
      wet: 0, ash: 0, heat: 0, exposure: 0, effectKind: 'neutro', sheltered: false, shelterName: '', nearLava: 0, thermal: 0,
    };
    this._shelterT = 0; this._phasePrev = '';

    this._setupLights(o.lights);
    this._setupSky();
    this._setupParticles();
    this._setupLava();
    this._setupGlass();
    this._setupBolt();
    this._collectSways();
    this._applyEnvironment(0);
  }

  // ---------- configuração inicial ----------
  _copyState(dst, s) { for (const k of Object.keys(s)) { if (typeof s[k] === 'number') dst[k] = s[k]; } dst.tint = (s.tint || [0, 0, 0]).slice(); }
  _rollNext() { const [a, b] = this.W.changeEverySec; return a + this.rng() * (b - a); }

  _setupLights(lights) {
    const sc = this.scene;
    if (lights && lights.sun && lights.hemi) { this.sunLight = lights.sun; this.hemi = lights.hemi; this._ownLights = false; }
    else {
      this.sunLight = new THREE.DirectionalLight(0xffffff, 1); this.hemi = new THREE.HemisphereLight(0xffffff, 0x442211, 1); this._ownLights = true;
      sc.add(this.sunLight, this.hemi, this.sunLight.target);
    }
    if (this.cfg.render.shadows) {
      this.sunLight.castShadow = true; this.sunLight.shadow.mapSize.set(2048, 2048);
      const c = this.sunLight.shadow.camera; c.left = -120; c.right = 120; c.top = 120; c.bottom = -120; c.near = 10; c.far = 900;
    }
    this._prevFog = sc.fog; this._prevBg = sc.background;
    if (!sc.fog || !sc.fog.isFog) sc.fog = new THREE.Fog(0x88442a, 200, 1500);
    this.fog = sc.fog; this._fogCreated = sc.fog !== this._prevFog;
  }

  _setupSky() {
    const geo = new THREE.SphereGeometry(1, 32, 20);
    this.skyU = { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonDir: { value: new THREE.Vector3(0, -1, 0) }, uSunCol: { value: new THREE.Color() }, uNight: { value: 0 }, uTime: { value: 0 }, uSmoke: { value: 0 }, uSunVis: { value: 1 }, uFlash: { value: 0 }, uDark: { value: 0 }, uEruption: { value: 0 } };
    const mat = new THREE.ShaderMaterial({ vertexShader: SKY_VS, fragmentShader: SKY_FS, uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false });
    this.sky = new THREE.Mesh(geo, mat); this.sky.name = 'ceu_procedural'; this.sky.renderOrder = -1000; this.sky.frustumCulled = false;
    this.skyRadius = this.cfg.render.skyRadius; this.sky.scale.setScalar(this.skyRadius);
    this.scene.add(this.sky); this._own.push(this.sky);
  }

  _setupParticles() {
    const S = new THREE.Vector3(90, 46, 90);
    this.pSize = S;
    const common = () => ({ uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uSize: { value: S.clone() }, uVel: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2() }, uPx: { value: 1 }, uTurb: { value: 1 }, uAlpha: { value: 0 }, uGlow: { value: 0 }, uColor: { value: new THREE.Color() } });
    // cinzas (caem devagar, cinza-quente)
    this.ashU = common(); this.ashU.uColor.value.set(0x9a8a88); this.ashU.uVel.value.set(0, -1.1, 0); this.ashU.uPx.value = 1.5; this.ashU.uTurb.value = 2.2;
    const a = mkPoints(2600, S, PT_VS, PT_FS, this.ashU, THREE.NormalBlending);
    // brasas (sobem, brilham, aditivas)
    this.emberU = common(); this.emberU.uColor.value.set(0xff7a22); this.emberU.uVel.value.set(0, 1.6, 0); this.emberU.uPx.value = 1.25; this.emberU.uTurb.value = 3.4; this.emberU.uGlow.value = 1.2;
    const e = mkPoints(1500, S, PT_VS, PT_FS, this.emberU, THREE.AdditiveBlending);
    this.ash = new THREE.Points(a.geo, a.mat); this.ember = new THREE.Points(e.geo, e.mat);
    // chuva (linhas)
    const R = new THREE.Vector3(80, 50, 80); this.rainU = { uTime: { value: 0 }, uLen: { value: 1.6 }, uCenter: { value: new THREE.Vector3() }, uSize: { value: R }, uVel: { value: new THREE.Vector3(0, -34, 0) }, uWind: { value: new THREE.Vector2() }, uColor: { value: new THREE.Color(0xffb070) }, uAlpha: { value: 0 } };
    const N = 3200, rg = new THREE.BufferGeometry(), seed = new Float32Array(N * 2 * 4), end = new Float32Array(N * 2), pos = new Float32Array(N * 2 * 3);
    for (let i = 0; i < N; i++) { const s = [Math.random(), Math.random(), Math.random(), Math.random()]; for (let k = 0; k < 2; k++) { seed.set(s, (i * 2 + k) * 4); end[i * 2 + k] = k; } }
    rg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); rg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4)); rg.setAttribute('aEnd', new THREE.BufferAttribute(end, 1)); rg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    this.rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ vertexShader: RAIN_VS, fragmentShader: RAIN_FS, uniforms: this.rainU, transparent: true, depthWrite: false, blending: THREE.NormalBlending }));
    // pluma do vulcão
    const lava0 = [...this.anchors.values()].find((x) => x.data?.lavaId === 'L0');
    this.crater = lava0 ? lava0.position.clone() : new THREE.Vector3(...(this.cfg.fallbacks.lava[0].pos));
    this.plumeU = { uTime: { value: 0 }, uH: { value: 260 }, uSpread: { value: 55 }, uRate: { value: 0.05 }, uPx: { value: 1.2 }, uBurst: { value: 0 }, uOrigin: { value: this.crater.clone().add(new THREE.Vector3(0, 6, 0)) }, uWind: { value: new THREE.Vector2() }, uColA: { value: new THREE.Color(0x2a1f22) }, uColB: { value: new THREE.Color(0xff6a20) }, uAlpha: { value: 0.55 } };
    const pl = mkPoints(260, null, PLUME_VS, PLUME_FS, this.plumeU, THREE.NormalBlending);
    this.plume = new THREE.Points(pl.geo, pl.mat);
    this.plumeFireU = { ...this.plumeU, uColA: { value: new THREE.Color(0xff5a14) }, uColB: { value: new THREE.Color(0xffd060) }, uAlpha: { value: 0 }, uH: { value: 180 }, uSpread: { value: 40 }, uRate: { value: 0.22 }, uPx: { value: 0.7 } };
    const pf = mkPoints(260, null, PLUME_VS, PLUME_FS, this.plumeFireU, THREE.AdditiveBlending);
    this.plumeFire = new THREE.Points(pf.geo, pf.mat);
    for (const o of [this.ash, this.ember, this.rain, this.plume, this.plumeFire]) { o.frustumCulled = false; o.renderOrder = 5; this.scene.add(o); this._own.push(o); }
    this.plumeFire.visible = false;
  }

  _setupLava() {
    this.lavaMeshes = []; this.lavaMat = null;
    this.root.traverse((o) => { if (o.isMesh && o.userData && o.userData.kind === 'lava') { this.lavaMeshes.push(o); this.lavaMat = o.material; o.userData._y0 = o.position.y; } });
    this.waveU = { uTime: { value: 0 }, uAmp: { value: 0.2 } };
    if (this.lavaMat) {
      const U = this.waveU; this.lavaMat.userData._origOBC = this.lavaMat.onBeforeCompile;
      this.lavaMat.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = U.uTime; sh.uniforms.uAmp = U.uAmp;
        sh.vertexShader = 'uniform float uTime; uniform float uAmp;\n' + sh.vertexShader
          .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\n vColor.rgb *= 0.86 + 0.26*sin(position.x*0.31 + uTime*1.7)*sin(position.z*0.27 - uTime*1.3);\n#endif')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += (sin(position.x*0.32 + uTime*1.4) + 0.7*sin(position.z*0.41 - uTime*1.1) + 0.5*sin((position.x+position.z)*0.23 + uTime*2.1)) * uAmp;');
      };
      this.lavaMat.customProgramCacheKey = () => 'lava_wave_v1'; this.lavaMat.needsUpdate = true;
    }
  }

  _setupGlass() {
    this.glassMeshes = []; this.brasaMats = new Set(); this.glassMat = null;
    this.root.traverse((o) => {
      if (!o.isMesh || !o.material) return; const n = o.material.name;
      if (n === 'mat_vidro') { this.glassMat = o.material; }
      if (n === 'mat_brasa') this.brasaMats.add(o.material);
    });
  }

  _setupBolt() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 2 * 24), 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    this.bolt = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xdfe6ff, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.bolt.frustumCulled = false; this.bolt.renderOrder = 6; this.scene.add(this.bolt); this._own.push(this.bolt); this._boltT = 0;
  }

  _collectSways() {
    // objetos que carregam userData.sway (bandeiras, lanternas) são registrados automaticamente
    this.root.traverse((o) => { if (o.isMesh && o.userData && o.userData.sway) this.registerSway(o, o.userData.sway); });
  }

  // ---------- API pública ----------
  /** Registra um objeto para balançar com o vento: { amp (rad), axis: 'x'|'y'|'z', freq (Hz) } */
  registerSway(obj, opts = {}) {
    const rec = { obj, amp: opts.amp ?? 0.12, axis: opts.axis || 'z', freq: opts.freq ?? 1.2, phase: this.rng() * 6.28, base: obj.rotation.clone() };
    this.sways.push(rec); return () => this.unregisterSway(obj);
  }
  unregisterSway(obj) { const i = this.sways.findIndex((s) => s.obj === obj); if (i >= 0) { const s = this.sways[i]; s.obj.rotation.copy(s.base); this.sways.splice(i, 1); } }

  setWeather(id, { instant = false } = {}) {
    if (!this.states[id]) return false;
    this.target = id; this._nextChange = this._rollNext();
    if (instant) { this.current = id; this._copyState(this.cur, this.states[id]); }
    this._announceWeather(); return true;
  }
  /** Avança para o próximo estado na lista (para o botão "Alternar clima" do preview). */
  nextWeather() { const ids = Object.keys(this.states), i = ids.indexOf(this.target); const id = ids[(i + 1) % ids.length]; this.setWeather(id); return id; }
  _announceWeather() { const s = this.states[this.target]; this.emit('weather', { id: this.target, nome: s.nome, icone: s.icone }); this.cfg.callbacks?.onWeatherChange?.({ id: this.target, nome: s.nome }); }
  pickNext() { const id = this.W.pick(this.target, { hour: this.hour, rnd: this.rng, states: this.states, transitions: this.W.transitions }); this.setWeather(id); }

  setTime(h) { this.hour = ((h % 24) + 24) % 24; }
  advanceTime(dh) { this.setTime(this.hour + dh); }
  /** Alterna entre dia (12h) e noite (0h). */
  toggleDayNight() { const night = this.state.isNight; this.setTime(night ? 9.5 : 22.5); return !night; }
  pauseTime(p = true) { this.dayPaused = p; }
  isNightHour(h = this.hour) { const d = this.cfg.dayNight; return h >= d.nightStart || h < d.nightEnd; }

  /** Erupção do vulcão (pluma, lava sobe, céu avermelhado, brasas). */
  triggerEruption(duration = 24) { this._eruptT = 0; this._eruptDur = duration; this.erupting = true; this.emit('eruption', { duration }); }
  /** Raio manual (também útil para o botão de teste). */
  strike() { this._strike(); }

  // ---------- loop ----------
  update(dt, camera) {
    dt = Math.min(dt, 0.1); this.t += dt; this._ptTime = (this._ptTime + dt) % 3600; if (camera) this.camera = camera;
    // dia/noite
    if (!this.dayPaused) this.hour = (this.hour + (24 / this.cfg.dayNight.durationSec) * dt * this.timeScale) % 24;
    // troca automática de clima
    if (this.W.autoChange) { this._nextChange -= dt; if (this._nextChange <= 0) this.pickNext(); }
    // interpola estado atual rumo ao alvo
    const tgt = this.states[this.target], k = 1 - Math.exp(-dt / Math.max(0.5, this.W.transitionSec / 3));
    for (const key of Object.keys(tgt)) { if (typeof tgt[key] === 'number') this.cur[key] = lerp(this.cur[key] ?? tgt[key], tgt[key], k); }
    for (let i = 0; i < 3; i++) this.cur.tint[i] = lerp(this.cur.tint[i], (tgt.tint || [0, 0, 0])[i], k);
    if (Math.abs((this.cur.smoke ?? 0) - tgt.smoke) < 0.02 && this.current !== this.target) this.current = this.target;
    // erupção
    if (this.erupting) { this._eruptT += dt; const x = this._eruptT / this._eruptDur; this.eruption = x < 0.15 ? x / 0.15 : x > 0.8 ? Math.max(0, (1 - x) / 0.2) : 1; if (x >= 1) { this.erupting = false; this.eruption = 0; } }
    this._windStep(dt);
    this._applyEnvironment(dt);
    this._lavaStep(dt);
    this._swayStep();
    this._lightningStep(dt);
    this._playerStep(dt);
    this._publish();
  }

  _windStep(dt) {
    const w = this.W.wind, base = w.base * (this.cur.wind ?? 0.3);
    this.gustPhase += dt;
    const gust = 1 + w.gust * (Math.sin(this.gustPhase * 0.7) * 0.6 + Math.sin(this.gustPhase * 1.9 + 1.3) * 0.4);
    this.windSpeed = Math.max(0, base * gust);
    const d = new THREE.Vector2(w.dir[0], w.dir[1]).normalize(); this.windVec.copy(d).multiplyScalar(this.windSpeed);
  }

  _applyEnvironment(dt) {
    const h = this.hour, s = this.sample; sampleKeys(h, s);
    const c = this.cur, night = this.isNightHour(h);
    // posição do sol: nasce às 6h (leste/+x), meio-dia no zênite, põe às 18h
    const ang = (h / 24) * Math.PI * 2 - Math.PI / 2, sx = Math.cos(ang), sy = Math.sin(ang);
    const sunDir = this._tmpSun || (this._tmpSun = new THREE.Vector3()); sunDir.set(sx, sy, 0.38).normalize();
    const moonDir = this._tmpMoon || (this._tmpMoon = new THREE.Vector3()); moonDir.copy(sunDir).multiplyScalar(-1);
    const elev = sunDir.y, day = smooth(-0.14, 0.22, elev);
    this.state.sunElevation = elev;
    const dark = c.darkness ?? 0, smoke = c.smoke ?? 0, flash = this.flash, er = this.eruption;
    // sky uniforms
    const U = this.skyU, tint = c.tint;
    U.uTop.value.copy(s.top); U.uMid.value.copy(s.mid); U.uBot.value.copy(s.bot);
    for (const col of [U.uTop.value, U.uMid.value]) { col.r = clamp(col.r + tint[0] * 0.5 + er * 0.12, 0, 4); col.g = clamp(col.g + tint[1] * 0.3, 0, 4); col.b = clamp(col.b + tint[2] * 0.3, 0, 4); }
    U.uTop.value.multiplyScalar(1 - dark * 0.35); U.uMid.value.multiplyScalar(1 - dark * 0.25);
    U.uSunDir.value.copy(sunDir); U.uMoonDir.value.copy(moonDir); U.uSunCol.value.copy(s.sun);
    U.uNight.value = 1 - day; U.uTime.value = this.t; U.uSmoke.value = smoke; U.uSunVis.value = day; U.uFlash.value = flash * 0.6; U.uDark.value = dark; U.uEruption.value = er;
    // luzes
    const sunI = lerp(0.38, s.sunI, day) * (c.sunMul ?? 1);
    const dir = this._tmpDir || (this._tmpDir = new THREE.Vector3()); dir.copy(moonDir).lerp(sunDir, day).normalize();
    const tgtPos = this.player?.position || new THREE.Vector3();
    this.sunLight.position.copy(tgtPos).addScaledVector(dir, 400); this.sunLight.target.position.copy(tgtPos); this.sunLight.target.updateMatrixWorld?.();
    this.sunLight.color.copy(s.sun).lerp(this._moonCol || (this._moonCol = new THREE.Color(0x8fa0e0)), 1 - day);
    this.sunLight.intensity = sunI * (1 + flash * 1.5);
    this.hemi.color.copy(s.hemiSky); this.hemi.groundColor.copy(s.hemiGround);
    this.hemi.intensity = s.hemiI * (c.hemiMul ?? 1) * (1 + flash * 2.2 + er * 0.2);
    // névoa
    const fogCol = this._fogCol || (this._fogCol = new THREE.Color());
    fogCol.copy(s.fog).lerp(this._smokeCol || (this._smokeCol = new THREE.Color(0x3a2a2e)), smoke * 0.45 * (0.4 + 0.6 * day)).lerp(this._eruptCol || (this._eruptCol = new THREE.Color(0xa83a12)), er * 0.35);
    this.fog.color.copy(fogCol); this.fog.near = c.fogNear ?? 250; this.fog.far = c.fogFar ?? 1500;
    this.scene.background = this.scene.background && this.scene.background.isColor ? this.scene.background.copy(fogCol) : this.scene.background;
    // materiais emissivos (brasa/vidro intensificam à noite e na tempestade)
    const glow = 1 + (1 - day) * 0.55 + dark * 0.25 + er * 0.35;
    for (const m of this.brasaMats) m.color.setScalar(glow);
    if (this.glassMat) { this.glassMat.color.setScalar(0.85 + (1 - day) * 1.15 + dark * 0.3 + er * 0.4 + flash * 0.4); this.glassMat.opacity = clamp(0.72 + (1 - day) * 0.26 + er * 0.1, 0, 1); }
    // dome segue a câmera
    const cam = this.camera, anchor = cam ? cam.position : tgtPos;
    this.sky.position.copy(anchor);
    const far = cam && cam.far ? cam.far * 0.85 : 4000; this.sky.scale.setScalar(Math.min(this.skyRadius * 5, far));
    // partículas
    const center = cam ? cam.position : tgtPos; this._ptUpdate(center, c, er);
    this.state.isNight = night; this.state.hour = h;
  }

  _ptUpdate(center, c, er) {
    const t = this._ptTime, wv = this.windVec;
    const ashA = clamp((c.cinza ?? 0) + er * 0.8, 0, 1), emberA = clamp((c.brasa ?? 0) + er * 0.9, 0, 1), rainA = clamp(c.chuva ?? 0, 0, 1);
    for (const u of [this.ashU, this.emberU]) { u.uTime.value = t; u.uCenter.value.copy(center); u.uWind.value.set(wv.x * 0.9, wv.y * 0.9); }
    this.ashU.uAlpha.value = ashA * 0.75; this.emberU.uAlpha.value = emberA * 0.95;
    this.ash.visible = ashA > 0.02; this.ember.visible = emberA > 0.02;
    this.rainU.uTime.value = t; this.rainU.uCenter.value.copy(center); this.rainU.uWind.value.set(wv.x * 1.4, wv.y * 1.4); this.rainU.uAlpha.value = rainA * 0.5; this.rain.visible = rainA > 0.03;
    this.rainU.uColor.value.set(this.state.isNight ? 0xff9a60 : 0xffb070);
    const pu = this.plumeU, pf = this.plumeFireU;
    pu.uTime.value = t; pf.uTime.value = t; pu.uWind.value.set(wv.x * 0.18, wv.y * 0.18); pf.uWind.value.copy(pu.uWind.value);
    pu.uBurst.value = er; pu.uH.value = 240 + er * 140; pu.uSpread.value = 55 + er * 40; pu.uAlpha.value = 0.38 + (c.smoke ?? 0) * 0.15 + er * 0.35; pu.uRate.value = 0.045 + er * 0.06;
    pf.uAlpha.value = er * 0.95 + (this.state.isNight ? 0.12 : 0.04); this.plumeFire.visible = pf.uAlpha.value > 0.02; pf.uRate.value = 0.14 + er * 0.2;
  }

  _lavaStep(dt) {
    const W = this.W.water, c = this.cur;
    this.lavaTarget = W.baseLevel + (c.lavaDelta ?? 0) + this.eruption * W.eruptionRise + Math.sin(this.t * 0.11) * 0.08;
    const d = this.lavaTarget - this.lavaLevel, step = W.riseSpeed * dt;
    this.lavaLevel += Math.abs(d) < step ? d : Math.sign(d) * step;
    this.waveAmp = lerp(this.waveAmp, W.wave.amp * 0.5 + (c.waveAmp ?? 0.2) * W.wave.amp + this.eruption * 0.35, 1 - Math.exp(-dt * 2));
    this.waveU.uTime.value = this.t * W.wave.speed * W.wave.freq; this.waveU.uAmp.value = this.waveAmp;
    for (const m of this.lavaMeshes) m.position.y = (m.userData._y0 || 0) + this.lavaLevel;
  }

  _swayStep() {
    const sc = this.W.wind.swayScale, w = clamp(0.25 + this.windSpeed * 0.28, 0, 2.2);
    for (const s of this.sways) {
      const a = s.amp * w * sc * (Math.sin(this.t * s.freq * 6.283 + s.phase) * 0.7 + Math.sin(this.t * s.freq * 2.1 + s.phase * 2) * 0.3);
      s.obj.rotation.set(s.base.x, s.base.y, s.base.z); s.obj.rotation[s.axis] = s.base[s.axis] + a;
    }
  }

  _lightningStep(dt) {
    this.flash = Math.max(0, this.flash - dt * 3.2);
    if (this._boltT > 0) { this._boltT -= dt; this.bolt.material.opacity = clamp(this._boltT / 0.18, 0, 1); if (this._boltT <= 0) this.bolt.visible = false; }
    const lg = this.cur.lightning ?? 0; if (lg < 0.35) return;
    this._nextBolt -= dt; if (this._nextBolt <= 0) { this._strike(); const L = this.W.lightning; this._nextBolt = (L.minGap + this.rng() * (L.maxGap - L.minGap)) / lg; }
  }
  _strike() {
    const p = this.player?.position || new THREE.Vector3(), a = this.rng() * 6.283, d = 120 + this.rng() * 380;
    const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, pos = this.bolt.geometry.attributes.position.array;
    let cx = x, cz = z, cy = 320; const seg = 24, gy = Math.max(0, (this.player?.position?.y ?? 0) - 10);
    for (let i = 0; i < seg; i++) { const ny = lerp(320, gy, (i + 1) / seg), nx = cx + (this.rng() - 0.5) * 22, nz = cz + (this.rng() - 0.5) * 22; pos.set([cx, cy, cz, nx, ny, nz], i * 6); cx = nx; cy = ny; cz = nz; }
    this.bolt.geometry.attributes.position.needsUpdate = true; this.bolt.visible = true; this._boltT = 0.18; this.bolt.material.opacity = 1;
    this.flash = this.W.lightning.flash; this.emit('lightning', { distance: d, x, z, delay: d / 343 });
  }

  // ---------- exposição do jogador ----------
  _playerStep(dt) {
    if (!this.player) return; const E = this.W.exposure, st = this.state, c = this.cur, p = this.player.position;
    this._shelterT -= dt;
    if (this._shelterT <= 0) { this._shelterT = 1 / E.shelterCheckHz; this._computeShelter(p); }
    const exposed = !st.sheltered, rain = c.chuva ?? 0, ashI = c.cinza ?? 0;
    // molhado
    if (exposed && rain > 0.05) st.wet = clamp(st.wet + (c.wetRate ?? 0) * rain * dt, 0, 100);
    else st.wet = clamp(st.wet - (st.sheltered ? E.wetFadeCovered : E.dryRate * (0.4 + c.heat ?? 0.4)) * dt, 0, 100);
    // cinzas
    if (exposed && ashI > 0.05) st.ash = clamp(st.ash + (c.ashRate ?? 0) * ashI * dt, 0, 100); else st.ash = clamp(st.ash - E.ashFade * dt, 0, 100);
    // calor: sol + proximidade da lava
    this._lavaProx(p);
    const solar = exposed ? (c.heat ?? 0) * smooth(-0.05, 0.6, this.state.sunElevation) * 60 : 0, lavaH = this.state.nearLava * 80, target = clamp(Math.max(solar, lavaH) * (st.wet > 30 ? 0.6 : 1), 0, 100);
    st.heat = lerp(st.heat, target, 1 - Math.exp(-dt * 0.8));
    const m = Math.max(st.wet, st.ash * 0.8, st.heat * 0.9);
    st.exposure = m; st.effectKind = m < 3 ? 'neutro' : (m === st.wet ? 'molhado' : m === st.ash * 0.8 ? 'cinzas' : 'calor');
  }
  _lavaProx(p) {
    let best = 0; const R = this.W.water.heatRadius;
    for (const a of this.anchors.values()) {
      const d = a.data; if (!d || d.type !== 'lava' || d.pequena === undefined && !d.lavaId) continue;
      let dist;
      if (d.linha && d.linha.length > 1) { dist = 1e9; for (let i = 0; i < d.linha.length - 1; i++) { const A = d.linha[i], B = d.linha[i + 1], dx = B[0] - A[0], dz = B[1] - A[1], l2 = dx * dx + dz * dz || 1, t = clamp(((p.x - A[0]) * dx + (p.z - A[1]) * dz) / l2, 0, 1); dist = Math.min(dist, Math.hypot(p.x - (A[0] + dx * t), p.z - (A[1] + dz * t)) - (d.radius || 5)); } }
      else dist = Math.hypot(p.x - a.position.x, p.z - a.position.z) - (d.radius || 8);
      if (Math.abs(p.y - a.position.y) > 30) continue;
      best = Math.max(best, 1 - smooth(2, R, dist));
    }
    this.state.nearLava = best;
  }
  _computeShelter(p) {
    const st = this.state; let name = '', inside = false;
    for (const a of this.anchors.values()) {
      const d = a.data; if (!d || d.type !== 'abrigo') continue;
      const dy = p.y - a.position.y; if (dy < -2 || dy > 28) continue;
      const dx = Math.abs(p.x - a.position.x), dz = Math.abs(p.z - a.position.z);
      const hit = d.shape === 'box' ? (dx <= (d.hx || d.radius) && dz <= (d.hz || d.radius)) : Math.hypot(dx, dz) <= (d.radius || 6);
      if (hit) { inside = true; name = d.nome || a.name; break; }
    }
    // raycast de teto (proxies de parede/teto)
    let ceilHit = false, dist = 1e9;
    if (this.ceiling.length) {
      this._ray.set(this._rayO || (this._rayO = new THREE.Vector3()), this._rayD || (this._rayD = new THREE.Vector3(0, 1, 0)));
      this._rayO.set(p.x, p.y + 1.6, p.z); this._ray.ray.origin.copy(this._rayO); this._ray.ray.direction.set(0, 1, 0);
      const hits = this._ray.intersectObjects(this.ceiling, false); if (hits.length) { ceilHit = true; dist = hits[0].distance; }
    }
    const sheltered = ceilHit && (inside ? dist < 60 : dist < 14);
    if (!sheltered && inside && !this.ceiling.length) { /* sem raycast disponível: confia na âncora */ st.sheltered = true; st.shelterName = name; return; }
    st.sheltered = sheltered; st.shelterName = sheltered ? (name || 'Cobertura') : '';
  }

  _publish() {
    const st = this.state, W = this.W.water, c = this.cur, h = this.hour;
    st.weatherId = this.target; const s = this.states[this.target]; st.weatherName = s.nome; st.weatherIcon = s.icone;
    st.hour = h; const hh = Math.floor(h), mm = Math.floor((h - hh) * 60); st.clock = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
    st.phase = h >= 5.5 && h < 8 ? 'amanhecer' : h >= 8 && h < 17.5 ? 'dia' : h >= 17.5 && h < 20 ? 'entardecer' : 'noite';
    if (st.phase !== this._phasePrev) { this._phasePrev = st.phase; this.emit('phase', { phase: st.phase, hour: h }); }
    st.isRaining = (c.chuva ?? 0) > 0.3; st.isStorm = this.target === 'tempestade_vulcanica' || (c.lightning ?? 0) > 0.5;
    st.lavaLevel = this.lavaLevel; st.lavaPct = clamp((this.lavaLevel - W.minLevel) / (W.maxLevel - W.minLevel), 0, 1) * 100;
    st.wind = this.windSpeed; st.windX = this.windVec.x; st.windZ = this.windVec.y; st.erupting = this.erupting; st.eruption = this.eruption;
    st.thermal = this.W.wind.thermal.strength * (c.heat ?? 0.5) * (0.4 + 0.6 * smooth(-0.1, 0.5, st.sunElevation)); st.smoke = c.smoke ?? 0; st.rain = c.chuva ?? 0; st.ashAmount = c.cinza ?? 0; st.darkness = c.darkness ?? 0;
  }

  dispose() {
    for (const o of this._own) { this.scene.remove(o); o.geometry?.dispose?.(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose?.()); }
    this._own.length = 0;
    if (this._ownLights) { this.scene.remove(this.sunLight, this.hemi, this.sunLight.target); this.sunLight.dispose?.(); this.hemi.dispose?.(); }
    if (this._fogCreated) this.scene.fog = this._prevFog;
    for (const s of this.sways) s.obj.rotation.copy(s.base); this.sways.length = 0;
    if (this.lavaMat) { this.lavaMat.onBeforeCompile = this.lavaMat.userData._origOBC || (() => {}); this.lavaMat.needsUpdate = true; }
    for (const m of this.lavaMeshes) m.position.y = m.userData._y0 || 0;
    this.clear();
  }
}
