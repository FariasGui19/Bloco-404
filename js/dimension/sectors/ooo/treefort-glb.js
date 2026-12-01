// Carregamento assíncrono do Fort da Árvore em GLB (assets/models/cenario-otimizado.glb).
// A geometria já sai do otimizador em coordenadas de jogo (escala 34×, âncora
// P(-8,-1), gramado conformado ao terreno) — nada de transform aqui: o grupo
// entra na cena como veio. A colisão (tronco, rampa, raízes-escada) é estática
// e vem de treefort-glb-data.js via landmarks.js; este módulo é só o visual.
//
// Requisitos da tarefa cumpridos aqui:
//  - load assíncrono com tratamento de erro e log claro (falha ⇒ cena sem o
//    fort, mas o jogo segue de pé — os faróis de entrada continuam);
//  - NENHUMA alocação por frame: o grupo é estático e o cache Promise evita
//    re-parse ao reentrar na dimensão;
//  - dispose completo (geometrias, materiais, texturas) ao descarregar.
import * as T from "../../../vendor/three.module.js";
import { GLTFLoader } from "../../../vendor/GLTFLoader.js";
import { TREEFORT_GLB } from "./treefort-glb-data.js";

let cache = null; // Promise<{ group } | null> — o mesmo objeto na reentrada

function despejar(objeto) {
  objeto.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      for (const v of Object.values(o.material)) {
        if (v && v.isTexture) {
          v.dispose();
        }
      }
      if (Array.isArray(o.material)) for (const m of o.material) m.dispose();
      else o.material.dispose();
    }
  });
}

export function loadTreefortGLB() {
  if (cache) return cache;
  // URL resolvida a partir deste módulo (igual aos sprites em scenery.js):
  // páginas em /docs/ ou na raiz carregam o mesmo modelo sem 404.
  const glbUrl = new URL("../../../../" + TREEFORT_GLB.url, import.meta.url)
    .href;
  cache = new Promise((resolve) => {
    new GLTFLoader().load(
      glbUrl,
      (gltf) => {
        const group = gltf.scene;
        group.name = "treefort-glb";
        // Texturas pintadas do export: mipmaps + anisotropia moderada contra
        // cintilação em ângulo raso (a câmera orbita de longe). Sem
        // alphaTest — nenhum material do export é recortado.
        const aniso = 4;
        group.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = false; // esta dimensão não tem shadow map
          o.receiveShadow = false;
          o.matrixAutoUpdate = false; // estático: zero custo por frame
          o.updateMatrix();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats)
            if (m && m.map) {
              m.map.anisotropy = aniso;
              m.map.needsUpdate = true;
            }
        });
        console.log(
          `[treefort-glb] carregado: ${TREEFORT_GLB.meta.tris} tris, ` +
            `${TREEFORT_GLB.meta.drawCalls} draw calls, ` +
            `${(TREEFORT_GLB.meta.bytes / 1048576).toFixed(1)} MB`,
        );
        resolve({
          group,
          dispose() {
            despejar(group);
            cache = null;
          },
        });
      },
      undefined,
      (err) => {
        console.error("[treefort-glb] falha ao carregar", TREEFORT_GLB.url, err);
        cache = null; // permite nova tentativa na próxima entrada na dimensão
        resolve(null); // o jogo continua sem o fort visual (faróis permanecem)
      },
    );
  });
  return cache;
}
