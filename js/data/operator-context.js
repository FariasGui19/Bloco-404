import { ARCHETYPE_KITS } from "./archetype-kits.js";
import { NUCLEO_FORMS } from "./nucleo-forms.js";
import {
  TRANSFORM_SHEETS,
  TRANSFORM_EFFECT_ID,
} from "./transform-animation.js";
export const X10_KIT = "nucleo_dez_forma";
export const SENSOR_ACTION = Object.freeze({
  motor_bio_forja: "DIAGNOSTICAR",
  lamina_dominio_anciao: "LER FREQUÊNCIA",
  mare_astral: "LER CORRENTE",
  nucleo_dez_forma: "LER ECO",
});
export function wornSuit(kit, player) {
  const suit = TRANSFORM_SHEETS[kit]?.suit;
  return suit && player?.equippedSuit === suit ? suit : null;
}
export function activeForm(kit, player) {
  return kit === X10_KIT ? (NUCLEO_FORMS[player?.nucleoForm] ?? null) : null;
}
export function ownsEffect(kit, effect) {
  if (!kit || !effect || (effect.archetype && kit !== effect.archetype))
    return false;
  if (effect.id === "transformacao_10x" || effect.id === "pancada_quebra")
    return kit === X10_KIT;
  if (effect.id === TRANSFORM_EFFECT_ID) return !!TRANSFORM_SHEETS[kit];
  const slots = ARCHETYPE_KITS[kit];
  return !!slots && (effect.id === slots.q || effect.id === slots.r);
}

// A fila, o golpe atual e os avisos são transitórios, nunca campos do save.
export function clearOperatorAction(player) {
  player.ability = {
    active: null,
    cooldowns: {},
    dash: null,
    lastMessage: null,
    messageTimer: 0,
  };
  player.combat = null;
  player.groundRunning = false;
  // Também cancela a soltura agendada de F: não resolver o golpe/buff da
  // ferramenta anterior sob o nome e a ficha do novo operador.
  player.ultimate = {
    cooldown: 0,
    buff: null,
    effect: null,
    casts: 0,
    charge: 0,
    shake: null,
    flash: null,
  };
}
