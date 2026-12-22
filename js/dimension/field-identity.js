// Uma leitura por dono. Restos de outro traje/forma no player ou no save não
// escolhem uma foto, uma ferramenta nem uma tecla no campo atual.
import { TRANSFORM_SHEETS } from "../data/transform-animation.js";
import { NUCLEO_FORMS } from "../data/nucleo-forms.js";
import { profileFor } from "./operator-profiles.js";
import { BRACELET_DIAL } from "./bracelet-dial.js";

export const X10 = "nucleo_dez_forma";
export const MODULE_ART = Object.freeze({
  [X10]: "nucleo-10x",
  motor_bio_forja: "motor-bio-forja",
  mare_astral: "mare-astral",
  lamina_dominio_anciao: "dominio-anciao",
});
export const FORM_ART = Object.freeze({
  forma_veloz: "ui/nucleo-forma-veloz.png",
  forma_bruta: "ui/nucleo-quebra-sistemas.png",
});
const relay = {
  mare_astral: ["SONDA DE MARÉ", "Corrente", "Senso", "Maré"],
  motor_bio_forja: ["TERMINAL DA FORJA", "Propulsor", "Diagnóstico", "Forja"],
  lamina_dominio_anciao: ["SELO DO DOMÍNIO", "Ruptura", "Postura", "Lâmina"],
};
export const assetURL = (path) =>
  new URL(`../../assets/sprites/${path}`, import.meta.url).href;
export function fieldIdentity({ progress, player }) {
  const id = progress.archetype,
    x10 = id === X10,
    form =
      x10 && Object.hasOwn(NUCLEO_FORMS, player.nucleoForm)
        ? NUCLEO_FORMS[player.nucleoForm]
        : null,
    suit = TRANSFORM_SHEETS[id]?.suit,
    suited = !x10 && !!suit && player.equippedSuit === suit,
    crest = Object.hasOwn(MODULE_ART, id)
      ? `ui/codex/ultimate-${id}.png`
      : "ui/codex/icone-vitais.png",
    [caption, primary, secondary, signature] = x10
      ? [
          "BRACELETE / NÚCLEO X10",
          form?.id === "forma_bruta" ? "Pancada" : "Pulso",
          "Eco",
          form?.id === "forma_bruta" ? "Impacto" : "Veloz",
        ]
      : (relay[id] ?? ["TERMINAL DE CAMPO", "Ação", "Leitura", "Especial"]);
  const name = profileFor(progress).name,
    portrait = form
      ? FORM_ART[form.id]
      : x10
        ? "operador/operador-neutro.png"
        : suited
          ? `ui/archetypes/${MODULE_ART[id]}.png`
          : crest;
  return {
    id,
    x10,
    name,
    form,
    suited,
    hasSuit: !!suit,
    caption,
    primary,
    secondary,
    signature,
    crest,
    portrait,
    description:
      form?.name ??
      (x10
        ? "Operador civil"
        : suited
          ? `Traje · ${name}`
          : `Insígnia · ${name}`),
    color: "#" + profileFor(progress).accent.toString(16).padStart(6, "0"),
  };
}
// Selo síncrono independente da rede durante a entrada. O cartucho só existe
// no X10; cada outro kit recebe sua marca estática, inclusive na Baía.
const glyph = {
  mare_astral:
    '<path d="M10 29q8-16 19-7t19-6q-1 18-15 18-7 0-12-5-3 5-11 5z"/>',
  motor_bio_forja:
    '<path d="m16 34 8-9-5-4 8-10 12 10-7 9-4-3-8 11z"/><path d="m36 34 6 3-4 9-5-4z"/>',
  lamina_dominio_anciao:
    '<path d="m13 41 8-10-5-4 3-3 5 3 18-19-6 19-9 6 3 4-3 2-4-5-7 10z"/>',
};
export function fieldSeal(id) {
  if (id === X10) return BRACELET_DIAL;
  return `<svg viewBox="0 0 54 54" aria-hidden="true" focusable="false"><path d="M27 2 49 15v24L27 52 5 39V15z" fill="#152d33" stroke="currentColor"/><g fill="currentColor">${glyph[id] ?? '<path d="m27 12 10 28-10-7-10 7z"/>'}</g></svg>`;
}
export function syncPortrait(img, identity) {
  const src = assetURL(identity.portrait);
  if (img.getAttribute("src") !== src) {
    img.dataset.decoded = "false";
    img.src = src;
  }
  img.alt = identity.description;
}
