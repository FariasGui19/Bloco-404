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
  // Resolver uma vez pela mesma prioridade para E e para sua legenda.
  function channel(c) {
    if (c.boating) return { kind: "leave", hint: "E · Desembarcar" };
    const signal = nearestSignal(c);
    if (signal)
      return {
        ...signal,
        hint:
          signal.kind === "pylon"
            ? wayfinding.prompt(c)
            : world.props.prompt(c),
      };
    if (
      !state.progress.flags?.dimensionalAnchorStabilized &&
      Math.hypot(c.x - anchorPOI.x, c.z - anchorPOI.z) < 5 &&
      Math.abs(c.y - terrainHeight(anchorPOI.x, anchorPOI.z)) < 4
    )
      return { kind: "anchor", hint: "E · Estabilizar âncora" };
    if (
      Math.hypot(c.x - world.boat.position.x, c.z - world.boat.position.z) <
        5 &&
      Math.abs(c.y) < 7
    )
      return { kind: "boat", hint: "E · Pilotar embarcação" };
    if (
      !c.flying &&
      Math.hypot(
        c.x - resonator.target.x,
        c.y + 1 - resonator.target.y,
        c.z - resonator.target.z,
      ) < 5
    )
      return { kind: "strike", hint: "X · Golpear ressonador" };
    return null;
  }
  function interact() {
    const c = controller,
      signal = channel(c);
    if (!signal || signal.kind === "strike") return;
    actions.presentInteraction();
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
    if (signal.kind === "leave") {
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
    } else if (signal.kind === "anchor") {
      state.progress.flags ??= {};
      state.progress.flags.dimensionalAnchorStabilized = true;
      onAnchor();
      sound("anchor");
      report("ÂNCORA ESTABILIZADA · retorno ao 2D disponível");
    } else if (signal.kind === "boat") {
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
      return channel(c)?.hint ?? "";
    },
    objective(c) {
      return state.progress.flags?.dimensionalAnchorStabilized
        ? "Âncora estável · explore o setor"
        : null;
    },
  };
}
