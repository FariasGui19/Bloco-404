// Projeções puras do estado em uso pelo runtime (inclusive a cópia do Morfador).
// Não inicializar logs de missão, gastar pontos ou simular recompensas ao ler.
import { getItem, listInventory } from "../data/items.js";
import { getQuest } from "../data/quests.js";
import { listTrackedQuests } from "../game/quests.js";
import { getTree } from "../data/archetype-trees.js";
import { getArchetypeLevel, getArchetypeXp, xpToNext } from "../game/rpg.js";
import { getMasteryState } from "../game/mastery.js";
import { listTools } from "../game/tools.js";
import { getUnlockState, describeNextUnlock } from "../game/unlocks.js";

import { systems, anchor } from "./mare-mission-circuit.js";

export const fieldCargo = (p) =>
  listInventory(p).map((id) => ({ id, ...getItem(id) }));
export function fieldTree(p) {
  const level = getArchetypeLevel(p);
  return {
    level,
    xp: getArchetypeXp(p),
    limit: xpToNext(level),
    tree: getTree(p?.archetype),
    mastery: getMasteryState(p),
    tools: listTools(p),
    unlock: getUnlockState(p),
    nextUnlock: describeNextUnlock(p),
  };
}
export function fieldRoutes(progress, wayfinding, c) {
  const routes = [wayfinding.record(progress, c)];
  const main = progress.activeQuest;
  if (main)
    routes.push({
      id: "principal",
      title: main.title ?? "Missão principal",
      source: "PRINCIPAL",
      complete: main.status === "completed",
      description: main.description ?? "",
      hint: main.title ?? "Missão principal",
      lines: [],
    });
  const bay = progress.mareMission;
  if (bay && typeof bay === "object") {
    const data = new Set(Array.isArray(bay.data) ? bay.data : []),
      count = systems.filter((s) => data.has(s.id)).length,
      next = systems.find((s) => !data.has(s.id)) ?? anchor;
    routes.push({
      id: "baia:h03",
      source: "BAÍA / H-03",
      title: "Linha de retorno",
      description: "Circuito de quarentena da Maré Cromática.",
      complete: bay.completed === true,
      hint: next.action,
      lines: [
        `Estações sincronizadas · ${count}/${systems.length}`,
        `Âncora · ${bay.completed ? "estável" : "em contenção"}`,
      ],
    });
  }
  for (const entry of listTrackedQuests(progress)) {
    const q = getQuest(entry.id),
      next = entry.objectives.find((o) => !o.done);
    routes.push({
      id: `quest:${entry.id}`,
      title: q.title,
      source: q.giver ?? "REGISTRO",
      complete: entry.status === "completed",
      description: q.description,
      hint: next ? `${next.label} · ${next.current}/${next.count}` : q.title,
      lines: entry.objectives.map(
        (o) => `${o.done ? "✓" : "◇"} ${o.label} · ${o.current}/${o.count}`,
      ),
    });
  }
  // Saves antigos podem arquivar a missão principal só pelo ID.
  const known = new Set([
    main?.id,
    ...routes
      .filter((q) => q.id.startsWith("quest:"))
      .map((q) => q.id.slice(6)),
  ]);
  for (const id of Array.isArray(progress.completedQuests)
    ? progress.completedQuests
    : []) {
    if (typeof id !== "string" || !id || known.has(id)) continue;
    known.add(id);
    const q = getQuest(id);
    routes.push({
      id: `quest:${id}`,
      title: q?.title ?? id.replaceAll("_", " "),
      source: "HISTÓRICO",
      complete: true,
      description: q?.description ?? "Registro de missão concluída.",
      lines: [],
    });
  }
  return routes;
}
