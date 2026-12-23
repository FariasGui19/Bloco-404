import * as T from '../../vendor/three.module.js';

/**
 * Reino de Fogo — região portal procedural.
 *
 * Não existe pacote/pasta `reino-fogo` em assets/regioes (verificado:
 * só casa-arvore, marceline, reino-doce, reino-gelado, reino-geleca),
 * então o reino é construído em código, no mesmo esquema das outras
 * regiões: silhueta de longe no continente (regionManager), transição
 * por perímetro/portão com fade, interior jogável com chão/colisão/
 * spawn/saída, NPCs com rotina, eventos aleatórios e clima próprio.
 * A iluminação/hora vem do relógio compartilhado (regionManager),
 * como no Reino Doce.
 */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a || 1), 0, 1); return t * t * (3 - 2 * t); };
const hash2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };

export const REINO_FOGO_EVENTS = Object.freeze({
  erupcao: 'Erupção do vulcão!',
  chuva_de_cinzas: 'Chuva de cinzas sobre o reino',
  danca_das_chamas: 'Dança das chamas na praça',
  rio_de_lava_sobe: 'O rio de lava está subindo',
  vagalumes_de_brasa: 'Vagalumes de brasa no ar',
});

export const REINO_FOGO_WEATHER = Object.freeze({
  brasas:              { label: 'Brasas no ar',        cloud: 0.15, fog: '#c98a6a', near: 160, far: 1450, ember: 1.0, ash: 0,   sunMul: 1.0 },
  calor:               { label: 'Calor de forja',      cloud: 0.0,  fog: '#e8b088', near: 220, far: 1650, ember: 0.4, ash: 0,   sunMul: 1.15 },
  cinzas:              { label: 'Cinzas caindo',       cloud: 0.7,  fog: '#8a7a72', near: 90,  far: 850,  ember: 0.6, ash: 1,   sunMul: 0.75 },
  fumaca:              { label: 'Fumaça do vulcão',    cloud: 0.85, fog: '#6a5a52', near: 60,  far: 620,  ember: 0.8, ash: 0.4, sunMul: 0.6 },
  tempestade_de_brasa: { label: 'Tempestade de brasa', cloud: 0.6,  fog: '#a85a3a', near: 80,  far: 950,  ember: 2.4, ash: 0.2, sunMul: 0.85 },
});

// altura do terreno do reino (coords locais da região, origem no centro)
export function reinoFogoHeight(x, z) {
  const r = Math.hypot(x, z);
  let h = (Math.sin(x * 0.021) + Math.cos(z * 0.017)) * 0.8 + (hash2(Math.floor(x / 18), Math.floor(z / 18)) - 0.5) * 0.7;
  // praça central plana
  h = lerp(0, h, smooth(55, 110, r));
  // vulcão ao norte
  const dv = Math.hypot(x, z + 215);
  h += 52 * Math.pow(1 - smooth(18, 118, dv), 1.6);
  // borda montanhosa (muralha natural do reino)
  h += smooth(235, 315, r) * 40;
  // corredor do portão sul plano
  const gate = (1 - smooth(10, 26, Math.abs(x))) * smooth(150, 210, z);
  h = lerp(h, 0, gate);
  return h;
}

const LAVA_POOLS = [
  { x: 118, z: 96, r: 26 }, { x: -150, z: -60, r: 20 }, { x: 150, z: -128, r: 17 },
];
const LAVA_RIVER = { x: -95, halfW: 9, z0: -175, z1: 175, bridgeZ: 30 };

const NPC_DEFS = [
  ['Brasa', 0xff7a3a, 'ferreiro'], ['Cinza', 0x9a8a7a, 'padeira'], ['Fagulha', 0xffb03a, 'mensageira'],
  ['Magma', 0xd84a2a, 'guarda'], ['Faísca', 0xffd23a, 'mercadora'], ['Carvão', 0x5a4a42, 'mineiro'],
  ['Labareda', 0xff5a6a, 'dançarina'], ['Tição', 0xc96a3a, 'carpinteiro'], ['Vulcano', 0x8a3a2a, 'guarda'],
  ['Cintila', 0xff9ad5, 'joalheira'], ['Fumaça', 0x7a7a8a, 'vigia'], ['Brasinha', 0xffa86a, 'criança'],
];
const NPC_LINES = {
  ferreiro: 'A forja nunca esfria aqui. Quer ver uma lâmina nascer?',
  padeira: 'Pão assado na pedra do vulcão: crocante por fora, macio por dentro.',
  mensageira: 'Levo recados até a Casa na Árvore. O vento oeste ajuda.',
  guarda: 'O portão sul fica aberto para viajantes. Não pise na lava.',
  mercadora: 'Vidro vulcânico, especiarias e brasas eternas. Dê uma olhada!',
  mineiro: 'A montanha canta quando a picareta acerta o veio certo.',
  dançarina: 'Quando o vulcão ronca, a gente dança na praça.',
  carpinteiro: 'Madeira aqui vira carvão rápido. Construímos em pedra negra.',
  joalheira: 'Obsidiana polida guarda a luz do entardecer.',
  vigia: 'Da torre dá para ver a Casa na Árvore no horizonte.',
  criança: 'Eu já contei todas as brasas do céu. São muitas!',
};

export function mountReinoFogo({ scene, def, log = () => {}, reportFn = () => {}, getHour = () => 12 }) {
  const root = new T.Group();
  root.name = 'reino-fogo-root';
  const mats = [];
  const mat = (c, o = {}) => { const m = new T.MeshLambertMaterial({ color: c, ...o }); mats.push(m); return m; };
  const basic = (c, o = {}) => { const m = new T.MeshBasicMaterial({ color: c, ...o }); mats.push(m); return m; };
  const solids = []; // {x,z,w,d,top}
  const addSolid = (x, z, w, d, top = 30) => solids.push({ x, z, w, d, top });

  // ---- terreno ----
  const SIZE = 680, SEG = 96;
  const groundGeo = new T.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  groundGeo.rotateX(-Math.PI / 2);
  {
    const p = groundGeo.getAttribute('position');
    const col = new Float32Array(p.count * 3);
    const cA = new T.Color('#6a4a34'), cB = new T.Color('#4a3428'), cC = new T.Color('#8a6248'), cEmber = new T.Color('#c9541e');
    const tmp = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const h = reinoFogoHeight(x, z);
      p.setY(i, h);
      const n = hash2(Math.floor(x / 9), Math.floor(z / 9));
      tmp.copy(cA).lerp(cB, n).lerp(cC, smooth(18, 60, h) * 0.6);
      // veios de brasa no basalto (perto do vulcão e dos lagos de lava)
      const dv = Math.hypot(x, z + 215);
      const crack = smooth(0.86, 0.97, hash2(Math.floor(x / 5) + 40, Math.floor(z / 5))) * (1 - smooth(60, 190, dv));
      if (crack > 0) tmp.lerp(cEmber, crack * 0.85);
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    groundGeo.setAttribute('color', new T.BufferAttribute(col, 3));
    groundGeo.computeVertexNormals();
  }
  const ground = new T.Mesh(groundGeo, new T.MeshLambertMaterial({ vertexColors: true }));
  mats.push(ground.material);
  ground.name = 'reino-fogo-terreno';
  root.add(ground);

  // ---- lava (lagos + rio + cratera) ----
  const lavaMat = basic(0xff5a1a);
  const lavaHotMat = basic(0xffa02a);
  const lavaMeshes = [];
  for (const pool of LAVA_POOLS) {
    const m = new T.Mesh(new T.CircleGeometry(pool.r, 26).rotateX(-Math.PI / 2), lavaMat);
    m.position.set(pool.x, reinoFogoHeight(pool.x, pool.z) + 0.25, pool.z);
    root.add(m); lavaMeshes.push(m);
    const rim = new T.Mesh(new T.TorusGeometry(pool.r + 1.5, 1.6, 6, 26).rotateX(Math.PI / 2), mat(0x33241e));
    rim.position.copy(m.position); root.add(rim);
  }
  const river = new T.Mesh(new T.PlaneGeometry(LAVA_RIVER.halfW * 2, LAVA_RIVER.z1 - LAVA_RIVER.z0).rotateX(-Math.PI / 2), lavaMat);
  river.position.set(LAVA_RIVER.x, 0.22, (LAVA_RIVER.z0 + LAVA_RIVER.z1) / 2);
  root.add(river); lavaMeshes.push(river);
  // ponte de pedra sobre o rio
  const bridge = new T.Mesh(new T.BoxGeometry(30, 1.1, 9), mat(0x5a4638));
  bridge.position.set(LAVA_RIVER.x, 0.65, LAVA_RIVER.bridgeZ);
  root.add(bridge);
  for (const sx of [-14, 14]) {
    const post = new T.Mesh(new T.BoxGeometry(1.4, 3.4, 1.4), mat(0x33241e));
    post.position.set(LAVA_RIVER.x + sx, 1.7, LAVA_RIVER.bridgeZ);
    root.add(post);
    const flame = new T.Mesh(new T.ConeGeometry(0.8, 2.2, 7), lavaHotMat);
    flame.position.set(LAVA_RIVER.x + sx, 4.4, LAVA_RIVER.bridgeZ);
    flame.name = 'chama'; root.add(flame);
  }
  // cratera pulsante
  const crater = new T.Mesh(new T.CircleGeometry(17, 22).rotateX(-Math.PI / 2), lavaHotMat);
  crater.position.set(0, reinoFogoHeight(0, -215) + 0.4, -215);
  crater.name = 'cratera';
  root.add(crater); lavaMeshes.push(crater);

  // ---- construções ----
  const basalt = mat(0x4a382e), basaltLight = mat(0x6a5044), roofMat = mat(0x8a3a22), woodMat = mat(0x6a4a30);
  const winMat = basic(0xffb03a);
  function tower(x, z, h, r) {
    const y = reinoFogoHeight(x, z);
    const g = new T.Group(); g.position.set(x, y, z);
    const body = new T.Mesh(new T.CylinderGeometry(r * 0.78, r, h, 8), basalt);
    body.position.y = h / 2; g.add(body);
    const cap = new T.Mesh(new T.ConeGeometry(r * 1.15, r * 1.7, 8), roofMat);
    cap.position.y = h + r * 0.85; g.add(cap);
    const flame = new T.Mesh(new T.ConeGeometry(r * 0.32, r * 1.5, 7), lavaHotMat);
    flame.position.y = h + r * 1.9; flame.name = 'chama'; g.add(flame);
    for (let i = 0; i < 3; i++) {
      const w = new T.Mesh(new T.BoxGeometry(1.6, 2.6, 0.5), winMat);
      const a = i * 2.1 + x;
      w.position.set(Math.sin(a) * r * 0.86, h * (0.35 + i * 0.22), Math.cos(a) * r * 0.86);
      w.rotation.y = a; g.add(w);
    }
    root.add(g); addSolid(x, z, r * 2, r * 2, y + h);
    return g;
  }
  function house(x, z, w, d, h, roofColor) {
    const y = reinoFogoHeight(x, z);
    const g = new T.Group(); g.position.set(x, y, z);
    g.rotation.y = Math.atan2(-x, -z);
    const body = new T.Mesh(new T.BoxGeometry(w, h, d), basaltLight);
    body.position.y = h / 2; g.add(body);
    const roof = new T.Mesh(new T.ConeGeometry(Math.hypot(w, d) / 2, h * 0.75, 4), mat(roofColor));
    roof.position.y = h + h * 0.37; roof.rotation.y = Math.PI / 4; g.add(roof);
    const door = new T.Mesh(new T.BoxGeometry(1.8, 3.2, 0.4), woodMat);
    door.position.set(0, 1.6, d / 2 + 0.1); g.add(door);
    for (const sx of [-w / 4, w / 4]) {
      const win = new T.Mesh(new T.BoxGeometry(1.5, 1.5, 0.4), winMat);
      win.position.set(sx, h * 0.62, d / 2 + 0.1); g.add(win);
    }
    const chimney = new T.Mesh(new T.BoxGeometry(1.1, 3.4, 1.1), basalt);
    chimney.position.set(w / 3, h + 1.4, 0); g.add(chimney);
    root.add(g); addSolid(x, z, Math.max(w, d), Math.max(w, d), y + h);
    return { x, z, doorX: x + Math.sin(g.rotation.y) * (d / 2 + 3), doorZ: z + Math.cos(g.rotation.y) * (d / 2 + 3) };
  }
  // portão sul (entrada)
  for (const sx of [-11, 11]) {
    const p = new T.Mesh(new T.CylinderGeometry(2.6, 3.4, 24, 8), basalt);
    p.position.set(sx, 12, 252); root.add(p); addSolid(sx, 252, 7, 7, 24);
    const flame = new T.Mesh(new T.ConeGeometry(1.7, 6, 8), lavaHotMat);
    flame.position.set(sx, 27, 252); flame.name = 'chama'; root.add(flame);
  }
  const lintel = new T.Mesh(new T.BoxGeometry(30, 4, 5), basaltLight);
  lintel.position.set(0, 23, 252); root.add(lintel);
  const gateSign = new T.Mesh(new T.BoxGeometry(10, 3, 0.6), winMat);
  gateSign.position.set(0, 19.5, 249.2); root.add(gateSign);

  tower(-70, -120, 62, 13); tower(84, -96, 74, 15); tower(150, 40, 52, 11); tower(-168, 92, 46, 10);
  const homes = [];
  const houseSpots = [[-46, 66], [44, 78], [72, 18], [-58, -18], [38, -52], [-30, -78], [96, 118], [-120, 150], [128, -38], [18, 128]];
  const roofColors = [0x8a3a22, 0xa84a2a, 0x6a3a5a, 0xb85a2a, 0x7a2a3a];
  houseSpots.forEach(([x, z], i) => homes.push(house(x, z, 11 + (i % 3) * 2, 10, 7 + (i % 2) * 2, roofColors[i % roofColors.length])));
  // forja (leste da praça) com chaminé alta
  const forge = house(58, 44, 16, 13, 10, 0x5a2a1a);
  const forgeChimney = new T.Mesh(new T.CylinderGeometry(1.8, 2.6, 22, 8), basalt);
  forgeChimney.position.set(64, reinoFogoHeight(64, 40) + 16, 40); root.add(forgeChimney);
  // barracas do mercado ao redor da praça
  const stallSpots = [[-26, 30], [26, 30], [-30, -6], [30, -6], [0, 44]];
  for (const [x, z] of stallSpots) {
    const y = reinoFogoHeight(x, z);
    const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(-x, -z);
    const counter = new T.Mesh(new T.BoxGeometry(7, 2.2, 3.4), woodMat); counter.position.y = 1.1; g.add(counter);
    const canopy = new T.Mesh(new T.ConeGeometry(5.6, 2.6, 4), mat(roofColors[Math.abs(x + z) % roofColors.length]));
    canopy.position.y = 5.4; canopy.rotation.y = Math.PI / 4; g.add(canopy);
    for (const sx of [-3, 3]) { const post = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 4.4, 5), woodMat); post.position.set(sx, 2.2, 1.4); g.add(post); }
    for (let i = 0; i < 4; i++) {
      const gem = new T.Mesh(new T.OctahedronGeometry(0.55), basic([0xffb03a, 0xff5a6a, 0x8ad0ff, 0xffd23a][i]));
      gem.position.set(-2.4 + i * 1.6, 2.8, 0); g.add(gem);
    }
    root.add(g); addSolid(x, z, 7.5, 5, y + 4);
  }
  // fonte de lava da praça + obelisco
  const fountain = new T.Mesh(new T.CylinderGeometry(7, 8.4, 2.2, 14), basalt);
  fountain.position.set(0, 1.1, 8); root.add(fountain); addSolid(0, 8, 16, 16, 3);
  const fountainLava = new T.Mesh(new T.CircleGeometry(6.2, 18).rotateX(-Math.PI / 2), lavaHotMat);
  fountainLava.position.set(0, 2.3, 8); root.add(fountainLava); lavaMeshes.push(fountainLava);
  const obelisk = new T.Mesh(new T.ConeGeometry(2.4, 17, 6), basalt);
  obelisk.position.set(0, 10, 8); root.add(obelisk);
  const obeliskFlame = new T.Mesh(new T.ConeGeometry(1.5, 5.4, 7), lavaHotMat);
  obeliskFlame.position.set(0, 20.5, 8); obeliskFlame.name = 'chama'; root.add(obeliskFlame);
  // pedras de obsidiana espalhadas
  for (let i = 0; i < 26; i++) {
    const a = hash2(i, 7) * Math.PI * 2, r = 90 + hash2(i, 13) * 150;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x, z + 215) < 90) continue;
    const s = 2 + hash2(i, 21) * 5;
    const rock = new T.Mesh(new T.ConeGeometry(s * 0.55, s * 2.1, 6), basalt);
    rock.position.set(x, reinoFogoHeight(x, z) + s * 0.8, z);
    rock.rotation.z = (hash2(i, 31) - 0.5) * 0.35;
    root.add(rock);
  }

  // ---- partículas: brasas/cinzas + fumaça da cratera ----
  const P = 520, pPos = new Float32Array(P * 3);
  for (let i = 0; i < P; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 420;
    pPos[i * 3 + 1] = Math.random() * 55;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 420;
  }
  const pGeo = new T.BufferGeometry();
  pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
  const pMat = new T.PointsMaterial({ color: 0xffa02a, size: 0.85, transparent: true, opacity: 0.9, depthWrite: false });
  mats.push(pMat);
  const embers = new T.Points(pGeo, pMat);
  embers.frustumCulled = false;
  root.add(embers);
  const S = 90, sPos = new Float32Array(S * 3);
  for (let i = 0; i < S; i++) { sPos[i * 3] = (Math.random() - 0.5) * 22; sPos[i * 3 + 1] = Math.random() * 70; sPos[i * 3 + 2] = -215 + (Math.random() - 0.5) * 22; }
  const sGeo = new T.BufferGeometry();
  sGeo.setAttribute('position', new T.BufferAttribute(sPos, 3));
  const sMat = new T.PointsMaterial({ color: 0x8a7a72, size: 3.4, transparent: true, opacity: 0.4, depthWrite: false });
  mats.push(sMat);
  const smoke = new T.Points(sGeo, sMat);
  smoke.frustumCulled = false;
  root.add(smoke);

  // ---- NPCs com rotina ----
  const plazaSpots = stallSpots.map(([x, z]) => ({ x: x * 0.8, z: z + 10 }));
  plazaSpots.push({ x: 10, z: 18 }, { x: -12, z: 16 }, { x: 6, z: -14 });
  const workSpots = [
    { x: 52, z: 52 }, { x: -40, z: 58 }, { x: 8, z: 236 }, { x: -64, z: -104 },
    { x: 24, z: 36 }, { x: -140, z: 132 }, { x: 78, z: -80 }, { x: -24, z: 36 },
    { x: -8, z: 236 }, { x: 30, z: 0 }, { x: 140, z: 30 }, { x: -6, z: 20 },
  ];
  const npcs = NPC_DEFS.map(([name, color, job], i) => {
    const g = new T.Group();
    const bodyMat = mat(color);
    const body = new T.Mesh(new T.CylinderGeometry(0.34, 0.52, 1.15, 8), bodyMat);
    body.position.y = 0.85; g.add(body);
    const head = new T.Mesh(new T.SphereGeometry(0.34, 10, 8), mat(0xf2c49a));
    head.position.y = 1.72; g.add(head);
    const hair = new T.Mesh(new T.ConeGeometry(0.3, 0.95, 7), basic(i % 2 ? 0xff7a1a : 0xffb03a));
    hair.position.y = 2.3; hair.name = 'chama'; g.add(hair);
    for (const sx of [-0.13, 0.13]) {
      const eye = new T.Mesh(new T.SphereGeometry(0.05, 6, 5), basic(0x241a16));
      eye.position.set(sx, 1.78, 0.3); g.add(eye);
    }
    for (const sx of [-0.48, 0.48]) {
      const arm = new T.Mesh(new T.CylinderGeometry(0.11, 0.13, 0.85, 6), bodyMat);
      arm.position.set(sx, 0.95, 0); arm.rotation.z = sx > 0 ? -0.25 : 0.25; g.add(arm);
    }
    const home = homes[i % homes.length];
    const start = { x: home.doorX, z: home.doorZ };
    g.position.set(start.x, reinoFogoHeight(start.x, start.z), start.z);
    root.add(g);
    return {
      name, job, o: g, home: start, work: workSpots[i % workSpots.length],
      plaza: plazaSpots[i % plazaSpots.length], tx: start.x, tz: start.z,
      ph: Math.random() * 6, speed: 2 + (i % 3) * 0.35, scale: job === 'criança' ? 0.68 : 1,
    };
  });
  for (const n of npcs) n.o.scale.setScalar(n.scale);

  // ---- estado: clima + eventos ----
  let weatherId = 'brasas';
  let event = null, eventTimer = 38 + Math.random() * 40, clock = 0;
  function triggerEvent(id) {
    if (!REINO_FOGO_EVENTS[id]) id = Object.keys(REINO_FOGO_EVENTS)[(Math.random() * 5) | 0];
    event = { id, label: REINO_FOGO_EVENTS[id], t: 0, dur: id === 'danca_das_chamas' ? 30 : 24 };
    reportFn(`✦ ${event.label}`);
    log(`[Reino de Fogo] evento: ${id}`);
    return { id, label: event.label };
  }
  function npcTarget(n, hour) {
    if (event?.id === 'danca_das_chamas') {
      const i = npcs.indexOf(n), a = (i / npcs.length) * Math.PI * 2;
      return { x: Math.cos(a) * 13, z: 8 + Math.sin(a) * 13 };
    }
    if (hour < 6 || hour >= 21.5) return n.home;                    // noite: casa
    if (hour < 11.5) return n.work;                                  // manhã: trabalho
    if (hour < 14) return n.plaza;                                   // almoço: praça/mercado
    if (hour < 18.5) return n.work;                                  // tarde: trabalho
    return n.plaza;                                                  // entardecer: praça
  }

  scene.add(root);
  const spawn = new T.Vector3(0, reinoFogoHeight(0, 238) + 0.5, 238);
  log(`Reino de Fogo montado (procedural): ${npcs.length} NPCs, ${solids.length} sólidos, spawn (${spawn.x}, ${spawn.y.toFixed(1)}, ${spawn.z})`);

  return {
    def, sea: -999, extent: 330, ceiling: 230, minY: -40,
    usesSharedAtmosphere: true,
    region: { root, npcs },
    anchors: { ancora_spawn: { position: spawn.clone() }, ancora_portao_reino_fogo: { position: new T.Vector3(0, 1, 252) } },
    files: ['js/dimension/world/reinoFogo.js (procedural — sem pacote em assets/regioes)'],
    spawn,
    groundAt(x, z) {
      if (Math.abs(x - LAVA_RIVER.x) < 15 && Math.abs(z - LAVA_RIVER.bridgeZ) < 4.5) return 1.2; // ponte
      return reinoFogoHeight(x, z);
    },
    terrainHeight(x, z) { return reinoFogoHeight(x, z); },
    blocked(x, y, z, r = 0.38) {
      const rad = Math.hypot(x, z);
      if (rad > 284) return true; // muralha natural
      if (Math.hypot(x, z + 215) < 20) return true; // cratera
      for (const pool of LAVA_POOLS) if (Math.hypot(x - pool.x, z - pool.z) < pool.r - 1) return true;
      if (Math.abs(x - LAVA_RIVER.x) < LAVA_RIVER.halfW && z > LAVA_RIVER.z0 && z < LAVA_RIVER.z1
        && Math.abs(z - LAVA_RIVER.bridgeZ) >= 4.5) return true;
      for (const s of solids) {
        if (y < s.top - 0.05 && Math.abs(x - s.x) <= s.w / 2 + r && Math.abs(z - s.z) <= s.d / 2 + r) return true;
      }
      return false;
    },
    weatherStates() { return Object.keys(REINO_FOGO_WEATHER); },
    setWeather(id) {
      if (!REINO_FOGO_WEATHER[id]) return false;
      weatherId = id;
      reportFn(`Clima do Reino de Fogo: ${REINO_FOGO_WEATHER[id].label}`);
      return true;
    },
    get weather() { return weatherId; },
    weatherCloud() { return REINO_FOGO_WEATHER[weatherId].cloud; },
    atmosphereTint() {
      const w = REINO_FOGO_WEATHER[weatherId];
      return { fog: w.fog, amount: 0.55, near: w.near, far: w.far, sunMul: w.sunMul };
    },
    randomEvents() { return Object.keys(REINO_FOGO_EVENTS); },
    triggerEvent,
    get currentEvent() { return event; },
    prompt(controller) {
      let best = null, bd = 4.5;
      for (const n of npcs) {
        const d = Math.hypot(controller.x - n.o.position.x, controller.z - n.o.position.z);
        if (d < bd) { bd = d; best = n; }
      }
      return best ? `E · Falar com ${best.name} (${best.job})` : null;
    },
    interact(controller) {
      let best = null, bd = 4.5;
      for (const n of npcs) {
        const d = Math.hypot(controller.x - n.o.position.x, controller.z - n.o.position.z);
        if (d < bd) { bd = d; best = n; }
      }
      if (!best) return null;
      const line = `${best.name}: ${NPC_LINES[best.job] || 'Que as brasas te guiem.'}`;
      reportFn(line);
      return line;
    },
    update(dt, ctx) {
      clock += dt;
      const hour = getHour();
      const w = REINO_FOGO_WEATHER[weatherId];
      // eventos aleatórios
      eventTimer -= dt;
      if (!event && eventTimer <= 0) { triggerEvent(); eventTimer = 45 + Math.random() * 50; }
      if (event) { event.t += dt; if (event.t > event.dur) event = null; }
      const erupting = event?.id === 'erupcao';
      const lavaRise = event?.id === 'rio_de_lava_sobe' ? 1 : 0;
      // lava pulsante
      const pulse = 0.5 + 0.5 * Math.sin(clock * (erupting ? 6 : 2.2));
      lavaMat.color.setHex(0xff5a1a).lerp(new T.Color(0xff8a2a), pulse * 0.6 + lavaRise * 0.3);
      lavaHotMat.color.setHex(0xffa02a).lerp(new T.Color(0xffd23a), pulse * (erupting ? 0.9 : 0.45));
      crater.scale.setScalar(1 + (erupting ? 0.16 * pulse : 0.04 * pulse));
      river.position.y = 0.22 + lavaRise * 0.55;
      // chamas tremulando
      root.traverse((o) => { if (o.name === 'chama') o.scale.y = 1 + Math.sin(clock * 9 + o.position.x) * 0.16; });
      // brasas / cinzas
      const emberRate = w.ember * (erupting ? 2.6 : event?.id === 'vagalumes_de_brasa' ? 1.8 : 1);
      pMat.color.setHex(w.ash > 0.5 || event?.id === 'chuva_de_cinzas' ? 0xb8a89a : 0xffa02a);
      pMat.opacity = clamp(0.35 + emberRate * 0.4, 0, 0.95);
      const fall = (w.ash > 0.5 ? 2.2 : 3.4) * (event?.id === 'chuva_de_cinzas' ? 1.7 : 1);
      for (let i = 0; i < P; i++) {
        let y = pPos[i * 3 + 1] - fall * dt * (0.6 + (i % 5) * 0.16);
        pPos[i * 3] += Math.sin(clock * 1.7 + i) * dt * 2.4;
        if (y < 0) { y = 42 + Math.random() * 18; pPos[i * 3] = (Math.random() - 0.5) * 420; pPos[i * 3 + 2] = (Math.random() - 0.5) * 420; }
        pPos[i * 3 + 1] = y;
      }
      pGeo.attributes.position.needsUpdate = true;
      // fumaça da cratera
      const craterY = reinoFogoHeight(0, -215);
      for (let i = 0; i < S; i++) {
        let y = sPos[i * 3 + 1] + dt * (erupting ? 13 : 6.5);
        sPos[i * 3] += dt * 2.2;
        if (y > 78) { y = 0; sPos[i * 3] = (Math.random() - 0.5) * 22; sPos[i * 3 + 2] = -215 + (Math.random() - 0.5) * 22; }
        sPos[i * 3 + 1] = y;
      }
      smoke.position.y = craterY;
      sGeo.attributes.position.needsUpdate = true;
      sMat.opacity = erupting ? 0.62 : 0.38;
      // NPCs: rotina por hora + dança no evento
      for (const n of npcs) {
        n.ph += dt;
        const t = npcTarget(n, hour);
        const dx = t.x - n.o.position.x, dz = t.z - n.o.position.z;
        const d = Math.hypot(dx, dz);
        const dancing = event?.id === 'danca_das_chamas' && d < 2.5;
        if (d > 1.4) {
          const step = Math.min(d, n.speed * dt) / d;
          n.o.position.x += dx * step;
          n.o.position.z += dz * step;
          n.o.rotation.y = Math.atan2(dx, dz);
        }
        const gy = reinoFogoHeight(n.o.position.x, n.o.position.z);
        n.o.position.y = gy + (dancing ? Math.abs(Math.sin(n.ph * 6)) * 0.5 : d > 1.4 ? Math.abs(Math.sin(n.ph * 8)) * 0.09 : Math.sin(n.ph * 2) * 0.03);
        if (dancing) n.o.rotation.y += dt * 2.4;
      }
    },
    dispose() {
      scene.remove(root);
      root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      for (const m of mats) m.dispose();
    },
  };
}
