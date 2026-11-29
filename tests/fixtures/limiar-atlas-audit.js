// Exercita a decodificação e o sampler de produção com os PNGs reais.
import * as T from "../../js/vendor/three.module.js";
import { SPRITE_CATALOG } from "../../js/dimension/sprite-catalog.js";
import {
  STRIPS,
  ATLAS_LAYOUT as layout,
} from "../../js/dimension/sprite-strips.js";
import {
  createSpriteEntity,
  createAtlasStore,
} from "../../js/dimension/sprite-entity.js";

export async function auditCells() {
  const result = {
    filled: 0,
    used: 0,
    empty: 0,
    minGutter: Infinity,
    frontMetres: {},
  };
  for (const [skin, def] of Object.entries(SPRITE_CATALOG)) {
    const canvas = document.createElement("canvas");
    const art = await createImageBitmap(await (await fetch(def.url)).blob());
    canvas.width = art.width;
    canvas.height = art.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(art, 0, 0);
    art.close();
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const used = new Set(
      Object.values(def.clips).flatMap((clip) =>
        Object.values(clip.views).flatMap((t) => t.frames),
      ),
    );
    const size = layout.cell;
    if (
      canvas.width !== size * def.cols ||
      canvas.height !== size * def.rows ||
      [...used].some((i) => i < 0 || i >= def.count)
    )
      throw Error("layout: " + skin);
    result.used += used.size;
    for (let cell = 0; cell < def.rows * def.cols; cell++) {
      const x0 = size * (cell % def.cols),
        y0 = size * Math.floor(cell / def.cols);
      let ink = 0,
        edge = 0,
        gutter = size,
        left = size,
        right = 0,
        top = size,
        bottom = 0;
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const a = data[((y + y0) * canvas.width + x + x0) * 4 + 3];
          if (!a) continue;
          gutter = Math.min(gutter, x, y, size - 1 - x, size - 1 - y);
          if (a < 255) edge++;
          if (a >= layout.cutoff) {
            ink++;
            left = Math.min(left, x);
            right = Math.max(right, x + 1);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y + 1);
          }
        }
      if (cell >= def.count) {
        if (gutter !== size)
          throw Error(`cauda não transparente: ${skin}#${cell}`);
        result.empty++;
        continue;
      }
      if (
        gutter < def.gutter ||
        ink < 900 ||
        ink > 0.65 * size * size ||
        edge < 80
      )
        throw Error(
          `guarda/cobertura: ${skin}#${cell} (${gutter}, ${ink}, ${edge})`,
        );
      // Regressão do corte x=625. A extremidade esquerda da Veloz está em
      // x=592 e o corpo acaba em 978; um recorte reto perderia 33 px nativos.
      if (
        (skin === "civil" && cell === STRIPS.civil.strips.pulse[0] + 2) ||
        (skin === "forma_veloz" &&
          cell === STRIPS.forma_veloz.strips.shift[0] + 1)
      ) {
        const expected = ((978 - 592) * STRIPS.civil.bodyPx) / 481;
        if (Math.abs((right - left) * def.cellScale[cell] - expected) > 2)
          throw Error(`extremidade cortada em ${skin}#${cell}`);
      }
      result.filled++;
      result.minGutter = Math.min(result.minGutter, gutter);
      for (const [view, track] of Object.entries(def.clips.idle.views)) {
        if (cell !== track.frames[0]) continue;
        const gap =
          ((layout.foot - bottom) * def.cellScale[cell]) / layout.ppm +
          (track.offset?.[1] ?? 0);
        if (Math.abs(gap) > 0.015)
          throw Error(`idle flutuante: ${skin}/${view} ${gap}m`);
      }
      if (cell === def.clips.idle.views.front.frames[0]) {
        const metres =
          ((bottom - top) / size) * def.scale * def.cellScale[cell];
        if (
          Math.abs(metres - def.bodyHeight) > 0.05 ||
          Math.abs(bottom - layout.foot) > 1
        )
          throw Error(`apoio/altura frontal: ${skin} ${bottom}, ${metres}`);
        result.frontMetres[skin] = +metres.toFixed(3);
      }
    }
  }
  return result;
}

// Lê um fragmento real com pegada controlada. Um alphaTest propositalmente
// MUITO baixo detecta até vazamento que o corte normal esconderia. Sem atlas
// sintético: UV central no primeiro civil, inclusive na divisa com a pose 1.
export async function auditMipGuard() {
  const store = createAtlasStore(),
    def = SPRITE_CATALOG.civil;
  store.get(def.url);
  const entry = store.entries.get(def.url);
  if (entry.status !== "ready")
    await new Promise((resolve, reject) => {
      entry.image.addEventListener("load", resolve, { once: true });
      entry.image.addEventListener("error", reject, { once: true });
    });
  const actor = createSpriteEntity({ catalog: SPRITE_CATALOG, store });
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 4);
  camera.position.z = 2;
  actor.update({ x: 0, y: 0, z: 0, yaw: 0 }, camera, {
    skin: "civil",
    clip: "idle",
  });
  if (actor.display.fallback) throw Error("textura de prova não decodificada");
  const scene = new T.Scene(),
    renderer = new T.WebGLRenderer({ alpha: true, antialias: false });
  const target = new T.WebGLRenderTarget(1, 1),
    pixel = new Uint8Array(4);
  const quad = actor.quad;
  scene.add(quad);
  quad.position.set(0, 0, 0);
  quad.scale.set(2, 2, 1);
  quad.material.alphaTest = 0.003;
  const { width, height } = quad.material.map.image;
  const sample = (x, y, span) => {
    const uv = quad.geometry.attributes.uv;
    for (let i = 0; i < 4; i++)
      uv.setXY(
        i,
        (x + ((i % 2) - 0.5) * span) / width,
        1 - (y + (Math.floor(i / 2) - 0.5) * span) / height,
      );
    uv.needsUpdate = true;
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, 1, 1, pixel);
    return [...pixel];
  };
  try {
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0);
    const extents = [0.5, 4, 16, 1024];
    for (const span of extents) {
      if (
        !sample(128, 125, span)[3] ||
        sample(255.5, 125, span)[3] ||
        sample(128, 255.5, span)[3]
      )
        throw Error("vazamento/desaparecimento na pegada " + span);
    }
    const limit = sample(128, 82, 16),
      far = sample(128, 82, 1024);
    if (limit.some((v, i) => Math.abs(v - far[i]) > 1))
      throw Error("mip que ultrapassa a guarda");
    return extents;
  } finally {
    actor.dispose();
    store.dispose();
    target.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
