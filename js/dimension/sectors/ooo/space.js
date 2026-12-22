import { CONTINENT, terrainHeight as continentTerrainHeight } from '../../world/continentTerrain.js';

const R = CONTINENT.REGIONS;

// Estado ligado em runtime pela scene (createOooScene).
let _bound = null;

export function bindOooSpace({ continent, regionManager }) {
  _bound = { continent, regionManager };
}

export function getOooSpaceBinding() {
  return _bound;
}

function activeAdapter() {
  const rm = _bound?.regionManager;
  if (!rm) return null;
  return rm.getActivePhysicsAdapter();
}

const HUB_PHYSICS_R = 280; // raio em que a casa na árvore (hub) governa chão/colisão

export function terrainHeight(x, z) {
  const rm = _bound?.regionManager;
  const a = activeAdapter();
  if (a?.terrainHeight) {
    const h = a.terrainHeight(x, z);
    if (h != null && Number.isFinite(h)) return h;
  }
  if (rm?.activePortal) return -60; // dentro de região: sem chão fantasma do continente
  // hub (casa na árvore) tem prioridade no centro
  const hub = rm?.hubAdapter;
  if (hub && !rm?.activePortal && Math.hypot(x, z) < HUB_PHYSICS_R) {
    const hh = hub.terrainHeight?.(x, z);
    if (hh != null && Number.isFinite(hh)) return hh;
  }
  const c = _bound?.continent;
  return c ? c.terrainHeight(x, z) : continentTerrainHeight(x, z);
}

export function groundAt(x, z, feet = Infinity) {
  const rm = _bound?.regionManager;
  const a = rm?.getActivePhysicsAdapter();
  if (a?.groundAt) {
    const h = a.groundAt(x, z, feet);
    if (h != null && Number.isFinite(h)) return h;
  }
  if (rm?.activePortal) return -60;
  // hub (casa na árvore) tem prioridade no centro
  const hub = rm?.hubAdapter;
  if (hub && !rm?.activePortal && Math.hypot(x, z) < HUB_PHYSICS_R) {
    const hh = hub.groundAt(x, z, feet);
    if (hh != null && Number.isFinite(hh)) return hh;
  }
  const c = _bound?.continent;
  return c ? c.groundAt(x, z, feet) : continentTerrainHeight(x, z);
}

export function blocked(x, y, z, r = 0.38, height = 1.8) {
  const rm = _bound?.regionManager;
  const a = rm?.getActivePhysicsAdapter();
  if (a?.blocked) return !!a.blocked(x, y, z, r, height);
  if (rm?.activePortal) return false;
  // hub colisões no centro
  const hub = rm?.hubAdapter;
  if (hub && !rm?.activePortal && Math.hypot(x, z) < HUB_PHYSICS_R) {
    if (hub.blocked(x, y, z, r, height)) return true;
  }
  const c = _bound?.continent;
  return c ? !!c.blocked(x, y, z, r, height) : false;
}

function orbitBlend(y) {
  const o = OOO_SPACE.orbit;
  if (!o) return 0;
  if (y <= o.exit) return 0;
  if (y >= o.enter) return 1;
  return (y - o.exit) / (o.enter - o.exit);
}

// Objeto vivo: getters para permitir troca dinâmica pelo RegionManager.
export const OOO_SPACE = {
  spawn: { x: 34, z: 2, y: 0, yaw: Math.PI * 0.5 },
  get mapHalf() {
    const a = activeAdapter();
    return a?.mapHalf ?? CONTINENT.HALF;
  },
  get extent() {
    const a = activeAdapter();
    return a?.extent ?? (CONTINENT.HALF - 60);
  },
  get minY() {
    const a = activeAdapter();
    return a?.minY ?? -80;
  },
  get ceiling() {
    const a = activeAdapter();
    return a?.ceiling ?? 320;
  },
  get sea() {
    const a = activeAdapter();
    // dentro de região portal não há mar do continente (subsolo/caverna
    // abaixo de y=0 não podem virar nado)
    if (a) return a.sea ?? -999;
    return 0;
  },
  terrainHeight,
  groundAt,
  blocked,
  orbit: { enter: 140, exit: 100, extent: CONTINENT.HALF + 200 },
  orbitBlend,
  traversal: { fly: true, dive: true, run: 1.52 },
};
