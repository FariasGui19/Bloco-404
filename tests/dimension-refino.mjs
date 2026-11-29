import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import * as T from "../js/vendor/three.module.js";
import { SpatialController } from "../js/dimension/controller.js";
import { createAtlasStore } from "../js/dimension/sprite-entity.js";
import {
  createSpriteOperator,
  operatorPlayback,
} from "../js/dimension/sprite-operator.js";
import { createOperatorActions } from "../js/dimension/operator-actions.js";
import { braceletReading } from "../js/dimension/nucleo-hud.js";
import {
  X10,
  fieldIdentity,
  fieldSeal,
  assetURL,
} from "../js/dimension/field-identity.js";
import { LIMIAR_SPACE as space } from "../js/dimension/sector-data.js";
import { createSector } from "../js/dimension/sector-scene.js";
import { createWayfinding } from "../js/dimension/sector-wayfinding.js";
import { limiarStations } from "../js/dimension/sectors/limiar-stations.js";
import { ARCHETYPE_KITS } from "../js/data/archetype-kits.js";
const state = (id, suit = null) => ({
  progress: {
    archetype: id,
    abilities: [ARCHETYPE_KITS[id].q, ARCHETYPE_KITS[id].r],
    archetypeProgress: { [id]: { level: 4 } },
  },
  player: { health: 100, energy: 90, maxEnergy: 100, equippedSuit: suit },
});
function rig(id, suit, spawn, missing = () => false) {
  const s = state(id, suit),
    controller = new SpatialController(s, space, spawn),
    camera = new T.PerspectiveCamera(),
    scene = new T.Scene();
  const store = createAtlasStore(() => ({
    set src(url) {
      if (missing(new URL(url).pathname)) return this.onerror();
      const f = readFileSync(new URL(url));
      this.width = f.readUInt32BE(16);
      this.height = f.readUInt32BE(20);
      this.onload();
    },
  }));
  const op = createSpriteOperator({ state: s, store, scene, sound() {} }),
    c = controller;
  const run = (n, keys = [], pressed = []) =>
    Array.from({ length: n }, (_, i) => {
      c.step(1 / 60, {
        keys: new Set(keys),
        pressed: new Set(i === 0 ? pressed : []),
      });
      camera.position.set(c.x, c.y + 2, c.z + 9);
      camera.lookAt(c.x, c.y + 1, c.z);
      op.animate(c, camera, 1 / 60, {
        reducedMotion: false,
        action: { remaining: 0 },
      });
      return {
        clip: op.display.clip,
        cell: op.display.cell,
        page: op.display.page,
        mode: c.mode,
        bridge: op.pose.transfer,
        marker: op.display.marker,
        wake: op.effects.wake.visible,
        y: c.y,
        z: c.z,
      };
    });
  return {
    c,
    s,
    op,
    run,
    dispose() {
      op.dispose();
      store.dispose();
      assert.equal(scene.children.length, 0);
    },
  };
}
test("mesmo slot com forma/efeito/recarga residual: só o dono usa cartucho, retrato e R", () => {
  const all = new Set();
  for (const [id, suit] of [
    ["mare_astral", "mare"],
    ["lamina_dominio_anciao", "dominio"],
    ["motor_bio_forja", "bio_forja"],
  ]) {
    const s = state(id, "outro"),
      p = s.player;
    Object.assign(p, {
      nucleoForm: "forma_bruta",
      nucleoRuntime: { remaining: 19, recharge: 7 },
      ability: { effect: { id: "transformacao_10x" } },
    });
    const serial = JSON.stringify(s),
      msg = [],
      actions = createOperatorActions(s, (v) => msg.push(v)),
      v = braceletReading(s, "forma_veloz");
    assert.equal(v.x10, false);
    assert.equal(v.assembling, false);
    assert.equal(v.mode, "relay");
    assert.equal(v.suited, false);
    assert.equal(v.active, null);
    assert.equal(v.selected, null);
    assert.equal(v.ratio, 0.9);
    assert(!fieldSeal(id).includes("dial-trace"));
    assert(!(actions.select() || actions.select("forma_veloz")));
    assert.deepEqual(actions.available(), []);
    assert.equal(actions.action.id, null);
    assert.deepEqual(msg, []);
    assert.equal(JSON.stringify(s), serial);
    const c = new SpatialController(s);
    assert.equal(
      operatorPlayback(s.progress, p, c, {
        id: "select",
        remaining: 0.3,
        duration: 0.5,
      }).effect,
      null,
    );
    assert(actions.basic(c));
    assert.notEqual(actions.action.stats.formId, "forma_bruta");
    assert.equal(p.nucleoRuntime.remaining, 19);
    all.add(v.portrait);
    p.equippedSuit = suit;
    const worn = fieldIdentity(s);
    all.add(worn.portrait);
    assert(worn.suited);
    assert(existsSync(new URL(assetURL(worn.portrait))));
  }
  const s = state(X10),
    a = createOperatorActions(s);
  for (const f of [null, "forma_veloz", "forma_bruta"]) {
    s.player.nucleoForm = f;
    all.add(fieldIdentity(s).portrait);
    assert.equal(braceletReading(s).active, f);
  }
  assert.equal(all.size, 9);
  assert.equal(a.select("inventada"), false);
  assert(a.select("forma_bruta"));
  assert.equal(a.selected, "forma_bruta");
  assert(fieldSeal(X10).includes("dial-trace"));
});
test("T devolve a forma ativa; selecionar o cartucho seguinte não transfere a recarga", () => {
  const s = state(X10),
    a = createOperatorActions(s);
  assert(a.select("forma_bruta"));
  assert(a.transform());
  a.update(1.1);
  assert(a.select("forma_veloz"));
  assert(a.transform());
  assert.equal(s.player.ability.effect.form, "forma_bruta");
  assert.equal(s.player.nucleoRuntime.form, "forma_bruta");
  assert.equal(braceletReading(s, a.selected).selected, "forma_veloz");
  const b = state("motor_bio_forja", "mare");
  b.player.ability = {
    effect: { id: "transformacao_t", archetype: "mare_astral" },
  };
  assert(!braceletReading(b).assembling);
  assert.match(createOperatorActions(b).label(), /ACIONAR TRAJE/);
});
test("sem teleporte: impulso F, sustentação, voo lateral, freio, queda e contato sem pose presa", () => {
  const { c, op, run, dispose } = rig(X10, null, { x: 0, z: 24 });
  run(2);
  const base = c.y;
  const up = run(110, [], ["KeyF"]);
  assert(up[0].y > base && up[0].y - base < 0.13);
  assert(up.some((f) => f.bridge === "ascent"));
  assert(up.at(-1).y > base + 0.55);
  assert.equal(up.at(-1).clip, "hover");
  const hover = run(100);
  assert(new Set(hover.map((f) => f.cell)).size >= 6);
  const energy = c.state.player.energy;
  run(20, ["ShiftLeft"]);
  assert(!c.boosting && c.state.player.energy >= energy);
  run(24, ["Space"]);
  const side = run(44, ["KeyD", "ShiftLeft"]);
  assert(
    side.some(
      (f) => f.clip === "boostFlight" && f.page === "voo-vetor" && f.wake,
    ),
  );
  const right = c.x;
  run(64, ["KeyA"]);
  assert(c.x < right - 1);
  assert.equal(op.display.direction, "left");
  const back = run(120, ["KeyW"]);
  assert(back.some((f) => f.clip === "flight" && f.page === "voo-lastro"));
  run(95, ["Space"]);
  run(30);
  const land = run(180, [], ["KeyF"]);
  assert(land.some((f) => f.bridge === "descent"));
  assert(land.some((f) => f.clip === "fall"));
  assert(c.grounded && !c.flying);
  assert.equal(land.at(-1).clip, "idle");
  assert(!op.effects.wake.visible);
  dispose();
});
test("costa real: andar → imersão → braçar → picar → flutuar → subir → apoiar em terra", () => {
  const { c, op, run, dispose } = rig("mare_astral", "mare", { x: 7, z: 62 });
  run(5);
  const entry = run(145, ["KeyS"]);
  assert(entry.some((f) => f.bridge === "tread" && f.mode === "NADO"));
  assert(entry.some((f) => f.clip === "swim" && f.wake));
  assert(entry.every((f) => f.marker !== "waterline"));
  run(90);
  const dive = run(52, ["ControlLeft"]);
  assert(dive.some((f) => f.clip === "swimDown"));
  assert(dive.at(-1).y < -2);
  assert(!op.locator.visible && !op.effects.wake.visible);
  const float = run(180);
  assert.equal(float.at(-1).clip, "tread");
  assert(new Set(float.slice(-110).map((f) => f.cell)).size >= 6);
  const surface = run(160, ["Space"]);
  assert(surface.some((f) => f.clip === "swimRise"));
  assert.equal(surface.at(-1).mode, "NADO");
  assert(!op.effects.wake.visible, "não emitir arcos durante a boia parada");
  const shore = run(240, ["KeyW"]);
  assert(shore.some((f) => f.mode === "TERRA" && f.bridge === "tread"));
  assert(c.grounded);
  assert.equal(shore.at(-1).clip, "walk");
  assert(!op.effects.wake.visible && !op.locator.visible);
  dispose();
});
test("falha de rede no mergulho vertical: a mesma pele mantém sustentação e pulso nas duas reservas", () => {
  for (const [absent, page] of [
    [(u) => u.includes("/campo-dimensional/"), "corrente"],
    [
      (u) => u.includes("/campo-dimensional/") || u.endsWith("corrente.png"),
      "base",
    ],
  ]) {
    const { c, op, run, dispose } = rig(
      "mare_astral",
      "mare",
      { x: 84, z: 82, y: -1 },
      absent,
    );
    run(56, ["ControlLeft"]);
    assert.equal(op.display.skin, "mare");
    assert.equal(op.display.page, page);
    assert.equal(op.display.clip, "dive");
    assert(op.display.fallback);
    for (const yaw of [0, Math.PI]) {
      c.yaw = yaw;
      const float = run(240).slice(-120);
      assert(float.every((f) => f.clip === "tread" && f.page === page));
      assert.equal(op.display.direction, yaw ? "back" : "front");
      assert(
        new Set(float.map((f) => f.cell)).size >= 2,
        "boia offline com uma única pose",
      );
    }
    dispose();
  }
});
test("solo: normal contínua na costura e UV longitudinal sem a primeira faixa colapsada", () => {
  const w = createSector(),
    normals = new Map();
  let shared = 0;
  for (const m of w.cameraSolids.filter(
    (m) => m.material === w.environment.terrainMaterial,
  )) {
    const { position: p, normal: n } = m.geometry.attributes;
    for (let i = 0; i < p.count; i++) {
      const k = `${p.getX(i)}:${p.getZ(i)}`,
        v = [n.getX(i), n.getY(i), n.getZ(i)];
      if (normals.has(k)) {
        assert.deepEqual(normals.get(k), v);
        shared++;
      }
      normals.set(k, v);
    }
  }
  assert(shared > 512);
  assert(!w.environment.terrainMaterial.flatShading);
  const nav = createWayfinding({ heightAt: space.terrainHeight });
  const uv = nav.ribbon.geometry.attributes.uv;
  for (let i = 2; i < uv.count; i += 2) assert(uv.getY(i) > uv.getY(i - 2));
  assert(nav.ribbon.material.polygonOffset);
});
test("o alvo oferecido no visor é o que E executa, sem regravar uma âncora já estável", () => {
  const s = state(X10),
    p = { def: { x: 22, z: -28 } },
    c = { x: 22, z: -28, y: space.groundAt(22, -28) };
  let found = true,
    lights = 0,
    saves = 0;
  const st = limiarStations({
    world: {
      layout: { pois: [{ id: "limiar.anchor", x: 22, z: -28 }] },
      boat: { position: { x: -16, z: 60 } },
    },
    state: s,
    wayfinding: {
      nearest: () => (found ? p : null),
      prompt: () => "E · Acender pilar",
      activate: () => {
        lights++;
        found = false;
        return p;
      },
      progress: { lit: 1, total: 4 },
    },
    actions: { presentInteraction() {} },
    controller: c,
    sound() {},
    report() {},
    onAnchor() {
      saves++;
    },
    resonator: { target: { x: 0, y: 0, z: 0 } },
  });
  assert.match(st.prompt(c), /pilar/);
  st.interact();
  assert.equal(lights, 1);
  assert.equal(saves, 0);
  assert.match(st.prompt(c), /âncora/);
  st.interact();
  assert.equal(saves, 1);
  assert.equal(st.prompt(c), "");
  st.interact();
  assert.equal(saves, 1);
});
