import { fieldCargo, fieldTree, fieldRoutes } from "./field-readout.js";
import { selectTool } from "../game/tools.js";
import { profileFor } from "./sector-data.js";

const PAGES = {
  cargo: ["01", "Inventário", "Porão de ecos"],
  tree: ["02", "Progressão", "Circuito de sintonia"],
  routes: ["03", "Missões", "Mesa de rotas"],
};
export const FIELD_KEYS = { KeyI: "cargo", KeyP: "tree", KeyM: "routes" };
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}
function button(text, run) {
  const b = el("button", "", text);
  b.type = "button";
  b.addEventListener("click", run);
  return b;
}
function meter(label, value, max) {
  const p = el("progress", "field-meter");
  p.max = max;
  p.value = value;
  p.setAttribute("aria-label", label);
  return p;
}

export function createFieldConsole({
  mount,
  state,
  controller,
  wayfinding,
  reset,
  canvas,
  onEquip,
  survey,
}) {
  const dialog = el("dialog", "field-console");
  dialog.setAttribute("aria-labelledby", "field-title");
  dialog.innerHTML = `<header class="field-mast"><span class="field-index"></span><div><small>INSTRUMENTOS DE BORDO / LIMIAR</small><h2 id="field-title"></h2></div><button type="button" data-field-close aria-label="Fechar painel">×</button></header><nav aria-label="Estações do visor" class="field-tabs"></nav><div class="field-body"></div><footer><i></i><span class="field-link"></span><span>ESC · recolher</span></footer>`;
  mount.append(dialog);
  const get = (s) => dialog.querySelector(s),
    body = get(".field-body");
  const cartography = mount.querySelector(".dimension-navigation"),
    home = cartography.parentNode;
  let page = null,
    itemId = null,
    routeId = "limiar",
    pin = "limiar",
    opener = null;
  const buttons = new Map();
  for (const [id, [num, title]] of Object.entries(PAGES)) {
    const b = button(`${num} / ${title}`, () => open(id));
    buttons.set(id, b);
    get(".field-tabs").append(b);
  }
  const events = new AbortController();
  for (const b of mount.querySelectorAll("[data-field]"))
    b.addEventListener("click", () => open(b.dataset.field, b), {
      signal: events.signal,
    });
  get("[data-field-close]").onclick = () => close();
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        close();
    }
  });
  function station(kicker, title, text) {
    const a = el("article", "field-station");
    a.append(el("small", "field-kicker", kicker), el("h3", "", title));
    if (text) a.append(el("p", "", text));
    return a;
  }
  function channel(rail, label, text, selected, run, id) {
    const b = button("", run);
    b.className = "field-channel";
    b.dataset.channel = id;
    b.setAttribute("aria-pressed", String(selected));
    b.append(el("small", "", label), el("strong", "", text));
    rail.append(b);
  }
  function layout() {
    const rail = el("nav", "field-rail"),
      detail = el("div", "field-detail");
    rail.setAttribute("aria-label", "Leituras disponíveis");
    body.append(rail, detail);
    return { rail, detail };
  }
  function focusChannel(id) {
    [...body.querySelectorAll("[data-channel]")]
      .find((b) => b.dataset.channel === id)
      ?.focus();
  }
  function cargo() {
    const items = fieldCargo(state.progress),
      { rail, detail } = layout();
    rail.append(el("small", "field-kicker", `VOLUMES / ${items.length}`));
    if (!items.length) {
      detail.append(
        station(
          "COMPARTIMENTO 00",
          "Porão vazio",
          "Os itens recolhidos nas ilhas aparecem aqui.",
        ),
      );
      return;
    }
    const item = items.find((i) => i.id === itemId) ?? items[0];
    items.forEach((it, i) =>
      channel(
        rail,
        `CARGA ${String(i + 1).padStart(2, "0")}`,
        it.name,
        it === item,
        () => {
          itemId = it.id;
          render();
          focusChannel(itemId);
        },
        it.id,
      ),
    );
    const a = station(`AMOSTRA / ${item.kind}`, item.name, item.description),
      scope = el("div", "field-scope"),
      img = el("img");
    img.alt = "";
    img.src = new URL(
      "../../" +
        (item.spritePath ??
          `assets/sprites/ui/codex/icone-${item.icon ?? "inventario"}.png`),
      import.meta.url,
    ).href;
    scope.append(img);
    a.prepend(scope);
    detail.append(a);
  }
  function progression() {
    const { level, xp, limit, tree, tools, mastery, unlock } = fieldTree(
      state.progress,
    );
    const a = station(
      `ARQUÉTIPO / NV ${level}`,
      tree?.title ?? profileFor(state.progress).name,
      Number.isFinite(limit)
        ? `${xp} / ${limit} XP${unlock.next ? ` · próximo: ${unlock.next.label.toLowerCase()} (Nv ${unlock.next.level})` : ""}`
        : "Nível máximo",
    );
    a.append(
      meter(
        "Experiência do arquétipo",
        Number.isFinite(limit) ? xp : 1,
        Number.isFinite(limit) ? limit : 1,
      ),
    );
    body.append(a);
    if (!tree) {
      a.append(
        el(
          "p",
          "",
          "Escolha um arquétipo no saguão para sincronizar o circuito.",
        ),
      );
      return;
    }
    const circuit = el("div", "field-circuit");
    body.append(circuit);
    for (const branch of tree.branches) {
      const d = el("details", "field-branch");
      d.open = branch === tree.branches[0];
      d.append(el("summary", "", branch.name));
      const list = el("ul");
      for (const node of branch.nodes) {
        const li = el("li");
        li.append(
          el("strong", "", node.name),
          el(
            "small",
            "",
            node.state === "projeto"
              ? "EM PROJETO"
              : (node.note ?? "Nó do arquétipo")
                  .replace(/^Q ·/, "J ·")
                  .replace(/^R ·/, "K ·")
                  .replace(/^Ultimate\b/, "Ultimate do 2D"),
          ),
        );
        list.append(li);
      }
      d.append(list);
      circuit.append(d);
    }
    const rack = station("CONEXÃO / FERRAMENTA", "Instalação", null);
    rack.classList.add("field-rack");
    for (const t of tools) {
      const b = button(
        `${t.name} · ${!t.playable ? "projeto" : t.locked ? `Nv ${t.requiredLevel}` : t.selected ? "instalada" : "instalar"}`,
        () => {
          if (!t.selected && selectTool(state.progress, t.id)) {
            onEquip();
            render();
            body.querySelector("[data-equipped]")?.focus();
          }
        },
      );
      b.disabled = t.locked || !t.playable;
      b.setAttribute("aria-pressed", String(t.selected));
      if (t.selected) b.dataset.equipped = "";
      rack.append(b);
    }
    body.append(rack);
    const d = el("details", "field-branch");
    d.append(el("summary", "", "Trilhas de maestria"));
    for (const m of mastery) {
      const row = el(
        "p",
        "",
        `${m.name} · ${m.rankLabel} · ${m.counter}${m.nextAt ? `/${m.nextAt}` : ""}`,
      );
      row.append(meter(m.name, m.progress, 1), el("small", "", m.hint));
      d.append(row);
    }
    body.append(d);
  }
  function routes() {
    survey();
    const all = fieldRoutes(state.progress, wayfinding, controller),
      route = all.find((q) => q.id === routeId) ?? all[0],
      { rail, detail } = layout();
    rail.append(el("small", "field-kicker", "FREQUÊNCIAS RECEBIDAS"));
    for (const q of all)
      channel(
        rail,
        q.complete ? "ARQUIVADA" : q.id === pin ? "NO VISOR" : q.source,
        q.title,
        q === route,
        () => {
          routeId = q.id;
          render();
          focusChannel(routeId);
        },
        q.id,
      );
    const a = station(route.source, route.title, route.description);
    for (const line of route.lines) a.append(el("p", "field-objective", line));
    detail.append(a);
    if (!route.complete) {
      const b = button(
        route.id === pin ? "◆ No visor" : "◇ Fixar no visor",
        () => {
          pin = route.id;
          render();
          focusChannel(pin);
        },
      );
      b.disabled = route.id === pin;
      a.append(b);
    }
    if (route.id === "limiar") detail.append(cartography);
  }
  function render() {
    home.append(cartography);
    body.replaceChildren();
    const [num, , title] = PAGES[page];
    dialog.dataset.page = page;
    get(".field-index").textContent = num;
    get("h2").textContent = title;
    get(".field-link").textContent =
      `SINAL LOCAL · ${Math.round(controller.x)} E / ${Math.round(controller.z)} S`;
    buttons.forEach((b, k) =>
      b.setAttribute("aria-pressed", String(k === page)),
    );
    ({ cargo, tree: progression, routes })[page]();
    body.scrollTop = 0;
  }
  function open(id, from) {
    if (!Object.hasOwn(PAGES, id) || mount.dataset.mode !== "3d") return;
    if (!page) {
      opener = from ?? document.activeElement;
      reset();
    }
    page = id;
    render();
    if (!dialog.open) dialog.showModal();
    buttons.get(id).focus({ preventScroll: true });
  }
  function close() {
    if (!page) return false;
    page = null;
    home.append(cartography);
    dialog.close();
    reset();
    (opener?.isConnected ? opener : canvas).focus({ preventScroll: true });
    return true;
  }
  return {
    open,
    close,
    get page() {
      return page;
    },
    objective() {
      if (pin === "limiar") return null;
      const q = fieldRoutes(state.progress, wayfinding, controller).find(
        (q) => q.id === pin && !q.complete,
      );
      if (!q) pin = "limiar";
      return q?.hint ?? null;
    },
    dispose() {
      close();
      events.abort();
      home.append(cartography);
      dialog.remove();
    },
  };
}
