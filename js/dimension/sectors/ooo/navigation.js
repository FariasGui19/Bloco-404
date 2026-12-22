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
      return POIS.find((p) => distance(c, p) <= 6.0);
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
      const rm = world?.regionManager;
      // Dentro de uma região portal montada: interações da região
      if (rm?.activePortal) {
        const rp = rm.prompt(c);
        if (rp) return rp;
        return "";
      }
      // No continente/hub: selo primeiro (se perto e não registrado), depois interação de região
      const p = nav.near(c);
      if (p && !nav.has(p)) return `E · Registrar ${p.name}`;
      const rp = rm?.prompt(c);
      if (rp) return rp;
      const door = world?.entrances?.near(c);
      if (door) return world.entrances.prompt(door);
      return p ? `✓ ${p.short} · selo recolhido` : "";
    },
    interact() {
      const rm = world?.regionManager;
      // Região portal ativa: delega para o manager
      if (rm?.activePortal) {
        const msg = rm.interact(c);
        if (msg) {
          actions.presentInteraction();
          sound("contact");
          report(msg);
        }
        return;
      }
      // Selo de POI (prioridade sobre entrada para não perder o selo)
      const p = nav.near(c);
      if (p && !nav.has(p)) {
        nav.stamp(p);
        actions.presentInteraction();
        sound("pillar");
        report(`SELO ${p.code} · ${p.name} · ${nav.progress.lit}/${nav.progress.total}`);
        return;
      }
      // Interação de região (entrada no portal / evento do hub)
      const rmsg = rm?.interact(c);
      if (rmsg) {
        actions.presentInteraction();
        sound("contact");
        report(rmsg);
        return;
      }
      const door = world?.entrances?.near(c);
      if (!door) return;
      sound("contact");
      report(world.entrances.use(door, c));
    },
    objective(c) {
      const rm = world?.regionManager;
      if (rm?.activePortal) {
        const name = rm.activePortalDef?.name || rm.activePortal;
        return `${name}  /  Explore a região (E para interagir)`;
      }
      const p = nav.objective(c);
      return `${regionAt(c.x, c.y, c.z)}  /  ${nav.progress.complete ? "Atlas percorrido" : p.label + " · " + Math.round(p.distance) + " m"}`;
    },
  };
}
