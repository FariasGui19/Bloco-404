// Refúgios naturais por espécie, com lotação e vagas separadas (ninguém se amontoa).
export function createShelterSystem({ anchors, config }) {
  const bySpecies = new Map();
  for (const name in anchors) {
    const m = name.match(/^ancora_refugio_([a-z]+)_\d+$/); if (!m) continue;
    const kind = m[1], s = config.fauna.especies[kind]; if (!s) continue;
    const rule = { capacidade: config.refugios.capacidadePadrao, ...config.refugios.especies[kind] };
    const step = Math.max(.75, s.tam * 1.7), perRow = 3;
    const slots = Array.from({ length: rule.capacidade }, (_, i) => ({ x: anchors[name].position.x + ((i % perRow) - 1) * step, z: anchors[name].position.z - 1.4 + Math.floor(i / perRow) * step, owner: null }));
    if (!bySpecies.has(kind)) bySpecies.set(kind, []);
    bySpecies.get(kind).push({ name, slots });
  }
  /** Reserva a vaga livre mais próxima; null se tudo lotado. */
  function claim(agent) {
    if (agent.slot) return agent.slot;
    let best = null, bd = Infinity;
    for (const r of bySpecies.get(agent.kind) ?? []) for (const s of r.slots) { if (s.owner) continue; const d = (s.x - agent.g.position.x) ** 2 + (s.z - agent.g.position.z) ** 2; if (d < bd) { bd = d; best = s; } }
    if (best) { best.owner = agent; agent.slot = best; }
    return best;
  }
  function release(agent) { if (agent.slot) { agent.slot.owner = null; agent.slot = null; } }
  const occupancy = () => [...bySpecies].flatMap(([k, list]) => list.map((r) => ({ especie: k, refugio: r.name, ocupadas: r.slots.filter((s) => s.owner).length, vagas: r.slots.length })));
  return { claim, release, occupancy };
}
