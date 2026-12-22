import { POIS, regionAt } from "./geography.js";
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
// Coleção de viagem efêmera. Não confundir selos de visita com flags da Baía.
export function oooNavigation() {
  const seen = new Set();
  let mark = null;
  const nav = {
    goalPip: false,
    get progress() {
      return {
        lit: seen.size,
        total: POIS.length,
        complete: seen.size === POIS.length,
      };
    },
    select(id) {
      mark = POIS.find((p) => p.id === id) ?? null;
    },
    objective(c) {
      const p = mark ?? POIS.find((p) => !seen.has(p.id)) ?? POIS[0];
      return {
        ...p,
        index: seen.size,
        label: p.name,
        distance: distance(p, c),
      };
    },
    near(c) {
      return POIS.find((p) => distance(c, p) <= 5.0);
    },
    has: (p) => seen.has(p.id),
    stamp(p) {
      seen.add(p.id);
    },
    record(p, c) {
      const goal = nav.objective(c);
      return {
        id: "ooo:atlas",
        source: "ATLAS LOCAL",
        title: "Caderno de Ooo",
        description:
          "Uma volta livre pelos reinos. Aproxime-se de um marco e use E para carimbar esta viagem. Na carta, escolha o seu próprio rumo.",
        complete: nav.progress.complete,
        hint: goal.label,
        lines: [
          `${seen.size} de ${POIS.length} selos nesta expedição`,
          ...POIS.filter((p) => seen.has(p.id)).map((p) => "✓ " + p.name),
        ],
      };
    },
    update() {},
  };
  return nav;
}
export function oooStations({
  world,
  wayfinding: nav,
  controller: c,
  actions,
  sound,
  report,
}) {
  return {
    get aim() {
      return nav.objective(c);
    },
    prompt(c) {
      const p = nav.near(c);
      if (p && !nav.has(p)) return `E · Registrar ${p.name}`;
      // Acessos externos (portas, portais, escadas, cavernas) vêm depois do selo.
      const door = world?.entrances?.near(c);
      if (door) return world.entrances.prompt(door);
      return p ? `✓ ${p.short} · selo recolhido` : "";
    },
    interact() {
      const p = nav.near(c);
      if (!p || nav.has(p)) {
        const door = world?.entrances?.near(c);
        if (!door) return;
        sound("contact");
        report(world.entrances.use(door, c));
        return;
      }
      nav.stamp(p);
      actions.presentInteraction();
      sound("pillar");
      report(
        `SELO ${p.code} · ${p.name} · ${nav.progress.lit}/${nav.progress.total}`,
      );
    },
    objective(c) {
      const p = nav.objective(c);
      return `${regionAt(c.x, c.y, c.z)}  /  ${nav.progress.complete ? "Atlas percorrido" : p.label + " · " + Math.round(p.distance) + " m"}`;
    },
  };
}
