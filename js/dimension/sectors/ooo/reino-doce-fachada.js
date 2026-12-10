// FACHADA EXTERNA LEVE (r16 — LOD do Reino Doce): o que se vê da cidadela
// no mundo aberto. O GLB completo (~106 mil tris) fica INVISÍVEL fora dos
// muros; esta fachada tem < 1.000 tris e ocupa EXATAMENTE o mesmo transform
// do GLB (mesma posição/escala/raiz), em unidades de MODELO — portão,
// muralha e castelo coincidem pixel a pixel na hora da troca.
// Conteúdo: muralha alta fechando o perímetro, arco do portão principal,
// DOIS GUARDIÕES GIGANTES flanqueando a entrada e a silhueta do castelo
// erguendo-se por cima das muralhas e da copa das árvores.
import * as T from "../../../vendor/three.module.js";
import { DOCE } from "./geography.js";
import { REINO_DOCE_SITE, REINO_DOCE_META, REINO_DOCE_GATE } from "./reino-doce-data.js";

export function criarFachadaDoce() {
  const S = REINO_DOCE_SITE.escala,
    [wlo, whi] = REINO_DOCE_META.wallBBox,
    // perímetro real dos muros do GLB (bbox do grupo colisao_parede)
    x0 = wlo[0],
    x1 = whi[0],
    z0 = wlo[2],
    z1 = whi[2],
    topo = whi[1], // altura da muralha em unidades de modelo
    esp = 9, // espessura visual da muralha (modelo)
    gap = REINO_DOCE_GATE.largura / 2 + 4, // meio-vão + portada
    gx = REINO_DOCE_GATE.x;

  const matMuro = new T.MeshLambertMaterial({ color: "#e9a8c9" }),
    matMuroClaro = new T.MeshLambertMaterial({ color: "#f7cfe0" }),
    matChoco = new T.MeshLambertMaterial({ color: "#7a4a2b" }),
    matGuarda = new T.MeshLambertMaterial({ color: "#ffafcc" }),
    matGuardaClaro = new T.MeshLambertMaterial({ color: "#ffe3ee" }),
    matMenta = new T.MeshLambertMaterial({ color: "#a8e6cf" });

  const grupo = new T.Group();
  grupo.name = "reino-doce-fachada";
  grupo.position.set(DOCE.x, DOCE.raiz, DOCE.z);
  grupo.scale.setScalar(S);
  let tris = 0;

  const caixa = (w, h, d, x, y, z, mat, nome) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z);
    m.name = nome || "";
    grupo.add(m);
    tris += 12;
    return m;
  };
  const cilindro = (rt, rb, h, x, y, z, mat, nome, lados = 10) => {
    const m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, lados), mat);
    m.position.set(x, y + h / 2, z);
    m.name = nome || "";
    grupo.add(m);
    tris += lados * 4;
    return m;
  };
  const cone = (r, h, x, y, z, mat, nome, lados = 9) => {
    const m = new T.Mesh(new T.ConeGeometry(r, h, lados), mat);
    m.position.set(x, y + h / 2, z);
    m.name = nome || "";
    grupo.add(m);
    tris += lados * 2;
    return m;
  };
  const esfera = (r, x, y, z, mat, nome) => {
    const m = new T.Mesh(new T.SphereGeometry(r, 8, 6), mat);
    m.position.set(x, y, z);
    m.name = nome || "";
    grupo.add(m);
    tris += 96;
    return m;
  };

  // ---- MURALHA EXTERNA (4 lados; o sul se parte para o portão) ----
  const yM = 0,
    zN = z0 + esp / 2,
    zS = z1 - esp / 2,
    xO = x0 + esp / 2,
    xL = x1 - esp / 2;
  caixa(x1 - x0, topo, esp, (x0 + x1) / 2, yM, zN, matMuro, "fachada-muralha-norte");
  caixa(esp, topo, z1 - z0, xO, yM, (z0 + z1) / 2, matMuro, "fachada-muralha-oeste");
  caixa(esp, topo, z1 - z0, xL, yM, (z0 + z1) / 2, matMuro, "fachada-muralha-leste");
  // sul: dois trechos deixando o vão do portão livre
  caixa(gx - gap - x0, topo, esp, (x0 + gx - gap) / 2, yM, zS, matMuro, "fachada-muralha-sul-o");
  caixa(x1 - (gx + gap), topo, esp, (x1 + gx + gap) / 2, yM, zS, matMuro, "fachada-muralha-sul-l");
  // ameias: cintado claro no topo (leitura de fortaleza a distância)
  caixa(x1 - x0, 4, esp + 2, (x0 + x1) / 2, yM + topo, zN, matMuroClaro, "");
  caixa(esp + 2, 4, z1 - z0, xO, yM + topo, (z0 + z1) / 2, matMuroClaro, "");
  caixa(esp + 2, 4, z1 - z0, xL, yM + topo, (z0 + z1) / 2, matMuroClaro, "");
  caixa(gx - gap - x0, 4, esp + 2, (x0 + gx - gap) / 2, yM + topo, zS, matMuroClaro, "");
  caixa(x1 - (gx + gap), 4, esp + 2, (x1 + gx + gap) / 2, yM + topo, zS, matMuroClaro, "");

  // ---- PORTÃO PRINCIPAL (arco: dois pilares + verga + portada choco) ----
  const pilH = topo + 14;
  caixa(10, pilH, esp + 6, gx - gap - 3, yM, zS, matChoco, "fachada-portao-pilar");
  caixa(10, pilH, esp + 6, gx + gap + 3, yM, zS, matChoco, "fachada-portao-pilar");
  caixa(2 * gap + 26, 10, esp + 6, gx, yM + pilH, zS, matMuroClaro, "fachada-portao-verga");
  // portada fechada só na FACHADA (no interior real o vão é livre — a
  // "abertura" é a própria troca de LOD ao cruzar o arco)
  caixa(2 * gap, topo * 0.86, 3, gx, yM, zS + esp / 2 + 1.5, matChoco, "fachada-portao-portada");

  // ---- GUARDIÕES GIGANTES (flanqueiam o portão, virados p/ a chegada) ----
  const guardaN = (lx, nome) => {
    const zg = z1 + 26, // alguns passos ABAIXO da muralha (lado de fora)
      hPerna = 34,
      hTronco = 34,
      hCab = 0;
    caixa(9, hPerna, 9, lx - 6, yM, zg, matGuarda, nome); // perna esq
    caixa(9, hPerna, 9, lx + 6, yM, zg, matGuarda, nome); // perna dir
    cilindro(13, 17, hTronco, lx, yM + hPerna, zg, matGuarda, nome, 9); // tronco
    esfera(9, lx, yM + hPerna + hTronco + 7, zg, matGuardaClaro, nome); // cabeça
    cone(10, 16, lx, yM + hPerna + hTronco + 12, zg, matMenta, nome); // barrete
    // brazão/gota nas costas — silhueta legível de longe
    cone(6, 14, lx, yM + hPerna + hTronco - 4, zg + 9, matMenta, nome, 6);
  };
  guardaN(gx - gap - 22, "fachada-guarda-oeste");
  guardaN(gx + gap + 22, "fachada-guarda-leste");

  // ---- SILHUETA DO CASTELO (spires por cima das muralhas, centro/fundo) ----
  const cx = REINO_DOCE_META.castelo.x,
    cz = REINO_DOCE_META.castelo.z,
    cy = REINO_DOCE_META.castelo.y; // 110 modelo (piso do pátio alto)
  caixa(34, 26, 34, cx, cy, cz, matMuroClaro, "fachada-castelo-base");
  cilindro(13, 15, 46, cx - 24, cy, cz + 6, matGuarda, "fachada-castelo-torre", 8);
  cone(16, 44, cx - 24, cy + 46, cz + 6, matMuroClaro, "fachada-castelo-agulha", 8);
  cilindro(11, 13, 38, cx + 22, cy, cz - 4, matGuarda, "fachada-castelo-torre", 8);
  cone(14, 38, cx + 22, cy + 38, cz - 4, matMuroClaro, "fachada-castelo-agulha", 8);
  cone(18, 58, cx, cy + 26, cz, matGuarda, "fachada-castelo-agulha-central", 8);

  // estático total: matrizes congeladas após o posicionamento
  grupo.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
    o.frustumCulled = true;
    o.updateMatrix();
    o.updateMatrixWorld(true);
    o.matrixAutoUpdate = false;
    o.matrixWorldAutoUpdate = false;
  });
  grupo.updateMatrix();
  grupo.updateMatrixWorld(true);
  grupo.matrixAutoUpdate = false;
  grupo.matrixWorldAutoUpdate = false;

  return {
    group: grupo,
    tris,
    dispose() {
      grupo.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
    },
  };
}
