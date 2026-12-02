// BOLT — o companheiro do operador (Prioridade 5, primeiro contato).
// Border collie blue merle (identidade do sprite 2D em
// assets/sprites/companions/bolt.png — "o cachorro do criador"). Aqui ele
// nasce 3D de verdade (estágio 3D da fauna, não billboard): corpo LOW-POLY
// mesclado em UMA geometria (1 draw) com cores por vértice + 4 pernas
// animadas + sombra-projeção. Comportamento sistêmico: dorme enrolado perto
// do ponto de chegada; o operador se aproximando (<14 m) o acorda — ele
// estica, abana o rabo e passa a SEGUIR; perto, SENTA esperando; na
// tempestade treme (não abandona o operador); na ANOMALIA ele sente antes
// de quase todo mundo: encara o quadro de glitch e LATe (áudio procedural).
//
// Regras do projeto: zero alocação por frame, IA em tick 5 Hz, PRNG próprio,
// grounding pelo relevo H(x,z), fog/atmosfera do mundo (Lambert + vertex
// colors responde à luz — de noite ele escurece com o mundo, e a luz quente
// da janela da cabana o banha, como tudo por perto).
import * as T from "../../../vendor/three.module.js";
import { terrainHeight as H } from "./geography.js";
import { ECOS } from "./ecossistema.js";
import { PARAMS_ANOMALIA } from "./anomalia.js";

export const PARAMS_COMPANHEIRO = {
  spawn: [-46.5, -9.5], // enrolado na clareira, ~10 m da chegada
  distAcorda: 8, // alguns passos do operador despertam o vínculo
  distSenta: 3.0, // perto: senta e espera
  distCorre: 10, // operador longe: pega no galope
  velAndar: 5.4, // acompanha o passo
  velCorrer: 8.6, // sprint de alcançar
  tick: 0.2,
  // paleta blue merle (do sprite 2D): manchas cinza-azuladas sobre branco
  cores: {
    merle: 0x8b97a8,
    merleEscuro: 0x59637a,
    branco: 0xf0f1ee,
    nariz: 0x1d1d24,
    coleira: 0x2ec4b6,
  },
};

// Junta geometrias (position/normal/color/index) em UMA BufferGeometry —
// o corpo inteiro é 1 draw call. Cores por vértice, material Lambert único.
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

let pedeLatido = false;
let anomaliaForca = 0; // escrito pelo scene.js (referência, não alocação)
export function avisarAnomalia(forca) {
  anomaliaForca = forca > 0.4 ? 1 : 0;
}

export function criarCompanheiro(scene) {
  const P = PARAMS_COMPANHEIRO,
    K = P.cores;
  // CORPO: 1 geometria mesclada (tudo menos as pernas animadas)
  const corpo = new T.Mesh(
    juntar([
      caixa(0.85, 0.34, 0.36, 0, 0.46, 0, K.merle), // tronco merlé
      caixa(0.42, 0.12, 0.37, -0.12, 0.585, 0, K.merleEscuro), // mancha do dorso
      caixa(0.3, 0.31, 0.35, 0.3, 0.44, 0, K.branco), // peito
      caixa(0.3, 0.27, 0.3, 0.52, 0.66, 0, K.branco), // cabeça
      caixa(0.42, 0.1, 0.28, 0.42, 0.77, 0, K.merleEscuro), // topo da cabeça
      caixa(0.18, 0.13, 0.16, 0.7, 0.6, 0, K.branco), // focinho
      caixa(0.06, 0.06, 0.09, 0.78, 0.62, 0, K.nariz), // nariz
      caixa(0.3, 0.09, 0.09, -0.52, 0.54, 0.03, K.merle, 0.5), // cauda erguida
      caixa(0.06, 0.05, 0.36, 0.38, 0.55, 0, K.coleira), // coleira
    ]),
    new T.MeshLambertMaterial({ vertexColors: true }),
  );
  // ORELHAS ERGUIDAS de collie: 2 triângulos (cones achatados) na cabeça
  const orelhaGeo = new T.ConeGeometry(0.055, 0.18, 4);
  const orelhaMat = new T.MeshLambertMaterial({ color: K.merleEscuro });
  const orelhaL = new T.Mesh(orelhaGeo, orelhaMat),
    orelhaR = new T.Mesh(orelhaGeo, orelhaMat);
  orelhaL.position.set(0.48, 0.86, -0.11);
  orelhaR.position.set(0.48, 0.86, 0.11);
  orelhaL.rotation.x = -0.12;
  orelhaR.rotation.x = 0.12;
  // PERNAS: 4 sub-meshes (ciclo de trote diagonais no shader do código)
  const pernaGeo = new T.BoxGeometry(0.09, 0.3, 0.09);
  pernaGeo.translate(0, -0.15, 0); // pivô no quadril
  const pernaMat = new T.MeshLambertMaterial({ color: K.branco });
  const pernas = [
    [-0.24, -0.13],
    [-0.24, 0.13],
    [0.3, -0.13],
    [0.3, 0.13],
  ].map(([x, z]) => {
    const m = new T.Mesh(pernaGeo, pernaMat);
    m.position.set(x, 0.3, z);
    return m;
  });
  const grupo = new T.Group();
  grupo.add(corpo, orelhaL, orelhaR, ...pernas);
  grupo.position.set(P.spawn[0], H(P.spawn[0], P.spawn[1]) + 0.02, P.spawn[1]);
  grupo.name = "bolt";
  scene.add(grupo);
  // sombra-projeção (1 disco, mesmo estilo da fauna)
  const sombra = new T.Mesh(
    (() => {
      const g = new T.CircleGeometry(0.4, 10);
      g.rotateX(-Math.PI / 2);
      return g;
    })(),
    new T.MeshBasicMaterial({
      color: 0x1e2814,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  );
  sombra.name = "bolt-sombra";
  scene.add(sombra);

  // ESTADO: 0 dorme · 1 segue · 2 senta (SOA mínimo, zero objetos/frame)
  const st = {
    acao: 0,
    x: P.spawn[0],
    z: P.spawn[1],
    y: 0,
    rumo: 0,
    fase: 0, // fase do trote
    vel: 0,
    tremor: 0, // tempestade
    latido: 0, // cooldown do latido na anomalia (s)
  };
  function decide() {
    const dx = playerX - st.x,
      dz = playerZ - st.z,
      d = Math.hypot(dx, dz);
    if (st.acao === 0 && d < P.distAcorda) st.acao = 1;
    else if (st.acao !== 0) {
      if (d < P.distSenta) st.acao = 2;
      else st.acao = 1;
    }
  }
  let playerX = P.spawn[0] + 100, // longe: Bolt começa dormindo
    playerZ = P.spawn[1],
    acum = 0;

  return {
    update(c, dt, time, _sobAbrigo) {
      playerX = c.x;
      playerZ = c.z;
      acum += dt;
      while (acum >= P.tick) {
        acum -= P.tick;
        decide();
        st.latido = Math.max(0, st.latido - P.tick);
      }
      const dx = playerX - st.x,
        dz = playerZ - st.z,
        d = Math.hypot(dx, dz) || 1e-6;
      // velocidade-alvo por estado (sprint se ficou para trás)
      let alvo = 0;
      if (st.acao === 1) alvo = d > P.distCorre ? P.velCorrer : P.velAndar;
      if (st.acao === 1 && d < P.distSenta * 1.6) alvo *= 0.4; // chegada suave
      st.vel += (alvo - st.vel) * Math.min(1, dt * 6);
      if (st.acao === 1 && d > 1.2) {
        const passo = Math.min(d - 0.8, st.vel * dt);
        st.x += (dx / d) * passo;
        st.z += (dz / d) * passo;
        st.fase += passo * 3.4;
        st.rumo = Math.atan2(-dz, dx); // +x local aponta o rumo
      }
      // pose por estado (blend por velocidade; sem alocação)
      const andando = st.vel > 0.4 && st.acao === 1,
        sentado = st.acao === 2 || st.acao === 0,
        tremendo = ECOS.chuvaReg > 0.85 && sentado;
      st.tremor += ((tremendo ? 1 : 0) - st.tremor) * Math.min(1, dt * 3);
      const trem = st.tremor * 0.035;
      grupo.rotation.y = st.rumo;
      if (st.acao === 0) {
        // DORME: enrolado — corpo baixo e girado sobre o próprio eixo
        grupo.rotation.y = st.rumo + time * 0.0004;
        grupo.position.y = H(st.x, st.z) + 0.02;
        grupo.scale.y = 0.55;
      } else {
        grupo.scale.y += (1 - grupo.scale.y) * Math.min(1, dt * 5);
        grupo.position.y =
          H(st.x, st.z) +
          0.02 -
          (sentado ? 0.1 : 0) +
          (andando ? Math.abs(Math.sin(st.fase * 2)) * 0.05 : 0);
        if (andando) {
          // trote diagonal: 0+3 em fase, 1+2 em contrafase
          const a = Math.sin(st.fase) * 0.55,
            b = Math.sin(st.fase + Math.PI) * 0.55;
          pernas[0].rotation.x = a;
          pernas[3].rotation.x = a;
          pernas[1].rotation.x = b;
          pernas[2].rotation.x = b;
        } else {
          const dobrada = sentado ? 1.25 : 0;
          pernas[0].rotation.x = dobrada;
          pernas[1].rotation.x = dobrada;
          pernas[2].rotation.x *= 0.9;
          pernas[3].rotation.x *= 0.9;
        }
        // rabo abana quando feliz (indo ao encontro) e o corpo treme na chuva
        corpo.rotation.y = trem * Math.sin(time * 34);
        orelhaL.rotation.z = trem * Math.sin(time * 31);
        orelhaR.rotation.z = trem * Math.sin(time * 37);
      }
      // ANOMALIA: encara o quadro de glitch e late (sistema, não script)
      if (anomaliaForca) {
        const fx = PARAMS_ANOMALIA.pos[0] - st.x,
          fz = PARAMS_ANOMALIA.pos[2] - st.z;
        if (ECOS.predadorM === 0) st.rumo = Math.atan2(-fz, fx);
        if (st.latido <= 0) {
          st.latido = 2.4;
          pedeLatido = true;
        }
      }
      sombra.position.set(st.x, H(st.x, st.z) + 0.07, st.z);
      sombra.visible = st.acao !== 0;
    },
    // áudio: consome o latido pendente (flag única, sem alocação)
    late() {
      if (pedeLatido) {
        pedeLatido = false;
        return true;
      }
      return false;
    },
    estado() {
      return {
        acao: st.acao,
        x: +st.x.toFixed(1),
        z: +st.z.toFixed(1),
        dist: +Math.hypot(playerX - st.x, playerZ - st.z).toFixed(1),
        tremor: +st.tremor.toFixed(2),
      };
    },
    dispose() {
      scene.remove(grupo, sombra);
      grupo.traverse((o) => {
        o.geometry?.dispose?.();
        o.material?.dispose?.();
      });
    },
  };
}

