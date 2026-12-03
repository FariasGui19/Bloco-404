// COELHOS 3D (r14 — a resposta à pergunta de perspectiva): a espécie mais
// visível da clareira ganha VOLUME de verdade — corpo low-poly instanciado
// (tronco/cabeça/orelhas/cauda mesclados em UMA geometria, cores por
// vértice, Lambert → escurece com a noite) + 4 pernas animadas em
// InstancedMesh (trote diagonal + salto de coelho com o corpo inteiro no
// ar) + sombra-projeção. NADA de billboard: giram pelo rumo do movimento
// no mundo, não pela câmera.
//
// O cérebro é o mesmo da rotina (habitat, fome/sede, abrigo na chuva,
// fuga da coruja) — mantido aqui porque a locomoção é diferente (salto 3D
// vs quadros de sprite). IA em tick 5 Hz, SOA plano, zero alocação por
// frame (Matrix4/Vector3/Quaternion prealocados). 6 draws para os 9 agentes.
//
// Referências: arte/direcao/coelho-3d-referencia.png e
// arte/direcao/coelho-ciclo-salto.png (ciclo AGACHA→ESTICA→AR→POUSA).
import * as T from "../../../vendor/three.module.js";
import {
  terrainHeight as H,
  FORT_PAD,
  POND,
} from "./geography.js";
import { blocked } from "./space.js";
import { TREEFORT_GLB } from "./treefort-glb-data.js";
import { ECOS } from "./ecossistema.js";
import { PARAMS_ROTINA } from "./fauna-rotina.js";

export const PARAMS_COELHO = {
  n: 9,
  velocidade: 4.2,
  janela: 2.4, // janela de impulso do salto dentro do ciclo
  salto: 0.22, // altura do corpo no ar (m)
  tick: 0.2,
  chegada: 0.75,
  duracao: { forragear: [4, 9], idle: [2, 5], beber: [3, 6], abrigo: [9, 22] },
  tabela: [
    { forragear: 0.5, idle: 0.3, beber: 0.2 },
    { abrigo: 0.55, idle: 0.25, forragear: 0.2 },
    { abrigo: 1 },
  ],
  cores: {
    pardo: 0x8f7f6d,
    claro: 0xe9e2d4,
    cauda: 0xf4efe6,
  },
};

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// junta geometrias em UMA BufferGeometry com cores por vértice (1 draw)
function juntar(partes) {
  let nV = 0,
    nI = 0;
  for (const p of partes) {
    nV += p.geo.attributes.position.count;
    nI += p.geo.index.count;
  }
  const pos = new Float32Array(nV * 3),
    nor = new Float32Array(nV * 3),
    cor = new Float32Array(nV * 3),
    idx = new Uint16Array(nI);
  let v = 0,
    i = 0;
  const c = new T.Color();
  for (const p of partes) {
    const g = p.geo,
      pa = g.attributes.position,
      na = g.attributes.normal;
    c.set(p.cor);
    for (let k = 0; k < pa.count; k++) {
      pos[(v + k) * 3] = pa.getX(k);
      pos[(v + k) * 3 + 1] = pa.getY(k);
      pos[(v + k) * 3 + 2] = pa.getZ(k);
      nor[(v + k) * 3] = na.getX(k);
      nor[(v + k) * 3 + 1] = na.getY(k);
      nor[(v + k) * 3 + 2] = na.getZ(k);
      cor[(v + k) * 3] = c.r;
      cor[(v + k) * 3 + 1] = c.g;
      cor[(v + k) * 3 + 2] = c.b;
    }
    const gi = g.index;
    for (let k = 0; k < gi.count; k++) idx[i + k] = v + gi.getX(k);
    v += pa.count;
    i += gi.count;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new T.BufferAttribute(nor, 3));
  geo.setAttribute("color", new T.BufferAttribute(cor, 3));
  geo.setIndex(new T.BufferAttribute(idx, 1));
  return geo;
}

function caixa(dx, dy, dz, x, y, z, cor, rotZ = 0) {
  const g = new T.BoxGeometry(dx, dy, dz);
  if (rotZ) g.rotateZ(rotZ);
  g.translate(x, y, z);
  return { geo: g, cor };
}

export function criarCoelhos3D(scene) {
  const P = PARAMS_COELHO,
    K = P.cores,
    LG = TREEFORT_GLB.lagoon,
    PD = POND,
    TK = TREEFORT_GLB.trunk,
    rng = mulberry32(404144),
    tau = Math.PI * 2,
    idx = { forragear: 0, idle: 1, abrigo: 2, beber: 3 },
    estadoVisual = { forragear: 0, idle: 1, abrigo: 2, beber: 1 };

  // ---- pools de habitat (MESMOS limiares da rotina; PRNG próprio) ----
  const inclinaOk = (x, z, raio) => {
    const gy = H(x, z);
    return (
      Math.abs(H(x + raio, z) - gy) < 0.8 &&
      Math.abs(H(x - raio, z) - gy) < 0.8 &&
      Math.abs(H(x, z + raio) - gy) < 0.8 &&
      Math.abs(H(x, z - raio) - gy) < 0.8
    );
  };
  const seco = (x, z) =>
    H(x, z) > 0.5 &&
    Math.hypot((x - LG.x) / (LG.rx + 1.5), (z - LG.z) / (LG.rz + 1.5)) >
      1.15 &&
    Math.hypot((x - PD.x) / (PD.rx + 1.5), (z - PD.z) / (PD.rz + 1.5)) >
      1.15;
  const noPad = (rMin, rMax, teste) => {
    for (let t = 0; t < 30; t++) {
      const a = rng() * tau,
        r = rMin + Math.sqrt(rng()) * (rMax - rMin),
        x = FORT_PAD.x + Math.cos(a) * FORT_PAD.rx * r,
        z = FORT_PAD.z + Math.sin(a) * FORT_PAD.rz * r;
      if (teste(x, z)) return [x, z];
    }
    return null;
  };
  const livreTerra = (x, z) =>
    seco(x, z) &&
    inclinaOk(x, z, 1.1) &&
    !blocked(x, H(x, z) + 0.45, z, 0.3, 0.6);
  // margens secas (beber) — MESMA tabela de limiares da rotina
  const margens = [];
  for (const [cx, cz, rx, rz, dlMin, dlMax, minH] of [
    // lagoa: fora do disco d'água (rim 1.14), sobre o gramado do pad
    [LG.x, LG.z, LG.rx, LG.rz, 1.14, 1.24, LG.waterY - 1.5],
    // poça: na praia alta acima da lâmina do mar
    [PD.x, PD.z, PD.rx, PD.rz, 1.1, 1.28, 1.3],
  ])
    for (let k = 0; k < 30; k++) {
      const a = (k / 30) * tau,
        dl = dlMin + ((dlMax - dlMin) * ((k * 7) % 10)) / 9,
        x = cx + Math.cos(a) * rx * dl,
        z = cz + Math.sin(a) * rz * dl;
      if (H(x, z) > minH && !blocked(x, H(x, z) + 0.45, z, 0.3, 0.6))
        margens.push([x, z]);
    }
  // abrigos sob a copa — mesma construção da rotina
  const abrigos = [];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * tau + 0.2,
      r = 9.5 + (k % 3) * 2.3,
      x = TK.x + Math.cos(a) * r,
      z = TK.z + Math.sin(a) * r;
    if (livreTerra(x, z)) abrigos.push([x, z]);
  }

  // ---- estado SOA (mesmo layout da rotina: 12 floats/agente) ----
  const d = new Float32Array(P.n * 12);
  for (let i = 0; i < P.n; i++) {
    const o = i * 12;
    const p = noPad(0.14, 0.62, livreTerra) ?? [FORT_PAD.x, FORT_PAD.z];
    d[o] = p[0];
    d[o + 1] = p[1];
    d[o + 2] = H(p[0], p[1]);
    d[o + 8] = rng();
    d[o + 5] = 1 + rng() * 3;
    d[o + 6] = 1; // idle
    d[o + 7] = 1;
    d[o + 10] = d[o + 2];
  }

  function escolherAlvo(i, acao) {
    const o = i * 12;
    if (acao === 2) {
      // abrigo: a copa mais próxima (a mesma que a fuga da coruja usa)
      let melhor = null,
        bd = 1e9;
      for (let k = 0; k < abrigos.length; k++) {
        const dx = abrigos[k][0] - d[o],
          dz = abrigos[k][1] - d[o + 1],
          q = dx * dx + dz * dz;
        if (q < bd) {
          bd = q;
          melhor = abrigos[k];
        }
      }
      d[o + 3] = melhor[0] + (rng() - 0.5) * 1.4;
      d[o + 4] = melhor[1] + (rng() - 0.5) * 1.4;
      return;
    }
    if (acao === 3) {
      const p = margens[(rng() * margens.length) | 0];
      d[o + 3] = p[0] + (rng() - 0.5) * 1.6;
      d[o + 4] = p[1] + (rng() - 0.5) * 1.6;
      return;
    }
    // forragear: destino novo no pad, caminho secante SEM água
    const p = noPad(0.12, 0.66, (x, z) => {
      const meioX = (d[o] + x) / 2,
        meioZ = (d[o + 1] + z) / 2;
      return (
        livreTerra(x, z) && seco(meioX, meioZ) && inclinaOk(x, z, 1.1)
      );
    });
    if (p) {
      d[o + 3] = p[0];
      d[o + 4] = p[1];
    } else {
      d[o + 3] = d[o];
      d[o + 4] = d[o + 1];
    }
  }

  function decidir(i) {
    const o = i * 12,
      bucket = ECOS.intensidade < 0.5 ? 0 : ECOS.intensidade < 0.85 ? 1 : 2,
      tab = P.tabela[bucket];
    let r = rng(),
      acao = "idle";
    for (const k in tab) {
      r -= tab[k];
      if (r <= 0) {
        acao = k;
        break;
      }
    }
    d[o + 6] = idx[acao];
    d[o + 7] = estadoVisual[acao];
    const dur = P.duracao[acao];
    d[o + 5] = dur ? dur[0] + rng() * (dur[1] - dur[0]) : 5;
    if (acao !== "idle") escolherAlvo(i, idx[acao]);
  }
  for (let i = 0; i < P.n; i++) decidir(i);

  // ---- RENDERER: corpo instanciado + 4 pernas + sombra (6 draws) ----
  const corpoGeo = juntar([
    caixa(0.5, 0.3, 0.28, 0, 0.22, 0, K.pardo), // tronco
    caixa(0.34, 0.12, 0.24, 0.02, 0.1, 0, K.claro), // barriga
    caixa(0.22, 0.22, 0.24, 0.3, 0.36, 0, K.pardo), // cabeça
    caixa(0.1, 0.09, 0.14, 0.44, 0.3, 0, K.claro), // focinho
    caixa(0.05, 0.26, 0.09, 0.28, 0.6, -0.08, K.pardo, 0.12), // orelha L
    caixa(0.05, 0.26, 0.09, 0.28, 0.6, 0.08, K.pardo, 0.12), // orelha R
    caixa(0.12, 0.12, 0.12, -0.3, 0.24, 0, K.cauda), // cauda
  ]);
  const corpoMat = new T.MeshLambertMaterial({ vertexColors: true });
  const corpos = new T.InstancedMesh(corpoGeo, corpoMat, P.n);
  corpos.frustumCulled = false;
  corpos.name = "coelhos3d-corpo";
  scene.add(corpos);
  const pernaGeo = new T.BoxGeometry(0.07, 0.2, 0.07);
  pernaGeo.translate(0, -0.1, 0); // pivô no quadril
  const pernaMat = new T.MeshLambertMaterial({ color: K.pardo });
  const HIPS = [
    [0.22, -0.1],
    [0.22, 0.1],
    [-0.2, -0.1],
    [-0.2, 0.1],
  ];
  const pernas = HIPS.map(() => {
    const m = new T.InstancedMesh(pernaGeo, pernaMat, P.n);
    m.frustumCulled = false;
    m.name = "coelhos3d-perna";
    scene.add(m);
    return m;
  });
  const sombraGeo = (() => {
    const g = new T.CircleGeometry(0.5, 10);
    g.rotateX(-Math.PI / 2);
    return g;
  })();
  const sombras = new T.InstancedMesh(
    sombraGeo,
    new T.MeshBasicMaterial({
      color: 0x1e2814,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
    P.n,
  );
  sombras.frustumCulled = false;
  sombras.renderOrder = 1;
  sombras.name = "coelhos3d-sombras";
  scene.add(sombras);

  // prealocados (zero alocação por frame)
  const m4 = new T.Matrix4(),
    quat = new T.Quaternion(),
    eixoY = new T.Vector3(0, 1, 0),
    escUm = new T.Vector3(1, 1, 1),
    tmpV = new T.Vector3();

  let acum = 0;
  const yawUlt = new Float32Array(P.n);
  return {
    update(_c, dt, time) {
      // IA a 5 Hz (mesma cadência da rotina)
      acum += dt;
      while (acum >= P.tick) {
        acum -= P.tick;
        for (let i = 0; i < P.n; i++) {
          const o = i * 12;
          d[o + 5] -= P.tick;
          // CAÇADOR: coruja mergulhando no raio de pavor => fuga p/ copa
          if (ECOS.predadorM > 0.5 && d[o + 6] !== 2) {
            const fx = d[o] - ECOS.predadorX,
              fz = d[o + 1] - ECOS.predadorZ,
              p2 = PARAMS_ROTINA.corujaPavor2;
            if (fx * fx + fz * fz < p2) {
              d[o + 6] = 2;
              d[o + 7] = 2;
              d[o + 5] = 6 + rng() * 4;
              escolherAlvo(i, 2);
            }
          }
          if (d[o + 5] <= 0) decidir(i);
          const dx = d[o + 3] - d[o],
            dz = d[o + 4] - d[o + 1];
          if (
            d[o + 6] === 0 &&
            dx * dx + dz * dz < P.chegada * P.chegada
          ) {
            d[o + 6] = 1;
            d[o + 7] = 1;
            d[o + 5] =
              P.duracao.idle[0] +
              rng() * (P.duracao.idle[1] - P.duracao.idle[0]);
          }
        }
      }
      // movimento + matrizes (por frame, zero alocação)
      for (let i = 0; i < P.n; i++) {
        const o = i * 12,
          dx = d[o + 3] - d[o],
          dz = d[o + 4] - d[o + 1],
          dist = Math.hypot(dx, dz),
          anda = d[o + 6] !== 1 && dist > P.chegada * 0.6;
        // impulso do salto sincronizado (mesma fórmula da rotina)
        const t = (time * 2.6 + d[o + 8] * 4) % 4,
          impulso = anda && t < P.janela ? 1 : 0,
          vel = P.velocidade * impulso * (d[o + 6] === 0 ? 1 : 0.8);
        if (vel > 0 && dist > 0.05) {
          const passo = Math.min(dist, vel * dt);
          d[o] += (dx / dist) * passo;
          d[o + 1] += (dz / dist) * passo;
          d[o + 8] = (d[o + 8] + passo * 0.55) % 1; // fase do salto anda junto
        }
        d[o + 10] = H(d[o], d[o + 1]); // chão por frame (auditoria)
        const gy = d[o + 10],
          salto = impulso
            ? Math.sin((Math.PI * t) / P.janela) * P.salto
            : 0;
        // corpo: rumo do MOVIMENTO no mundo (não da câmera) + salto
        if (anda && dist > 0.05)
          yawUlt[i] = Math.atan2(-dz, dx);
        quat.setFromAxisAngle(eixoY, yawUlt[i]);
        m4.compose(
          tmpV.set(d[o], gy + 0.16 + salto, d[o + 1]),
          quat,
          escUm,
        );
        corpos.setMatrixAt(i, m4);
        // pernas: trote diagonal durante o salto, assentadas parado
        const swing = impulso
          ? Math.sin((t * 2 * Math.PI) / P.janela) * 0.75
          : 0;
        const cy = Math.cos(yawUlt[i]),
          sy = Math.sin(yawUlt[i]);
        for (let k = 0; k < 4; k++) {
          const ox = HIPS[k][0],
            oz = HIPS[k][1],
            sw = k === 0 || k === 3 ? swing : -swing;
          m4.makeRotationX(sw);
          m4.setPosition(
            d[o] + ox * cy + oz * sy,
            gy + 0.14 + salto * 0.6,
            d[o + 1] - ox * sy + oz * cy,
          );
          pernas[k].setMatrixAt(i, m4);
        }
        // sombra-projeção no chão
        m4.makeScale(0.42, 1, 0.3);
        m4.setPosition(d[o], gy + 0.07, d[o + 1]);
        sombras.setMatrixAt(i, m4);
      }
      corpos.instanceMatrix.needsUpdate = true;
      for (const p of pernas) p.instanceMatrix.needsUpdate = true;
      sombras.instanceMatrix.needsUpdate = true;
    },
    // QA p/ suítes: mesmo contrato de qa.esp da rotina (SOA exposto)
    qa: {
      esp: [{ nome: "coelho", n: P.n, d }],
    },
    // AUDITORIA/QA: pose real de cada agente
    amostra() {
      const list = [];
      for (let i = 0; i < P.n; i++) {
        const o = i * 12;
        list.push({
          nome: "coelho",
          x: d[o],
          y: d[o + 10], // chão re-amostrado POR FRAME (auditoria honesta)
          z: d[o + 1],
          acao: d[o + 6],
        });
      }
      return list;
    },
    dispose() {
      scene.remove(corpos, sombras);
      for (const p of pernas) scene.remove(p);
      corpoGeo.dispose();
      corpoMat.dispose();
      pernaGeo.dispose();
      pernaMat.dispose();
      sombraGeo.dispose();
      sombras.material.dispose();
    },
  };
}
