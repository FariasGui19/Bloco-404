import { createMasterMorpher } from "./master-morpher.js";
import { createMasterMorpherPanel } from "./master-morpher-ui.js";
import { createFieldConsole, FIELD_KEYS } from "./field-console.js";
import { createSectorChart } from "./sector-chart.js";
import { createNucleoHUD } from "./nucleo-hud.js";
import { createOperatorActions } from "./operator-actions.js";
import { createOrbitCamera } from "./orbit-camera.js";
import { nearestField } from "./orbit-zone.js";
import { navigationBearing } from "./sector-layout.js";
import * as T from "../vendor/three.module.js";
import { limiarBufferSize } from "./sprite-sampling.js";
import { createFootfall } from "./footfall.js";
import { createAtlasStore } from "./sprite-entity.js";
import { createSpriteOperator } from "./sprite-operator.js";
import { SpatialController } from "./controller.js";
import { profileFor, clamp } from "./operator-profiles.js";
import { getArchetypeLevel } from "../game/rpg.js";

export function createSpatialWorld({
  state,
  sector,
  spawn,
  exit,
  fail,
  mount,
  sourceCanvas,
  onAnchor = () => {},
  onLoadoutChange = () => {},
  sound = () => {},
  developerTools = false,
  visiting = false,
}) {
  // Local facade: creative player/progress can never replace application refs.
  state = { ...state };
  const { space } = sector;
  const viewport = mount.querySelector(".dimension-viewport");
  let renderer;
  try {
    renderer = new T.WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    });
  } catch {
    throw new Error(
      "WebGL2 indisponível. O jogo 2D foi preservado; tente habilitar aceleração gráfica.",
    );
  }
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = T.SRGBColorSpace;
  viewport.append(renderer.domElement);
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute(
    "aria-label",
    `${sector.name}. Use WASD, espaço e arraste para olhar.`,
  );
  const listener = new AbortController(),
    events = { signal: listener.signal };
  let world,
    masterMorpher,
    morpherPanel,
    store,
    operator,
    surveyor,
    consoleHUD,
    nucleoHUD;
  try {
    world = sector.createScene({ state });
    const wayfinding = sector.navigation(world, state);
    mount.querySelector(".field-brand b").textContent = sector.name;
    mount.querySelector(".dimension-trail-label").textContent = sector.track;
    const camera = new T.PerspectiveCamera(58, 1, 0.09, 720),
      controller = new SpatialController(state, space, spawn),
      orbit = createOrbitCamera(
        camera,
        world.cameraSolids ?? [],
        space.terrainHeight,
        sector.view,
      );
    store = createAtlasStore();
    operator = createSpriteOperator({
      scene: world.scene,
      state,
      store,
      library: sector.library,
      floor: space.groundAt,
      sound,
    });
    surveyor = sector.guide?.(world.scene, store);
    // Lote 12: poeira do passo. Não cria sprite durante o jogo, só reusa o pool.
    const footfall = createFootfall(world.scene);
    // During the rupture the actual 2D canvas becomes a tilting, fading plane.
    const snapshot = document.createElement("canvas");
    snapshot.width = sourceCanvas?.width || 1;
    snapshot.height = sourceCanvas?.height || 1;
    if (sourceCanvas) snapshot.getContext("2d").drawImage(sourceCanvas, 0, 0);
    const flatTexture = new T.CanvasTexture(snapshot);
    flatTexture.magFilter = T.NearestFilter;
    flatTexture.minFilter = T.NearestFilter;
    flatTexture.colorSpace = T.SRGBColorSpace;
    const flatPlane = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        map: flatTexture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    // Lote 12: a entrada do setor dissolve pela máscara de fumaça em vez de
    // escurecer chapado — o alpha do plano vem da textura, não da opacidade.
    const transitionMask = world.materials?.transitionMask ?? null;
    if (transitionMask) {
      flatPlane.material.alphaMap = transitionMask;
      flatPlane.material.alphaTest = 0.04;
      flatPlane.material.needsUpdate = true;
    }
    flatPlane.position.z = -2;
    flatPlane.renderOrder = 100;
    camera.add(flatPlane);
    world.scene.add(camera);
    const keys = new Set(),
      pressed = new Set();
    const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
    let time = 0,
      disposed = false,
      dragPointer = null,
      lastX = 0,
      lastY = 0,
      lock = false,
      hudTime = 0,
      stepPhase = 0,
      stepSign = 0,
      frames = 0,
      fps = 0,
      fpsTime = 0,
      lastWallTime = performance.now();
    const el = (s) => mount.querySelector(s),
      notice = el(".dimension-notice"),
      map = el(".dimension-map");
    let chart;
    const getChart = () =>
      (chart ??= createSectorChart({
        canvas: map,
        world,
        sector,
        controller,
        wayfinding,
        orbit,
      }));
    const resonator = sector.target?.(world.scene);
    notice.textContent = ""; // próxima visita não herda o último selo/ressonador
    let noticeTime = 0;
    function report(message) {
      notice.textContent = message;
      noticeTime = 2.4;
    }
    const actions = createOperatorActions(state, report, (action) => {
      const hit = resonator?.strike(controller, action);
      if (hit) {
        sound("contact");
        report(
          `RESSONADOR · IMPACTO ${hit.hits.join(" + ")}${hit.crit ? " · CRÍTICO" : ""} · ${hit.charge === 0 ? "RECALIBRANDO" : `CARGA ${hit.charge}/${resonator.capacity}`}`,
        );
      }
    });
    const stations = sector.stations({
      world,
      state,
      wayfinding,
      controller,
      actions,
      sound,
      report,
      resonator,
      onAnchor: () => {
        if (!masterMorpher.active) onAnchor();
      },
    });
    nucleoHUD = createNucleoHUD(mount, state, actions, space.traversal);
    consoleHUD = createFieldConsole({
      visiting,
      mount,
      state,
      controller,
      wayfinding,
      sector,
      reset,
      canvas: renderer.domElement,
      survey: () => {
        getChart().draw();
        updateTrail(controller);
      },
      onEquip() {
        actions.syncSelection();
        if (!masterMorpher.active) onLoadoutChange();
      },
    });
    let inputKit = state.progress.archetype,
      sessionProgress = state.progress;
    masterMorpher = createMasterMorpher(
      state,
      () => {
        reset();
        actions.reset();
        if (sessionProgress !== state.progress) {
          sessionProgress = state.progress;
          sector.syncSession?.(world, wayfinding);
        }
        inputKit = state.progress.archetype;
        controller.actionBoost = 0;
        nucleoHUD.update();
        morpherPanel?.update();
        report(
          masterMorpher.active
            ? "MORFADOR MESTRE · TESTE ISOLADO · SAVE NORMAL PRESERVADO"
            : "MORFADOR DESATIVADO · OPERADOR E PROGRESSO RESTAURADOS",
        );
      },
      { laboratory: developerTools || visiting } // Expedição livre (sem save) também é laboratório do criador,
    );
    morpherPanel = createMasterMorpherPanel(mount, masterMorpher);
    mount
      .querySelector(".dimension-morpher")
      .addEventListener("focusin", reset, events);
    function reset() {
      keys.clear();
      pressed.clear();
      dragPointer = null;
    }
    function syncInputKit() {
      if (inputKit === state.progress.archetype) return;
      inputKit = state.progress.archetype;
      reset();
      actions.reset();
      controller.actionBoost = 0;
      notice.textContent = "";
      noticeTime = 0;
      nucleoHUD.update();
    }
    const ownsKey = (code) =>
      (code === "KeyF" && controller.canFly) ||
      !["KeyR", "KeyF"].includes(code) ||
      state.progress.archetype === "nucleo_dez_forma";
    function key(e, down) {
      syncInputKit();
      const field = FIELD_KEYS[e.code];
      if (
        consoleHUD.page ||
        (field &&
          mount.dataset.mode === "3d" &&
          !e.target.closest?.("[data-dimension-dev],select,input"))
      ) {
        e.stopImmediatePropagation();
        if (field) {
          e.preventDefault();
          if (down && !e.repeat) {
            if (consoleHUD.page === field) consoleHUD.close();
            else consoleHUD.open(field);
          }
        }
        return; // Tab, setas e ativação nativa continuam no dialog modal
      }
      if (e.code === "F10") {
        // Painel mestre: F10 é livre (F9 é da guia de vídeo, F8 do morfador) (não usado por movimento/ações/HUD).
        e.preventDefault();
        e.stopImmediatePropagation();
        if (down && !e.repeat) {
          reset();
          morpherPanel.toggle();
        }
        return;
      }
      if (e.code === "Escape" && morpherPanel.isOpen?.()) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (down && !e.repeat) morpherPanel.toggle(false);
        return;
      }
      if (e.code === "F8") {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (down && !e.repeat) {
          reset();
          morpherPanel.toggle();
        }
        return;
      }
      if (e.code !== "Escape" && e.target.closest?.("[data-dimension-dev]")) {
        // Keep native checkbox/select/summary behavior, but never leak dev
        // typing to either the spatial controls or the underlying 2D hotkeys.
        e.stopImmediatePropagation();
        return;
      }
      if (e.target instanceof HTMLSelectElement && e.code !== "Escape") {
        e.stopImmediatePropagation();
        return;
      }
      if (
        e.code === "Tab" ||
        ((e.target instanceof HTMLButtonElement ||
          e.target.closest?.("summary")) &&
          ["Enter", "Space"].includes(e.code))
      ) {
        e.stopImmediatePropagation();
        return;
      }
      if (!e.code) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!ownsKey(e.code)) return;
      if (down) {
        if (e.repeat && !keys.has(e.code)) return;
        if (!keys.has(e.code)) pressed.add(e.code);
        keys.add(e.code);
        if (e.code === "Escape") exit();
      } else keys.delete(e.code);
    }
    window.addEventListener("keydown", (e) => key(e, true), {
      ...events,
      capture: true,
    });
    window.addEventListener("keyup", (e) => key(e, false), {
      ...events,
      capture: true,
    });
    window.addEventListener("blur", reset, events);
    document.addEventListener(
      "visibilitychange",
      () => {
        reset();
        lastWallTime = performance.now();
      },
      events,
    );
    renderer.domElement.addEventListener(
      "contextmenu",
      (e) => e.preventDefault(),
      events,
    );
    renderer.domElement.addEventListener(
      "pointerdown",
      (e) => {
        if (dragPointer !== null) return;
        dragPointer = e.pointerId;
        lastX = e.clientX;
        lastY = e.clientY;
        renderer.domElement.setPointerCapture(e.pointerId);
      },
      events,
    );
    renderer.domElement.addEventListener(
      "pointermove",
      (e) => {
        if (dragPointer !== e.pointerId) return;
        orbit.drag(e.clientX - lastX, e.clientY - lastY);
        lastX = e.clientX;
        lastY = e.clientY;
      },
      events,
    );
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      renderer.domElement.addEventListener(
        type,
        (e) => {
          if (e.pointerId === dragPointer) dragPointer = null;
        },
        events,
      );
    renderer.domElement.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        orbit.wheel(e.deltaY);
      },
      { ...events, passive: false },
    );
    // Delegação: o banco de cartuchos sai de fato do DOM ao trocar de kit.
    // Um botão recém-instalado pelo Morfador recebe o mesmo teclado/toque.
    const spatialButton = (e) => e.target.closest?.("button[data-spatial-key]");
    mount.addEventListener(
      "pointerdown",
      (e) => {
        const b = spatialButton(e);
        if (!b) return;
        syncInputKit();
        const code = b.dataset.spatialKey;
        if (b.hidden || b.disabled || !ownsKey(code) || consoleHUD.page) return;
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        if (!keys.has(code)) pressed.add(code);
        keys.add(code);
      },
      events,
    );
    mount.addEventListener(
      "click",
      (e) => {
        const b = spatialButton(e);
        if (!b || e.detail !== 0) return;
        syncInputKit();
        if (
          !b.hidden &&
          !b.disabled &&
          !consoleHUD.page &&
          ownsKey(b.dataset.spatialKey)
        )
          pressed.add(b.dataset.spatialKey);
      },
      events,
    );
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      mount.addEventListener(
        type,
        (e) => keys.delete(spatialButton(e)?.dataset.spatialKey),
        events,
      );
    const contextLost = (e) => {
      e.preventDefault();
      fail(
        new Error(
          visiting
            ? "Contexto WebGL perdido. Visita encerrada; nenhum arquivo foi alterado."
            : "Contexto WebGL perdido. Retorno seguro ao 2D.",
        ),
      );
    };
    renderer.domElement.addEventListener(
      "webglcontextlost",
      contextLost,
      events,
    );
    function resize() {
      const scale = Number(el(".dimension-quality").value);
      const width = viewport.clientWidth || innerWidth,
        height = viewport.clientHeight || innerHeight;
      const { w, h, integer } = limiarBufferSize(
        width,
        height,
        window.devicePixelRatio || 1,
        scale,
      );
      renderer.setSize(w, h, false);
      renderer.domElement.classList.toggle("limiar-integer-zoom", integer);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    window.addEventListener("resize", resize, events);
    el(".dimension-quality").addEventListener("change", resize, events);
    resize();
    el(".chart-caption").textContent = "Curso · próximo objetivo";
    const landmarkList = el(".dimension-landmark-list"),
      landmarkRows = new Map();
    for (const poi of world.layout.pois) {
      const row = document.createElement("button");
      row.type = "button";
      row.setAttribute("aria-pressed", "false");
      row.onclick = () => {
        const id = getChart().select(poi.id);
        el(".chart-caption").textContent = id
          ? `Mira da carta · ${poi.name}${poi.note ? " · " + poi.note : ""}`
          : "Curso · próximo objetivo";
        for (const [key, b] of landmarkRows)
          b.setAttribute("aria-pressed", String(id === key));
      };
      if (poi.note) row.title = poi.name + " · " + poi.note;
      row.dataset.poiId = poi.id;
      row.style.color = poi.color;
      landmarkList.append(row);
      landmarkRows.set(poi.id, row);
    }

    // Trilha linear: quatro pilares e o núcleo, com o próximo destino em âmbar.
    const trailTrack = el(".dimension-trail-track"),
      trailNext = el(".dimension-trail-next"),
      trailPips = Array.from(
        {
          length:
            wayfinding.progress.total + (wayfinding.goalPip === false ? 0 : 1),
        },
        (_, i) => {
          const pip = document.createElement("span");
          pip.className = "dimension-trail-pip";
          pip.dataset.step = String(i + 1);
          if (i === wayfinding.progress.total) pip.dataset.goal = "true";
          trailTrack.append(pip);
          return pip;
        },
      );
    let trailState = "";
    function updateTrail(c) {
      const goal = wayfinding.objective(c),
        key = `${wayfinding.progress.lit}:${goal.index}`;
      trailNext.textContent = `${goal.label} · ${Math.round(goal.distance)} m`;
      if (key === trailState) return;
      trailState = key;
      trailPips.forEach((pip, i) => {
        pip.classList.toggle("done", i < wayfinding.progress.lit);
        pip.classList.toggle("next", i === goal.index);
      });
    }
    function frame(dt, transition) {
      if (disposed) return;
      const wallTime = performance.now();
      const realDelta = Math.max(0, (wallTime - lastWallTime) / 1000);
      lastWallTime = wallTime;
      // O último framebuffer fica sob o dialog: sem passos, partículas, timers ou draws.
      if ((document.hidden || consoleHUD.page) && transition.mode === "3d")
        return;
      dt = document.hidden ? 0 : clamp(dt, 0, 0.05);
      // Avisos são de leitura, não de simulação: FPS baixo não deve deixá-los
      // presos durante outro movimento. Pausar a contagem com a mesa aberta.
      if (dt > 0 && noticeTime > 0 && (noticeTime -= realDelta) <= 0)
        notice.textContent = "";
      time += dt;
      frames++;
      fpsTime += realDelta;
      if (fpsTime >= 1) {
        fps = Math.round(frames / fpsTime);
        frames = 0;
        fpsTime = 0;
      }
      if (!consoleHUD.page && !document.hidden) masterMorpher.update();
      if (transition.mode === "3d" && !consoleHUD.page && !document.hidden) {
        syncInputKit();
        actions.update(dt);
        if (
          state.progress.archetype === "nucleo_dez_forma" &&
          pressed.has("KeyR")
        )
          actions.select();
        if (pressed.has("KeyT")) actions.transform();
        if (pressed.has("KeyX")) actions.basic(controller);
        if (pressed.has("KeyJ")) actions.trigger("primary", controller);
        if (pressed.has("KeyK")) actions.trigger("secondary", controller);
        if (pressed.has("KeyL")) actions.trigger("signature", controller);
        if (pressed.has("KeyQ") && stations.aim) lock = !lock;
        if (pressed.has("KeyE")) stations.interact();
        orbit.input(
          dt,
          lock
            ? Math.atan2(
                controller.x - stations.aim.x,
                controller.z - stations.aim.z,
              )
            : null,
        );
        controller.step(dt, { keys, pressed }, orbit.yaw, orbit.pitch);
      }
      pressed.clear();
      const c = controller;
      const reducedMotion = motionPreference.matches;
      // Lote 12: o passo é medido no controlador, não no modelo. Só o operador
      // civil reportava `onStep`; assim o som e a poeira valem para qualquer
      // traje, forma ou velocidade, e nunca disparam dois no mesmo pé.
      const stepSpeed = Math.hypot(c.travelX ?? c.vx, c.travelZ ?? c.vz);
      const stepping =
        c.grounded !== false && !c.boating && !c.flying && stepSpeed > 0.25;
      if (stepping) {
        stepPhase += dt * Math.min(9, stepSpeed * 1.15);
        const sign = Math.sign(Math.sin(stepPhase)) || 1;
        if (sign !== stepSign) {
          stepSign = sign;
          sound("step");
          if (!reducedMotion)
            footfall.spawn(
              c.x,
              c.y,
              c.z,
              Math.min(1.35, 0.75 + stepSpeed * 0.06),
            );
        }
      } else stepSign = 0;
      footfall.update(dt);
      resonator?.update(dt, time, reducedMotion);
      world.update(c, time, reducedMotion, dt);
      wayfinding.update(time, reducedMotion);
      const progress =
          transition.mode === "entering" && !reducedMotion
            ? transition.progress
            : 1,
        smooth = progress * progress * (3 - 2 * progress);
      const combat =
        lock ||
        (actions.action.remaining > 0 &&
          !["select", "transform", "interact"].includes(actions.action.id));
      orbit.resolve(c, dt, {
        reducedMotion,
        combat,
        aimZoom: !!lock, // Só a mira aproxima a lente, não cada soco.
        stature:
          state.progress.archetype === "nucleo_dez_forma" &&
          state.player.nucleoForm === "forma_bruta"
            ? 1.28
            : 1,
        entry: smooth,
      });
      // Ambas as entidades leem a câmera FINAL, inclusive após recolhimento por parede.
      operator.animate(c, camera, dt, {
        reducedMotion,
        action: actions.action,
        visualDt: dt ? Math.min(realDelta, 0.5) : 0,
      });
      surveyor?.animate(c, camera, dt);
      flatPlane.visible = transition.mode === "entering";
      if (transitionMask && flatPlane.visible)
        transitionMask.offset.set(
          Math.sin(time * 0.13) * 0.18,
          (time * 0.05) % 1,
        );
      flatPlane.material.opacity = 1 - smooth;
      flatPlane.scale.set(
        2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * 2 * camera.aspect,
        2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * 2,
        1,
      );
      flatPlane.rotation.set(-smooth * 0.8, smooth * 0.6, smooth * 0.08);
      const underwater =
        space.sea != null && camera.position.y < space.sea - 0.25;
      world.environment?.setCamera(camera, underwater, c.y);
      mount.classList.toggle("underwater", underwater);
      mount.style.setProperty(
        "--rupture",
        String(transition.mode === "entering" ? 1 - transition.progress : 0),
      );
      renderer.render(world.scene, camera);
      hudTime += dt;
      if (hudTime > 0.1) {
        hudTime = 0;
        nucleoHUD.update();
        morpherPanel.update();
        el(".dimension-suit").textContent = profileFor(state.progress).name;
        el(".dimension-actions").textContent = actions.label();
        el(".field-active").textContent = actions.activeLabel();
        el(".dimension-level").textContent =
          `NV ${getArchetypeLevel(state.progress)} · ${c.mode}${lock ? " · MIRA" : ""}`;
        el(".field-health").textContent =
          `VIDA ${Math.ceil(state.player.health ?? 0)}/${state.player.maxHealth ?? 0}`;
        el(".field-energy").textContent =
          `ENERGIA ${Math.ceil(state.player.energy ?? 100)}/${state.player.maxEnergy ?? 100}`;
        // As barras variam; a identidade da ficha não é um carrossel de humor.
        const hpRatio =
            (state.player.health ?? 0) /
            Math.max(1, state.player.maxHealth ?? 100),
          energyRatio =
            (state.player.energy ?? 100) /
            Math.max(1, state.player.maxEnergy ?? 100);
        mount.style.setProperty("--hp", `${clamp(hpRatio, 0, 1) * 100}%`);
        mount.style.setProperty("--en", `${clamp(energyRatio, 0, 1) * 100}%`);
        el(".dimension-flight").textContent =
          `ALT ${(space.sea == null ? c.y : Math.max(0, c.y - space.sea)).toFixed(1)} m   PROF ${Math.max(0, space.sea != null ? space.sea - c.y : 0).toFixed(1)} m   VEL ${(c.speed * 3.6).toFixed(0)} km/h`;
        el(".dimension-heading").textContent =
          `N  ·  ${(((Math.round((orbit.yaw * 180) / Math.PI) % 360) + 360) % 360).toString().padStart(3, "0")}°  ·  S`;
        const bearings = world.layout.pois.map((p) =>
          navigationBearing(c.x, c.z, orbit.yaw, p),
        );
        for (const b of bearings)
          landmarkRows.get(b.poi.id).textContent =
            `${b.poi.code} ${b.poi.short} ${b.arrow} ${Math.round(b.distance)}m`;
        const ahead = bearings
          .filter((b) => Math.abs(b.delta) < Math.PI * 0.36 && b.distance > 5)
          .sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta))[0];
        if (ahead)
          el(".dimension-heading").textContent +=
            `  |  ${ahead.poi.code} ${ahead.poi.short} ${Math.round(ahead.distance)}m`;
        el(".dimension-performance").textContent =
          `${fps} FPS · ${renderer.info.render.calls} DRAWS · ${(renderer.info.render.triangles / 1000).toFixed(1)}K TRI · ${(world.chunks ?? []).filter((ch) => ch.group.visible).length}/${world.chunks?.length ?? 0} SETORES`;
        el(".dimension-prompt").textContent = stations.prompt(c);
        const goal = wayfinding.objective(c);
        let objective =
          stations.objective?.(c) ??
          `${goal.label} · ${Math.round(goal.distance)} m`;
        if (c.orbital && space.fields?.length) {
          const { field, distance } = nearestField(c, space.fields);
          objective = `ÓRBITA · ${field.name.toUpperCase()} · ${Math.round(distance)} m`;
        }
        const pinned = consoleHUD.objective();
        el(".objective-source").textContent = pinned ? "NO VISOR" : "BALIZA";
        const goalText = el(".field-goal");
        goalText.textContent = pinned ?? objective;
        goalText.title = goalText.textContent;
        el(".dimension-capability").textContent =
          space.traversal?.fly && space.traversal?.dive
            ? "Travessia de Ooo · F alterna voo; espaço / Ctrl sobem e descem no ar e na água. Shift corre ou acelera."
            : profileFor(state.progress).fly
              ? `F · voo | espaço / ctrl · altitude${space.orbit ? ` | órbita a ${space.orbit.enter} m` : ""}`
              : profileFor(state.progress).dive
                ? "Maré Astral · mergulho livre | espaço / ctrl · profundidade"
                : "E + avançar · escalar encosta | nado de superfície";
      }
    }
    function disposeTree(root) {
      const geometries = new Set(),
        materials = new Set(),
        textures = new Set();
      root.traverse((o) => {
        if (o.geometry) geometries.add(o.geometry);
        for (const m of Array.isArray(o.material)
          ? o.material
          : o.material
            ? [o.material]
            : []) {
          materials.add(m);
          for (const value of Object.values(m))
            if (value?.isTexture) textures.add(value);
        }
      });
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures)
        if (!world.environment?.textures?.includes(t)) t.dispose();
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      masterMorpher.dispose();
      morpherPanel.dispose();
      consoleHUD.dispose();
      nucleoHUD.dispose();
      trailTrack.replaceChildren();
      notice.textContent = "";
      listener.abort();
      reset();
      surveyor?.dispose();
      operator.dispose();
      store.dispose();
      world.environment?.dispose();
      disposeTree(world.scene);
      renderer.dispose();
      renderer.forceContextLoss();
      landmarkList.replaceChildren();
      renderer.domElement.remove();
      mount.classList.remove("underwater");
    }
    return {
      sectorId: sector.id,
      selectLandmark(id) {
        if (id) landmarkRows.get(id)?.click();
      },
      frame,
      dispose,
      controller,
      resonator,
      // O manager intercepta Esc antes do teclado do mundo. Fechar somente
      // a camada que está em foco: caderno → encaixe → retorno ao 2D.
      closeFieldPanel: () => consoleHUD.close() || nucleoHUD.closeSelector(),
      masterMorpher,
      actions,
      camera,
      world,
      operator,
      surveyor,
      orbit,
      get stats() {
        return {
          calls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          fps,
        };
      },
    };
  } catch (error) {
    consoleHUD?.dispose();
    nucleoHUD?.dispose();
    masterMorpher?.dispose();
    morpherPanel?.dispose();
    listener.abort();
    surveyor?.dispose();
    operator?.dispose();
    store?.dispose();
    world?.environment?.dispose();
    world?.scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of Array.isArray(o.material)
        ? o.material
        : o.material
          ? [o.material]
          : [])
        m.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
    mount.querySelector(".dimension-landmark-list")?.replaceChildren();
    mount.querySelector(".dimension-trail-track")?.replaceChildren();
    renderer.domElement.remove();
    throw error;
  }
}
