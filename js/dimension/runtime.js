import { createMasterMorpher } from "./master-morpher.js";
import { createMasterMorpherPanel } from "./master-morpher-ui.js";
import { createFieldConsole, FIELD_KEYS } from "./field-console.js";
import { createResonator } from "./resonator.js";
import { createNucleoHUD } from "./nucleo-hud.js";
import { createOperatorActions } from "./operator-actions.js";
import { createOrbitCamera } from "./orbit-camera.js";
import { ORBIT, STAR_FIELDS, nearestField } from "./orbit-zone.js";
import { navigationBearing } from "./sector-layout.js";
import * as T from "../vendor/three.module.js";
import { createSector } from "./sector-scene.js";
import { createWayfinding } from "./sector-wayfinding.js";
import { limiarBufferSize } from "./sprite-sampling.js";
import { createFootfall } from "./footfall.js";
import { createAtlasStore } from "./sprite-entity.js";
import { createSpriteOperator, createNexoSurveyor } from "./sprite-operator.js";
import { SpatialController } from "./controller.js";
import {
  PLATFORMS,
  terrainHeight,
  groundAt,
  profileFor,
  clamp,
} from "./sector-data.js";
import { getArchetypeLevel } from "../game/rpg.js";

export function createSpatialWorld({
  state,
  exit,
  fail,
  mount,
  sourceCanvas,
  onAnchor = () => {},
  onLoadoutChange = () => {},
  sound = () => {},
  developerTools = false,
}) {
  // Local facade: creative player/progress can never replace application refs.
  state = { ...state };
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
    "Setor Limiar tridimensional. Use WASD, espaço e arraste para olhar.",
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
    world = createSector({ state });
    const anchorPOI = world.layout.pois.find((p) => p.id === "limiar.anchor");
    // Trilha de pilares: orienta o caminho e responde visualmente ao E.
    const wayfinding = createWayfinding({
      scene: world.scene,
      heightAt: terrainHeight,
      state,
      trailMaterial: world.materials?.trail ?? null,
      sigilMap: world.materials?.sigilTexture ?? null,
    });
    const camera = new T.PerspectiveCamera(58, 1, 0.09, 720),
      controller = new SpatialController(state),
      orbit = createOrbitCamera(camera, world.cameraSolids);
    store = createAtlasStore();
    operator = createSpriteOperator({
      scene: world.scene,
      state,
      store,
      sound,
    });
    surveyor = createNexoSurveyor(world.scene, store);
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
    const mapContext = map.getContext("2d");
    const resonator = createResonator(world.scene);
    let noticeTime = 0;
    function report(message) {
      notice.textContent = message;
      noticeTime = 2.4;
    }
    const actions = createOperatorActions(state, report, (action) => {
      const hit = resonator.strike(controller, action);
      if (hit) {
        sound("contact");
        report(
          `RESSONADOR · IMPACTO ${hit.hits.join(" + ")}${hit.crit ? " · CRÍTICO" : ""} · ${hit.charge === 0 ? "RECALIBRANDO" : `CARGA ${hit.charge}/${resonator.capacity}`}`,
        );
      }
    });
    nucleoHUD = createNucleoHUD(mount, state, actions);
    consoleHUD = createFieldConsole({
      mount,
      state,
      controller,
      wayfinding,
      reset,
      canvas: renderer.domElement,
      survey: () => {
        drawMap();
        updateTrail(controller);
      },
      onEquip() {
        actions.syncSelection();
        if (!masterMorpher.active) onLoadoutChange();
      },
    });
    masterMorpher = createMasterMorpher(
      state,
      () => {
        reset();
        actions.reset();
        controller.actionBoost = 0;
        morpherPanel?.update();
        report(
          masterMorpher.active
            ? "MORFADOR MESTRE · TESTE ISOLADO · SAVE NORMAL PRESERVADO"
            : "MORFADOR DESATIVADO · OPERADOR E PROGRESSO RESTAURADOS",
        );
      },
      { laboratory: developerTools },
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
    function key(e, down) {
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
    for (const button of mount.querySelectorAll("[data-spatial-key]")) {
      const code = button.dataset.spatialKey;
      button.addEventListener(
        "pointerdown",
        (e) => {
          e.preventDefault();
          button.setPointerCapture(e.pointerId);
          if (!keys.has(code)) pressed.add(code);
          keys.add(code);
        },
        events,
      );
      button.addEventListener(
        "click",
        (e) => {
          if (e.detail === 0 && !consoleHUD.page) pressed.add(code);
        },
        events,
      );
      for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
        button.addEventListener(type, () => keys.delete(code), events);
    }
    const contextLost = (e) => {
      e.preventDefault();
      fail(new Error("Contexto WebGL perdido. Retorno seguro ao 2D."));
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
    const minimap = document.createElement("canvas");
    minimap.width = minimap.height = 144;
    const mc = minimap.getContext("2d"),
      image = mc.createImageData(144, 144);
    for (let z = 0; z < 144; z++)
      for (let x = 0; x < 144; x++) {
        const h = terrainHeight((x / 144 - 0.5) * 256, (z / 144 - 0.5) * 256),
          i = (z * 144 + x) * 4;
        const rgb =
          h < 0
            ? [39, 69, 96]
            : h < 3
              ? [161, 146, 128]
              : h > 18
                ? [158, 165, 169]
                : [93, 126, 118];
        for (let j = 0; j < 3; j++) image.data[i + j] = rgb[j];
        image.data[i + 3] = 255;
      }
    mc.putImageData(image, 0, 0);
    // Routes/POIs use the same authored registry as geometry and future lore hooks.
    for (const route of world.layout.routes.filter(
      (r) =>
        r.mode === "walk" || r.mode === "jump" || r.id === "harbor-channel",
    )) {
      mc.strokeStyle =
        route.mode === "water"
          ? "#aacad577"
          : route.mode === "jump"
            ? "#cda2de88"
            : "#e3d4b070";
      mc.lineWidth = 1;
      mc.setLineDash(route.mode === "walk" ? [] : [2, 2]);
      mc.beginPath();
      route.points.forEach(([x, z], i) => {
        const a = (x / 256 + 0.5) * 144,
          b = (z / 256 + 0.5) * 144;
        i ? mc.lineTo(a, b) : mc.moveTo(a, b);
      });
      mc.stroke();
    }
    mc.setLineDash([]);
    const landmarkList = el(".dimension-landmark-list"),
      landmarkRows = new Map();
    for (const poi of world.layout.pois) {
      const row = document.createElement("span");
      row.dataset.poiId = poi.id;
      row.style.color = poi.color;
      landmarkList.append(row);
      landmarkRows.set(poi.id, row);
    }

    // Trilha linear: quatro pilares e o núcleo, com o próximo destino em âmbar.
    const trailTrack = el(".dimension-trail-track"),
      trailNext = el(".dimension-trail-next"),
      trailPips = Array.from(
        { length: wayfinding.pylons.length + 1 },
        (_, i) => {
          const pip = document.createElement("span");
          pip.className = "dimension-trail-pip";
          pip.dataset.step = String(i + 1);
          if (i === wayfinding.pylons.length) pip.dataset.goal = "true";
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
    function drawMap() {
      if (controller.orbital) {
        const project = (n) => 72 + (n / ORBIT.extent) * 68;
        mapContext.fillStyle = "#14172c";
        mapContext.fillRect(0, 0, 144, 144);
        for (const beacon of [{ x: 0, z: 0, name: "LIMIAR" }, ...STAR_FIELDS]) {
          const x = project(beacon.x),
            z = project(beacon.z);
          mapContext.strokeStyle = beacon.color ? "#ac8bca" : "#7bbba8";
          mapContext.beginPath();
          mapContext.arc(x, z, beacon.radius ? 6 : 4, 0, Math.PI * 2);
          mapContext.stroke();
          mapContext.fillStyle = "#dadcf3";
          mapContext.textAlign = "center";
          mapContext.font = "8px monospace";
          mapContext.fillText(beacon.name.split(" ")[0], x, z + 12);
        }
        mapContext.fillStyle = "white";
        mapContext.fillRect(
          project(controller.x) - 1,
          project(controller.z) - 1,
          3,
          3,
        );
        return;
      }
      mapContext.drawImage(minimap, 0, 0);
      const dot = (x, z, color, r) => {
        mapContext.fillStyle = color;
        mapContext.beginPath();
        mapContext.arc(
          (x / 256 + 0.5) * 144,
          (z / 256 + 0.5) * 144,
          r,
          0,
          Math.PI * 2,
        );
        mapContext.fill();
      };
      for (const poi of world.layout.pois) {
        dot(poi.x, poi.z, poi.color, 4.2);
        mapContext.fillStyle = "#13283b";
        mapContext.textAlign = "center";
        mapContext.font = "bold 7px monospace";
        mapContext.fillText(
          poi.code,
          (poi.x / 256 + 0.5) * 144,
          (poi.z / 256 + 0.5) * 144 + 2.4,
        );
      }
      // Trilha do Limiar: linha guia e pilares acesos no minimapa.
      const route = wayfinding.trail.map((pad) => [
        pad.position.x,
        pad.position.z,
      ]);
      mapContext.strokeStyle = "#8df4d766";
      mapContext.lineWidth = 1.5;
      mapContext.beginPath();
      route.forEach(([rx, rz], i) => {
        const a = (rx / 256 + 0.5) * 144,
          b = (rz / 256 + 0.5) * 144;
        i ? mapContext.lineTo(a, b) : mapContext.moveTo(a, b);
      });
      mapContext.stroke();
      for (const pylon of wayfinding.dots())
        dot(
          pylon.x,
          pylon.z,
          pylon.on ? "#9cf7dc" : "#39505c",
          pylon.on ? 3.4 : 2.4,
        );
      // Adereços: o que ainda responde ao E aparece âmbar; o já usado, apagado.
      for (const prop of world.props?.dots?.() ?? [])
        dot(
          prop.x,
          prop.z,
          prop.on ? "#5b6a70" : prop.kind === "shrine" ? "#c3a0eb" : "#ffc887",
          prop.kind === "shrine" ? 2.8 : 2,
        );
      // Rota até o próximo objetivo: linha tracejada + anel pulsante.
      const goal = wayfinding.objective(controller);
      const gx = (goal.x / 256 + 0.5) * 144,
        gy = (goal.z / 256 + 0.5) * 144,
        px = (controller.x / 256 + 0.5) * 144,
        py = (controller.z / 256 + 0.5) * 144;
      mapContext.save();
      mapContext.setLineDash([3, 3]);
      mapContext.strokeStyle = "#ffd27a";
      mapContext.lineWidth = 1.2;
      mapContext.beginPath();
      mapContext.moveTo(px, py);
      mapContext.lineTo(gx, gy);
      mapContext.stroke();
      mapContext.restore();
      mapContext.strokeStyle = "#ffd27a";
      mapContext.lineWidth = 1.4;
      mapContext.beginPath();
      mapContext.arc(
        gx,
        gy,
        5 + Math.sin(Date.now() / 260) * 1.2,
        0,
        Math.PI * 2,
      );
      mapContext.stroke();
      dot(controller.x, controller.z, "white", 3);
      mapContext.strokeStyle = "white";
      const x = (controller.x / 256 + 0.5) * 144,
        z = (controller.z / 256 + 0.5) * 144;
      mapContext.beginPath();
      mapContext.moveTo(x, z);
      mapContext.lineTo(
        x - Math.sin(orbit.yaw) * 8,
        z - Math.cos(orbit.yaw) * 8,
      );
      mapContext.stroke();
    }
    // Entre pilar e adereço, responde o que estiver mais perto do operador.
    function nearestSignal(c) {
      if (Math.abs(c.y - groundAt(c.x, c.z, c.y + 0.4)) > 3.5) return null;
      const pylon = wayfinding.nearest(c),
        prop = world.props?.nearest(c) ?? null;
      if (!pylon) return prop ? { kind: "prop", target: prop } : null;
      if (!prop) return { kind: "pylon", target: pylon };
      const dPylon = Math.hypot(c.x - pylon.def.x, c.z - pylon.def.z),
        dProp = Math.hypot(c.x - prop.def.x, c.z - prop.def.z);
      return dPylon <= dProp
        ? { kind: "pylon", target: pylon }
        : { kind: "prop", target: prop };
    }
    function signalPrompt(c) {
      const signal = nearestSignal(c);
      if (!signal) return "";
      return signal.kind === "pylon"
        ? wayfinding.prompt(c)
        : (world.props?.prompt(c) ?? "");
    }
    function interact() {
      actions.presentInteraction();
      const c = controller;
      const signal = nearestSignal(c);
      const pylon =
        signal?.kind === "pylon" ? wayfinding.activate(signal.target) : null;
      if (pylon) {
        const p = wayfinding.progress;
        sound("pillar");
        report(
          p.complete
            ? "NÚCLEO DE ÂNCORA ACESO · os quatro pilares abriram o caminho."
            : `PILAR ${p.lit}/${p.total} ACESO · a runa aponta para o núcleo.`,
        );
        return;
      }
      // Adereços do lote 11: lanterna acende, caixote abre, estátua desperta.
      const prop =
        signal?.kind === "prop" ? world.props.activate(signal.target) : null;
      if (prop) {
        const { kind } = prop.def;
        sound(
          kind === "crate" ? "crate" : kind === "shrine" ? "shrine" : "lantern",
        );
        const seen = `${world.props.lit}/${world.props.total}`;
        report(
          kind === "lantern"
            ? `LANTERNA ACESA · ${seen} sinais do Limiar.`
            : kind === "crate"
              ? `CAIXOTE ABERTO · suprimentos recuperados · ${seen} sinais do Limiar.`
              : "ESTÁTUA DESPERTA · a runa do Limiar reconhece o operador.",
        );
        return;
      }
      const nearAnchor =
        Math.hypot(c.x - anchorPOI.x, c.z - anchorPOI.z) < 5 &&
        Math.abs(c.y - terrainHeight(anchorPOI.x, anchorPOI.z)) < 4;
      const nearBoat =
        Math.hypot(c.x - world.boat.position.x, c.z - world.boat.position.z) <
          5 && Math.abs(c.y) < 7;
      if (c.boating) {
        const bx = c.x + Math.cos(c.yaw) * 3,
          bz = c.z - Math.sin(c.yaw) * 3;
        c.boating = false;
        if (Math.hypot(c.x + 16, c.z - 65) < 7) {
          c.x = -16;
          c.z = 62;
          c.y = PLATFORMS.find((p) => p.id === "pier").top;
        } else {
          c.x = clamp(bx, -124, 124);
          c.z = clamp(bz, -124, 124);
          c.y = Math.max(0.5, groundAt(c.x, c.z));
        }
        c.vy = 0;
      } else if (nearAnchor) {
        state.progress.flags ??= {};
        state.progress.flags.dimensionalAnchorStabilized = true;
        if (!masterMorpher.active) onAnchor();
        sound("anchor");
        report("ÂNCORA ESTABILIZADA · retorno ao 2D disponível");
      } else if (nearBoat) {
        c.boating = true;
        c.flying = false;
        c.x = world.boat.position.x;
        c.z = world.boat.position.z;
        c.y = 0.65;
      }
    }
    function frame(dt, transition) {
      if (disposed) return;
      const wallTime = performance.now();
      const realDelta = Math.max(0, (wallTime - lastWallTime) / 1000);
      lastWallTime = wallTime;
      dt = document.hidden || consoleHUD.page ? 0 : clamp(dt, 0, 0.05);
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
      masterMorpher.update();
      if (transition.mode === "3d" && !consoleHUD.page) {
        actions.update(dt);
        if (pressed.has("KeyR")) actions.select();
        if (pressed.has("KeyT")) actions.transform();
        if (pressed.has("KeyX")) actions.basic(controller);
        if (pressed.has("KeyJ")) actions.trigger("primary", controller);
        if (pressed.has("KeyK")) actions.trigger("secondary", controller);
        if (pressed.has("KeyL")) actions.trigger("signature", controller);
        if (pressed.has("KeyQ")) lock = !lock;
        if (pressed.has("KeyE")) interact();
        orbit.input(
          dt,
          lock
            ? Math.atan2(controller.x - anchorPOI.x, controller.z - anchorPOI.z)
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
      resonator.update(dt, time, reducedMotion);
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
        stature: state.player.nucleoForm === "forma_bruta" ? 1.28 : 1,
        entry: smooth,
      });
      // Ambas as entidades leem a câmera FINAL, inclusive após recolhimento por parede.
      operator.animate(c, camera, dt, {
        reducedMotion,
        action: actions.action,
        visualDt: dt ? Math.min(realDelta, 0.5) : 0,
      });
      surveyor.animate(c, camera, dt);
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
      const underwater = camera.position.y < -0.25;
      world.environment.setCamera(camera, underwater, c.y);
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
          `NV ${getArchetypeLevel(state.progress)} · ${c.mode}${lock ? " · MIRA: ÂNCORA" : ""}`;
        el(".field-health").textContent =
          `VIDA ${Math.ceil(state.player.health ?? 0)}/${state.player.maxHealth ?? 0}`;
        el(".field-energy").textContent =
          `ENERGIA ${Math.ceil(state.player.energy ?? 100)}/${state.player.maxEnergy ?? 100}`;
        // Retrato do operador: muda com o estado real do jogador.
        const hpRatio =
            (state.player.health ?? 0) /
            Math.max(1, state.player.maxHealth ?? 100),
          energyRatio =
            (state.player.energy ?? 100) /
            Math.max(1, state.player.maxEnergy ?? 100),
          mood =
            hpRatio < 0.34
              ? "ferido"
              : energyRatio < 0.22
                ? "cansado"
                : lock || c.speed > 4.4
                  ? "alerta"
                  : "neutro",
          portrait = el(".dimension-portrait"),
          portraitSrc = `/assets/sprites/operador/operador-${mood}.png`;
        mount.style.setProperty("--hp", `${clamp(hpRatio, 0, 1) * 100}%`);
        mount.style.setProperty("--en", `${clamp(energyRatio, 0, 1) * 100}%`);
        if (portrait && portrait.getAttribute("src") !== portraitSrc)
          portrait.src = portraitSrc;
        el(".dimension-flight").textContent =
          `ALT ${Math.max(0, c.y).toFixed(1)} m   PROF ${Math.max(0, -c.y).toFixed(1)} m   VEL ${(c.speed * 3.6).toFixed(0)} km/h`;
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
          `${fps} FPS · ${renderer.info.render.calls} DRAWS · ${(renderer.info.render.triangles / 1000).toFixed(1)}K TRI · ${world.chunks.filter((ch) => ch.group.visible).length}/64 SETORES`;
        const anchorDistance = Math.hypot(c.x - anchorPOI.x, c.z - anchorPOI.z),
          boatDistance = Math.hypot(
            c.x - world.boat.position.x,
            c.z - world.boat.position.z,
          );
        el(".dimension-prompt").textContent = c.boating
          ? "E · DESEMBARCAR"
          : anchorDistance < 5 &&
              Math.abs(c.y - terrainHeight(anchorPOI.x, anchorPOI.z)) < 4
            ? "E · ESTABILIZAR NÚCLEO DE ÂNCORA"
            : signalPrompt(c) ||
              (boatDistance < 5 && Math.abs(c.y) < 7
                ? "E · PILOTAR EMBARCAÇÃO"
                : Math.hypot(
                      c.x - resonator.target.x,
                      c.y + 1 - resonator.target.y,
                      c.z - resonator.target.z,
                    ) < 5 && !c.flying
                  ? "Ressonador · aproxime-se e golpeie com X"
                  : "");
        const goal = wayfinding.objective(c);
        let objective = state.progress.flags?.dimensionalAnchorStabilized
          ? "Âncora estável · explore o setor"
          : `${goal.label} · ${Math.round(goal.distance)} m`;
        if (c.orbital) {
          const { field, distance } = nearestField(c);
          objective = `ÓRBITA · ${field.name.toUpperCase()} · ${Math.round(distance)} m`;
        }
        el(".field-goal").textContent = consoleHUD.objective() ?? objective;
        el(".dimension-capability").textContent = profileFor(state.progress).fly
          ? `F · voo | espaço / ctrl · altitude | órbita a ${ORBIT.enter} m`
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
        if (!world.environment.textures.includes(t)) t.dispose();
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
      surveyor.dispose();
      operator.dispose();
      store.dispose();
      world.environment.dispose();
      disposeTree(world.scene);
      renderer.dispose();
      renderer.forceContextLoss();
      landmarkList.replaceChildren();
      renderer.domElement.remove();
      mount.classList.remove("underwater");
    }
    return {
      frame,
      dispose,
      controller,
      resonator,
      closeFieldPanel: consoleHUD.close,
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
    world?.environment.dispose();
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
