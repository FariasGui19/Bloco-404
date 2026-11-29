import {
  fieldIdentity,
  fieldSeal,
  assetURL,
  FORM_ART,
  syncPortrait,
} from "./field-identity.js";
import {
  NUCLEO_FORMS,
  getFormDuration,
  getFormRecharge,
  getSelectedNucleoForm,
} from "../data/nucleo-forms.js";
import { getDerivedStats } from "../game/rpg.js";

// O relé é permanente. Ler outro arquétipo não o torna um usuário de formas.
export function braceletReading(state, selected) {
  const { progress, player } = state,
    identity = fieldIdentity(state),
    { x10, suited } = identity,
    rt = player.nucleoRuntime ?? {},
    active = identity.form,
    recharge = x10 && !active && rt.recharge > 0;
  const total = Math.max(
    1,
    active
      ? getFormDuration(
          active,
          getDerivedStats(progress, player)?.formDuration ?? 0,
        )
      : recharge
        ? getFormRecharge(NUCLEO_FORMS[rt.form])
        : (player.maxEnergy ?? 100),
  );
  const value = active
    ? (rt.remaining ?? total)
    : recharge
      ? total - rt.recharge
      : (player.energy ?? total);
  const ratio = Math.max(0, Math.min(1, value / total));
  const timer =
    active || recharge
      ? `${Math.ceil(Math.max(0, active ? value : rt.recharge))} s`
      : `${Math.round(ratio * 100)}%`;
  return {
    ...identity,
    selected: x10 ? (selected ?? getSelectedNucleoForm(progress)?.id) : null,
    active: active?.id ?? null,
    ratio,
    timer,
    state: recharge
      ? "RECARREGANDO"
      : active
        ? `${active.short} · ATIVA`
        : x10
          ? "OPERADOR · PRONTO"
          : suited
            ? "TRAJE · CONECTADO"
            : "RELÉ · EM ESCUTA",
    mode: recharge ? "recharge" : active ? "form" : x10 ? "ready" : "relay",
    metric: active ? "Duração" : recharge ? "Recarga" : "Energia",
    assembling: x10
      ? player.ability?.effect?.id === "transformacao_10x"
      : player.ability?.effect?.id === "transformacao_t" &&
        player.ability.effect.archetype === progress.archetype,
    recharge: Boolean(recharge),
  };
}
export function createNucleoHUD(mount, state, actions, traversal) {
  const panel = document.createElement("section");
  panel.className = "dimension-nucleo";
  panel.innerHTML = `<div class="wrist-line"><span class="nucleo-state" role="status"></span><b class="wrist-value"></b></div><progress max="1" value="0"></progress><div class="wrist-controls"><details><summary class="nucleo-selected">Cartucho</summary><div class="nucleo-cards"><div class="socket-wheel" aria-hidden="true"><i></i></div></div></details><footer><button type="button" data-spatial-key="KeyR">R · Selecionar</button><button type="button" data-spatial-key="KeyT">T · Ativar</button></footer></div>`;
  const host = mount.querySelector(".dimension-status"),
    row = host.querySelector(".field-vital-row"),
    q = (s) => panel.querySelector(s);
  host.append(panel);
  const dial = document.createElement("div");
  dial.className = "wrist-dial";
  const portrait = row.querySelector(".dimension-portrait"),
    seal = mount.querySelector(".arrival-seal");
  let owner, trace, insert;
  row.prepend(dial);
  const label = document.createElement("small");
  label.className = "wrist-caption";
  row.querySelector(".dimension-status-text").prepend(label);
  const forms = Object.values(NUCLEO_FORMS).map((form) => {
    const card = document.createElement("button");
    card.type = "button";
    card.onclick = () => {
      if (actions.select(form.id)) {
        update();
        select.open = false;
        select.querySelector("summary").focus();
      }
    };
    card.className = "nucleo-card";
    const img = document.createElement("img");
    img.alt = "";
    // Carregar miniaturas somente no dono dos cartuchos.
    const name = document.createElement("span");
    name.textContent = form.name;
    const badge = document.createElement("small");
    card.append(img, name, badge);
    q(".nucleo-cards").append(card);
    return { form, card, badge, img };
  });
  const bar = q("progress"),
    button = q('[data-spatial-key="KeyT"]'),
    select = q("details"),
    controls = q(".wrist-controls"),
    footer = q("footer"),
    rKey = q('[data-spatial-key="KeyR"]'),
    wheel = q(".socket-wheel");
  const mobileT = mount.querySelector(
      '.dimension-combat-touch [data-spatial-key="KeyT"]',
    ),
    mobileR = mount.querySelector(
      '.dimension-combat-touch [data-spatial-key="KeyR"]',
    );
  function update() {
    const r = braceletReading(state, actions.selected);
    host.dataset.link = r.mode;
    panel.dataset.mode = r.mode;
    panel.dataset.timer = r.timer;
    if (owner !== r.id || !label.textContent) {
      owner = r.id;
      mount.dataset.kit = owner ?? "unknown";
      host.style.setProperty("--module-ink", r.color);
      panel.setAttribute("aria-label", r.caption);
      label.textContent = r.caption;
      if (seal) seal.innerHTML = fieldSeal(owner);
      dial.replaceChildren();
      dial.hidden = !r.x10;
      trace = insert = null;
      if (r.x10) {
        controls.prepend(select);
        footer.prepend(rKey);
        for (const { img, form } of forms)
          if (!img.hasAttribute("src")) img.src = assetURL(FORM_ART[form.id]);
        dial.innerHTML = fieldSeal(owner);
        trace = dial.querySelector(".dial-trace");
        insert = document.createElement("img");
        insert.alt = "";
        insert.className = "dial-insert";
        dial.append(insert);
      } else {
        select.remove();
        rKey.remove();
      }
      select.open = false;
    }
    syncPortrait(portrait, r);
    trace?.setAttribute("stroke-dasharray", `${r.ratio * 100} 100`);
    if (insert) {
      insert.hidden = !r.active;
      const path = FORM_ART[r.active];
      if (path && insert.src !== assetURL(path)) insert.src = assetURL(path);
    }
    const fly = mount.querySelector(
      '.dimension-touch [data-spatial-key="KeyF"]',
    );
    if (fly) {
      fly.disabled = !r.x10 && !traversal?.fly;
      fly.hidden = fly.disabled;
    }
    for (const [key, action] of [
      ["J", r.primary],
      ["K", r.secondary],
      ["L", r.signature],
    ]) {
      const el = mount.querySelector(
        `.dimension-combat-touch [data-spatial-key="Key${key}"]`,
      );
      if (el) el.textContent = `${key} · ${action}`;
    }
    bar.value = r.ratio;
    bar.setAttribute("aria-label", r.metric);
    bar.setAttribute("aria-valuetext", r.timer);
    q(".wrist-value").textContent = `${r.metric} · ${r.timer}`;
    if (q(".nucleo-state").textContent !== r.state)
      q(".nucleo-state").textContent = r.state;
    select.hidden = !r.x10;
    q(".wrist-value").hidden = !(r.active || r.recharge);
    wheel.dataset.socket = r.selected ?? "";
    bar.hidden = !(r.active || r.recharge);
    if (r.x10) {
      const available = actions.available();
      q(".nucleo-selected").textContent =
        NUCLEO_FORMS[r.selected]?.short ?? "Cartucho";
      for (const { form, card, badge } of forms) {
        const unlocked = available.some((f) => (f.id ?? f) === form.id);
        card.disabled = !unlocked;
        card.setAttribute("aria-pressed", String(form.id === r.selected));
        card.classList.toggle("locked", !unlocked);
        card.classList.toggle("selected", form.id === r.selected);
        card.classList.toggle("active", form.id === r.active);
        badge.textContent = !unlocked
          ? "BLOQUEADA"
          : form.id === r.active
            ? "ATIVA"
            : form.id === r.selected
              ? "SELECIONADA"
              : "DISPONÍVEL";
      }
    } else select.open = false;
    button.hidden = !r.x10 && !r.hasSuit;
    button.disabled = r.assembling || r.recharge || button.hidden;
    button.textContent = r.assembling
      ? "T · Sincronizando"
      : r.recharge
        ? "T · Aguarde"
        : r.active || r.suited
          ? "T · Retornar"
          : r.x10
            ? "T · Transformar"
            : "T · Traje";
    if (mobileT) {
      mobileT.disabled = button.disabled;
      mobileT.textContent = r.recharge
        ? "T · CARGA"
        : r.assembling
          ? "T · SINC"
          : r.active || r.suited
            ? "T · VOLTAR"
            : r.x10
              ? "T · FORMA"
              : "T · TRAJE";
    }
    if (mobileT) mobileT.hidden = button.hidden;
    if (mobileR) {
      mobileR.hidden = !r.x10;
      mobileR.disabled = !r.x10;
    }
    rKey.disabled = !r.x10;
  }
  update();
  return {
    update,
    closeSelector() {
      if (!select.open || !select.isConnected) return false;
      select.open = false;
      select.querySelector("summary").focus({ preventScroll: true });
      return true;
    },
    dispose() {
      panel.remove();
      dial.remove();
      label.remove();
      delete host.dataset.link;
    },
  };
}
