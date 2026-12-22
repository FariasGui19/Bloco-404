// CLIMA → PLAYER (Prioridade 2 — interação direta). Vento empurrando em
// áreas abertas/altas (voo, colinas) conforme o ECOS (força + chuva), e piso
// encharcado na chuva forte (arrasto viscoso leve ao caminhar). Sob abrigo
// (copa da árvore) não há empuxo — o abrigo é sistêmico, não visual.
//
// Design de camadas: controller.js é genérico (compartilhado entre mundos) e
// NÃO sabe de clima; a injeção acontece DEPOIS do step do controlador, no
// update do setor Ooo. Os testes de trilha/rotas rodam o SpatialController
// sozinho → ficam bit a bit idênticos (vento só existe no mundo vivo).
//
// ===== PARÂMETROS (ajuste aqui) =====
export const PARAMS_CLIMA_PLAYER = {
  ventoVoo: 1.25, // m/s² por ponto de vento em voo/ar
  ventoChao: 0.34, // rajada leve no chão aberto (colinas, sem abrigo)
  altAberta: 4, // acima de +4 m do chão conta como "área alta"
  molhado: 0.55, // arrasto extra do piso encharcado (1/s)
  chuvaMin: 0.05, // empuxo só desperta com chuva perceptível
};
import { ECOS } from "./ecossistema.js";

export function aplicarClimaNoPlayer(c, dt, sobAbrigo, time) {
  const P = PARAMS_CLIMA_PLAYER,
    wet = ECOS.chuvaReg;
  if (wet <= P.chuvaMin) return;
  const alto = c.flying || (!c.grounded && !c.boating);
  if (!sobAbrigo && alto) {
    const f = ECOS.vento * (0.3 + wet) * P.ventoVoo,
      ang = time * 0.11 + 1.3; // direção do vento gira devagar
    c.vx += Math.cos(ang) * f * dt;
    c.vz += Math.sin(ang) * f * dt;
  } else if (!sobAbrigo && c.grounded && wet > 0.4) {
    // rajada leve no chão aberto: sentida, mas não atrapalha trilhas
    const f = ECOS.vento * wet * P.ventoChao,
      ang = time * 0.11 + 1.3;
    c.vx += Math.cos(ang) * f * dt;
    c.vz += Math.sin(ang) * f * dt;
  }
  if (c.grounded && wet > 0.5) {
    // lama leve: arrasto viscoso (freio suave sobre a velocidade resolvida)
    const d = Math.max(0, 1 - P.molhado * dt);
    c.vx *= d;
    c.vz *= d;
  }
}
