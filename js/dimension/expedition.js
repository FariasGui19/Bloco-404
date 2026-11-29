import { ARCHETYPE_KITS } from "../data/archetype-kits.js";
import { createSectorRegistry, OOO_DESTINATION } from "./sector-registry.js";

// Este porto não faz parte das rotas da campanha. Não fabrica conclusão da
// Baía nem recebe um slot para clonar: até inventário e relógios nascem aqui.
export const EXPEDITION = "expedicao-livre:ooo";
export const expeditionPort = createSectorRegistry(
  [{ id: OOO_DESTINATION.id, load: OOO_DESTINATION.load }],
  { [EXPEDITION]: { sector: OOO_DESTINATION.id, spawn: "clareira" } },
);
export function newExpedition() {
  const archetype = "lamina_dominio_anciao",
    kit = ARCHETYPE_KITS[archetype];
  return {
    world: {},
    player: { x: 0, y: 0, facing: "down", energy: 100, maxEnergy: 100 },
    progress: {
      archetype,
      archetypeProgress: {},
      abilities: [kit.q, kit.r],
      flags: {},
      inventory: [],
    },
  };
}
