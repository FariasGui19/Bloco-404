// Capacidades do operador no espaço, independentes da cena e dos marcos locais.
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const ARCHETYPE_3D = {
  nucleo_dez_forma: {
    name: "NÚCLEO X10",
    color: 0x536b6d,
    accent: 0x64ffa3,
    fly: true,
  },
  mare_astral: {
    name: "MARÉ ASTRAL",
    color: 0x20343d,
    accent: 0xa4f7ed,
    dive: true,
  },
  motor_bio_forja: {
    name: "MOTOR BIO-FORJA",
    color: 0x202a36,
    accent: 0x43e5ff,
    heavy: true,
  },
  lamina_dominio_anciao: {
    name: "LÂMINA DO DOMÍNIO",
    color: 0x292d39,
    accent: 0xffd564,
  },
};
export function profileFor(progress) {
  return (
    ARCHETYPE_3D[progress?.archetype] ?? {
      name: "OPERADOR EM CONTENÇÃO",
      color: 0x8398b0,
      accent: 0x80e6e0,
    }
  );
}
