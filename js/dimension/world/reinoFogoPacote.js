import * as T from '../../vendor/three.module.js';
import { construirRegiao } from '../../../assets/regioes/reino-fogo/Reino-de-Fogo-projeto/construtor/montar.js';
import { collectAnchors, makeGroundSampler } from '../../../assets/regioes/reino-fogo/Reino-de-Fogo-projeto/modulos/sceneLoaderAndMount.js';
import { regionConfig, mergeConfig } from '../../../assets/regioes/reino-fogo/Reino-de-Fogo-projeto/modulos/regionConfig.reinoFogo.js';
import { WeatherSystem } from '../../../assets/regioes/reino-fogo/Reino-de-Fogo-projeto/modulos/weatherSystem.js';
import { LifeSystem } from '../../../assets/regioes/reino-fogo/Reino-de-Fogo-projeto/modulos/lifeAndRoutinesSystem.js';

/**
 * Reino de Fogo — pacote do Guilherme (assets/regioes/reino-fogo),
 * plugado no RegionManager substituindo o interior procedural do PR #278.
 *
 * O pacote foi desenhado para GLB (reino_fogo.glb), mas os GLBs não
 * vieram no commit — só o construtor procedural que os gera. Então
 * construímos a região em código com construirRegiao() (mesma malha,
 * âncoras, rotas e alturas do GLB exportado) e ligamos WeatherSystem +
 * LifeSystem dele direto, sem depender de arquivo binário.
 */
export async function mountReinoFogoPacote({ scene, def, lights, playerRef, reportFn = () => {}, log = () => {}, getHour = () => 12 }) {
  const { root, stats } = await construirRegiao();
  root.name = 'reino-fogo-pacote';
  scene.add(root);
  root.updateMatrixWorld(true);

  const grp = (n) => root.getObjectByName(n);
  const meshesOf = (g) => { const a = []; g?.traverse((m) => { if (m.isMesh) a.push(m); }); return a; };
  const chaoMeshes = meshesOf(grp('colisao_chao'));
  const paredeMeshes = meshesOf(grp('colisao_parede'));
  for (const m of chaoMeshes) m.visible = true; // colisao_chao é o piso visível
  for (const m of paredeMeshes) { m.visible = false; if (m.material) m.material.side = T.DoubleSide; m.matrixAutoUpdate = false; }

  const anchorsMap = collectAnchors(root);
  const ground = makeGroundSampler(root.userData?.alturas, anchorsMap);
  const anchors = {};
  for (const [name, a] of anchorsMap) anchors[name] = a;

  const config = mergeConfig(regionConfig, {
    input: { bindE: false }, // E é do RegionManager (evita double-trigger)
    callbacks: {
      onInteract: (i) => { if (i?.mensagem) reportFn(i.mensagem); },
      onEventTrigger: (e) => { if (e?.mensagem) reportFn(e.mensagem); else if (e?.nome) reportFn(`Evento: ${e.nome}`); },
      onWeatherChange: (w) => log(`[Fogo] clima: ${w.nome}`),
      onToast: (t) => reportFn(`${t.title}: ${t.text}`),
    },
  });

  const weather = new WeatherSystem({
    scene, root, config, anchors: anchorsMap, playerRef, lights,
    ceilingTargets: paredeMeshes,
  });
  weather.setTime(getHour());
  const life = new LifeSystem({ scene, root, config, anchors: anchorsMap, weather, playerRef, ground });
  life.on?.('toast', (t) => reportFn(`${t.title}: ${t.text}`));

  const spawn = anchorsMap.get('ancora_spawn')?.position.clone() || new T.Vector3(0, 0.05, 398);
  log(`Reino de Fogo (pacote) montado: ${stats.tris} tris, ${stats.meshes} meshes, ${anchorsMap.size} âncoras, ${stats.rotas} rotas, spawn (${spawn.x}, ${spawn.y}, ${spawn.z})`);

  const ray = new T.Raycaster();
  const origin = new T.Vector3();
  const down = new T.Vector3(0, -1, 0);
  const colliders = [...chaoMeshes, ...paredeMeshes];

  function groundAt(x, z, feet = 200) {
    // raycast nos colisores (terreno + estruturas); fallback barato: heightfield
    const fromY = Number.isFinite(feet) ? Math.max(feet + 6, 60) : 300;
    origin.set(x, fromY, z);
    ray.set(origin, down);
    ray.far = fromY + 80;
    const hits = ray.intersectObjects(colliders, false);
    if (hits.length) return hits[0].point.y;
    if (ground.hasField && Math.abs(x) <= 425 && Math.abs(z) <= 425) return ground.groundAt(x, z, 0);
    return null;
  }

  function blocked(x, y, z, r = 0.38) {
    if (!paredeMeshes.length) return false;
    const dir = new T.Vector3();
    for (const hy of [y + 0.4, y + 1.4]) {
      origin.set(x, hy, z);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        dir.set(Math.cos(a), 0, Math.sin(a));
        ray.set(origin, dir);
        ray.far = r + 0.05;
        if (ray.intersectObjects(paredeMeshes, false).length) return true;
      }
    }
    return false;
  }

  return {
    def, sea: -999, extent: 440, ceiling: 300, minY: -40,
    region: { root, weather, life, anchors: anchorsMap, stats },
    anchors,
    files: ['assets/regioes/reino-fogo/Reino-de-Fogo-projeto/construtor/montar.js',
      'assets/regioes/reino-fogo/Reino-de-Fogo-projeto/modulos/weatherSystem.js',
      'assets/regioes/reino-fogo/Reino-de-Fogo-projeto/modulos/lifeAndRoutinesSystem.js'],
    spawn,
    groundAt,
    terrainHeight(x, z) {
      const g = groundAt(x, z, 300);
      return g != null ? g : 0;
    },
    blocked,
    weatherStates() { return Object.keys(config.weather.states); },
    setWeather(id) { return weather.setWeather(id); },
    setHour(h) { weather.setTime(h); return true; },
    randomEvents() { return (config.events.random?.list || []).map((e) => e.id); },
    triggerEvent(id) {
      if (!id) return life.startRandomEvent(config.events.random.list[0].id) ? { id: config.events.random.list[0].id } : null;
      if (config.events.random.list.some((e) => e.id === id)) {
        const r = life.startRandomEvent(id);
        return r ? { id } : null;
      }
      const r = life.triggerEvent(id);
      return r ? { id, label: r.nome || id } : null;
    },
    prompt() {
      const near = life.nearest;
      return near ? near.label : null;
    },
    interact() {
      const res = life.interact();
      if (!res) return null;
      return res.event?.mensagem || res.interact?.mensagem || '...';
    },
    update(dt, ctx) {
      playerRef.position.set(ctx.controller.x, ctx.controller.y, ctx.controller.z);
      weather.update(dt);
      life.update(dt);
    },
    dispose() {
      try { life.dispose(); } catch (e) { log('dispose life fogo:', e); }
      try { weather.dispose(); } catch (e) { log('dispose weather fogo:', e); }
      scene.remove(root);
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      });
    },
  };
}
