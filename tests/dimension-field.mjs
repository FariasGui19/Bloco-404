import { limiarRecord } from "../js/dimension/sectors/limiar-record.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "../js/vendor/three.module.js";
import { MOTION_STRIPS } from "../js/dimension/motion-strips.js";
import { MOTION_CATALOG } from "../js/dimension/motion-catalog.js";
import { createAtlasStore } from "../js/dimension/sprite-entity.js";
import {
  createSpriteOperator,
  operatorPlayback,
} from "../js/dimension/sprite-operator.js";
import { SpatialController } from "../js/dimension/controller.js";
import { createOperatorActions } from "../js/dimension/operator-actions.js";
import { createResonator, strikeReaches } from "../js/dimension/resonator.js";
import {
  fieldCargo,
  fieldTree,
  fieldRoutes,
} from "../js/dimension/field-readout.js";
import { ARCHETYPE_KITS } from "../js/data/archetype-kits.js";
import { groundAt } from "../js/dimension/sector-data.js";
const suits = {
  civil: "nucleo_dez_forma",
  forma_veloz: "nucleo_dez_forma",
  forma_bruta: "nucleo_dez_forma",
  bio_forja: "motor_bio_forja",
  dominio: "lamina_dominio_anciao",
  mare: "mare_astral",
};
const stateFor = (skin) => ({
  progress: {
    archetype: suits[skin],
    abilities: Object.values(ARCHETYPE_KITS[suits[skin]]).filter(Boolean),
    archetypeProgress: { [suits[skin]]: { level: 4, xp: 3 } },
  },
  player: {
    health: 110,
    maxHealth: 110,
    energy: 70,
    nucleoForm: skin.startsWith("forma_") ? skin : null,
    equippedSuit: ["bio_forja", "dominio", "mare"].includes(skin) ? skin : null,
  },
});
function atlasStore(fail = "") {
  return createAtlasStore(() => ({
    set src(url) {
      if (fail && new URL(url).pathname.endsWith(fail)) return this.onerror();
      const bytes = readFileSync(new URL(url));
      this.width = bytes.readUInt32BE(16);
      this.height = bytes.readUInt32BE(20);
      this.onload();
    },
  }));
}
const camera = new T.PerspectiveCamera();
camera.position.set(0, 6, 12);
camera.lookAt(0, 3, 0);
const draw = (op, c, dt = 0.033, reduce = false, action = { remaining: 0 }) =>
  op.animate(c, camera, dt, { action, reducedMotion: reduce });

test("duas páginas de movimento: células referenciadas, guarda, escala por faixa e ciclos de cada corpo", () => {
  assert.deepEqual(Object.keys(MOTION_STRIPS), ["vetor", "corrente"]);
  for (const [page, meta] of Object.entries(MOTION_STRIPS)) {
    const used = new Set();
    let end = 0;
    const all = Object.values(meta.actors)
      .flatMap(Object.values)
      .sort((a, b) => a[0] - b[0]);
    for (const [start, n, fit, dy] of all) {
      assert.equal(start, end);
      end += n;
      assert(fit >= 1 && Number.isFinite(dy));
    }
    for (const skin of Object.keys(meta.actors)) {
      for (const [clip, def] of Object.entries(MOTION_CATALOG[skin]))
        if (def.page === page) {
          assert.deepEqual(def.anchor, [0.5, 228 / 256]);
          assert.equal(def.scale, 256 / 96);
          assert.equal(def.gutter, 16);
          assert.equal(def.cellSize, 256);
          assert.equal(def.cols, 8);
          const bytes = readFileSync(new URL(def.url));
          assert.equal(bytes[25], 6);
          assert.equal(bytes.readUInt32BE(20), meta.rows * 256);
          const views = def.clips[clip].views;
          for (const dir of ["front", "back", "left", "right"]) {
            assert(
              new Set(views[dir].frames).size >= 2,
              `${skin}/${clip}/${dir}`,
            );
            for (const f of views[dir].frames) {
              assert(f >= 0 && f < meta.count);
              used.add(f);
            }
          }
          assert(views.left.flip);
          for (const t of Object.values(views))
            t.frames.forEach((f) => used.add(f));
        }
    }
    assert.equal(end, meta.count);
    assert.equal(used.size, meta.count);
    assert(end <= 64);
  }
});

test("água e ar: física intocada, fase muda, câmera inverte o banco, trilha nasce no mundo e reduz movimento", () => {
  const store = atlasStore();
  for (const skin of Object.keys(suits)) {
    const state = stateFor(skin),
      c = new SpatialController(state),
      scene = new T.Scene(),
      op = createSpriteOperator({ scene, store, state, sound: () => {} });
    Object.assign(c, {
      x: 0,
      z: 0,
      y: -0.43,
      grounded: false,
      mode: "NADO",
      vx: 6,
      vy: 0,
      travelX: 6,
      travelZ: 0,
      speed: 6,
      yaw: Math.PI / 2,
    });
    const before = JSON.stringify(c);
    const cells = new Set();
    for (let i = 0; i < 26; i++) {
      draw(op, c);
      cells.add(op.display.cell);
    }
    assert.equal(JSON.stringify(c), before);
    if (skin === "mare") assert(cells.size >= 6);
    else assert.equal(cells.size, 4);
    assert.equal(op.display.skin, skin);
    assert(!op.display.fallback);
    assert.equal(
      op.display.page,
      skin === "mare" ? "nado-arrasto" : "corrente",
    );
    assert.equal(op.pose.stretch, 1);
    assert(op.effects.wake.visible);
    const m = new T.Matrix4();
    op.effects.wake.getMatrixAt(0, m);
    const x = m.elements[12];
    c.x += 3;
    draw(op, c, 0.01);
    op.effects.wake.getMatrixAt(0, m);
    assert.equal(m.elements[12], x);
    c.boosting = true;
    draw(op, c);
    assert.equal(op.display.clip, "surge");
    c.boosting = false;
    c.speed = 0;
    draw(op, c);
    assert.equal(op.display.clip, "tread");
    if (skin === "mare") {
      c.mode = "SUBMERSO";
      c.speed = 6;
      c.y = -5;
      for (let i = 0; i < 40; i++) draw(op, c);
      assert(!op.effects.wake.visible && op.effects.dust.visible);
      assert.equal(op.display.clip, "dive");
    }
    if (suits[skin] === "nucleo_dez_forma") {
      Object.assign(c, {
        x: 0,
        y: 3,
        mode: "VOO LIVRE",
        flying: true,
        speed: 8,
        vy: 5,
        travelX: 8,
      });
      camera.position.set(0, 3, 12);
      for (let i = 0; i < 24; i++) draw(op, c);
      assert.equal(op.display.direction, "right");
      assert(op.pose.lean > 0.2);
      camera.position.set(0, 3, -12);
      for (let i = 0; i < 24; i++) draw(op, c);
      assert.equal(op.display.direction, "left");
      assert(op.pose.lean < -0.2);
      assert.equal(op.display.clip, "flight");
      c.travelX = 0;
      draw(op, c);
      assert.equal(op.display.clip, "ascent");
      c.vy = -8;
      draw(op, c);
      assert.equal(op.display.clip, "descent");
      c.boosting = true;
      draw(op, c);
      assert.equal(op.display.clip, "boostFlight");
      camera.position.set(0, 6, 12);
    }
    draw(op, c, 0.05, true);
    assert(!op.effects.wake.visible && !op.effects.dust.visible);
    assert.equal(op.pose.stretch, 1);
    op.dispose();
    assert.equal(scene.children.length, 0);
  }
  store.dispose();
});

test("página opcional ausente retorna ao Foco 1 da MESMA pele sem repetir requisição", () => {
  for (const [skin, page, fluid] of [
    ["forma_bruta", "vetor", "air"],
    ["bio_forja", "corrente", "water"],
  ]) {
    const state = stateFor(skin),
      c = new SpatialController(state),
      store = atlasStore(`${page}.png`),
      op = createSpriteOperator({
        scene: new T.Scene(),
        store,
        state,
        sound: () => {},
      });
    Object.assign(c, {
      grounded: false,
      flying: fluid === "air",
      mode: fluid === "air" ? "VOO LIVRE" : "NADO",
      speed: 5,
    });
    for (let i = 0; i < 5; i++) draw(op, c);
    assert.equal(op.display.skin, skin);
    assert.equal(op.display.page, "base");
    assert(op.display.fallback);
    assert.equal(
      [...store.entries.values()].filter((v) => v.status === "error").length,
      1,
    );
    op.dispose();
    store.dispose();
  }
});

test("básico por forma: batida única no intervalo correto, sem energia, locomoção continua, custo nativo da marreta", () => {
  const kinds = [];
  for (const skin of Object.keys(suits)) {
    const state = stateFor(skin),
      c = new SpatialController(state),
      hits = [];
    const a = createOperatorActions(
      state,
      () => {},
      (e) => hits.push(e.serial),
    );
    if (c.state.player.nucleoForm)
      c.state.player.nucleoRuntime = {
        remaining: 25,
        recharge: 0,
        form: c.state.player.nucleoForm,
      };
    assert(a.basic(c));
    assert.equal(state.player.ability, undefined);
    assert(!a.basic(c) && !a.trigger("primary", c));
    const e = a.action;
    assert.equal(e.id, "basic");
    kinds.push(e.style);
    assert.equal(state.player.energy, 70);
    assert.equal(c.actionBoost, 0);
    assert.deepEqual(state.player.ability?.cooldowns ?? {}, {});
    if (skin === "forma_bruta")
      assert.equal(state.player.nucleoRuntime.remaining, 22);
    const p = operatorPlayback(state.progress, state.player, c, e);
    assert.equal(p.skin, skin);
    assert.equal(p.clip, "basic");
    a.update(e.duration * (e.contactAt - 0.01));
    assert.deepEqual(hits, []);
    a.update(e.duration * 0.02);
    assert.equal(hits.length, 1);
    const z = c.z;
    c.step(0.05, { keys: new Set(["KeyW"]), pressed: new Set() }, 0, 0);
    assert(c.z < z);
    a.update(1);
    assert.equal(hits.length, 1);
    assert.equal(
      operatorPlayback(state.progress, state.player, c, e).effect,
      null,
    );
    assert(a.basic(c));
    a.reset();
    a.update(1);
    assert.equal(hits.length, 1, "reset cancela o segundo contato");
    for (const medium of ["NADO", "VOO LIVRE"]) {
      c.mode = medium;
      c.flying = medium === "VOO LIVRE";
      assert(a.basic(c));
      assert.equal(
        operatorPlayback(state.progress, state.player, c, e).clip,
        "basic",
      );
      a.reset();
    }
  }
  assert.equal(new Set(kinds).size, 6);
});

test("ressonador aceita somente contato 3D frontal, ao alcance e desobstruído; sem XP/loot", () => {
  const state = stateFor("mare"),
    c = new SpatialController(state),
    target = createResonator(new T.Scene()),
    hit = target.target,
    a = createOperatorActions(state);
  c.x = hit.x;
  c.z = hit.z - 1;
  c.y = groundAt(c.x, c.z);
  c.yaw = 0;
  a.basic(c);
  const before = JSON.stringify(state.progress);
  assert(strikeReaches(c, a.action, hit));
  const first = target.strike(c, a.action, () => 0.5);
  assert.equal(first.hits.length, 2);
  assert.equal(first.charge, 36 - first.total);
  assert.equal(target.strike(c, a.action), null, "não duplica o mesmo contato");
  const heavy = {
    ...a.action,
    serial: 10,
    stats: { ...a.action.stats, basicDamage: 40 },
  };
  assert.equal(target.strike(c, heavy, () => 0.5).charge, 0);
  assert.equal(target.strike(c, { ...a.action, serial: 11 }), null);
  target.update(1.5, 1.5, true);
  const rearmed = target.strike(c, { ...a.action, serial: 12 }, () => 0.5);
  assert.equal(rearmed.charge, 36 - first.total);
  assert(!strikeReaches(c, { ...a.action, yaw: Math.PI }, hit));
  assert(!strikeReaches(c, a.action, hit, () => true));
  c.y += 2;
  assert.equal(target.strike(c, a.action), null);
  c.y -= 2;
  c.z -= 3;
  assert.equal(target.strike(c, a.action), null);
  assert.equal(JSON.stringify(state.progress), before);
});

test("leitura dos instrumentos: legado, contador real, ferramenta bloqueada, item desconhecido e ausência de log não alteram save", () => {
  const p = {
    archetype: "mare_astral",
    inventory: ["fragmento_sincronizacao", "x", "x"],
    activeQuest: { id: "metro", title: "Rota antiga" },
    questLog: {
      mare_cromatica_ancora: { counters: [1, 0, 0], status: "active" },
    },
  };
  const route = {
    objective: () => ({ label: "PILAR 2", distance: 12.6 }),
    progress: { lit: 1, total: 4 },
  };
  route.record = (progress, c) => limiarRecord(progress, route, c);
  const snapshot = structuredClone(p),
    items = fieldCargo(p),
    tree = fieldTree(p),
    routes = fieldRoutes(p, route, {});
  assert.equal(items.length, 2);
  assert.equal(items[1].kind, "não catalogado");
  assert.equal(tree.level, 1);
  assert(tree.tools.every((t) => t.locked));
  assert.equal(tree.mastery.length, 4);
  assert.equal(routes[0].hint, "PILAR 2 · 13 m");
  assert(routes.some((q) => q.title === "Rota antiga"));
  assert(routes.at(-1).lines[0].includes("1/1"));
  assert.deepEqual(p, snapshot);
  const empty = {};
  fieldRoutes(empty, route, {});
  fieldTree(empty);
  fieldCargo(empty);
  assert.deepEqual(empty, {});
});

test("última carga da marreta termina o contato, depois retorna à forma civil", () => {
  const st = stateFor("forma_bruta");
  st.player.nucleoRuntime = { form: "forma_bruta", remaining: 2, recharge: 0 };
  let hits = 0;
  const a = createOperatorActions(
    st,
    () => {},
    () => hits++,
  );
  assert(a.basic({ yaw: 0 }));
  assert.equal(st.player.nucleoRuntime.remaining, 0);
  a.update(0.2);
  assert.equal(st.player.nucleoForm, "forma_bruta");
  assert.equal(hits, 0);
  a.update(0.2);
  assert.equal(hits, 1);
  a.update(0.4);
  assert.equal(st.player.nucleoForm, null);
  assert(a.action.returning);
});

test("esterno no mundo e plano quadrado: oito rumos, pitch, duas reservas e golpe durante a suspensão", () => {
  const dirs = [
    "front",
    "frontRight",
    "right",
    "backRight",
    "back",
    "backLeft",
    "left",
    "frontLeft",
  ];
  for (const skin of ["civil", "mare", "dominio", "bio_forja"])
    for (let layer = 0; layer < 3; layer++) {
      const store = createAtlasStore(() => ({
        set src(url) {
          if (
            (layer > 0 && url.includes("/campo-dimensional/")) ||
            (layer === 2 &&
              /\/(vetor|corrente)\.png$/.test(new URL(url).pathname))
          )
            return this.onerror();
          const bytes = readFileSync(new URL(url));
          this.width = bytes.readUInt32BE(16);
          this.height = bytes.readUInt32BE(20);
          this.onload();
        },
      }));
      const state = stateFor(skin),
        c = new SpatialController(state),
        scene = new T.Scene(),
        cam = new T.PerspectiveCamera();
      const op = createSpriteOperator({ state, scene, store, sound() {} }),
        wet = skin !== "civil",
        centre = wet ? 0.44 : 1.23;
      Object.assign(c, {
        x: 7,
        y: 20,
        z: 6,
        grounded: false,
        flying: !wet,
        mode: wet ? "SUBMERSO" : "VOO LIVRE",
        speed: 7,
      });
      const tick = (act = { remaining: 0 }) =>
        op.animate(c, cam, 1 / 30, { reducedMotion: false, action: act });
      const chest = new T.Vector3(c.x, c.y + centre, c.z);
      const objects = op.root.getObjectsByProperty("name", "atlas-cutout");
      assert.equal(objects.length, 1);
      for (let i = 0; i < 8; i++) {
        const az = (i - 2) * 0.57,
          pitch = [-0.45, 0.2, 0.78][i % 3];
        cam.position
          .copy(chest)
          .add(
            new T.Vector3(
              10 * Math.sin(az) * Math.cos(pitch),
              10 * Math.sin(pitch),
              10 * Math.cos(az) * Math.cos(pitch),
            ),
          );
        cam.lookAt(chest);
        c.yaw = az + (i * Math.PI) / 4;
        c.vy = 3;
        c.travelX = 7 * Math.sin(c.yaw);
        c.travelZ = 7 * Math.cos(c.yaw);
        c.boosting = !!(i % 2);
        for (let j = 0; j < 45; j++) tick();
        assert.equal(op.display.skin, skin);
        assert.equal(op.pose.stretch, 1);
        const q = op.quad,
          scale = q.getWorldScale(new T.Vector3());
        assert(Math.abs(scale.x - 3) < 1e-6 && Math.abs(scale.y - 3) < 1e-6);
        assert(q.getWorldPosition(new T.Vector3()).distanceTo(chest) < 1e-4);
        const normal = new T.Vector3()
          .setFromMatrixColumn(q.matrixWorld, 2)
          .normalize();
        assert(
          normal.dot(new T.Vector3(0, 0, 1).applyQuaternion(cam.quaternion)) >
            0.999999,
        );
        if (layer === 0 || skin === "dominio" || skin === "bio_forja")
          assert.equal(op.display.direction, dirs[i]);
        if (layer === 0) assert(!op.display.fallback);
        if (layer === 2) assert.equal(op.display.page, "base");
      }
      const actions = createOperatorActions(state);
      assert(actions.basic(c));
      actions.update(actions.action.duration * 0.25);
      for (let j = 0; j < 4; j++) tick(actions.action);
      assert.equal(op.display.clip, "basic");
      assert.equal(op.pose.stretch, 1);
      const scale = op.quad.getWorldScale(new T.Vector3());
      assert(Math.abs(scale.x - scale.y) < 1e-6);
      Object.assign(c, {
        flying: false,
        grounded: true,
        mode: "TERRA",
        speed: 0,
        vy: 0,
        boosting: false,
      });
      for (let j = 0; j < 60; j++) tick();
      assert.equal(op.display.clip, "idle");
      assert.equal(
        op.quad.parent.parent.position.y,
        0,
        "o apoio terrestre herdou o pivô molhado",
      );
      op.dispose();
      store.dispose();
      assert.equal(scene.children.length, 0);
    }
});
