import { BRACELET_DIAL } from "./bracelet-dial.js";
import {
  NUCLEO_FORMS,
  getFormDuration,
  getFormRecharge,
  getSelectedNucleoForm,
} from "../data/nucleo-forms.js";
import { getDerivedStats } from "../game/rpg.js";

// O relé é permanente. Ler outro arquétipo não o torna um usuário de formas.
export function braceletReading({ progress, player }, selected) {
  const x10 = progress.archetype === "nucleo_dez_forma",
    rt = player.nucleoRuntime ?? {},
    active = x10 && NUCLEO_FORMS[player.nucleoForm],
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
    x10,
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
          : player.equippedSuit
            ? "TRAJE · CONECTADO"
            : "RELÉ · EM ESCUTA",
    mode: recharge ? "recharge" : active ? "form" : x10 ? "ready" : "relay",
    metric: active ? "Duração" : recharge ? "Recarga" : "Energia",
    assembling: player.ability?.effect?.id === "transformacao_10x",
    recharge: Boolean(recharge),
    suited: !!player.equippedSuit,
  };
}
export function createNucleoHUD(mount, state, actions) {
  const panel = document.createElement("section");
  panel.className = "dimension-nucleo";
  panel.setAttribute("aria-label", "Bracelete do Núcleo X10");
  panel.innerHTML = `<div class="wrist-line"><span class="nucleo-state" role="status"></span><b class="wrist-value"></b></div><progress max="1" value="0"></progress><div class="wrist-controls"><details><summary class="nucleo-selected">Cartucho</summary><div class="nucleo-cards"></div></details><footer><button type="button" data-spatial-key="KeyR">R · Selecionar</button><button type="button" data-spatial-key="KeyT">T · Ativar</button></footer></div>`;
  const host = mount.querySelector(".dimension-status"),
    row = host.querySelector(".field-vital-row"),
    q = (s) => panel.querySelector(s);
  host.append(panel);
  const dial = document.createElement("div");
  dial.className = "wrist-dial";
  dial.innerHTML = BRACELET_DIAL;
  row.prepend(dial);
  const label = document.createElement("small");
  label.className = "wrist-caption";
  label.textContent = "BRACELETE / NÚCLEO X10";
  row.querySelector(".dimension-status-text").prepend(label);
  const forms = Object.values(NUCLEO_FORMS).map((form) => {
    const card = document.createElement("div");
    card.className = "nucleo-card";
    const img = document.createElement("img");
    img.alt = "";
    img.src = new URL(
      `../../assets/sprites/ui/${form.id === "forma_bruta" ? "nucleo-quebra-sistemas" : "nucleo-forma-veloz"}.png`,
      import.meta.url,
    );
    const name = document.createElement("span");
    name.textContent = form.name;
    const badge = document.createElement("small");
    card.append(img, name, badge);
    q(".nucleo-cards").append(card);
    return { form, card, badge };
  });
  const bar = q("progress"),
    button = q('[data-spatial-key="KeyT"]'),
    select = q("details");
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
    dial
      .querySelector(".dial-trace")
      .setAttribute("stroke-dasharray", `${r.ratio * 100} 100`);
    bar.value = r.ratio;
    bar.setAttribute("aria-label", r.metric);
    bar.setAttribute("aria-valuetext", r.timer);
    q(".wrist-value").textContent = `${r.metric} · ${r.timer}`;
    if (q(".nucleo-state").textContent !== r.state)
      q(".nucleo-state").textContent = r.state;
    select.hidden = !r.x10;
    q('[data-spatial-key="KeyR"]').hidden = !r.x10;
    bar.hidden = !(r.active || r.recharge);
    if (r.x10) {
      const available = actions.available();
      q(".nucleo-selected").textContent =
        NUCLEO_FORMS[r.selected]?.short ?? "Cartucho";
      for (const { form, card, badge } of forms) {
        const unlocked = available.some((f) => (f.id ?? f) === form.id);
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
    button.disabled = r.assembling || r.recharge;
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
    if (mobileR) mobileR.textContent = r.x10 ? "R · SELETOR" : "R · SINTONIA";
  }
  update();
  return {
    update,
    dispose() {
      panel.remove();
      dial.remove();
      label.remove();
      delete host.dataset.link;
    },
  };
}
