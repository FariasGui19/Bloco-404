// Projeções puras do estado em uso pelo runtime (inclusive a cópia do Morfador).
// Não inicializar logs de missão, gastar pontos ou simular recompensas ao ler.
import { getItem, listInventory } from "../data/items.js";
import { getQuest } from "../data/quests.js";
import { listTrackedQuests } from "../game/quests.js";
import { getTree } from "../data/archetype-trees.js";
import { getArchetypeLevel, getArchetypeXp, xpToNext } from "../game/rpg.js";
import { getMasteryState } from "../game/mastery.js";
import { listTools } from "../game/tools.js";
import { getUnlockState } from "../game/unlocks.js";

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
  };
}
export function fieldRoutes(progress, wayfinding, c) {
  const goal = wayfinding.objective(c),
    stable = !!progress.flags?.dimensionalAnchorStabilized;
  const routes = [
    {
      id: "limiar",
      title: "Trilha do Limiar",
      source: "BALIZA LOCAL",
      complete: stable,
      description:
        "Acenda os quatro pilares com E e estabilize o núcleo no cume.",
      hint: stable
        ? "Âncora estável · explore o setor"
        : `${goal.label} · ${Math.round(goal.distance)} m`,
      lines: [
        `Pilares acesos · ${wayfinding.progress.lit}/${wayfinding.progress.total}`,
        `Núcleo · ${stable ? "estável" : "aguardando sintonia"}`,
      ],
    },
  ];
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
