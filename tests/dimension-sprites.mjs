import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import * as T from "../js/vendor/three.module.js";
import {
  SPRITE_CATALOG as catalog,
  ABILITY_ART,
} from "../js/dimension/sprite-catalog.js";
import {
  createAtlasStore,
  createSpriteEntity,
  nearestView,
  sampleCell,
} from "../js/dimension/sprite-entity.js";
import {
  STRIPS,
  ATLAS_LAYOUT as layout,
} from "../js/dimension/sprite-strips.js";
import { limiarBufferSize } from "../js/dimension/sprite-sampling.js";
import { createSpriteOperator } from "../js/dimension/sprite-operator.js";
import { createOperatorActions } from "../js/dimension/operator-actions.js";
import { SpatialController } from "../js/dimension/controller.js";
import { groundAt } from "../js/dimension/sector-data.js";
import { ARCHETYPE_KITS } from "../js/data/archetype-kits.js";
const camera = new T.PerspectiveCamera();
camera.position.set(0, 7, 32);
camera.lookAt(0, 6, 24);
const stateFor = (archetype) => ({
  progress: {
    archetype,
    abilities: [ARCHETYPE_KITS[archetype].q, ARCHETYPE_KITS[archetype].r],
    archetypeProgress: { [archetype]: { level: 4, xp: 0 } },
    flags: {},
  },
  player: { energy: 100, maxEnergy: 100 },
});
function images(fail = "") {
  const requests = [];
  const store = createAtlasStore(() => ({
    set src(url) {
      requests.push(url);
      if (fail && url.includes(fail)) {
        this.onerror();
        return;
      }
      const png = readFileSync(new URL(url));
      this.width = png.readUInt32BE(16);
      this.height = png.readUInt32BE(20);
      this.onload();
    },
  }));
  return { store, requests };
}
test("índice aponta dentro de PNGs RGBA reais, poses direcionais não viram relógio", () => {
  for (const [id, def] of Object.entries(catalog)) {
    const png = readFileSync(new URL(def.url));
    assert.equal(png[25], 6);
    assert.deepEqual(
      [png.readUInt32BE(16), png.readUInt32BE(20)],
      [def.cols * layout.cell, def.rows * layout.cell],
    );
    let end = 0;
    for (const [start, length] of Object.values(STRIPS[id].strips)) {
      assert.equal(start, end, `${id}: sobreposição ou lacuna`);
      assert(length > 0 && Number.isInteger(length));
      end += length;
    }
    assert.equal(end, def.count);
    assert(end <= def.cols * def.rows && end > (def.rows - 1) * def.cols);
    assert.equal(def.cellSize, 256);
    assert.equal(def.gutter, 16);
    assert.equal(def.anchor[1], 228 / 256);
    for (const clip of Object.values(def.clips))
      for (const v of Object.values(clip.views))
        assert.ok(
          v.frames.length &&
            v.frames.every(
              (n) => Number.isInteger(n) && n >= 0 && n < def.count,
            ),
          id,
        );
  }
  const read = catalog.dominio.clips.scan;
  assert.notEqual(
    sampleCell(read, "back", 1, 0.1),
    sampleCell(read, "front", 1, 0.1),
  );
  assert.equal(
    sampleCell(read, "back", 1, 0.1),
    sampleCell(read, "back", 5, 0.98),
  );
  const clip = catalog.forma_bruta.clips.walk;
  const end = (fps) => {
    let sec = 0;
    for (let i = 0; i < fps * 1.5; i++) sec += 1 / fps;
    return sampleCell(clip, "back", sec);
  };
  assert.equal(end(24), end(120));
});
test("quadrantes relativos, 3/4, histerese, UVs e sombra independentes entre duas entidades", () => {
  const { store, requests } = images(),
    entity = createSpriteEntity({ store, catalog, groundAt }),
    other = createSpriteEntity({ store, catalog, groundAt });
  const c = { x: 0, y: groundAt(0, 24), z: 24, yaw: 0 };
  const opts = { skin: "forma_bruta", clip: "walk", seconds: 0.28 };
  const view = (yaw) => {
    c.yaw = yaw;
    return entity.update(c, camera, opts).direction;
  };
  assert.equal(view(0), "front");
  assert.equal(view(Math.PI / 4 + 0.01), "front");
  assert.equal(view(Math.PI / 4 + 0.15), "right");
  assert.equal(view(Math.PI / 4 - 0.01), "right");
  assert.equal(view(-Math.PI / 2), "left");
  assert(entity.display.flip);
  const uv = Array.from(entity.quad.geometry.attributes.uv.array);
  assert(uv[0] > uv[2]);
  assert.equal(
    other.update({ ...c, yaw: Math.PI / 2 }, camera, opts).direction,
    "right",
  );
  assert(!other.display.flip);
  assert.equal(other.quad.material.map, entity.quad.material.map);
  assert.deepEqual(Array.from(entity.quad.geometry.attributes.uv.array), uv);
  assert.equal(requests.length, 1);
  assert.equal(view(Math.PI), "back");
  assert.equal(view(-Math.PI + 0.01), "back");
  assert.equal(
    nearestView(catalog.forma_veloz.clips.walk.views, (3 * Math.PI) / 4, null),
    "backRight",
  );
  assert.equal(entity.quad.material.map.magFilter, T.NearestFilter);
  assert.equal(entity.quad.material.map.minFilter, T.LinearMipmapLinearFilter);
  assert(entity.quad.material.map.generateMipmaps);
  assert(
    !entity.quad.material.transparent &&
      entity.quad.material.alphaTest > 0.3 &&
      entity.quad.material.depthWrite,
  );
  entity.update({ x: -16, y: 5.3, z: 51, yaw: 0 }, camera, opts);
  assert.equal(entity.contact.visible, true);
  assert(
    Math.abs(entity.root.position.y + entity.contact.position.y - 5.334) <
      0.001,
    "apoio sobre o píer, não no fundo",
  );
  entity.update({ ...c, y: 180 }, camera, { ...opts, medium: "space" });
  assert(!entity.contact.visible && entity.locator.visible);
  const tex = entity.quad.material.map;
  let disposed = 0;
  tex.addEventListener("dispose", () => disposed++);
  entity.dispose();
  other.dispose();
  assert.equal(disposed, 0);
  store.dispose();
  store.dispose();
  assert.equal(disposed, 1);
});
test("404, clipe/célula inexistentes e resposta tardia têm fallback visível sem retry por frame", () => {
  const { store, requests } = images("forma_bruta.png"),
    actor = createSpriteEntity({ catalog, store });
  const c = { x: 0, y: 0, z: 0, yaw: 0 },
    draw = (skin, clip) => actor.update(c, camera, { skin, clip });
  for (let i = 0; i < 60; i++) draw("forma_bruta", "walk");
  assert.equal(actor.display.skin, "civil");
  assert.equal(actor.display.clip, "walk");
  assert.equal(requests.length, 2);
  assert.equal(draw("mare", "missing").clip, "idle");
  assert.equal(actor.display.skin, "mare");
  const fake = {
    ...catalog,
    civil: {
      ...catalog.civil,
      clips: {
        ...catalog.civil.clips,
        bad: { fps: 2, views: { front: { frames: [9999] } } },
        tail: { views: { front: { frames: [catalog.civil.count] } } },
      },
    },
  };
  const invalid = createSpriteEntity({ catalog: fake, store });
  assert.equal(
    invalid.update(c, camera, { skin: "civil", clip: "bad" }).clip,
    "idle",
  );
  assert.equal(
    invalid.update(c, camera, { skin: "civil", clip: "tail" }).clip,
    "idle",
  );
  const stale = createSpriteEntity({
    store,
    catalog: { ...catalog, mare: { ...catalog.mare, cellSize: 128 } },
  });
  assert.equal(
    stale.update(c, camera, { skin: "mare", clip: "walk" }).skin,
    "civil",
  );
  stale.dispose();
  let pending;
  const late = createAtlasStore(() => (pending = { width: 512, height: 512 }));
  const fallback = createSpriteEntity({ store: late, catalog });
  assert.equal(
    fallback.update(c, camera, { skin: "unknown", clip: "impossible" }).skin,
    "embedded",
  );
  assert(fallback.quad.material.map.image.data.some((n) => n === 255));
  const callback = pending.onload;
  fallback.dispose();
  late.dispose();
  callback();
  assert.equal(late.entries.size, 0);
  actor.dispose();
  invalid.dispose();
  store.dispose();
});
test("T e volta automática usam ação nativa, som único, fases e luz; J/K/L não furam os gates", () => {
  for (const [kit, skin] of [
    ["nucleo_dez_forma", "forma_veloz"],
    ["nucleo_dez_forma", "forma_bruta"],
    ["motor_bio_forja", "bio_forja"],
    ["lamina_dominio_anciao", "dominio"],
    ["mare_astral", "mare"],
  ]) {
    const state = stateFor(kit),
      c = new SpatialController(state),
      actions = createOperatorActions(state),
      sounds = [];
    const { store } = images(),
      op = createSpriteOperator({
        scene: new T.Scene(),
        state,
        store,
        sound: (id) => sounds.push(id),
      });
    const draw = (reduce = false) =>
      op.animate(c, camera, 0.016, {
        reducedMotion: reduce,
        action: actions.action,
      });
    actions.select();
    if (skin === "forma_bruta") actions.select();
    assert(actions.transform());
    draw();
    assert.equal(actions.transform(), false);
    assert.equal(
      op.display.clip,
      kit === "nucleo_dez_forma" ? "bracelet" : "transform",
    );
    const frames = new Set();
    for (let i = 0; i < 19; i++) {
      actions.update(0.05);
      draw();
      frames.add(`${op.display.skin}:${op.display.cell}`);
    }
    assert(frames.size >= 4);
    assert(op.effects.lamp.intensity > 0 && op.effects.wave.visible);
    assert.deepEqual(sounds, ["transform"]);
    actions.update(0.15);
    draw();
    assert.equal(op.display.skin, skin);
    assert.equal(op.display.clip, "idle");
    for (const slot of ["primary", "secondary", "signature"]) {
      actions.update(2.1);
      state.player.energy = 100;
      assert(actions.trigger(slot, c));
      const id = actions.action.id;
      const energy = state.player.energy;
      assert(energy < 100);
      assert(!actions.trigger(slot, c));
      assert.equal(state.player.energy, energy);
      for (let i = 0; i < 12; i++) {
        actions.update((actions.action.duration * 0.55) / 12);
        draw();
      }
      assert.equal(op.display.skin, skin);
      assert(!op.display.fallback);
      assert.equal(op.display.clip, ABILITY_ART[id][actions.action.variant]);
      assert(
        op.effects.wave.visible ||
          op.effects.arc.visible ||
          op.effects.bolt.visible ||
          op.effects.dust.visible,
        "resposta no espaço",
      );
      draw(true);
      assert.equal(op.effects.lamp.intensity, 0);
      assert(!op.effects.dust.visible);
    }
    actions.update(2);
    if (kit === "nucleo_dez_forma") {
      state.player.nucleoRuntime.remaining = 0.01;
      actions.update(0.02);
    } else assert(actions.transform());
    assert(actions.action.returning);
    assert.equal(actions.action.from, skin);
    draw();
    assert.equal(op.display.clip, "transform");
    actions.update(0.98);
    draw();
    assert.equal(sounds.filter((k) => k === "revert").length, 1);
    actions.update(0.15);
    draw();
    assert.equal(op.display.skin, "civil");
    assert.equal(op.display.clip, "idle");
    op.dispose();
    store.dispose();
  }
});

test("a passada segue distância, a aterrissagem segue velocidade física e motion reduzido neutraliza os desvios", () => {
  const { store } = images(),
    state = stateFor("nucleo_dez_forma"),
    c = new SpatialController(state),
    op = createSpriteOperator({
      scene: new T.Scene(),
      state,
      store,
      sound: () => {},
    });
  const draw = (dt, visualDt, reduce = false) =>
    op.animate(c, camera, dt, {
      reducedMotion: reduce,
      action: { remaining: 0 },
      visualDt,
    });
  Object.assign(c, { speed: 6, vx: 6, yaw: Math.PI / 2 });
  draw(0.016, 0);
  const first = op.display.cell;
  draw(0.016, 0.2);
  assert.equal(op.display.cell, first, "espera de render não adianta o pé");
  for (let i = 0; i < 8; i++) draw(0.016, 0.016);
  assert.notEqual(
    op.display.cell,
    first,
    "deslocamento suficiente troca de apoio",
  );
  assert(op.pose.lean < 0);
  Object.assign(c, { grounded: false, vy: -14 });
  draw(0.05, 0.05);
  assert(op.pose.stretch > 1);
  Object.assign(c, { grounded: true, vy: 0, speed: 0, vx: 0 });
  draw(0.05, 0.05);
  assert(op.pose.stretch < 1, "comprime no contato");
  draw(0.016, 0.016, true);
  assert.deepEqual([op.pose.lean, op.pose.stretch, op.pose.bob], [0, 1, 0]);
  op.dispose();
  store.dispose();
});

test("escala em metros segue a faixa sem deslocar a âncora; nearest de tela só na grade física inteira", () => {
  const { store } = images(),
    actor = createSpriteEntity({ store, catalog });
  const c = { x: 0, y: 0, z: 24, yaw: 0 };
  for (const [skin, key] of [
    ["forma_bruta", "hit"],
    ["civil", "swim"],
    ["forma_veloz", "idle"],
  ]) {
    const def = catalog[skin];
    const { cell } = actor.update(c, camera, { skin, clip: key, phase: 0 });
    const size = def.scale * def.cellScale[cell];
    assert.equal(actor.quad.parent.scale.y, size);
    assert.equal(actor.quad.parent.scale.x, size);
    const track = def.clips[key].views[actor.display.direction];
    assert.equal(actor.quad.position.y + 0.5, track.pivotY ?? def.anchor[1]);
    // Mesmo no giro pelo peito, a coordenada de repouso da âncora não muda.
    assert(
      Math.abs(
        actor.quad.parent.parent.position.y +
          actor.quad.parent.position.y +
          size * (actor.quad.position.y + 0.5 - def.anchor[1]) -
          (track.offset?.[1] ?? 0),
      ) < 1e-6,
    );
    const u = cell % def.cols,
      v = Math.floor(cell / def.cols);
    const expected = [
      u / def.cols,
      1 - v / def.rows,
      (u + 1) / def.cols,
      1 - v / def.rows,
      u / def.cols,
      1 - (v + 1) / def.rows,
      (u + 1) / def.cols,
      1 - (v + 1) / def.rows,
    ];
    actor.quad.geometry.attributes.uv.array.forEach((n, i) =>
      assert(Math.abs(expected[i] - n) < 1e-6),
    );
  }
  assert(catalog.forma_bruta.bodyHeight > catalog.civil.bodyHeight * 1.25);
  assert(catalog.forma_veloz.bodyHeight < catalog.civil.bodyHeight * 0.88);
  assert.deepEqual(limiarBufferSize(960, 640, 1, 0.85), {
    w: 816,
    h: 544,
    integer: false,
  });
  assert.deepEqual(limiarBufferSize(960, 640, 1, 0.6), {
    w: 576,
    h: 384,
    integer: false,
  });
  assert.deepEqual(limiarBufferSize(390, 844, 3, 1), {
    w: 780,
    h: 1688,
    integer: false,
  });
  assert.deepEqual(limiarBufferSize(390, 844, 2, 1), {
    w: 780,
    h: 1688,
    integer: true,
  });
  assert.deepEqual(limiarBufferSize(3840, 2160, 2, 1), {
    w: 2560,
    h: 1440,
    integer: true,
  });
  actor.dispose();
  store.dispose();
});
