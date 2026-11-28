import { fieldIdentity, fieldSeal, syncPortrait } from "./field-identity.js";
import { SPATIAL_SECTORS } from "./sector-registry.js";
import { createRuptureBridge, RUPTURE_ID, requestRupture, canRequestRupture } from "./rupture.js";
import { MARE_MISSION } from './mare-mission-model.js';
import { DimensionManager } from "./dimension-manager.js";
import { ensureHealth } from "../game/health.js";

export function initDimensionModule({
  state,
  clearInput,
  canEnter,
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
  entry.title = "Sandbox dimensional opcional. Não substitui o mapa 2D.";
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
    portrait.dataset.decoded = String(portrait.complete && portrait.naturalWidth > 0);
  };
  portrait.addEventListener("load", showPortrait);
  portrait.addEventListener("error", showPortrait);
  function syncArrival() {
    const identity = fieldIdentity(state);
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
        step: { base: 96, top: 62, gain: 0.012, hz: 0.16, voices: 1, type: "triangle" },
        transform: { base: 165, top: 810, gain: .025, hz: .64, voices: 2, type: "triangle" },
        revert: { base: 620, top: 145, gain: .02, hz: .55, voices: 2, type: "sine" },
        scan: { base: 460, top: 700, gain: .019, hz: .25, voices: 1, type: "sine" },
        swing: { base: 195, top: 65, gain: .014, hz: .11, voices: 1, type: "triangle" },
        contact: { base: 540, top: 104, gain: .026, hz: .19, voices: 2, type: "sine" },
        skill: { base: 210, top: 82, gain: .021, hz: .22, voices: 2, type: "triangle" },
        pillar: { base: 320, top: 640, gain: 0.028, hz: 0.7, voices: 2, type: "sine" },
        anchor: { base: 180, top: 720, gain: 0.032, hz: 1.2, voices: 3, type: "sine" },
        rupture: { base: 110, top: 440, gain: 0.035, hz: 1.4, voices: 3, type: "sine" },
        lantern: { base: 520, top: 780, gain: 0.02, hz: 0.5, voices: 2, type: "triangle" },
        crate: { base: 140, top: 90, gain: 0.03, hz: 0.22, voices: 1, type: "triangle" },
        shrine: { base: 240, top: 960, gain: 0.03, hz: 1.6, voices: 3, type: "sine" },
      };
      const preset = presets[kind] ?? presets.anchor;
      for (let i = 0; i < preset.voices; i++) {
        const oscillator = audio.createOscillator(),
          gain = audio.createGain();
        oscillator.type = preset.type;
        oscillator.frequency.setValueAtTime(
          preset.base * [1, 1.5, 2][i],
          now,
        );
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
  const manager = new DimensionManager({
    state,
    clearInput,
    canEnter,
    createWorld: async (options) => {
      if (options.reason === MARE_MISSION) {
        const { createMareMission } = await import('./mare-mission.js');
        return createMareMission({ ...options, mount: root, save,
          complete: () => { requestRupture(state); save(); },
        });
      }
      const [{ createSpatialWorld }, arrival] = await Promise.all([
        import("./runtime.js"),
        sectors.enter(options.reason, state),
      ]);
      ensureHealth(state.player, state.progress);
      root.dataset.narrative = String(options.reason === RUPTURE_ID);
      root.querySelector(".dimension-rupture span").textContent =
        options.reason === RUPTURE_ID
          ? "INTERFERÊNCIA DO OPERADOR NULO · MEMÓRIA E RETORNO PRESERVADOS"
          : "ESPAÇO TRIDIMENSIONAL DESBLOQUEADO";
      return createSpatialWorld({
        ...options,
        ...arrival,
        mount: root,
        sourceCanvas: canvas,
        sound,
        developerTools,
        onAnchor: () => save(),
        onLoadoutChange: () => save(),
      });
    },
    changed: (m) => {
      root.hidden = !m.active;
      entry.disabled = m.active;
      root.dataset.mode = m.mode;
      document.body.classList.toggle("dimension-active", m.active);
      document.body.classList.toggle(
        "dimension-entering",
        m.mode === "entering",
      );
      if (m.mode === "loading") {
        syncArrival();
        root.style.setProperty("--rupture", "1");
        root.querySelector(".dimension-rupture span").textContent = "AGUARDANDO O SINAL DO OUTRO LADO";
        focusBefore = document.activeElement;
        error.hidden = true;
        root.querySelector(".dimension-rupture strong").textContent =
          "SINTONIZANDO COORDENADAS";
      }
      if (m.mode === "entering") {
        root.querySelector(".dimension-rupture strong").textContent =
          "CONTENÇÃO DIMENSIONAL ROMPIDA";
        sound("rupture");
      }
      if (m.mode === "3d") {
        root
          .querySelector(".dimension-viewport canvas")
          ?.focus({ preventScroll: true });
      }
      if (m.mode === "2d") {
        if (m.error) {
          error.textContent = m.error;
          error.hidden = false;
        }
        focusBefore?.focus?.({ preventScroll: true });
        audio?.suspend().catch(() => {});
      }
    },
  });
  const rupture = createRuptureBridge({
    state,
    manager,
    save,
    emit: (detail) =>
      window.dispatchEvent(
        new CustomEvent("bloco404:rupture-phase", { detail }),
      ),
  });
  entry.onclick = () => manager.enter({ reason: "sandbox" });
  root.querySelector(".dimension-exit").onclick = () => manager.exit();
  // Public debug/event entry point: eligibility and transactional guards still apply.
  window.addEventListener("bloco404:rupture", () =>
    manager.enter({ reason: "rupture-event" }),
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (manager.active && e.code === "Escape") {
        e.preventDefault();
        if (e.repeat || manager.runtime?.closeFieldPanel?.()) { e.stopImmediatePropagation(); return; }
        manager.exit();
      }
    },
    { capture: true },
  );
  window.__dimension404 = manager;
  return {
    manager,
    tickRupture: () => {
      if (state.progress.mareMissionRequested && !manager.active && manager.canEnter() && canRequestRupture(state)) {
        state.progress.mareMissionRequested = false;
        save();
        manager.enter({ reason: MARE_MISSION });
      }
      rupture.tick();
    },
    setAvailable(available) {
      entry.hidden = !available;
    },
  };
}
