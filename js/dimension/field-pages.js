// As três superfícies do Códex usam a mesma iconografia do 2D. Tudo vindo do
// slot entra via textContent (inclusive nomes antigos, não catalogados).
import { fieldCargo, fieldTree, fieldRoutes } from "./field-readout.js";
import { selectTool, getSelectedTool } from "../game/tools.js";
import { profileFor } from "./operator-profiles.js";
import { UNLOCK_STEPS } from "../data/archetype-unlocks.js";
import { NUCLEO_FORMS } from "../data/nucleo-forms.js";
const ROOT = new URL("../../assets/sprites/", import.meta.url);
const MODULE_ART = {
  nucleo_dez_forma: "nucleo-10x",
  motor_bio_forja: "motor-bio-forja",
  mare_astral: "mare-astral",
  lamina_dominio_anciao: "dominio-anciao",
};
export function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
export function button(text, run, cls) {
  const b = el("button", cls, text);
  b.type = "button";
  b.onclick = run;
  return b;
}
function image(path, cls) {
  const img = el("img", cls);
  img.alt = "";
  img.draggable = false;
  img.src = new URL(path, ROOT);
  return img;
}
export const icon = (name, cls) => image(`ui/codex/icone-${name}.png`, cls);
function meter(name, value, max) {
  const m = el("progress", "field-meter");
  m.max = Math.max(1, max);
  m.value = value;
  m.setAttribute("aria-label", name);
  return m;
}
function card(className, kicker, title, note) {
  const a = el("article", "field-station " + className);
  a.append(el("small", "field-kicker", kicker), el("h3", "", title));
  if (note) a.append(el("p", "", note));
  return a;
}
const idx = (i) => String(i + 1).padStart(2, "0");
function itemArt(item) {
  return item?.spritePath
    ? image(item.spritePath.replace("assets/sprites/", ""))
    : icon(item?.icon ?? "inventario");
}
function outfit(state) {
  const { progress: p, player } = state;
  const form = NUCLEO_FORMS[player.nucleoForm];
  const art = form
    ? `ui/${form.id === "forma_veloz" ? "nucleo-forma-veloz" : "nucleo-quebra-sistemas"}.png`
    : player.equippedSuit && MODULE_ART[p.archetype]
      ? `ui/archetypes/${MODULE_ART[p.archetype]}.png`
      : "operador/operador-dossie.png";
  return {
    art,
    name:
      form?.name ??
      (player.equippedSuit ? profileFor(p).name : "Operador civil"),
  };
}
export function createFieldPages({
  body,
  state,
  wayfinding,
  controller,
  sector,
  cartography,
  survey,
  onEquip,
  refresh,
}) {
  let itemId = null,
    branchId = null,
    routeId = wayfinding.record(state.progress, controller).id,
    pin = routeId;
  const localId = routeId;
  function focus(id) {
    [...body.querySelectorAll("[data-channel]")]
      .find((b) => b.dataset.channel === id)
      ?.focus({ preventScroll: true });
  }
  function choice(id, selected, run, cls) {
    const b = button(
      "",
      () => {
        run();
        refresh();
        focus(id);
      },
      cls,
    );
    b.dataset.channel = id;
    b.setAttribute("aria-pressed", String(selected));
    return b;
  }
  function cargo() {
    const p = state.progress,
      items = fieldCargo(p),
      item = items.find((i) => i.id === itemId) ?? items[0],
      gear = outfit(state),
      tool = getSelectedTool(p);
    const shelf = el("section", "cargo-hold"),
      head = el("header", "folio-heading");
    head.append(
      icon("inventario"),
      el("div", "", "Maleta de campo"),
      el("small", "", `${items.length} registros`),
    );
    shelf.append(head);
    const slots = el("div", "cargo-slots");
    slots.setAttribute("aria-label", "Itens recolhidos");
    items.forEach((v, i) => {
      const b = choice(v.id, v === item, () => (itemId = v.id), "cargo-slot");
      b.append(el("small", "", idx(i)), itemArt(v), el("span", "", v.name));
      slots.append(b);
    });
    for (let i = 0; i < Math.max(0, 6 - items.length); i++) {
      const e = el("div", "cargo-empty", "·");
      e.setAttribute("aria-hidden", "true");
      slots.append(e);
    }
    shelf.append(slots);
    const loadout = el("aside", "cargo-loadout");
    loadout.append(image(gear.art), el("div", ""));
    loadout.lastChild.append(
      el("small", "field-kicker", "EM CAMPO"),
      el("b", "", gear.name),
      el("span", "", tool?.name ?? profileFor(p).name),
    );
    shelf.append(loadout);
    const detail = el("section", "field-detail");
    const a = card(
      "specimen",
      item
        ? `FICHA ${idx(items.indexOf(item))} / ${item.kind}`
        : "FICHA / SEM CARGA",
      item?.name ?? "Porão vazio",
      item?.description ??
        "Explore as ilhas. Os objetos recolhidos ganham aqui uma ficha de identificação.",
    );
    const stand = el("div", "specimen-scope");
    stand.append(itemArt(item), el("small", "", "B404 / ACERVO"));
    a.prepend(stand);
    detail.append(a);
    body.append(shelf, detail);
  }
  function tree() {
    const p = state.progress,
      { level, xp, limit, tree, tools, mastery, unlock, nextUnlock } =
        fieldTree(p);
    const head = card(
      "skill-hero",
      `DOSSIÊ DO MÓDULO · NV ${level}`,
      tree?.title ?? profileFor(p).name,
      Number.isFinite(limit) ? `${xp} / ${limit} XP` : "Nível máximo",
    );
    head.prepend(
      MODULE_ART[p.archetype]
        ? image(
            `ui/archetypes/${MODULE_ART[p.archetype]}.png`,
            "skill-portrait",
          )
        : icon("emblema", "skill-portrait"),
    );
    head.append(
      meter(
        "Experiência",
        Number.isFinite(limit) ? xp : 1,
        Number.isFinite(limit) ? limit : 1,
      ),
    );
    const ladder = el("div", "skill-ladder");
    for (const step of UNLOCK_STEPS) {
      const node = el("span", "", `Nv ${step.level}`);
      node.dataset.rank = step.planned
        ? "plan"
        : step.level <= level
          ? "on"
          : "off";
      node.title = step.label;
      ladder.append(node);
    }
    head.append(ladder, el("small", "skill-horizon", nextUnlock));
    body.append(head);
    if (!tree) {
      head.append(
        el("p", "", "Escolha um módulo no saguão para ler seus circuitos."),
      );
      return;
    }
    const branch =
      tree.branches.find((b) => b.id === branchId) ?? tree.branches[0];
    const graph = el("section", "skill-graph");
    const rail = el("nav", "skill-rail");
    rail.setAttribute("aria-label", "Ramos do arquétipo");
    rail.append(el("small", "field-kicker", "RAMIFICAÇÕES"));
    tree.branches.forEach((s, i) => {
      const b = choice(
        s.id,
        s === branch,
        () => (branchId = s.id),
        "skill-node",
      );
      b.append(el("i", "", idx(i)), el("b", "", s.name));
      if (s.state === "projeto") b.dataset.plan = "true";
      rail.append(b);
    });
    const nodes = el("section", "skill-leaves");
    nodes.append(
      el(
        "small",
        "field-kicker",
        branch.state === "projeto"
          ? "PESQUISA / SEM PODER ATIVO"
          : "TÉCNICAS DO RAMO",
      ),
    );
    for (const n of branch.nodes) {
      const leaf = el("article", "skill-leaf");
      leaf.append(el("i", "", n.state === "projeto" ? "◇" : "◆"), el("div"));
      leaf.lastChild.append(
        el("b", "", n.name),
        el(
          "small",
          "",
          n.state === "projeto"
            ? "Em projeto"
            : (n.note ?? "Técnica do módulo")
                .replace(/^Q ·/, "J ·")
                .replace(/^R ·/, "K ·")
                .replace(/^Ultimate\b/, "Ultimate do 2D"),
        ),
      );
      nodes.append(leaf);
    }
    graph.append(rail, nodes);
    body.append(graph);
    const rack = card(
      "field-rack",
      "CARTUCHOS",
      tools.find((t) => t.selected)?.name ?? "Instalação",
      unlock.features.tool ? null : "Encaixe disponível no nível 2.",
    );
    for (const t of tools) {
      const b = button("", () => {
        if (!t.selected && selectTool(p, t.id)) {
          onEquip();
          refresh();
          body.querySelector("[data-equipped]")?.focus();
        }
      });
      b.append(
        el("b", "", t.name),
        el(
          "small",
          "",
          !t.playable
            ? "Projeto"
            : t.locked
              ? `Nv ${t.requiredLevel}`
              : t.selected
                ? "Instalada"
                : "Instalar",
        ),
      );
      b.disabled = t.locked || !t.playable;
      b.setAttribute("aria-pressed", String(t.selected));
      if (t.selected) b.dataset.equipped = "";
      rack.append(b);
    }
    body.append(rack);
    const d = el("details", "skill-mastery");
    d.append(el("summary", "", "Trilhas de maestria"));
    const tracks = el("div");
    for (const m of mastery) {
      const a = card(
        "",
        `RANK ${m.rankLabel}`,
        m.name,
        `${m.counter}${m.nextAt ? ` / ${m.nextAt}` : ""} · ${m.hint}`,
      );
      a.append(meter(m.name, m.progress, 1));
      tracks.append(a);
    }
    d.append(tracks);
    body.append(d);
  }
  function routes() {
    const all = fieldRoutes(state.progress, wayfinding, controller),
      route = all.find((q) => q.id === routeId) ?? all[0];
    const rail = el("nav", "journal-rail"),
      detail = el("div", "field-detail");
    rail.setAttribute("aria-label", "Diário de missões");
    const folio = el("header", "folio-heading");
    folio.append(
      icon("missoes"),
      el("div", "", "Diário"),
      el("small", "", `${all.length} sinais`),
    );
    rail.append(folio);
    const archived = el("details", "journal-archive");
    archived.open = route.complete;
    archived.append(
      el("summary", "", `Arquivo · ${all.filter((q) => q.complete).length}`),
    );
    for (const q of all) {
      const b = choice(
        q.id,
        route === q,
        () => (routeId = q.id),
        "field-channel",
      );
      b.append(
        el(
          "small",
          "",
          q.complete ? "CONCLUÍDA" : q.id === pin ? "◆ NO VISOR" : q.source,
        ),
        el("strong", "", q.title),
      );
      (q.complete ? archived : rail).append(b);
    }
    if (all.some((q) => q.complete)) rail.append(archived);
    const a = card(
      "journal-entry",
      route.source,
      route.title,
      route.description,
    );
    for (const text of route.lines) a.append(el("p", "field-objective", text));
    if (!route.complete) {
      const b = button(
        route.id === pin ? "◆ No visor" : "◇ Fixar no visor",
        () => {
          pin = route.id;
          refresh();
          focus(pin);
        },
      );
      b.disabled = route.id === pin;
      a.append(b);
    }
    detail.append(a);
    const map = el("article", "field-survey");
    const cap = el("header", "folio-heading");
    cap.append(
      icon("emblema"),
      el("div", "", sector.name),
      el("small", "", "N ↑"),
    );
    map.append(cap, cartography);
    if (route.id === localId) detail.prepend(map);
    else detail.append(map);
    if (route.id !== localId)
      a.prepend(
        el("small", "remote-signal", "TRANSMISSÃO EXTERNA · SEM MARCA LOCAL"),
      );
    body.append(rail, detail);
    survey();
  }
  return {
    cargo,
    tree,
    routes,
    objective() {
      if (pin === localId) return null;
      const q = fieldRoutes(state.progress, wayfinding, controller).find(
        (q) => q.id === pin && !q.complete,
      );
      if (!q) pin = localId;
      return q?.hint ?? null;
    },
  };
}
