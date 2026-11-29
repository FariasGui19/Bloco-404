// Contrato do renderizador: célula 0 no alto/esquerda, âncora medida a partir
// do alto. Direções descrevem o que o observador vê, não os eixos do mapa.
import { atlasURL } from "./atlas-url.js";
import { NUCLEO_FORMS } from "../data/nucleo-forms.js";
import { ATLAS_LAYOUT, STRIPS } from "./sprite-strips.js";
import { TRANSFORM_SHEETS } from "../data/transform-animation.js";

export const SPRITE_CATALOG = {};
for (const [
  skin,
  { cols, rows, count, bodyPx, strips, fit, stamp },
] of Object.entries(STRIPS)) {
  // Desfaz o ajuste necessário para guardar a faixa mais larga sem amputar
  // armas/caudas. Vale também quando um clipe combina frames de várias faixas.
  const cellScale = new Float32Array(count).fill(1);
  for (const [key, zoom] of Object.entries(fit)) {
    const [start, length] = strips[key];
    cellScale.fill(zoom, start, start + length);
  }
  const frame = (name, ...indices) => {
    const [start, count] = strips[name] ?? [0, 0];
    return {
      frames: (indices.length
        ? indices
        : Array.from({ length: count }, (_, i) => i)
      )
        .filter((i) => i >= 0 && i < count)
        .map((i) => start + i),
    };
  };
  // Uma esquerda desenhada explicitamente ganha do espelhamento automático.
  function clip(fps, views, options = {}) {
    views = { ...views };
    for (const [right, left] of [
      ["right", "left"],
      ["frontRight", "frontLeft"],
      ["backRight", "backLeft"],
    ]) {
      if (views[right] && !views[left])
        views[left] = { ...views[right], flip: true };
    }
    return { fps, views, ...options };
  }
  const one = (name, ...indices) => clip(7, { front: frame(name, ...indices) });
  const views = (name) => ({
    front: frame(name, 0),
    right: frame(name, 1),
    back: frame(name, 2),
    left: frame(name, 3),
  });
  const stripsFor = (name) => ({
    front: frame(name + "-front"),
    right: frame(name + "-right"),
    back: frame(name + "-back"),
  });
  const join = (...tracks) => ({ frames: tracks.flatMap((t) => t.frames) });
  // O pivô público continua no pé (128,228). Para um corpo suspenso,
  // inclinar no esterno registrado SEM reposicioná-lo ao trocar de folha.
  const suspended = (key, centre, track = frame(key)) => ({
    ...track,
    pivotY: 0.5,
    offset: [
      0,
      centre - ((ATLAS_LAYOUT.foot - 128) * (fit[key] ?? 1)) / ATLAS_LAYOUT.ppm,
    ],
  });
  const waterTracks = (prefix) =>
    Object.fromEntries(
      ["front", "frontRight", "right", "backRight", "back"].flatMap((v) => {
        const key =
          prefix === "stroke" && v === "right" ? prefix : prefix + "-" + v;
        return strips[key] ? [[v, suspended(key, 0.44)]] : [];
      }),
    );
  const clips = {};
  if (skin === "nexo") {
    clips.idle = clip(1, views("views"));
    clips.wave = one("gestures", 0);
    clips.tablet = clip(1, {
      ...clips.idle.views,
      right: frame("gestures", 1),
      frontRight: frame("gestures", 1),
      back: frame("gestures", 2),
    });
  } else if (skin === "civil") {
    clips.idle = clip(1, views("views"));
    const walking = stripsFor("walk");
    clips.walk = clip(6, walking);
    clips.boost = clip(11, walking);
    clips.hit = clip(8, stripsFor("hit"));
    const swim = waterTracks("stroke");
    clips.swim = clips.surge = clips.dive = clip(3.8, swim);
    const inAir = (key, directions, centre = 1.23) =>
      Object.fromEntries(
        directions.map((dir) => [dir, suspended(key + "-" + dir, centre)]),
      );
    clips.tread = clip(3, inAir("hover", ["front", "back", "right"], 0.44));
    const hover = inAir("hover", ["front", "back", "right"]),
      glide = inAir("glide", ["front", "back", "right", "backRight"]);
    clips.hover = clips.descent = clip(4, hover);
    clips.ascent = clip(6, hover);
    clips.flight = clip(4.5, glide);
    clips.boostFlight = clip(8, glide);
    clips.select = one("bracelet", 0, 1, 1, 0);
    clips.interact = one("echo", 0, 1, 0);
    clips.bracelet = one("bracelet");
    clips.pulse = one("pulse");
    clips.scan = one("echo");
    clips.signature = one("pulse", 0, 1, 2, 2, 3);
  } else {
    const veloz = skin === "forma_veloz",
      brute = skin === "forma_bruta";
    const walk = stripsFor("walk"),
      hit = stripsFor("hit");
    if (veloz) {
      // Na faixa traseira 0/2 são a vista axial; 1/3 mostram o flanco direito.
      walk.back = frame("walk-back", 0, 2);
      walk.backRight = frame("walk-back", 1, 3);
      walk.back.fps = walk.backRight.fps = 3.5;
      walk.right.fps = 10.5;
    }
    clips.walk = clip(veloz ? 7 : brute ? 6.6 : 6, walk);
    clips.hit = clip(9, hit);
    clips.idle = clip(
      1,
      veloz
        ? Object.fromEntries(
            Object.entries(walk).map(([k, t]) => [
              k,
              { frames: [t.frames[0]] },
            ]),
          )
        : views("views"),
    );
    if (veloz) {
      // O primeiro perfil da passada tem as garras em y=215. Na corrida
      // preserva-se a suspensão; congelado como idle, o apoio é no chão.
      const planted = [0, (215 - ATLAS_LAYOUT.foot) / ATLAS_LAYOUT.ppm];
      clips.idle.views.right.offset = clips.idle.views.left.offset = planted;
    }
    if (brute) {
      // A marreta acompanha a mão: a folha parada tem os dois perfis desenhados.
      clips.idle.views.frontRight = frame("walk-right", 3);
      clips.idle.views.frontLeft = {
        ...clips.idle.views.frontRight,
        flip: true,
      };
    }
    clips.signature = one("signature");
    clips.transform = one(veloz || brute ? "shift" : "transform");
    clips.boost = clip(11, veloz ? { ...walk, right: frame("bound") } : walk);
    if (veloz || brute) {
      // Não substituir a criatura por um humano ao tirar os pés do chão.
      clips.flight = clip(4, {
        front: frame("hit-front", 0, 1),
        right: veloz ? frame("bound", 1, 2) : frame("walk-right", 1, 2),
        back: frame("hit-back", 0, 1),
      });
      clips.boostFlight = clip(9, {
        front: frame("hit-front", 1, 2),
        right: veloz ? frame("bound") : frame("hit-right", 1, 2),
        back: frame("hit-back", 1, 2),
      });
      clips.swim = clip(4.5, {
        ...walk,
        right: veloz ? frame("bound") : walk.right,
      });
      clips.scan = clip(4, {
        front: frame("hit-front", 0, 1, 1, 0),
        back: frame("hit-back", 0, 1, 1, 0),
        right: frame("hit-right", 0, 1, 1, 0),
      });
      clips.pulse = clip(10, {
        ...hit,
        right: veloz ? frame("bound") : hit.right,
      });
    } else {
      const swim = waterTracks("stroke");
      clips.swim = clips.surge = clips.dive = clip(4, swim);
      clips.tread = clip(3, waterTracks("tread"));
      if (skin === "bio_forja") {
        clips.pulse = one("boost");
        clips.scan = one("diagnose");
      } else if (skin === "mare") {
        swim.backRight = suspended(
          "stroke-quarter",
          0.44,
          join(frame("stroke-quarter"), frame("stroke-quarter-b")),
        );
        clips.swim = clip(3.5, swim);
        clips.dive = clip(4, swim);
        clips.surge = clip(7, swim);
        clips.tread = clip(3, {
          ...waterTracks("tread"),
          front: suspended("float", 0.44),
        });
        clips.pulse = clip(8, {
          right: frame("boost"),
          back: frame("boost-back"),
        });
        clips.scan = one("sonar");
      } else {
        // R do Domínio não é um filme de quatro quadros. Sustentar a postura escolhida.
        const ward = (idle, rune) =>
          join(
            frame("views", idle),
            frame("read-views", rune, rune, rune),
            frame("views", idle),
          );
        clips.scan = clip(5, {
          front: ward(0, 0),
          back: ward(2, 1),
          left: ward(3, 2),
          right: { ...ward(3, 2), flip: true },
        });
        clips.pulse = clips.hit;
      }
    }
    clips.select = clips.scan;
    clips.interact = clip(
      3,
      Object.fromEntries(
        Object.entries(hit).map(([k, t]) => [
          k,
          { frames: [t.frames[0], t.frames[1], t.frames[0]] },
        ]),
      ),
    );
  }
  if (clips.walk) {
    // O básico tem preparação, contato e recolhimento. Não usar o Q civil:
    // aquela faixa contém a montagem da criatura, não um golpe sem traje.
    clips.basic = clip(
      1,
      Object.fromEntries(
        Object.entries(clips.hit?.views ?? clips.walk.views).map(([dir, t]) => {
          const f = t.frames,
            ready = clips.idle.views[dir]?.frames[0] ?? f[0];
          return [
            dir,
            {
              ...t,
              frames: [
                ready,
                f[0],
                f[Math.floor(f.length / 2)],
                f.at(-1),
                ready,
              ],
            },
          ];
        }),
      ),
    );

    const airborne = (phase) =>
      clip(
        1,
        Object.fromEntries(
          Object.entries(clips.walk.views).map(([d, t]) => [
            d,
            { ...t, frames: [t.frames[phase % t.frames.length]] },
          ]),
        ),
      );
    clips.rise = airborne(1);
    clips.fall = airborne(0);
  }
  SPRITE_CATALOG[skin] = {
    url: atlasURL(
      `../../assets/sprites/limiar-entidades/${skin}.png`,
      import.meta.url,
      stamp,
    ),
    cols,
    rows,
    count,
    cellSize: ATLAS_LAYOUT.cell,
    gutter: ATLAS_LAYOUT.gutter,
    bodyHeight: bodyPx / ATLAS_LAYOUT.ppm,
    scale: ATLAS_LAYOUT.cell / ATLAS_LAYOUT.ppm,
    cellScale,
    anchor: [0.5, ATLAS_LAYOUT.foot / ATLAS_LAYOUT.cell],
    offset: [0, 0],
    clips,
  };
}

// [first J, second J, L, effect]. L shares the native Q cost/cooldown, not a new unlock.
export const ABILITY_ART = {
  forma_veloz: ["pulse", "hit", "signature", "pulse"],
  pancada_quebra: ["hit", "hit", "signature", "impact"],
  bio_dash: ["pulse", "hit", "signature", "jets"],
  golpe_ruptura: ["hit", "hit", "signature", "blade"],
  passo_corrente: ["pulse", "hit", "signature", "bolt"],
  eco_scan: ["scan", "scan", "scan", "echo"],
  bio_diagnostic: ["scan", "scan", "scan", "link"],
  postura_dominio: ["scan", "scan", "scan", "ward"],
  senso_corrente: ["scan", "scan", "scan", "tide"],
};
export function operatorSkin(progress, player) {
  if (progress.archetype === "nucleo_dez_forma")
    return Object.hasOwn(NUCLEO_FORMS, player.nucleoForm)
      ? player.nucleoForm
      : "civil";
  const suit = TRANSFORM_SHEETS[progress.archetype]?.suit;
  return suit && player.equippedSuit === suit ? suit : "civil";
}
