import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  EXPEDITION,
  newExpedition,
  expeditionPort,
} from "../js/dimension/expedition.js";
import { RUPTURE_ID } from "../js/dimension/rupture.js";
import { SPATIAL_SECTORS } from "../js/dimension/sector-registry.js";
import { FIELD_STRIPS } from "../js/dimension/pose-library.js";
import { createOperatorActions } from "../js/dimension/operator-actions.js";
import { operatorPlayback } from "../js/dimension/sprite-operator.js";
import { SpatialController } from "../js/dimension/controller.js";
import { flatGroundFrame } from "../js/engine/operator-ground.js";
import { getDerivedStats } from "../js/game/rpg.js";
import { getInteractionPrompt } from "../js/game/interactions.js";
import { getModuleInteractionPrompt } from "../js/game/module-interactions.js";
import { tryBasicAttack } from "../js/game/combat.js";
import { updateAbilities } from "../js/game/abilities.js";
import { input } from "../js/engine/input.js";
import { state } from "../js/game/state.js";
import { GROUND_STRIPS } from "../js/data/operator-ground-strips.js";
test("portos separados: clareira sem Baía, sem copiar arquivo nem expor Baía/Fenda ao visitante", async () => {
  const one = newExpedition(),
    two = newExpedition();
  assert.equal(one.save, undefined);
  assert.equal(one.progress.mareMission, undefined);
  const { sector, spawn } = await expeditionPort.enter(EXPEDITION, one);
  assert.equal(sector.id, "terra_de_ooo");
  assert.equal(spawn, sector.spawns.clareira);
  for (const id of [RUPTURE_ID, "rupture-event", "sandbox", "terra_de_ooo"])
    await assert.rejects(expeditionPort.enter(id, one));
  await assert.rejects(SPATIAL_SECTORS.enter(EXPEDITION, one));
  await assert.rejects(SPATIAL_SECTORS.enter(sector.id, one));
  one.progress.inventory.push("selo");
  one.progress.flags.teste = true;
  one.player.energy = 1;
  assert.deepEqual(two, newExpedition());
});
test("dez folhas com URL carimbada; Canvas e WebGL compartilham registro, quatro direções e oito tempos sem trocar o pé", () => {
  assert.equal(Object.keys(GROUND_STRIPS).length, 10);
  const { progress, player } = newExpedition();
  player.nucleoForm = "forma_bruta";
  for (const facing of ["left", "up", "right", "down"]) {
    for (const clip of ["idle", "walk", "boost", "basic"]) {
      player.facing = facing;
      player.moving = clip === "walk" || clip === "boost";
      player.groundRunning = clip === "boost";
      const beats = new Set();
      for (let i = 0; i < 8; i++) {
        player.groundTravel = i / 2.25;
        player.combat =
          clip === "basic"
            ? { style: progress.archetype, duration: 1, timeLeft: 1 - i / 8 }
            : null;
        const f = flatGroundFrame(
          progress,
          player,
          clip === "walk" ? 0 : i / 3.4,
          null,
        );
        assert.equal(FIELD_STRIPS[f.page].skin, "civil");
        assert.equal(f.flip, facing === "left");
        assert.match(f.url, /\/restauro-[^/]+\.png\?arte=[0-9a-f]{12}$/);
        const png = readFileSync(new URL(f.url));
        assert.equal(png.readUInt32BE(20), 256 * f.rows);
        beats.add(f.beat);
      }
      assert.equal(beats.size, 8);
    }
  }
  player.nucleoForm = null;
  player.equippedSuit = "mare";
  assert.equal(
    FIELD_STRIPS[flatGroundFrame(progress, player, 0, null).page].skin,
    "civil",
  );
  assert.equal(
    flatGroundFrame(progress, player, 0, { id: "golpe_ruptura" }),
    null,
  );
});
test("corrida contínua de Ooo tem frase de impulso após o dash; E não vira golpe, eco, cartucho ou postura fora de terra", async () => {
  const s = newExpedition(),
    { sector, spawn } = await expeditionPort.enter(EXPEDITION, s),
    c = new SpatialController(s, sector.space, spawn);
  for (let i = 0; i < 40; i++)
    c.step(1 / 60, {
      keys: new Set(["KeyD", "ShiftLeft"]),
      pressed: new Set(i === 0 ? ["ShiftLeft"] : []),
    });
  assert(c.running && !c.dash);
  assert.equal(operatorPlayback(s.progress, s.player, c, null).clip, "boost");
  const gesture = { id: "interact", duration: 0.7, remaining: 0.4 };
  Object.assign(c, { running: false, speed: 0, grounded: true });
  let p = operatorPlayback(s.progress, s.player, c, gesture);
  assert.deepEqual([p.clip, p.effect, p.skin], ["interact", null, "civil"]);
  Object.assign(c, { mode: "SUBMERSO", speed: 3 });
  p = operatorPlayback(s.progress, s.player, c, gesture);
  assert.deepEqual([p.clip, p.effect], ["dive", null]);
});
test("troca de kit: Domínio não herda preparação, marreta, gasto de forma nem sensor Bio; R escolhe somente um alvo compatível", () => {
  const { player, progress } = newExpedition();
  Object.assign(state, { player, progress, actors: [], objects: [] });
  Object.assign(player, {
    x: 4,
    y: 4,
    nucleoForm: "forma_bruta",
    nucleoRuntime: { remaining: 20 },
    ability: {
      cast: { id: "pancada_quebra", timeLeft: 0 },
      queuedSmash: { timeLeft: 0.5 },
      effect: { id: "transformacao_10x", timeLeft: 2 },
      cooldowns: {},
    },
  });
  state.world.currentMap = {
    layout: Array.from({ length: 16 }, () => Array(16).fill(0)),
  };
  assert.equal(getDerivedStats(progress, player).formId, null);
  updateAbilities(0);
  assert.equal(player.ability.cast, null);
  assert.equal(player.ability.effect, null);
  assert.equal(player.combat, undefined);
  assert(
    tryBasicAttack({
      player,
      progress,
      map: state.world.currentMap,
      targets: [],
      point: { x: 5, y: 4 },
    }),
  );
  assert.equal(player.nucleoRuntime.remaining, 20);
  assert.equal(player.ability.lastMessage, undefined);
  const x = createOperatorActions({ progress, player });
  assert(x.basic({ yaw: 0 }));
  assert.equal(x.activeLabel(), "ATAQUE BÁSICO");
  assert.equal(x.action.style, "palm");
  const obj = (id, label, x) => ({ id, x, y: 4, moduleSystem: { id, label } });
  state.objects = [
    obj("private", "ERRADO", 4),
    obj("metro_navigation_core", "LER METRÔ", 4.4),
  ];
  assert.equal(getModuleInteractionPrompt(), "LINHA • LER FREQUÊNCIA");
  const gate = {
    kind: "object",
    data: {
      id: "lacre",
      gate: {
        anyOf: [{ arquetipo: progress.archetype }],
        requiresFlag: "scan_lacre",
        diagnosisArchetype: progress.archetype,
      },
    },
  };
  assert.equal(getInteractionPrompt(gate), "EXAMINAR • R: LER FREQUÊNCIA");
  state.objects = [];
  state.objects.push({
    id: "bio",
    x: 4,
    y: 4,
    gate: {
      diagnosisArchetype: "motor_bio_forja",
      scanFlag: "bio",
      scanMessage: "EXCLUSIVO FORJA",
    },
  });
  assert.equal(getModuleInteractionPrompt(), null);
  input.pressed.add("r");
  updateAbilities(0);
  input.pressed.clear();
  assert.equal(player.ability.effect.id, "postura_dominio");
  assert.equal(player.ability.reveal, null);
  assert.match(player.ability.lastMessage, /FREQUÊNCIA: NENHUM RASTRO/);
  assert.deepEqual(progress.flags, {});
});
