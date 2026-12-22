// Carregamento assíncrono do Fort da Árvore em GLB (assets/models/cenario-otimizado.glb).
// A geometria já sai do otimizador em coordenadas de jogo (escala 34×, âncora
// P(-8,-1), gramado conformado ao platô FORT_PAD) — nada de transform aqui: o
// grupo entra na cena como veio. A colisão (tronco, rampa, raízes-escada) é
// estática e vem de treefort-glb-data.js via landmarks.js; este módulo é só o
// visual — mais o espelho d'água nativo da lagoa do fort.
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

// VENTO NA COPA: injeta deslocamento de vértices no material do bucket
// "fort-vc:green" (a massa de folhagem do export). A amplitude cresce com a
// altura (smoothstep 13→36 m — o gramado e a mancha baixa não mexem) e é
// multiplicada pela MESMA rajada global dos billboards (0.31/0.13 em
// anim.js). uTime é a referência compartilhada do oceano: um único update
// por frame, zero CPU extra. Idempotente (guarda em userData).
function aplicarVentoCopa(grupo, uniformsMar) {
  grupo.traverse((o) => {
    if (!o.isMesh || typeof o.name !== "string") return;
    if (!o.name.startsWith("fort-vc:green")) return;
    const mat = o.material;
    if (!mat || mat.userData.vento) return;
    mat.userData.vento = true;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniformsMar.uTime;
      shader.vertexShader = shader.vertexShader
        .replace("void main() {", "uniform float uTime;\nvoid main() {")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
float ventoH = smoothstep(13.0, 36.0, (modelMatrix * vec4(transformed, 1.0)).y);
float rajadaC = 0.3 + 0.7 * (0.5 + 0.5 * sin(uTime * 0.45 + sin(uTime * 0.2) * 1.7));
transformed.x += sin(uTime * 1.15 + transformed.z * 0.14 + transformed.y * 0.11) * 0.38 * ventoH * rajadaC;
transformed.z += sin(uTime * 0.93 + transformed.x * 0.12) * 0.27 * ventoH * rajadaC;`,
        );
    };
  });
}

// Lagoa nativa: o plano azul do export (bucket "fort-tex16") é escondido e
// substituído por um disco com o shader do oceano (terrain.js/ocean) —
// ondulação e espuma de margem de graça, com PALETA PRÓPRIA mais funda:
// uTime/mist/sub são COMPARTILHADOS por referência com o mar (um único
// update por frame em scene.js); shallow/deep/foam são da lagoa. Nada é
// alocado por frame e o disco entra no dispose do grupo.
// bathymetry ~4,6 no centro → tom azul-profundo e lâmina quase opaca; ~0,28
// na borda → |dep − 0.46| < 0.26 liga a espuma do shader junto à margem.
function construirLagoa(uniformsMar) {
  const LG = TREEFORT_GLB.lagoon,
    // 16×40: a bathymetry interpolada fica contínua — as facetas triangulares
    // que apareciam de cima (5 anéis = degraus de 73 m) desaparecem.
    aneis = 16,
    setores = 40,
    pos = [],
    bat = [],
    wet = [],
    idx = [];
  for (let r = 0; r <= aneis; r++) {
    // raio normalizado: DISCO cheio (0 no centro) com borda além do
    // espelho do export — um anel deixaria uma "ilha" seca no meio.
    const rn = r / aneis,
      rr = 0.06 + rn; // 0.06 → 1.06 do (rx, rz)
    for (let s = 0; s <= setores; s++) {
      const a = (s / setores) * Math.PI * 2;
      pos.push(LG.x + Math.cos(a) * LG.rx * rr, LG.waterY, LG.z + Math.sin(a) * LG.rz * rr);
      bat.push(4.6 - 4.3 * rn); // 4.6 no centro → 0.3 na borda
      wet.push(0);
    }
  }
  const row = setores + 1;
  for (let r = 0; r < aneis; r++)
    for (let s = 0; s < setores; s++) {
      const a = r * row + s;
      idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("bathymetry", new T.Float32BufferAttribute(bat, 1));
  geo.setAttribute("wetland", new T.Float32BufferAttribute(wet, 1));
  geo.setIndex(idx);
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    // uTime/mist/sub: as MESMAS referências do oceano (animação e clima sem
    // custo extra). Paleta da lagoa: mais saturada e funda que o mar raso.
    uniforms: {
      uTime: uniformsMar.uTime,
      sub: uniformsMar.sub,
      mist: uniformsMar.mist,
      uChuva: uniformsMar.uChuva ?? { value: 0 },
      uDiaLuz: uniformsMar.uDiaLuz ?? { value: 1 },
      uAguaLuz: uniformsMar.uAguaLuz ?? { value: 1 },
      shallow: { value: new T.Color("#3fa8c9") },
      deep: { value: new T.Color("#155d87") },
      foam: { value: new T.Color("#eaf7ee") },
    },
    vertexShader: `attribute float wetland,bathymetry; varying float marsh,dep; varying vec2 loc; varying float dist; void main(){marsh=wetland;dep=bathymetry;loc=position.xz;vec4 mv=modelViewMatrix*vec4(position,1.);dist=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uTime,sub,uChuva,uDiaLuz,uAguaLuz;uniform vec3 mist,shallow,deep,foam;varying float marsh,dep;varying vec2 loc;varying float dist;void main(){float t=uTime*.70;float s=sin(loc.y*1.24+sin(loc.x*.49+t)*.8+t);float w=sin(loc.y*3.8+sin(loc.x*.93-t)*.7+t+sin(loc.x*2.1)*.9);float ripple=smoothstep(.94,.998,w)*smoothstep(.48,.98,sin(loc.x*1.07+loc.y*.39+sin(loc.y*1.9)*1.3+t))*(1.-smoothstep(38.,95.,dist));float edge=(1.-smoothstep(.08,.26,abs(dep-.46-.18*s)))*.78;float gotas=uChuva*smoothstep(.86,1.,sin(loc.x*9.7+sin(loc.y*7.3+uTime*11.)*1.2)*sin(loc.x*13.1-loc.y*8.9-uTime*13.))*(1.-smoothstep(26.,70.,dist));vec3 c=mix(shallow,deep,smoothstep(.2,13.,dep));c=mix(c,vec3(.095,.17,.117),marsh*.88);c=mix(c,foam,clamp(edge+ripple*.57+gotas*.4,0.,1.)*(1.-marsh*.85));float glint=smoothstep(.986,1.,sin(loc.x*6.9+loc.y*5.3+uTime*1.7)*sin(loc.x*4.3-loc.y*6.1-uTime*1.1))*(1.-smoothstep(18.,70.,dist));c+=foam*glint*.15*(1.-marsh);c*=uDiaLuz*uAguaLuz;c=mix(c,mist,smoothstep(140.,500.,dist)*.89);c=mix(c,shallow,.18*sub);gl_FragColor=vec4(c,mix(.74,.96,smoothstep(.4,6.,dep))-.15*sub);\n#include <colorspace_fragment>\n}`,
  });
  const malha = new T.Mesh(geo, mat);
  malha.name = "treefort-lagoa";
  malha.renderOrder = 1; // depois do gramado opaco, antes dos billboards
  return malha;
}

export function loadTreefortGLB(uniformsMar = null) {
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
          // Plano azul do lago do export: substituído pela lagoa nativa
          // (shader do oceano, espuma de margem). Escondê-lo mantém o leito.
          if (o.name === "fort-tex16") o.visible = false;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats)
            if (m && m.map) {
              m.map.anisotropy = aniso;
              m.map.needsUpdate = true;
            }
        });
        let lagoa = null;
        if (uniformsMar) {
          lagoa = construirLagoa(uniformsMar);
          group.add(lagoa);
          aplicarVentoCopa(group, uniformsMar);
        }
        console.log(
          `[treefort-glb] carregado: ${TREEFORT_GLB.meta.tris} tris, ` +
            `${TREEFORT_GLB.meta.drawCalls} draw calls, ` +
            `${(TREEFORT_GLB.meta.bytes / 1048576).toFixed(1)} MB`,
        );
        resolve({
          group,
          lagoa, // o ecossistema sobe/desce a lâmina por aqui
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
