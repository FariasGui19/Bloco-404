import { RUPTURE_ID } from "./rupture.js";
// Lista explícita de destinos. O slot só informa elegibilidade, nunca um URL
// para importar. A Baía possui motor de missão próprio, fora desta tabela.
export function createSectorRegistry(definitions, routes) {
  const sectors = new Map(),
    links = new Map();
  for (const d of definitions) {
    if (!d.id || sectors.has(d.id))
      throw Error("ID de setor inválido/duplicado");
    sectors.set(d.id, Object.freeze({ ...d }));
  }
  for (const [reason, link] of Object.entries(routes)) {
    if (!sectors.has(link.sector))
      throw Error("Setor desconhecido: " + link.sector);
    links.set(reason, Object.freeze({ ...link }));
  }
  return Object.freeze({
    describe: (id) => sectors.get(id),
    async enter(reason, state) {
      const link = links.get(reason),
        def = link && sectors.get(link.sector);
      if (!def?.load || (def.eligible && !def.eligible(state.progress)))
        throw Error("Rota dimensional indisponível.");
      const sector = await def.load(),
        spawn = sector?.spawns?.[link.spawn];
      if (
        sector?.id !== def.id ||
        !spawn ||
        ![spawn.x, spawn.z, spawn.y ?? 0, spawn.yaw ?? 0].every(Number.isFinite)
      )
        throw Error("Origem espacial inválida.");
      if (
        !sector.library?.base?.civil ||
        !sector.space ||
        !["createScene", "navigation", "stations"].every(
          (k) => typeof sector[k] === "function",
        ) ||
        !["terrainHeight", "groundAt", "blocked"].every(
          (k) => typeof sector.space[k] === "function",
        ) ||
        ![sector.space.mapHalf, sector.space.extent].every(
          (n) => Number.isFinite(n) && n > 0,
        ) ||
        ![sector.space.minY, sector.space.ceiling].every(Number.isFinite) ||
        sector.space.minY >= sector.space.ceiling ||
        (sector.space.sea != null && !Number.isFinite(sector.space.sea)) ||
        (sector.space.orbit &&
          (typeof sector.space.orbitBlend !== "function" ||
            ![
              sector.space.orbit.exit,
              sector.space.orbit.enter,
              sector.space.orbit.extent,
            ].every(Number.isFinite) ||
            sector.space.orbit.enter <= sector.space.orbit.exit ||
            sector.space.orbit.extent < sector.space.extent))
      )
        throw Error("Contrato espacial incompleto.");
      return { sector, spawn };
    },
  });
}
export const OOO_DESTINATION = Object.freeze({
  id: "terra_de_ooo",
  name: "Terra de Ooo",
  stage: "jogável",
  load: async () => (await import("./sectors/ooo.js")).OOO,
  eligible: (p) =>
    p?.archetype === "lamina_dominio_anciao" &&
    p.mareMission?.completed === true,
});
// Nome histórico mantido para leitores do contrato do Limiar.
export const OOO_BLUEPRINT = OOO_DESTINATION;
export const SPATIAL_SECTORS = createSectorRegistry(
  [
    {
      id: "setor_limiar",
      load: async () => (await import("./sectors/limiar.js")).LIMIAR,
    },
    OOO_DESTINATION,
  ],
  {
    [OOO_DESTINATION.id]: { sector: OOO_DESTINATION.id, spawn: "clareira" },
    sandbox: { sector: "setor_limiar", spawn: "entry" },
    "rupture-event": { sector: "setor_limiar", spawn: "entry" },
    [RUPTURE_ID]: { sector: "setor_limiar", spawn: "rupture" },
  },
);
