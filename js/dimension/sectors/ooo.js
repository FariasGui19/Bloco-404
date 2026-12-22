import { OPERATOR_LIBRARY } from "../pose-library.js";
import { OOO_SPACE } from "./ooo/space.js";
import { DOCE } from "./ooo/geography.js";
import { createOooScene } from "./ooo/scene.js";
import { oooNavigation, oooStations } from "./ooo/navigation.js";
export const OOO = Object.freeze({
  id: "terra_de_ooo",
  name: "Terra de Ooo",
  code: "OOO / 01",
  track: "Selos de viagem",
  space: OOO_SPACE,
  spawns: {
    clareira: OOO_SPACE.spawn,
    // r16: entrada direta da cidadela — pátio atrás do portão, sobre o
    // colisao_chao do GLB (o y nasce de groundAt no controlador)
    portaoDoce: Object.freeze({
      x: DOCE.gate.x,
      z: DOCE.gate.z + 14,
      yaw: Math.PI,
    }),
  },
  library: OPERATOR_LIBRARY,
  view: { yaw: 0.055, pitch: -0.048, zoom: 8.5 },
  createScene: createOooScene,
  navigation: oooNavigation,
  stations: oooStations,
});
