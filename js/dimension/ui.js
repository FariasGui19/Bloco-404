import { fieldIdentity, fieldSeal, syncPortrait } from "./field-identity.js";
import { EXPEDITION, expeditionPort, newExpedition } from "./expedition.js";
import { SPATIAL_SECTORS } from "./sector-registry.js";
import {
  createRuptureBridge,
  RUPTURE_ID,
  requestRupture,
  canRequestRupture,
} from "./rupture.js";
import { MARE_MISSION } from "./mare-mission-model.js";
import { DimensionManager } from "./dimension-manager.js";
import { ensureHealth } from "../game/health.js";

export function initDimensionModule({
  state,
  clearInput = () => {},
  canEnter,
  canVisit = () => false,
  save,
  canvas,
  developerTools = false,
  sectors = SPATIAL_SECTORS,
}) {
  for (const file of ["dimension", "limiar-field", "field-codex"]) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = new URL(`../../css/${file}.css`, import.meta.url).href;
    document.head.append(link);
  }
  const entry = document.createElement("button");
  entry.id = "dimension-entry";
  entry.type = "button";
  entry.hidden = true;
  entry.textContent = "◇ 3D // SETOR LIMIAR";
  const sandboxTitle =
    "Treinamento 3D opcional. Terra de Ooo abre após concluir a Baía com a Lâmina do Domínio.";
  entry.title = sandboxTitle;
  document.body.append(entry);
  const root = document.createElement("section");
  root.id = "dimension-root";
  root.hidden = true;
  root.setAttribute("aria-label", "Campo tridimensional");
  root.innerHTML = `<div class="dimension-viewport"></div><div class="dimension-scanlines" aria-hidden="true"></div>
 <header class="dimension-header"><div class="field-brand"><i aria-hidden="true">◇</i><div><small>B404 / CARTOGRAFIA</small><b>Campo dimensional</b></div></div><div class="dimension-settings"><details class="field-help"><summary aria-label="Controles e telemetria">? <span>Guia</span></summary><article><b>Controles de campo</b><p>WASD · mover<br>Arraste · orbitar / roda · zoom<br>Espaço · pular / Shift · impulso<br>E · interagir / Q · mirar referência<br>X · ataque básico</p><p class="dimension-capability"></p><p class="dimension-actions"></p><hr><span class="dimension-heading"></span><p class="dimension-flight"></p><small class="dimension-performance"></small></article></details><button class="dimension-sound" type="button" aria-pressed="false">ÁUDIO: OFF</button><label><select class="dimension-quality" aria-label="Resolução 3D"><option value="0.6">60%</option><option value="0.85" selected>85%</option><option value="1">100%</option></select></label><button class="dimension-exit" type="button">ESC · 2D</button></div></header>
 <aside class="dimension-status"><div class="field-vital-row"><img class="dimension-portrait" alt="Retrato do operador" width="44" height="44"><div class="dimension-status-text"><small class="dimension-level"></small><strong class="dimension-suit"></strong><span class="field-active"></span></div></div><div class="dimension-vitals"><span class="field-health"></span> <span class="field-energy"></span></div><div class="field-bars" aria-hidden="true"><i></i><i></i></div></aside>
 <aside class="dimension-navigation" aria-label="Carta local"><canvas class="dimension-map" width="144" height="144" aria-label="Carta dos marcos do setor e posição do operador"></canvas><div class="dimension-trail"><span class="dimension-trail-label">Trilha local</span><div class="dimension-trail-track" aria-hidden="true"></div><span class="dimension-trail-next"></span></div><div class="dimension-landmark-list" aria-label="Marcos do setor"></div><small class="chart-caption" aria-live="polite"></small></aside>
 <div class="dimension-rupture" role="status"><i class="arrival-seal" aria-hidden="true">${fieldSeal(state.progress.archetype)}</i><small>FREQUÊNCIA 66.6 // DESCOMPRESSÃO</small><strong>CONTENÇÃO DIMENSIONAL ROMPIDA</strong><span>ESPAÇO TRIDIMENSIONAL DESBLOQUEADO</span></div>
 <aside class="dimension-objective"><small class="objective-source">BALIZA</small><strong class="field-goal">Localizando baliza…</strong><div class="dimension-prompt" role="status"></div></aside>
 <p class="dimension-notice" role="status" aria-live="polite"></p>
 <nav class="field-dock" aria-label="Instrumentos de campo"><button type="button" data-field="cargo" aria-haspopup="dialog"><kbd>I</kbd> Inventário</button><button type="button" data-field="tree" aria-haspopup="dialog"><kbd>P</kbd> Progressão</button><button type="button" data-field="routes" aria-haspopup="dialog"><kbd>M</kbd> Missões</button></nav>
 <nav class="dimension-touch" aria-label="Controles de toque"><div><button data-spatial-key="KeyW">↑</button><button data-spatial-key="KeyA">←</button><button data-spatial-key="KeyS">↓</button><button data-spatial-key="KeyD">→</button></div><div><button data-spatial-key="Space">SUBIR</button><button data-spatial-key="ControlLeft">DESCER</button><button data-spatial-key="KeyF">VOO</button><button data-spatial-key="ShiftLeft">TURBO</button><button data-spatial-key="KeyE">AÇÃO</button></div></nav><nav class="dimension-combat-touch" aria-label="Habilidades e transformação"><button data-spatial-key="KeyX">X · GOLPE</button><button data-spatial-key="KeyJ">J · AÇÃO</button><button data-spatial-key="KeyK">K · LEITURA</button><button data-spatial-key="KeyL">L · ESPECIAL</button><button data-spatial-key="KeyT">T · ATIVAR</button><button hidden disabled data-spatial-key="KeyR">R · Selecionar</button></nav>`;
  document.body.append(root);
  const portrait = root.querySelector(".dimension-portrait");
  const showPortrait = () => {
    portrait.dataset.decoded = String(
      portrait.complete && portrait.naturalWidth > 0,
    );
  };
  portrait.addEventListener("load", showPortrait);
  portrait.addEventListener("error", showPortrait);
  function syncArrival(traveler = state) {
    const identity = fieldIdentity(traveler);
    root.dataset.kit = identity.id ?? "unknown";
    root.querySelector(".arrival-seal").innerHTML = fieldSeal(identity.id);
    syncPortrait(portrait, identity);
  }
  syncArrival();
  showPortrait();
  const error = document.createElement("p");
  error.id = "dimension-error";
  error.hidden = true;
  error.setAttribute("role", "alert");
  document.body.append(error);
  let audio = null,
    audioEnabled = false,
    focusBefore = null;
  function sound(kind) {
    if (!audioEnabled) return;
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      audio.resume().catch(() => {});
      const now = audio.currentTime;
      // Presets curtos: passo do operador, pilar ativado e âncora estável.
      const presets = {
        step: {
          base: 96,
          top: 62,
          gain: 0.012,
          hz: 0.16,
          voices: 1,
          type: "triangle",
        },
        transform: {
          base: 165,
          top: 810,
          gain: 0.025,
          hz: 0.64,
          voices: 2,
          type: "triangle",
        },
        revert: {
          base: 620,
          top: 145,
          gain: 0.02,
          hz: 0.55,
          voices: 2,
          type: "sine",
        },
        scan: {
          base: 460,
          top: 700,
          gain: 0.019,
          hz: 0.25,
          voices: 1,
          type: "sine",
        },
        swing: {
          base: 195,
          top: 65,
          gain: 0.014,
          hz: 0.11,
          voices: 1,
          type: "triangle",
        },
        contact: {
          base: 540,
          top: 104,
          gain: 0.026,
          hz: 0.19,
          voices: 2,
          type: "sine",
        },
        skill: {
          base: 210,
          top: 82,
          gain: 0.021,
          hz: 0.22,
          voices: 2,
          type: "triangle",
        },
        pillar: {
          base: 320,
          top: 640,
          gain: 0.028,
          hz: 0.7,
          voices: 2,
          type: "sine",
        },
        anchor: {
          base: 180,
          top: 720,
          gain: 0.032,
          hz: 1.2,
          voices: 3,
          type: "sine",
        },
        rupture: {
          base: 110,
          top: 440,
          gain: 0.035,
          hz: 1.4,
          voices: 3,
          type: "sine",
        },
        lantern: {
          base: 520,
          top: 780,
          gain: 0.02,
          hz: 0.5,
          voices: 2,
          type: "triangle",
        },
        crate: {
          base: 140,
          top: 90,
          gain: 0.03,
          hz: 0.22,
          voices: 1,
          type: "triangle",
        },
        shrine: {
          base: 240,
          top: 960,
          gain: 0.03,
          hz: 1.6,
          voices: 3,
          type: "sine",
        },
      };
      const preset = presets[kind] ?? presets.anchor;
      for (let i = 0; i < preset.voices; i++) {
        const oscillator = audio.createOscillator(),
          gain = audio.createGain();
        oscillator.type = preset.type;
        oscillator.frequency.setValueAtTime(preset.base * [1, 1.5, 2][i], now);
        oscillator.frequency.exponentialRampToValueAtTime(
          preset.top * [1, 1.25, 1.5][i],
          now + preset.hz,
        );
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(preset.gain, now + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + preset.hz + 0.4);
        oscillator.connect(gain);
        gain.connect(audio.destination);
        oscillator.start(now);
        oscillator.stop(now + preset.hz + 0.5);
      }
    } catch {
      /* Silent mode is always a valid fallback. */
    }
  }
  root.querySelector(".dimension-sound").onclick = (e) => {
    audioEnabled = !audioEnabled;
    e.currentTarget.setAttribute("aria-pressed", String(audioEnabled));
    e.currentTarget.textContent = audioEnabled ? "ÁUDIO: ON" : "ÁUDIO: OFF";
    if (audioEnabled) sound("rupture");
    else audio?.suspend().catch(() => {});
  };
  let selector = null,
    selectorLoading = false,
    eligible = false,
    visitorError = false;
  const ooo = sectors.describe?.("terra_de_ooo");
  let visit = null;
  const activeManager = () => visit ?? manager;
  const exitButton = root.querySelector(".dimension-exit");
  const background = [];
  const createWorld = async (options, free = false) => {
    const traveler = options.state;
    if (free && options.reason !== EXPEDITION)
      throw Error("Rota de visita indisponível.");
    if (options.reason === MARE_MISSION) {
      const { createMareMission } = await import("./mare-mission.js");
      return createMareMission({
        ...options,
        mount: root,
        save,
        complete: () => {
          requestRupture(state);
          save();
        },
      });
    }
    const [{ createSpatialWorld }, arrival] = await Promise.all([
      import("./runtime.js"),
      (free ? expeditionPort : sectors).enter(options.reason, traveler),
    ]);
    // Escape/contexto perdido durante import(): não montar o mundo cancelado.
    if (!traveler.world.dimensionActive) throw Error("Viagem cancelada.");
    ensureHealth(traveler.player, traveler.progress);
    root.dataset.sector = arrival.sector.id;
    root.dataset.narrative = String(options.reason === RUPTURE_ID);
    root.querySelector(".dimension-rupture span").textContent =
      options.reason === RUPTURE_ID
        ? "INTERFERÊNCIA DO OPERADOR NULO · MEMÓRIA E RETORNO PRESERVADOS"
        : free || options.reason === ooo?.id
          ? "TERRAS GRAMADAS · CHEGADA À CLAREIRA"
          : "ESPAÇO TRIDIMENSIONAL DESBLOQUEADO";
    return createSpatialWorld({
      ...options,
      ...arrival,
      mount: root,
      sourceCanvas: free ? undefined : canvas,
      sound,
      visiting: free,
      developerTools: !free && developerTools,
      ...(!free && { onAnchor: save, onLoadoutChange: save }),
    });
  };
  const changed = (m) => {
    root.hidden = !m.active;
    entry.disabled = m.active;
    root.dataset.mode = m.mode;
    document.body.classList.toggle("dimension-active", m.active);
    document.body.classList.toggle("dimension-entering", m.mode === "entering");
    if (m.mode === "loading") {
      selector?.close();
      delete root.dataset.sector;
      syncArrival(m.state);
      root.querySelector(".dimension-rupture small").textContent =
        m === visit
          ? "VISITA SEM ARQUIVO / COORDENADAS"
          : "FREQUÊNCIA 66.6 // DESCOMPRESSÃO";
      root.querySelector(".field-brand small").textContent =
        m === visit ? "EXPEDIÇÃO LIVRE / SEM SAVE" : "B404 / CARTOGRAFIA";
      root.style.setProperty("--rupture", "1");
      root.querySelector(".dimension-rupture span").textContent =
        "AGUARDANDO O SINAL DO OUTRO LADO";
      if (m !== visit) focusBefore = document.activeElement;
      exitButton.textContent =
        m === visit ? "ESC · VOLTAR AO MENU" : "ESC · 2D";
      if (m === visit) exitButton.focus({ preventScroll: true });
      error.hidden = true;
      visitorError = false;
      root.querySelector(".dimension-rupture strong").textContent =
        "SINTONIZANDO COORDENADAS";
    }
    if (m.mode === "entering") {
      root.querySelector(".dimension-rupture strong").textContent =
        ooo && root.dataset.sector === ooo.id
          ? "TERRA DE OOO"
          : "CONTENÇÃO DIMENSIONAL ROMPIDA";
      sound("rupture");
    }
    if (m.mode === "3d") {
      root
        .querySelector(".dimension-viewport canvas")
        ?.focus({ preventScroll: true });
    }
    if (m.mode === "2d") {
      if (m.error) {
        visitorError = m === visit;
        error.textContent = m.error;
        error.hidden = false;
      }
      if (m === visit) {
        visit = null;
        window.__dimension404 = manager;
        document.body.classList.remove("free-expedition");
        for (const el of background.splice(0)) el.inert = false;
      }
      focusBefore?.focus?.({ preventScroll: true });
      audio?.suspend().catch(() => {});
    }
  };
  const manager = new DimensionManager({
    state,
    clearInput,
    canEnter: () => !visit && (canEnter?.() ?? true),
    createWorld,
    changed,
  });
  // Antes de escolher um arquivo não existe loop 2D. Uma visita possui o seu
  // próprio RAF e manager efêmeros, inclusive durante a transição de saída.
  function startExpedition(button, poi = null) {
    if (
      visit ||
      manager.active ||
      selectorLoading ||
      selector?.open ||
      !canVisit()
    )
      return;
    const trip = new DimensionManager({
      state: newExpedition(),
      clearInput,
      changed,
      canEnter: () => visit === trip && canVisit(),
      createWorld: (opts) => createWorld(opts, true),
    });
    visit = trip;
    window.__dimension404 = trip;
    focusBefore = button;
    document.body.classList.add("free-expedition");
    for (const el of document.body.children) {
      if (el !== root && el !== error && !el.inert && el.tagName !== "SCRIPT") {
        el.inert = true;
        background.push(el);
      }
    }
    let last = performance.now();
    function frame(now) {
      if (visit !== trip) return;
      trip.tick((now - last) / 1000);
      last = now;
      if (trip.active) requestAnimationFrame(frame);
    }
    const entering = trip.enter({ reason: EXPEDITION });
    requestAnimationFrame(frame);
    if (poi)
      entering.then((ok) => {
        if (ok && visit === trip) trip.runtime?.selectLandmark?.(poi);
      });
  }
  for (const button of document.querySelectorAll("[data-ooo-expedition]"))
    button.addEventListener("click", () => startExpedition(button));
  const rupture = createRuptureBridge({
    state,
    manager,
    save,
    emit: (detail) =>
      window.dispatchEvent(
        new CustomEvent("bloco404:rupture-phase", { detail }),
      ),
  });
  // Antes da Baía, a entrada de um clique continua sendo o laboratório.
  // O fólio nunca é autoridade para desbloquear: enter() revalida o slot.
  async function chooseSector() {
    if (!ooo?.eligible?.(state.progress))
      return manager.enter({ reason: "sandbox" });
    if (selectorLoading || manager.active || !manager.canEnter()) return;
    selectorLoading = true;
    try {
      if (!selector) {
        const { createTravelFolio } = await import("./travel-folio.js");
        selector = document.createElement("dialog");
        selector.className = "ooo-selector";
        selector.setAttribute("aria-label", "Escolher destino tridimensional");
        document.body.append(selector);
        const close = () => selector.close();
        createTravelFolio(selector, {
          close,
          limiar() {
            close();
            manager.enter({ reason: "sandbox" });
          },
          async travel(poi) {
            close();
            if (await manager.enter({ reason: ooo.id }))
              manager.runtime?.selectLandmark?.(poi);
          },
        });
        selector.addEventListener("close", clearInput);
        // O teclado do jogo 2D não deve capturar direção/E enquanto o livro está aberto.
        for (const key of ["keydown", "keyup"])
          selector.addEventListener(key, (e) => e.stopPropagation());
      }
      if (
        !manager.active &&
        manager.canEnter() &&
        ooo.eligible(state.progress) &&
        !selector.open
      ) {
        clearInput();
        selector.showModal();
      }
    } catch (e) {
      error.textContent = "Não foi possível abrir a carta: " + e.message;
      error.hidden = false;
    } finally {
      selectorLoading = false;
    }
  }
  entry.onclick = chooseSector;
  exitButton.onclick = () => activeManager().exit();
  // Public debug/event entry point: eligibility and transactional guards still apply.
  window.addEventListener("bloco404:rupture", () =>
    manager.enter({ reason: "rupture-event" }),
  );
  window.addEventListener(
    "keydown",
    (e) => {
      const current = activeManager();
      if (current.active && e.code === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat && !current.runtime?.closeFieldPanel?.()) current.exit();
      }
    },
    { capture: true },
  );
  window.__dimension404 = manager;
  return {
    manager,
    startExpedition,
    get choosing() {
      return selector?.open === true;
    },
    tickRupture: () => {
      if (
        state.progress.mareMissionRequested &&
        !manager.active &&
        manager.canEnter() &&
        canRequestRupture(state)
      ) {
        state.progress.mareMissionRequested = false;
        save();
        manager.enter({ reason: MARE_MISSION });
      }
      rupture.tick();
    },
    setAvailable(available) {
      // Este aviso pertence ao menu, não ao Saguão do arquivo que acabou
      // de ser aberto. Erros do próprio retorno de campanha continuam visíveis.
      if (visitorError && !canVisit()) {
        error.hidden = true;
        visitorError = false;
      }
      entry.hidden = !available;
      const next = !!ooo?.eligible?.(state.progress);
      if ((!available || !next) && selector?.open) selector.close();
      if (next !== eligible) {
        eligible = next;
        entry.textContent = eligible
          ? "◇ 3D // ESCOLHER DESTINO"
          : "◇ 3D // SETOR LIMIAR";
        entry.title = eligible
          ? "Atlas de campo · Terra de Ooo ou Setor Limiar"
          : sandboxTitle;
        if (eligible) entry.setAttribute("aria-haspopup", "dialog");
        else entry.removeAttribute("aria-haspopup");
      }
    },
  };
}
