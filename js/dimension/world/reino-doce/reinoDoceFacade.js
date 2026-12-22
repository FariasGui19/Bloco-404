import * as T from '../../../vendor/three.module.js';
import { REINO_DOCE_SITE, REINO_DOCE_META, REINO_DOCE_GATE } from './reinoDoceData.js';

/**
 * Fachada externa leve (LOD/silhueta) do Reino Doce.
 * Mantém a leitura do reino à distância sem carregar o GLB completo.
 */
export function createReinoDoceFacade({ x = 0, y = 0, z = 0 } = {}) {
  const S = REINO_DOCE_SITE.escala;
  const [wlo, whi] = REINO_DOCE_META.wallBBox;
  const x0 = wlo[0], x1 = whi[0], z0 = wlo[2], z1 = whi[2];
  // wallBBox[1][1] vem com sentinel do extrator (-1e9); altura real do muro ~12
  const topo = Number.isFinite(whi[1]) && whi[1] > 0 && whi[1] < 1e6 ? whi[1] : 12;
  const esp = 9;
  const gap = REINO_DOCE_GATE.largura / 2 + 4;
  const gx = REINO_DOCE_GATE.x;

  const matMuro = new T.MeshLambertMaterial({ color: '#e9a8c9' });
  const matMuroClaro = new T.MeshLambertMaterial({ color: '#f7cfe0' });
  const matChoco = new T.MeshLambertMaterial({ color: '#7a4a2b' });
  const matGuarda = new T.MeshLambertMaterial({ color: '#ffafcc' });
  const matGuardaClaro = new T.MeshLambertMaterial({ color: '#ffe3ee' });
  const matMenta = new T.MeshLambertMaterial({ color: '#a8e6cf' });
  const mats = [matMuro, matMuroClaro, matChoco, matGuarda, matGuardaClaro, matMenta];

  const grupo = new T.Group();
  grupo.name = 'reino-doce-fachada';
  grupo.position.set(x, y, z);
  grupo.scale.setScalar(S);

  const caixa = (w, h, d, cx, cy, cz, mat) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    m.position.set(cx, cy + h / 2, cz);
    m.castShadow = false; m.receiveShadow = false;
    grupo.add(m);
    return m;
  };
  const cilindro = (rt, rb, h, cx, cy, cz, mat, lados = 10) => {
    const m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, lados), mat);
    m.position.set(cx, cy + h / 2, cz);
    m.castShadow = false; m.receiveShadow = false;
    grupo.add(m);
    return m;
  };
  const cone = (r, h, cx, cy, cz, mat, lados = 9) => {
    const m = new T.Mesh(new T.ConeGeometry(r, h, lados), mat);
    m.position.set(cx, cy + h / 2, cz);
    m.castShadow = false; m.receiveShadow = false;
    grupo.add(m);
    return m;
  };
  const esfera = (r, cx, cy, cz, mat) => {
    const m = new T.Mesh(new T.SphereGeometry(r, 8, 6), mat);
    m.position.set(cx, cy, cz);
    m.castShadow = false; m.receiveShadow = false;
    grupo.add(m);
    return m;
  };

  const yM = 0;
  const zN = z0 + esp / 2;
  const zS = z1 - esp / 2;
  const xO = x0 + esp / 2;
  const xL = x1 - esp / 2;
  caixa(x1 - x0, topo, esp, (x0 + x1) / 2, yM, zN, matMuro);
  caixa(esp, topo, z1 - z0, xO, yM, (z0 + z1) / 2, matMuro);
  caixa(esp, topo, z1 - z0, xL, yM, (z0 + z1) / 2, matMuro);
  caixa(gx - gap - x0, topo, esp, (x0 + gx - gap) / 2, yM, zS, matMuro);
  caixa(x1 - (gx + gap), topo, esp, (x1 + gx + gap) / 2, yM, zS, matMuro);
  caixa(x1 - x0, 4, esp + 2, (x0 + x1) / 2, yM + topo, zN, matMuroClaro);
  caixa(esp + 2, 4, z1 - z0, xO, yM + topo, (z0 + z1) / 2, matMuroClaro);
  caixa(esp + 2, 4, z1 - z0, xL, yM + topo, (z0 + z1) / 2, matMuroClaro);
  caixa(gx - gap - x0, 4, esp + 2, (x0 + gx - gap) / 2, yM + topo, zS, matMuroClaro);
  caixa(x1 - (gx + gap), 4, esp + 2, (x1 + gx + gap) / 2, yM + topo, zS, matMuroClaro);

  // portão
  const pilH = topo + 14;
  caixa(10, pilH, esp + 6, gx - gap - 3, yM, zS, matChoco);
  caixa(10, pilH, esp + 6, gx + gap + 3, yM, zS, matChoco);
  caixa(2 * gap + 26, 10, esp + 6, gx, yM + pilH, zS, matMuroClaro);
  caixa(2 * gap, topo * 0.86, 3, gx, yM, zS + esp / 2 + 1.5, matChoco);

  // guardiões
  const guardaN = (lx) => {
    const zg = z1 + 26;
    const hPerna = 34;
    const hTronco = 34;
    caixa(9, hPerna, 9, lx - 6, yM, zg, matGuarda);
    caixa(9, hPerna, 9, lx + 6, yM, zg, matGuarda);
    cilindro(13, 17, hTronco, lx, yM + hPerna, zg, matGuarda, 9);
    esfera(9, lx, yM + hPerna + hTronco + 7, zg, matGuardaClaro);
    cone(10, 16, lx, yM + hPerna + hTronco + 12, zg, matMenta);
    cone(6, 14, lx, yM + hPerna + hTronco - 4, zg + 9, matMenta, 6);
  };
  guardaN(gx - gap - 22);
  guardaN(gx + gap + 22);

  // silhueta do castelo
  const cx = REINO_DOCE_META.castelo.x;
  const cz = REINO_DOCE_META.castelo.z;
  const cy = REINO_DOCE_META.castelo.y;
  caixa(34, 26, 34, cx, cy, cz, matMuroClaro);
  cilindro(13, 15, 46, cx - 24, cy, cz + 6, matGuarda, 8);
  cone(16, 44, cx - 24, cy + 46, cz + 6, matMuroClaro, 8);
  cilindro(11, 13, 38, cx + 22, cy, cz - 4, matGuarda, 8);
  cone(14, 38, cx + 22, cy + 38, cz - 4, matMuroClaro, 8);
  cone(18, 58, cx, cy + 26, cz, matGuarda, 8);

  grupo.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = true;
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });
  grupo.updateMatrixWorld(true);

  return {
    group: grupo,
    dispose() {
      grupo.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
        }
      });
      for (const m of mats) m.dispose();
    },
  };
}
