import { MORPHER_ARCHETYPES } from "./master-morpher.js";
import { getTools } from "../data/archetype-tools.js";
import { NUCLEO_FORMS } from "../data/nucleo-forms.js";

export function createMasterMorpherPanel(mount, morpher) {
  const panel = document.createElement("details");
  panel.className = "dimension-morpher";
  panel.dataset.dimensionDev = "";
  panel.innerHTML = `<summary>DEV · PAINEL MESTRE (F10) <b>OFF</b></summary><div class="morpher-body"><label><input type="checkbox" data-morph-enable> Ativar modo criativo (temporário)</label><p class="morpher-warning">SEM SAVE · desbloqueios somente nesta sessão 3D.</p><label>Arquétipo<select data-morph-archetype></select></label><label>Corpo / traje<select data-morph-appearance></select></label><label>Ferramenta / forma selecionada<select data-morph-tool></select></label><label><input type="checkbox" data-morph-free> Energia, recarga e duração livres</label><button type="button" data-morph-refill>REABASTECER / ZERAR RECARGAS</button>
  <fieldset data-master-teleport><legend>Teletransporte · Terra de Ooo</legend><div data-tp-buttons></div></fieldset>
  <fieldset data-master-events><legend>Eventos aleatórios</legend><label>Escopo<select data-ev-scope><option value="hub">Casa na Árvore (hub)</option><option value="continente">Continente</option><option value="regiao">Região atual (ex.: Reino de Fogo)</option></select></label><label>Evento<select data-ev-id></select></label><button type="button" data-ev-fire>DISPARAR EVENTO</button></fieldset>
  <fieldset data-master-weather><legend>Clima e hora (região atual / hub)</legend><label>Clima<select data-wx-state></select></label><label>Hora<input type="range" min="0" max="23.9" step="0.1" value="9" data-wx-hour></label><div data-wx-label></div></fieldset>
  <div data-master-status role="status"></div>
  <small>F10 abre/fecha · Esc fecha. Nível 20 e habilidades desbloqueadas no estado de teste. J/K/L/T/R continuam sendo as ações implementadas no 3D. Desativar ou voltar ao 2D descarta o teste.</small></div>`;
  mount.append(panel);
  const el = (s) => panel.querySelector(s),
    events = new AbortController();
  const on = (selector, type, callback) =>
    el(selector).addEventListener(type, callback, { signal: events.signal });
  const options = (select, items, value) => {
    select.replaceChildren(...items.map(([id, name]) => new Option(name, id)));
    select.value = value;
  };
  options(
    el("[data-morph-archetype]"),
    Object.entries(MORPHER_ARCHETYPES),
    morpher.archetype,
  );
  on("[data-morph-enable]", "change", (e) =>
    e.target.checked ? morpher.enable() : morpher.disable(),
  );
  on("[data-morph-archetype]", "change", (e) =>
    morpher.selectArchetype(e.target.value),
  );
  on("[data-morph-appearance]", "change", (e) =>
    morpher.setAppearance(e.target.value),
  );
  on("[data-morph-tool]", "change", (e) => morpher.selectTool(e.target.value));
  on("[data-morph-free]", "change", (e) => morpher.setFree(e.target.checked));
  on("[data-morph-refill]", "click", () => morpher.refill());
  // ---- seções do painel mestre (Terra de Ooo) ----
  const status = (msg) => { el("[data-master-status]").textContent = msg; };
  const rm = () => window.__oooRegionManager;
  function buildMaster() {
    const tpBox = el("[data-tp-buttons]");
    const points = rm()?.teleportPoints?.() || [
      { id: "casa_arvore", label: "Casa na Árvore" }, { id: "reino_doce", label: "Reino Doce" },
      { id: "reino_gelado", label: "Reino Gelado" }, { id: "reino_geleca", label: "Reino Geleca" },
      { id: "marceline", label: "Marceline" }, { id: "reino_fogo", label: "Reino de Fogo" },
      { id: "continente", label: "Continente" },
    ];
    tpBox.replaceChildren(...points.map((pt) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = pt.label; b.dataset.tp = pt.id;
      b.addEventListener("click", async () => {
        status(`Teleportando: ${pt.label}…`);
        try {
          const c = window.__oooController;
          const r = rm()?.teleportPoint ? await rm().teleportPoint(pt.id, c) : await window.tpRegiao(pt.id);
          status(r?.ok === false ? `Falhou: ${pt.label}` : `Você está em: ${pt.label}`);
        } catch (e) { status(`Erro no teleporte: ${e.message}`); }
      }, { signal: events.signal });
      return b;
    }));
    const evs = rm()?.randomEvents?.() || { hub: [], continente: [] };
    const fillEvents = () => {
      const scope = el("[data-ev-scope]").value;
      options(el("[data-ev-id]"), (evs[scope] || []).map((id) => [id, id.replaceAll("_", " ")]), (evs[scope] || [])[0]);
    };
    el("[data-ev-scope]").addEventListener("change", fillEvents, { signal: events.signal });
    fillEvents();
    options(el("[data-wx-state]"), (rm()?.weatherStates?.() || []).map((id) => [id, id]), "ensolarado");
  }
  on("[data-ev-fire]", "click", () => {
    const scope = el("[data-ev-scope]").value, id = el("[data-ev-id]").value;
    const r = rm()?.triggerRandomEvent?.(scope, id);
    status(r ? `Evento disparado (${scope}): ${id.replaceAll("_", " ")}` : "Evento indisponível aqui (entre na Terra de Ooo).");
  });
  on("[data-wx-state]", "change", (e) => status(rm()?.setWeather?.(e.target.value) ? `Clima: ${e.target.value}` : "Clima indisponível aqui."));
  on("[data-wx-hour]", "input", (e) => {
    const h = Number(e.target.value);
    el("[data-wx-label]").textContent = `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`;
    rm()?.setHour?.(h);
  });
  buildMaster();
  let lastState = "";
  function update() {
    const current = [
      morpher.authorized,
      morpher.active,
      morpher.archetype,
      morpher.appearance,
      morpher.tool,
      morpher.free,
    ].join(":");
    if (current === lastState) return;
    lastState = current;
    panel.hidden = !morpher.authorized;
    panel.classList.toggle("creative", morpher.active);
    panel.querySelector("summary b").textContent = morpher.active
      ? "CRIATIVO · SEM SAVE"
      : "OFF";
    el("[data-morph-enable]").checked = morpher.active;
    for (const control of panel.querySelectorAll(
      "select,button,[data-morph-free]",
    ))
      control.disabled = !morpher.active;
    el("[data-morph-archetype]").value = morpher.archetype;
    const forms = morpher.archetype === "nucleo_dez_forma";
    options(
      el("[data-morph-appearance]"),
      forms
        ? [
            ["civilian", "Operador civil"],
            ...Object.values(NUCLEO_FORMS).map((f) => [f.id, f.name]),
          ]
        : [
            ["civilian", "Roupa civil"],
            ["suit", "Traje equipado"],
          ],
      morpher.appearance,
    );
    options(
      el("[data-morph-tool]"),
      [
        ["", "Padrão do arquétipo"],
        ...getTools(morpher.archetype)
          .filter((t) => t.playable !== false)
          .map((t) => [t.id, t.name]),
      ],
      morpher.tool,
    );
    el("[data-morph-free]").checked = morpher.free;
  }
  update();
  return {
    update,
    toggle(force) {
      if (!morpher.authorized) return;
      panel.open = force === undefined ? !panel.open : !!force;
      if (panel.open) buildMaster();
    },
    isOpen() { return panel.open; },
    dispose() {
      events.abort();
      panel.remove();
    },
  };
}
