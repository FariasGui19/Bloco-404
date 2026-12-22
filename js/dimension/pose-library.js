// Registro visual portátil. Resolver o ângulo entre TODAS as vistas primeiro:
// um perfil pintado nunca substitui as costas só por a textura estar pronta.
import { atlasURL } from "./atlas-url.js";
import { ATLAS_LAYOUT } from "./sprite-strips.js";
import { SPRITE_CATALOG } from "./sprite-catalog.js";
import { MOTION_CATALOG } from "./motion-catalog.js";
import { GROUND_PAGES, groundDirectory } from "../data/operator-ground.js";
import { PAINTED_STRIPS } from "./painted-strips.js";

const rows = {
  air: { hover: 0, ascent: 1, descent: 0, flight: 0, boostFlight: 1 },
  water: { swim: 0, dive: 1, surge: 1 },
  strike: { basic: 0 },
  ground: {}, // repouso, passada e mostrador têm linhas e cadências explícitas
};
const mirror = {
  right: "left",
  frontRight: "frontLeft",
  backRight: "backLeft",
};
export function createPoseLibrary({
  base,
  motion = {},
  paintings = {},
  directory,
}) {
  const tracks = {};
  for (const [page, m] of Object.entries(paintings)) {
    if (
      !base[m.skin] ||
      !rows[m.medium] ||
      !Number.isInteger(m.rows) ||
      m.rows < 1 ||
      !Number.isFinite(m.dy) ||
      !Number.isFinite(m.fit) ||
      !(m.fit > 0)
    )
      throw Error(`Prancha inválida: ${page}`);
    const def = {
      page,
      url: atlasURL(m.file ?? page + ".png", directory, m.stamp),
      cols: 8,
      rows: m.rows,
      count: m.rows * 8,
      cellSize: ATLAS_LAYOUT.cell,
      gutter: ATLAS_LAYOUT.gutter,
      scale: (ATLAS_LAYOUT.cell / ATLAS_LAYOUT.ppm) * m.fit,
      anchor: [0.5, ATLAS_LAYOUT.foot / ATLAS_LAYOUT.cell],
      clips: {},
    };
    const owner = (tracks[m.skin] ??= {});
    const phrases =
      m.tracks ??
      Object.entries(rows[m.medium]).map(([clip, row]) => ({
        clips: [clip],
        row,
        views: m.views ?? [m.view],
      }));
    for (const { clips, row, views: angles, fps } of phrases)
      for (const clip of clips) {
        if (!Number.isInteger(row) || row < 0 || row >= m.rows)
          throw Error(`Linha ausente: ${page}/${clip}`);
        const group = (owner[clip] ??= {
          pages: {},
          views: {
            ...base[m.skin].clips[clip]?.views,
            ...motion[m.skin]?.[clip]?.clips[clip]?.views,
          },
        });
        const frames = Array.from({ length: 8 }, (_, i) => row * 8 + i),
          views = {};
        for (const v of angles) {
          views[v] = { frames, offset: [0, m.dy], ...(fps ? { fps } : {}) };
          if (m.medium === "air" || m.medium === "water") views[v].pivotY = 0.5;
          if (mirror[v]) views[mirror[v]] = { ...views[v], flip: true };
        }
        Object.assign((def.clips[clip] ??= { fps: 8, views: {} }).views, views);
        for (const [v, t] of Object.entries(views)) {
          if (group.pages[v])
            throw Error(`Vista duplicada: ${page}/${clip}/${v}`);
          group.pages[v] = def;
          group.views[v] = t;
        }
      }
  }
  return { base, motion, painted: tracks };
}
export const FIELD_STRIPS = { ...PAINTED_STRIPS, ...GROUND_PAGES };
export const OPERATOR_LIBRARY = createPoseLibrary({
  base: SPRITE_CATALOG,
  motion: MOTION_CATALOG,
  paintings: FIELD_STRIPS,
  directory: groundDirectory,
});
