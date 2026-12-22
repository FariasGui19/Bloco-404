// Mesmo registro para Canvas e WebGL. O espelho muda a leitura da célula,
// não a fase, o apoio ou as dimensões físicas do operador.
import { GROUND_STRIPS } from "./operator-ground-strips.js";
import { atlasURL } from "../dimension/atlas-url.js";
export const groundDirectory = new URL(
  "../../assets/sprites/campo-dimensional/",
  import.meta.url,
);
const rates = { idle: 3.4, walk: 9, boost: 13.5 };
const byPose = new Map();
export const GROUND_PAGES = Object.fromEntries(
  Object.entries(GROUND_STRIPS).map(([page, m]) => {
    const medium = m.lines[0][1] === "basic" ? "strike" : "ground";
    const tracks = m.lines.map(([view, clip], row) => {
      const clips =
        clip === "bracelet"
          ? ["bracelet", "select"]
          : clip === "basic" && m.skin !== "civil"
            ? ["basic", "hit"]
            : [clip];
      const fps = rates[clip] ?? 8;
      byPose.set(`${m.skin}:${clip}:${view}`, {
        page,
        rows: m.lines.length,
        row,
        fps,
        fit: m.fit,
        url: atlasURL(m.file, groundDirectory, m.stamp),
      });
      return { clips, views: [view], row, fps };
    });
    return [
      page,
      { ...m, medium, tracks, rows: tracks.length, view: m.lines[0][0], dy: 0 },
    ];
  }),
);
export function groundTrack(skin, clip, view) {
  return byPose.get(`${skin}:${clip}:${view}`);
}
