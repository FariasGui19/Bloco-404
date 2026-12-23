import * as T from '../../../vendor/three.module.js';
import { createContinentTerrain, biomeAt, BIOME_ATMOSPHERE } from '../../world/continentTerrain.js';
import { createRegionManager } from '../../world/regionManager.js';
import { bindOooSpace } from './space.js';
import { POIS, ROUTES } from './geography.js';

export function createOooScene({ state }) {
  const scene = new T.Scene();
  scene.background = new T.Color('#c6e3da');

  // Luzes globais (pacotes de região podem manipulá-las quando montados)
  const hemi = new T.HemisphereLight(0xfff6de, 0x6e7a58, 1.25);
  scene.add(hemi);
  const sun = new T.DirectionalLight(0xffefd7, 1.55);
  sun.position.set(-120, 220, 140);
  sun.castShadow = false;
  scene.add(sun);
  scene.add(sun.target);
  const lights = { sun, hemi };

  // Fog/atmosfera base do continente
  const fogColor = new T.Color('#c6e3da');
  scene.fog = new T.Fog(fogColor, 220, 1800);

  // Céu simples
  const skyGeo = new T.SphereGeometry(2600, 24, 12);
  const skyMat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new T.Color('#4f9ec7') },
      mid: { value: new T.Color('#8ecfda') },
      bot: { value: new T.Color('#dbeee8') },
    },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP;
      void main(){ float h = normalize(vP).y * 0.5 + 0.5; vec3 c = mix(bot, mid, smoothstep(0.35,0.62,h)); c = mix(c, top, smoothstep(0.62,1.0,h)); gl_FragColor = vec4(c,1.0); }`,
  });
  const sky = new T.Mesh(skyGeo, skyMat);
  sky.frustumCulled = false;
  sky.name = 'sky-dome';
  scene.add(sky);

  // Continente base
  const continent = createContinentTerrain({ scene });

  // Atmosfera por bioma (mistura gradual pelos pesos, suavizada no tempo)
  const atmo = { fog: new T.Color('#c6e3da'), near: 260, far: 1900, sun: new T.Color('#ffefd7'), sunI: 1.55, hemiI: 1.25, top: new T.Color('#4f9ec7'), mid: new T.Color('#8ecfda') };
  const atmoTmp = { fog: new T.Color(), sun: new T.Color(), top: new T.Color(), mid: new T.Color() };
  function blendAtmosphere(controller, dt) {
    const { weights } = biomeAt(controller.x, controller.z);
    let near = 0, far = 0, sunI = 0, hemiI = 0;
    atmoTmp.fog.setRGB(0,0,0); atmoTmp.sun.setRGB(0,0,0); atmoTmp.top.setRGB(0,0,0); atmoTmp.mid.setRGB(0,0,0);
    for (const [id, w] of Object.entries(weights)) {
      if (w < 0.01) continue;
      const a = BIOME_ATMOSPHERE[id]; if (!a) continue;
      near += a.fogNear * w; far += a.fogFar * w; sunI += a.sunI * w; hemiI += a.hemiI * w;
      atmoTmp.fog.add(new T.Color(a.fog).multiplyScalar(w));
      atmoTmp.sun.add(new T.Color(a.sun).multiplyScalar(w));
      atmoTmp.top.add(new T.Color(a.skyTop).multiplyScalar(w));
      atmoTmp.mid.add(new T.Color(a.skyMid).multiplyScalar(w));
    }
    const k = Math.min(1, dt * 0.55); // ~2 s para atravessar a fronteira
    atmo.fog.lerp(atmoTmp.fog, k); atmo.sun.lerp(atmoTmp.sun, k);
    atmo.top.lerp(atmoTmp.top, k); atmo.mid.lerp(atmoTmp.mid, k);
    atmo.near = lerp(atmo.near, near, k); atmo.far = lerp(atmo.far, far, k);
    atmo.sunI = lerp(atmo.sunI, sunI, k); atmo.hemiI = lerp(atmo.hemiI, hemiI, k);
    return atmo;
  }

  // Region manager (hub + portais)
  const regionManager = createRegionManager({ scene, lights, state });
  regionManager.setContinentGroup(continent.group);

  // Liga o espaço físico ao continente + region manager
  bindOooSpace({ continent, regionManager });

  // Chunks virtuais para o HUD de performance (1 chunk = continente)
  const chunks = [
    { group: continent.group, bounds: new T.Box3().setFromCenterAndSize(new T.Vector3(0,0,0), new T.Vector3(4800, 600, 4800)) },
  ];

  // Camera solids (paredes invisíveis não necessárias no continente base)
  const cameraSolids = [];

  // Entrances/portais (compatível com stations: near/prompt/use)
  const entrances = {
    near(controller) {
      return regionManager.nearPortal(controller);
    },
    prompt(door) {
      if (!door) return '';
      if (door.type === 'portal') return `E · Entrar em ${door.name}`;
      if (door.type === 'exit') return `E · Voltar às Terras de Ooo`;
      if (door.type === 'slot') return `Reino de Fogo`;
      return '';
    },
    use(door, controller) {
      if (!door) return 'Nada aqui.';
      if (door.type === 'portal') {
        regionManager.requestEnter(door.id, controller);
        return `Entrando em ${door.name}...`;
      }
      if (door.type === 'exit') {
        regionManager.requestExit(controller);
        return 'Saindo da região...';
      }
      if (door.type === 'slot') {
        return 'O Reino de Fogo fica a oeste, além das terras vulcânicas.';
      }
      return '';
    },
  };

  const layout = { pois: POIS, routes: ROUTES, mapPalette: null };
  const environment = {
    textures: [],
    setCamera(camera, below, _y) {
      sky.position.copy(camera.position);
      if (regionManager.activePortal) {
        // Dentro de região portal o céu continua visível (antes era
        // desligado e o redor virava void), tingido pelo fog/background
        // que a região/driver de atmosfera definiu.
        sky.visible = !below;
        const bg = scene.background?.isColor ? scene.background : scene.fog?.color;
        if (bg) {
          skyMat.uniforms.mid.value.copy(bg);
          skyMat.uniforms.top.value.copy(bg).offsetHSL(0.01, 0.06, -0.14);
          skyMat.uniforms.bot.value.copy(bg).offsetHSL(0, -0.02, 0.05);
        }
        camera.far = below ? 120 : 2600;
        camera.updateProjectionMatrix();
        return;
      }
      sky.visible = !below;
      // Se o hub (casa-arvore) já está montado, ele controla fog/background/luzes.
      // Só definimos fallback se ainda não houver weather do hub.
      const hubWeather = regionManager.hubAdapter?.region?.weather;
      if (!hubWeather || Math.hypot(camera.position.x, camera.position.z) > 430) {
        // fora do hub manda o bioma do continente (mistura gradual)
        scene.fog = scene.fog || new T.Fog(atmo.fog, atmo.near, atmo.far);
        scene.fog.color.copy(below ? new T.Color('#4a8b95') : atmo.fog);
        scene.fog.near = below ? 1 : atmo.near;
        scene.fog.far = below ? 90 : atmo.far;
        scene.background = scene.fog.color;
        skyMat.uniforms.top.value.copy(atmo.top);
        skyMat.uniforms.mid.value.copy(atmo.mid);
        sun.color.copy(atmo.sun); sun.intensity = atmo.sunI; hemi.intensity = atmo.hemiI;
      }
      camera.far = below ? 120 : 2600;
      camera.updateProjectionMatrix();
    },
    dispose() {
      disposed = true;
      try { if (window.__oooRegionManager === regionManager) { delete window.tpRegiao; delete window.__oooRegionManager; delete window.__oooController; delete window.__oooContinent; } } catch {}
      try { regionManager.dispose(); } catch (e) { console.warn('[OOO] regionManager dispose:', e); }
      try { continent.dispose(); } catch (e) { console.warn('[OOO] continent dispose:', e); }
      try {
        scene.remove(sky);
        skyGeo.dispose();
        skyMat.dispose();
      } catch {}
    },
  };

  let disposed = false;
  let lastT = 0;

  // Comando de teste (console): window.tpRegiao('reino_doce')
  function installTpRegiao() {
    window.__oooController = null;
    window.__oooRegionManager = regionManager;
    window.__oooContinent = continent;
    window.tpRegiao = (nome) => {
      const c = window.__oooController;
      if (!c) {
        console.warn('[tpRegiao] controller indisponível (entre no modo 3D primeiro).');
        return Promise.resolve({ ok: false, error: 'no-controller' });
      }
      console.log(`[tpRegiao] solicitando teleporte para "${nome}"...`);
      return regionManager.teleportTo(nome, c).then((r) => {
        const active = regionManager.activePortalDef;
        console.log('[tpRegiao] resultado:', r);
        if (active) {
          console.log('[tpRegiao] região ativa:', active.name, '| arquivos:', (regionManager.activePortalAdapter?.files || []), '| coords:', { x: c.x, y: c.y, z: c.z });
        } else {
          console.log('[tpRegiao] no continente/hub | coords:', { x: c.x, y: c.y, z: c.z });
        }
        return r;
      }).catch((err) => {
        console.error('[tpRegiao] erro:', err);
        return { ok: false, error: String(err) };
      });
    };
    console.log('[OOO] window.tpRegiao(nome) pronto. Regiões: casa_arvore, reino_doce, reino_gelado, reino_geleca, marceline, reino_fogo');
  }
  installTpRegiao();
  continent.life.onEvent((ev) => {
    console.log('[OOO] evento aleatório:', ev.id, ev.label);
    const notice = document.querySelector('.dimension-notice');
    if (notice) notice.textContent = `✦ ${ev.label}`;
  });

  // quando o hub terminar de montar, loga
  regionManager.ready.then(() => {
    const hub = regionManager.hubAdapter;
    console.log('[OOO] Hub Casa na Árvore pronto.');
    console.log('[OOO] Pasta/arquivos carregados (hub): assets/regioes/casa-arvore/casa-arvore-pacote/ (casa_arvore.glb + modulos)');
    console.log('[OOO] Spawn:', { x: 34, y: 3, z: 2 });
    if (hub?.anchors) console.log('[OOO] Âncoras hub:', Object.keys(hub.anchors).length);
    console.log('[OOO] Regiões registradas:');
    for (const d of regionManager.defs) {
      console.log(`  - ${d.id}: ${d.name} | tipo=${d.kind}${d.placeholder?' (SLOT RESERVADO)':''} | centro continente=(${d.center?.x ?? 0}, ${d.center?.z ?? 0}) | glb=${d.glb || d.glbSuperficie || '(nenhum)'} | lod=${d.lodGlb || '(silhueta/fachada)'}`);
    }
  }).catch((e) => console.warn('[OOO] Hub mount falhou:', e));

  return {
    scene,
    chunks,
    cameraSolids,
    layout,
    life: { frame() { return {}; } },
    entrances,
    environment,
    regionManager,
    materials: {},
    update(controller, time, reduced, dt) {
      if (disposed) return;
      lastT = time;
      window.__oooController = controller;

      // atualiza o region manager (ele sincroniza playerProxy e regiões)
      regionManager.update(dt, { controller, time, reduced, state });

      // atualiza continente (animação leve / água se houver)
      continent.update(dt, time, controller);
      if (!regionManager.activePortal) blendAtmosphere(controller, dt);

      // ambiente (ajustes simples do sky quando fora de região portal)
      if (!regionManager.activePortal) {
        // leve variação de dia/noite baseada no tempo do hub, se houver
        const hubWeather = regionManager.hubAdapter?.region?.weather;
        if (hubWeather) {
          const dark = clamp(1 - (hubWeather.daylight ?? 1), 0, 1);
          fogColor.setRGB(lerp(0.78, 0.08, dark), lerp(0.89, 0.10, dark), lerp(0.86, 0.18, dark));
        } else {
          fogColor.set('#c6e3da');
        }
      }
    },
  };
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
