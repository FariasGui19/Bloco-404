// Páginas opcionais. Não misturar seus índices locais com o atlas base de uma
// identidade. O renderer tenta a mesma pele no Foco 1 se a página não chegou.
import { atlasURL } from "./atlas-url.js";
import { ATLAS_LAYOUT } from "./sprite-strips.js";
import { MOTION_STRIPS } from "./motion-strips.js";

export const MOTION_CATALOG = {};
for (const [page, { rows, count, actors, stamp }] of Object.entries(
  MOTION_STRIPS,
)) {
  const url = atlasURL(
    `../../assets/sprites/limiar-entidades/${page}.png`,
    import.meta.url,
    stamp,
  );
  const cellScale = new Float32Array(count).fill(1);
  for (const [skin, strips] of Object.entries(actors)) {
    const clips = {},
      target = (MOTION_CATALOG[skin] ??= {});
    for (const [start, n, fit] of Object.values(strips))
      cellScale.fill(fit, start, start + n);
    const def = {
      page,
      url,
      cols: 8,
      rows,
      count,
      cellScale,
      clips,
      scale: ATLAS_LAYOUT.cell / ATLAS_LAYOUT.ppm,
      cellSize: ATLAS_LAYOUT.cell,
      gutter: ATLAS_LAYOUT.gutter,
      anchor: [0.5, ATLAS_LAYOUT.foot / ATLAS_LAYOUT.cell],
    };
    function add(name, strip, fps, centre, sequence) {
      const views = {};
      for (const dir of ["front", "frontRight", "back", "right", "backRight"]) {
        const meta = strips[`${strip}-${dir}`];
        if (!meta) continue;
        const [start, n, , dy] = meta;
        const frames = sequence(n, dir).map((i) => start + i);
        views[dir] = { frames, offset: [0, centre + dy] };
        if (
          (skin === "civil" && page === "vetor" && strip !== "jab") ||
          (!skin.startsWith("forma_") && page === "corrente")
        )
          views[dir].pivotY = 0.5;
        if (dir === "right" || dir.endsWith("Right"))
          views[dir === "right" ? "left" : dir.replace("Right", "Left")] = {
            ...views[dir],
            flip: true,
          };
      }
      clips[name] = { fps, views };
      target[name] = def;
    }
    const full = (n) => Array.from({ length: n }, (_, i) => i);
    if (page === "vetor") {
      const chest =
        skin === "forma_bruta" ? 1.55 : skin === "forma_veloz" ? 0.99 : 1.23;
      add("hover", "hover", 4.4, chest, () => [0, 1, 2, 1]);
      add("ascent", "hover", 6, chest, () => [1, 2, 1, 0]);
      add("descent", "hover", 4.8, chest, () => [2, 1, 0, 0, 1]);
      add("flight", "cruise", 5.5, chest, () => [0, 1, 2, 1]);
      add("boostFlight", "cruise", 9, chest, () => [1, 2, 2, 1, 0]);
      add("tread", "hover", 3.2, skin === "civil" ? 0.44 : 0.42, () => [
        0, 1, 2, 1,
      ]);
      if (skin === "civil") add("basic", "jab", 1, 0, () => [0, 1, 2, 1, 0]);
    } else {
      const human = !skin.startsWith("forma_");
      add("swim", "pull", 4.6, human ? 0.44 : 0.42, full);
      add("dive", "pull", 4, human ? 0.44 : 0.38, (n) =>
        n === 4 ? [0, 0, 1, 2, 3] : [0, 1],
      );
      add("surge", "pull", 7, human ? 0.44 : 0.4, (n) =>
        n === 4 ? [0, 0, 1, 3] : [0, 1],
      );
      if (strips["scull-front"]) add("tread", "scull", 2.6, 0.44, full);
    }
  }
}
