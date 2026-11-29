// Adapter to existing archetype IDs and form rules. No map gates, damage to 2D
// enemies or new progression: Limiar remains an exploration sandbox.
import {
  TRANSFORM_DURATION,
  TRANSFORM_SHEETS,
} from "../data/transform-animation.js";
import { wornSuit } from "../data/operator-context.js";
import { ARCHETYPE_KITS } from "../data/archetype-kits.js";
import { NUCLEO_FORMS, getSelectedNucleoForm } from "../data/nucleo-forms.js";
import {
  toggleNucleoForm,
  updateNucleoForm,
  chargeFormHit,
} from "../game/nucleo-form.js";
import { isToolAvailable } from "../game/tools.js";
import { getTool } from "../data/archetype-tools.js";
import {
  getBioDashProfile,
  toggleArchetypeSuit,
} from "../game/ability-context.js";
import { getDerivedStats } from "../game/rpg.js";
const PROFILES = {
  bio_dash: {
    name: "PROPULSOR DE IMPULSO",
    cost: 28,
    cooldown: 1.25,
    duration: 0.55,
    boost: true,
  },
  bio_diagnostic: {
    name: "LINK DE DIAGNÓSTICO",
    cost: 8,
    cooldown: 2,
    duration: 0.8,
  },
  forma_veloz: {
    name: "PULSO VELOZ",
    cost: 26,
    cooldown: 1.4,
    duration: 0.5,
    boost: true,
  },
  pancada_quebra: {
    name: "PANCADA DE PESO",
    cost: 24,
    cooldown: 1.4,
    duration: 0.7,
  },
  eco_scan: { name: "LEITURA DE ECO", cost: 8, cooldown: 2, duration: 0.8 },
  golpe_ruptura: {
    name: "GOLPE DE RUPTURA",
    cost: 24,
    cooldown: 1.4,
    duration: 0.55,
  },
  postura_dominio: {
    name: "LEITURA DE FREQUÊNCIA",
    cost: 8,
    cooldown: 2,
    duration: 0.8,
  },
  passo_corrente: {
    name: "PASSO DE CORRENTE",
    cost: 24,
    cooldown: 1.3,
    duration: 0.55,
    boost: true,
  },
  senso_corrente: {
    name: "SENSO DE CORRENTE",
    cost: 8,
    cooldown: 2,
    duration: 0.8,
  },
};
export function createOperatorActions(
  state,
  notify = () => {},
  contact = () => {},
) {
  let selected = null,
    cooldown = 0,
    chain = 0,
    chainWindow = 0,
    sequence = 0,
    serial = 0;
  const action = { remaining: 0, duration: 1, id: null };
  function begin(values) {
    Object.assign(
      action,
      { variant: 0, serial: ++serial, archetype: state.progress.archetype },
      values,
    );
  }
  const available = () =>
    state.progress.archetype !== "nucleo_dez_forma"
      ? []
      : Object.values(NUCLEO_FORMS).filter((f) =>
          isToolAvailable(
            state.progress,
            getTool("nucleo_dez_forma", f.toolId),
            "nucleo_dez_forma",
          ),
        );
  function select(id) {
    if (state.progress.archetype !== "nucleo_dez_forma") return false;
    const forms = available();
    const chosen =
      id == null
        ? forms[(forms.findIndex((f) => f.id === selected) + 1) % forms.length]
        : forms.find((f) => f.id === id);
    if (!chosen) return false;
    selected = chosen.id;
    if (action.remaining <= 0 || action.id === "select")
      begin({
        id: "select",
        duration: 0.55,
        remaining: 0.55,
        selected,
      });
    return true; // O próprio visor confirma o cartucho; sem segundo prompt central.
  }
  function transform() {
    const { progress, player } = state;
    if (
      action.archetype === progress.archetype &&
      action.id === "transform" &&
      action.remaining > 0
    )
      return false;
    const x10 = progress.archetype === "nucleo_dez_forma";
    const suit = TRANSFORM_SHEETS[progress.archetype]?.suit;
    const previous = x10
      ? (player.nucleoForm ?? null)
      : suit && player.equippedSuit === suit
        ? suit
        : null;
    const returning = !!previous;
    const ok = x10
      ? toggleNucleoForm(progress, player, returning ? previous : selected)
      : toggleArchetypeSuit(progress, player);
    if (ok)
      begin({
        id: "transform",
        returning,
        from: previous,
        to: (x10 ? player.nucleoForm : player.equippedSuit) ?? null,
        duration: TRANSFORM_DURATION,
        remaining: TRANSFORM_DURATION,
      });
    if (!ok)
      notify(
        "TRANSFORMAÇÃO INDISPONÍVEL · confira a Trama de sintonia ou a recarga",
      );
    return ok;
  }
  function basic(c) {
    const { progress, player } = state;
    if (
      cooldown > 0 ||
      (action.remaining > 0 && action.id !== "select") ||
      c.boating ||
      player.health === 0
    )
      return false;
    const x10 = progress.archetype === "nucleo_dez_forma";
    const stats =
      getDerivedStats(progress, player) ??
      getDerivedStats(progress, null, "nucleo_dez_forma");
    const duration = 0.32 + stats.windup * 0.6;
    const heavy = x10 && player.nucleoForm === "forma_bruta";
    const style = heavy
      ? "hammer"
      : x10 && player.nucleoForm === "forma_veloz"
        ? "claw"
        : ({ dominio: "edge", bio_forja: "drive", mare: "double" }[
            wornSuit(progress.archetype, player)
          ] ?? "palm");
    const strained = ++chain >= stats.strain.hits;
    cooldown = stats.cooldown + (strained ? stats.strain.extra : 0);
    chainWindow = strained ? 0 : 1.3;
    begin({
      id: "basic",
      stats,
      style,
      yaw: c.yaw,
      duration,
      remaining: duration,
      contactAt: heavy ? 0.54 : 0.36,
      contacted: false,
    });
    if (x10) chargeFormHit(player); // mesma economia de pistão que no 2D; zero energia/habilidade
    return true;
  }
  function trigger(slot, c) {
    const { progress, player } = state,
      kit = ARCHETYPE_KITS[progress.archetype];
    if (!kit) return false;
    const id =
      slot !== "secondary"
        ? progress.archetype === "nucleo_dez_forma" &&
          player.nucleoForm === "forma_bruta"
          ? "pancada_quebra"
          : kit.q
        : kit.r;
    if (
      !progress.abilities?.includes(id) &&
      !(id === "pancada_quebra" && progress.abilities?.includes("forma_veloz"))
    ) {
      notify("HABILIDADE AINDA NÃO DISPONÍVEL NO SEU KIT");
      return false;
    }
    player.ability ??= { cooldowns: {} };
    player.ability.cooldowns ??= {};
    const p =
      id === "bio_dash"
        ? {
            ...PROFILES[id],
            cost: getBioDashProfile(progress, player).energyCost,
          }
        : PROFILES[id];
    if (action.remaining > 0 && action.id !== "select") return false;
    if ((player.ability.cooldowns[id] ?? 0) > 0) {
      notify("HABILIDADE RECARREGANDO");
      return false;
    }
    if ((player.energy ?? 0) < p.cost) {
      notify("ENERGIA INSUFICIENTE");
      return false;
    }
    player.energy -= p.cost;
    player.ability.cooldowns[id] = p.cooldown;
    const variant =
      slot === "signature" ? 2 : slot === "primary" ? sequence++ % 2 : 0;
    begin({
      id,
      variant,
      duration: p.duration,
      remaining: p.duration,
    });
    if (p.boost && !c.boating) c.actionBoost = 0.22;
    if (id === "pancada_quebra") chargeFormHit(player);
    notify(`${p.name} · ${p.boost ? "IMPULSO" : "RESPOSTA VISUAL"} 3D`);
    return true;
  }
  return {
    action,
    reset() {
      selected = null;
      cooldown = chainWindow = chain = sequence = 0;
      for (const key of Object.keys(action)) delete action[key];
      Object.assign(action, { remaining: 0, duration: 1, id: null });
    },
    syncSelection() {
      selected = null;
    },
    available,
    basic,
    presentInteraction() {
      if (action.remaining > 0) return false;
      begin({ id: "interact", duration: 0.7, remaining: 0.7 });
      return true;
    },
    select,
    transform,
    trigger,
    get selected() {
      return selected;
    },
    update(dt) {
      const p = state.player;
      cooldown = Math.max(0, cooldown - dt);
      chainWindow = Math.max(0, chainWindow - dt);
      if (!chainWindow) chain = 0;
      const playing = action.remaining > 0;
      action.remaining = Math.max(0, action.remaining - dt);
      if (
        playing &&
        action.id === "basic" &&
        !action.contacted &&
        action.archetype === state.progress.archetype &&
        1 - action.remaining / action.duration >= action.contactAt
      ) {
        action.contacted = true;
        contact(action);
      }
      if (p.ability?.cooldowns)
        for (const id of Object.keys(p.ability.cooldowns))
          p.ability.cooldowns[id] = Math.max(0, p.ability.cooldowns[id] - dt);
      // The normal 2D ability updater is paused by DimensionManager. Advance its
      // existing transform effect here so the shared native form timer can run.
      if (p.ability?.effect) {
        p.ability.effect.timeLeft = Math.max(0, p.ability.effect.timeLeft - dt);
        if (p.ability.effect.timeLeft <= 0) p.ability.effect = null;
      }
      const before = p.nucleoForm;
      // Se o custo esvaziou o pistão, entregar o último contato antes da volta nativa.
      updateNucleoForm(
        state.progress,
        p,
        dt,
        action.id !== "basic" || action.remaining === 0,
      );
      if (before !== p.nucleoForm)
        begin({
          id: "transform",
          duration: TRANSFORM_DURATION,
          remaining: TRANSFORM_DURATION,
          returning: true,
          from: before,
          to: p.nucleoForm ?? null,
        });
    },
    activeLabel() {
      if (action.remaining > 0 && action.id === "interact")
        return "INTERAÇÃO LOCAL";
      if (action.remaining > 0 && action.id === "basic")
        return action.style === "palm" ? "ATAQUE BÁSICO" : action.stats.label;
      if (action.remaining > 0 && PROFILES[action.id])
        return PROFILES[action.id].name;
      const form =
        state.progress.archetype === "nucleo_dez_forma" &&
        NUCLEO_FORMS[state.player.nucleoForm];
      if (form) return form.name;
      const q = ARCHETYPE_KITS[state.progress.archetype]?.q;
      const body =
        state.player.equippedSuit &&
        state.player.equippedSuit ===
          TRANSFORM_SHEETS[state.progress.archetype]?.suit
          ? "TRAJE"
          : "CIVIL";
      return q && state.progress.abilities?.includes(q)
        ? `${body} · J ${PROFILES[q].name}`
        : body;
    },
    label() {
      const p = state.player;
      if (state.progress.archetype !== "nucleo_dez_forma") {
        const suit = TRANSFORM_SHEETS[state.progress.archetype]?.suit;
        return `J COMBO · K LEITURA · L ESPECIAL${suit ? ` · T ${p.equippedSuit === suit ? "RECOLHER" : "ACIONAR"} TRAJE` : ""}`;
      }
      return `${NUCLEO_FORMS[p.nucleoForm]?.name ?? "OPERADOR BASE"} · SELEÇÃO ${NUCLEO_FORMS[selected]?.name ?? getSelectedNucleoForm(state.progress)?.name ?? "CÓDEX"} · J COMBO / K LEITURA / L ESPECIAL · R SELECIONAR · T ${p.nucleoForm ? "RETORNAR" : "TRANSFORMAR"}`;
    },
  };
}
