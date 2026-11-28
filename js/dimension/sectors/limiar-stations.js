import { PLATFORMS, terrainHeight, groundAt, clamp } from "../sector-data.js";
// Interativos e chaves persistentes são propriedade deste mapa, não do motor comum.
export function limiarStations({
  world,
  state,
  wayfinding,
  controller,
  actions,
  sound,
  report,
  onAnchor,
  resonator,
}) {
  const anchorPOI = world.layout.pois.find((p) => p.id === "limiar.anchor");
  // Entre pilar e adereço, responde o que estiver mais perto do operador.
  function nearestSignal(c) {
    if (Math.abs(c.y - groundAt(c.x, c.z, c.y + 0.4)) > 3.5) return null;
    const pylon = wayfinding.nearest(c),
      prop = world.props?.nearest(c) ?? null;
    if (!pylon) return prop ? { kind: "prop", target: prop } : null;
    if (!prop) return { kind: "pylon", target: pylon };
    const dPylon = Math.hypot(c.x - pylon.def.x, c.z - pylon.def.z),
      dProp = Math.hypot(c.x - prop.def.x, c.z - prop.def.z);
    return dPylon <= dProp
      ? { kind: "pylon", target: pylon }
      : { kind: "prop", target: prop };
  }
  function signalPrompt(c) {
    const signal = nearestSignal(c);
    if (!signal) return "";
    return signal.kind === "pylon"
      ? wayfinding.prompt(c)
      : (world.props?.prompt(c) ?? "");
  }
  function interact() {
    actions.presentInteraction();
    const c = controller;
    const signal = nearestSignal(c);
    const pylon =
      signal?.kind === "pylon" ? wayfinding.activate(signal.target) : null;
    if (pylon) {
      const p = wayfinding.progress;
      sound("pillar");
      report(
        p.complete
          ? "NÚCLEO DE ÂNCORA ACESO · os quatro pilares abriram o caminho."
          : `PILAR ${p.lit}/${p.total} ACESO · a runa aponta para o núcleo.`,
      );
      return;
    }
    // Adereços do lote 11: lanterna acende, caixote abre, estátua desperta.
    const prop =
      signal?.kind === "prop" ? world.props.activate(signal.target) : null;
    if (prop) {
      const { kind } = prop.def;
      sound(
        kind === "crate" ? "crate" : kind === "shrine" ? "shrine" : "lantern",
      );
      const seen = `${world.props.lit}/${world.props.total}`;
      report(
        kind === "lantern"
          ? `LANTERNA ACESA · ${seen} sinais do Limiar.`
          : kind === "crate"
            ? `CAIXOTE ABERTO · suprimentos recuperados · ${seen} sinais do Limiar.`
            : "ESTÁTUA DESPERTA · a runa do Limiar reconhece o operador.",
      );
      return;
    }
    const nearAnchor =
      Math.hypot(c.x - anchorPOI.x, c.z - anchorPOI.z) < 5 &&
      Math.abs(c.y - terrainHeight(anchorPOI.x, anchorPOI.z)) < 4;
    const nearBoat =
      Math.hypot(c.x - world.boat.position.x, c.z - world.boat.position.z) <
        5 && Math.abs(c.y) < 7;
    if (c.boating) {
      const bx = c.x + Math.cos(c.yaw) * 3,
        bz = c.z - Math.sin(c.yaw) * 3;
      c.boating = false;
      if (Math.hypot(c.x + 16, c.z - 65) < 7) {
        c.x = -16;
        c.z = 62;
        c.y = PLATFORMS.find((p) => p.id === "pier").top;
      } else {
        c.x = clamp(bx, -124, 124);
        c.z = clamp(bz, -124, 124);
        c.y = Math.max(0.5, groundAt(c.x, c.z));
      }
      c.vy = 0;
    } else if (nearAnchor) {
      state.progress.flags ??= {};
      state.progress.flags.dimensionalAnchorStabilized = true;
      onAnchor();
      sound("anchor");
      report("ÂNCORA ESTABILIZADA · retorno ao 2D disponível");
    } else if (nearBoat) {
      c.boating = true;
      c.flying = false;
      c.x = world.boat.position.x;
      c.z = world.boat.position.z;
      c.y = 0.65;
    }
  }

  return {
    aim: anchorPOI,
    interact,
    prompt(c) {
      const anchorDistance = Math.hypot(c.x - anchorPOI.x, c.z - anchorPOI.z),
        boatDistance = Math.hypot(
          c.x - world.boat.position.x,
          c.z - world.boat.position.z,
        );
      return c.boating
        ? "E · DESEMBARCAR"
        : anchorDistance < 5 &&
            Math.abs(c.y - terrainHeight(anchorPOI.x, anchorPOI.z)) < 4
          ? "E · ESTABILIZAR NÚCLEO DE ÂNCORA"
          : signalPrompt(c) ||
            (boatDistance < 5 && Math.abs(c.y) < 7
              ? "E · PILOTAR EMBARCAÇÃO"
              : Math.hypot(
                    c.x - resonator.target.x,
                    c.y + 1 - resonator.target.y,
                    c.z - resonator.target.z,
                  ) < 5 && !c.flying
                ? "Ressonador · aproxime-se e golpeie com X"
                : "");
    },
    objective(c) {
      return state.progress.flags?.dimensionalAnchorStabilized
        ? "Âncora estável · explore o setor"
        : null;
    },
  };
}
