import { LIMIAR_SPACE } from "../sector-data.js";
import { createSector } from "../sector-scene.js";
import { createWayfinding } from "../sector-wayfinding.js";
import { createResonator, RESONATOR } from "../resonator.js";
import { createNexoSurveyor } from "../sprite-operator.js";
import { OPERATOR_LIBRARY } from "../pose-library.js";
import { limiarStations } from "./limiar-stations.js";
import { limiarRecord } from "./limiar-record.js";
export const LIMIAR = Object.freeze({
  id: "setor_limiar",
  name: "Setor Limiar",
  code: "LIM / 00",
  track: "Trilha do Limiar",
  space: LIMIAR_SPACE,
  spawns: { entry: LIMIAR_SPACE.spawn, rupture: { ...LIMIAR_SPACE.spawn } },
  library: OPERATOR_LIBRARY,
  createScene: createSector,
  navigation(world, state) {
    const nav = createWayfinding({
      scene: world.scene,
      state,
      heightAt: LIMIAR_SPACE.terrainHeight,
      trailMaterial: world.materials.trail,
      sigilMap: world.materials.sigilTexture,
    });
    nav.record = (p, c) => limiarRecord(p, nav, c);
    return nav;
  },
  syncSession(world, nav) {
    nav.syncSession();
    world.props.syncSession();
  },
  stations: limiarStations,
  target(scene) {
    return createResonator(
      scene,
      RESONATOR,
      LIMIAR_SPACE.groundAt,
      LIMIAR_SPACE.blocked,
    );
  },
  guide(scene, store) {
    return createNexoSurveyor(scene, store, {
      floor: LIMIAR_SPACE.groundAt,
      spawn: { x: -4.2, z: 19.8, yaw: 0.6 },
    });
  },
});
