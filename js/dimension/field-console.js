import { getArchetypeLevel, getArchetypeXp, xpToNext } from "../game/rpg.js";
import { createFieldPages, el, button, icon } from "./field-pages.js";
const PAGES = {
  cargo: {
    key: "I",
    label: "Inventário",
    title: "Maleta de ecos",
    stamp: "inventario",
  },
  tree: {
    key: "P",
    label: "Progressão",
    title: "Trama de sintonia",
    stamp: "progressao",
  },
  routes: {
    key: "M",
    label: "Missões",
    title: "Atlas de campo",
    stamp: "missoes",
  },
};
export const FIELD_KEYS = Object.fromEntries(
  Object.entries(PAGES).map(([id, { key }]) => [`Key${key}`, id]),
);
export function createFieldConsole({
  mount,
  visiting = false,
  state,
  controller,
  wayfinding,
  sector,
  reset,
  canvas,
  onEquip,
  survey,
}) {
  const dialog = el("dialog", "field-console");
  dialog.setAttribute("aria-labelledby", "field-title");
  dialog.innerHTML = `<header class="field-mast"><div class="field-seal" aria-hidden="true"></div><div><small class="field-imprint"></small><h2 id="field-title"></h2></div><button type="button" data-field-close aria-label="Fechar painel">×</button></header><nav aria-label="Estações do visor" class="field-tabs"></nav><div class="field-body"></div><footer><i></i><span class="field-link"></span><span>ESC · recolher</span></footer>`;
  mount.append(dialog);
  const get = (s) => dialog.querySelector(s),
    body = get(".field-body");
  const cartography = mount.querySelector(".dimension-navigation"),
    home = cartography.parentNode;
  let page = null,
    opener = null;
  const pages = createFieldPages({
    body,
    state,
    wayfinding,
    controller,
    sector,
    cartography,
    onEquip,
    survey,
    refresh: render,
  });
  get(".field-imprint").textContent = `CÓDEX DE BORDO / ${sector.code}`;
  const buttons = new Map();
  for (const [id, { key, label, stamp }] of Object.entries(PAGES)) {
    const b = button("", () => open(id));
    b.append(icon(stamp), el("span", "", label), el("kbd", "", key));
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
  function render() {
    const scroll = body.scrollTop;
    home.append(cartography);
    body.replaceChildren();
    const { title, stamp } = PAGES[page];
    dialog.dataset.page = page;
    get(".field-seal").replaceChildren(icon(stamp));
    get("h2").textContent = title;
    const p = state.progress,
      level = getArchetypeLevel(p),
      limit = xpToNext(level);
    get(".field-link").textContent =
      page === "tree"
        ? `NÍVEL ${level} · ${Number.isFinite(limit) ? `${getArchetypeXp(p)} / ${limit} XP` : "MÁXIMO"}`
        : page === "routes"
          ? `${sector.code} · ${Math.round(controller.x)} E / ${Math.round(controller.z)} S`
          : visiting
            ? "ACERVO DA VISITA · SEM GRAVAÇÃO"
            : "ACERVO DO SLOT · LEITURA LOCAL";
    buttons.forEach((b, k) =>
      b.setAttribute("aria-pressed", String(k === page)),
    );
    pages[page]();
    body.scrollTop = scroll;
  }
  function open(id, from) {
    if (!Object.hasOwn(PAGES, id) || mount.dataset.mode !== "3d") return;
    if (!page) {
      opener = from ?? document.activeElement;
      reset();
    }
    page = id;
    body.scrollTop = 0;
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
    objective: pages.objective,
    dispose() {
      close();
      events.abort();
      home.append(cartography);
      dialog.remove();
    },
  };
}
