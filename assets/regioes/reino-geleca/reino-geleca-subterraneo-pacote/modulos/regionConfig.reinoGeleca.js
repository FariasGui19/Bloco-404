export const regionConfig = {
  id: 'reino_geleca',
  files: { superficie: 'deserto_terras_ruins_superficie.glb', subterraneo: 'reino_geleca_subterraneo.glb', lod: 'deserto_terras_ruins_lod_externo.glb' },
  surface: { size: 900, floorY: 0 },
  under: { floorY: -120, radius: 350, ceilingY: -10 },
  transition: { duration: 0.45 },
  weather: { dayLength: 300, startHour: 10, glowPeriod: 40, auto: true, autoEvery: [70, 130] },
  events: { auto: true, minGap: 35, maxGap: 80 },
  player: { radius: 0.6, speed: 9, jump: 9, gravity: 24, maxHp: 100 },
};
