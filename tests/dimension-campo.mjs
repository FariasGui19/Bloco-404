import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "../js/vendor/three.module.js";
import { PAINTED_STRIPS as sheets } from "../js/dimension/painted-strips.js";
import {
  OPERATOR_LIBRARY as library,
  createPoseLibrary,
} from "../js/dimension/pose-library.js";
import {
  createAtlasStore,
  createSpriteEntity,
} from "../js/dimension/sprite-entity.js";
import { createSpriteOperator } from "../js/dimension/sprite-operator.js";
import { createOperatorActions } from "../js/dimension/operator-actions.js";
import {
  createSectorRegistry,
  SPATIAL_SECTORS,
  OOO_DESTINATION,
} from "../js/dimension/sector-registry.js";
import { SpatialController } from "../js/dimension/controller.js";
import { RUPTURE_ID } from "../js/dimension/rupture.js";
import { LIMIAR } from "../js/dimension/sectors/limiar.js";
import { braceletReading } from "../js/dimension/nucleo-hud.js";
import { fieldRoutes } from "../js/dimension/field-readout.js";
import { createWayfinding } from "../js/dimension/sector-wayfinding.js";
import { createLimiarProps } from "../js/dimension/sector-props.js";
const kits = {
  civil: "nucleo_dez_forma",
  forma_veloz: "nucleo_dez_forma",
  forma_bruta: "nucleo_dez_forma",
  dominio: "lamina_dominio_anciao",
  bio_forja: "motor_bio_forja",
  mare: "mare_astral",
};
const session = (skin = "civil") => ({
  progress: {
    archetype: kits[skin],
    archetypeProgress: { [kits[skin]]: { level: 4, xp: 10 } },
    abilities: [],
  },
  player: {
    energy: 64,
    maxEnergy: 100,
    equippedSuit: ["dominio", "bio_forja", "mare"].includes(skin) ? skin : null,
    nucleoForm: skin.startsWith("forma_") ? skin : null,
    nucleoRuntime: { form: skin, remaining: 28, recharge: 0 },
  },
});
function store(fault) {
  return createAtlasStore(() => ({
    set src(url) {
      if (fault?.(new URL(url).pathname) === "missing") return this.onerror();
      const data = readFileSync(new URL(url));
      this.width = data.readUInt32BE(16);
      this.height =
        data.readUInt32BE(20) +
        (fault?.(new URL(url).pathname) === "stale" ? 256 : 0);
      this.onload();
    },
  }));
}
const cam = new T.PerspectiveCamera();
cam.position.set(0, 3, 10);
cam.lookAt(0, 2, 0);
const xyz = { front: 0, right: 2, back: 4, backRight: 3, frontRight: 1 };
test("18 pranchas independentes: IHDR RGBA, guarda e todas as 600 células alcançáveis", () => {
  const used = new Map();
  for (const clips of Object.values(library.painted))
    for (const [name, group] of Object.entries(clips))
      for (const [view, plate] of Object.entries(group.pages)) {
        const meta = sheets[plate.page];
        assert(
          new URL(plate.url).pathname.endsWith(
            `/campo-dimensional/${plate.page}.png`,
          ),
        );
        assert.equal(plate.scale, (256 / 96) * meta.fit);
        assert.equal(plate.gutter, 16);
        assert.deepEqual(plate.anchor, [0.5, 228 / 256]);
        if (!used.has(plate.page)) {
          const raw = readFileSync(new URL(plate.url));
          assert.deepEqual(
            [raw.readUInt32BE(16), raw.readUInt32BE(20), raw[25]],
            [2048, 256 * meta.rows, 6],
          );
          used.set(plate.page, new Set());
        }
        const v = plate.clips[name].views[view];
        assert.equal(v.frames.length, 8);
        assert(Number.isFinite(v.offset[1]));
        for (const f of v.frames) {
          assert(f >= 0 && f < plate.count);
          used.get(plate.page).add(f);
        }
      }
  assert.equal(used.size, 18);
  for (const [page, cells] of used)
    assert.equal(cells.size, sheets[page].rows * 8, page);
  assert.equal(
    [...used.values()].reduce((n, cells) => n + cells.size, 0),
    600,
  );
});
test("X nativo nos seis corpos, incluindo os novos frontais equipados: contato no quadro 3, sem virar o dorso em frente ao orbitar", () => {
  const atlas = store();
  for (const [page, m] of Object.entries(sheets).filter(
    ([, m]) => m.medium === "strike",
  )) {
    const state = session(m.skin),
      c = new SpatialController(state),
      op = createSpriteOperator({
        scene: new T.Scene(),
        state,
        store: atlas,
        sound() {},
      }),
      actions = createOperatorActions(state);
    Object.assign(c, { x: 0, y: 2, z: 0, yaw: (xyz[m.view] * Math.PI) / 4 });
    assert(actions.basic(c));
    actions.update(
      actions.action.duration * (actions.action.contactAt + 0.001),
    );
    assert(actions.action.contacted);
    const show = () =>
      op.animate(c, cam, 0.016, {
        reducedMotion: true,
        action: actions.action,
      });
    show();
    assert.deepEqual(
      [
        op.display.page,
        op.display.cell,
        op.display.skin,
        op.quad.material.map.magFilter,
      ],
      [page, 3, m.skin, T.NearestFilter],
    );
    cam.position.z = -10;
    show();
    assert.notEqual(op.display.direction, m.view);
    assert.equal(op.display.skin, m.skin);
    if (m.view === "right") {
      assert(op.display.flip);
      assert.equal(op.display.page, page);
    } else if (m.view === "back") assert.notEqual(op.display.page, page);
    cam.position.z = 10;
    op.dispose();
  }
  atlas.dispose();
});
test("passada marcha nos próprios segundos; em T a roupa muda, mas o suporte e as fases continuam válidos", () => {
  const cache = store();
  for (const [skin, axial] of [
    ["civil", "civil-eixo"],
    ["bio_forja", "forja-apoio"],
    ["dominio", "dominio-apoio"],
    ["mare", "mare-apoio"],
  ]) {
    const s = session(skin),
      c = new SpatialController(s),
      op = createSpriteOperator({
        state: s,
        scene: new T.Scene(),
        store: cache,
        sound() {},
      });
    Object.assign(c, { x: 0, y: 0, z: 0, yaw: 0, speed: 0 });
    const tick = (dt, reduce = false) =>
      op.animate(c, cam, dt, {
        reducedMotion: reduce,
        action: { remaining: 0 },
      });
    for (const [view, yaw, page] of [
      ["front", 0, axial],
      ["back", Math.PI, axial],
      ["right", Math.PI / 2, skin === "civil" ? "civil-perfil" : axial],
    ]) {
      c.yaw = yaw;
      c.speed = 0;
      const loop = new Set();
      for (let n = 0; n < 174; n++) {
        tick(1 / 60);
        loop.add(op.display.cell);
      }
      assert.deepEqual(
        [
          op.display.skin,
          op.display.page,
          op.display.clip,
          op.display.direction,
          loop.size,
        ],
        [skin, page, "idle", view, 8],
      );
      tick(0.2, true);
      const rest = op.display.cell;
      tick(0.4, true);
      assert.equal(op.display.cell, rest);
      c.speed = 6;
      const stride = new Set();
      for (let n = 0; n < 76; n++) {
        tick(1 / 60, true);
        stride.add(op.display.cell);
      }
      assert.equal(op.display.clip, "walk");
      assert.equal(stride.size, view === "right" && skin !== "civil" ? 4 : 8);
      assert(!op.display.fallback);
      const cell = op.display.cell;
      op.animate(c, cam, 0, {
        visualDt: 0.5, // render atrasado, mas sem deslocamento de simulação
        reducedMotion: true,
        action: { remaining: 0 },
      });
      assert.equal(op.display.cell, cell);
      if (skin === "civil" || view !== "right") {
        const starts = new Set();
        for (let beat = 0; beat < 8; beat++) {
          for (let n = 0; n < 72 && op.display.cell % 8 !== beat; n++)
            tick(1 / 60);
          c.dash = 0.22;
          tick(0);
          assert.equal(op.display.clip, "boost");
          assert.equal(op.display.cell % 8, beat);
          starts.add(op.display.cell);
          c.dash = 0;
          tick(0);
        }
        assert.equal(starts.size, 8);
      }
    }
    if (skin !== "civil") {
      s.player.equippedSuit = null;
      c.yaw = 0;
      c.speed = 0;
      tick(1 / 60);
      assert.equal(op.display.page, "civil-eixo");
      assert.equal(op.display.skin, "civil");
    }
    op.dispose();
  }
  cache.dispose();
});
test("sem pinturas nem movimento, os quatro humanos mantêm a passada, o golpe registrado e o curso diagonal", () => {
  for (const skin of ["civil", "bio_forja", "dominio", "mare"]) {
    const atlas = store((u) =>
        u.includes("/campo-dimensional/") || /\/(vetor|corrente)\.png$/.test(u)
          ? "missing"
          : null,
      ),
      state = session(skin),
      c = new SpatialController(state),
      op = createSpriteOperator({
        state,
        scene: new T.Scene(),
        store: atlas,
        sound() {},
      });
    Object.assign(c, { x: 0, y: 0, z: 0, yaw: 0, speed: 6, grounded: true });
    const tick = (dt, action = { remaining: 0 }) =>
      op.animate(c, cam, dt, { reducedMotion: true, action });
    const frames = new Set();
    for (let i = 0; i < 90; i++) {
      tick(1 / 60);
      frames.add(op.display.cell);
    }
    assert.deepEqual(
      [op.display.page, op.display.skin, op.display.fallback, frames.size],
      ["base", skin, true, 4],
    );
    const act = createOperatorActions(state);
    assert(act.basic(c));
    act.update(act.action.duration * act.action.contactAt + 1e-6);
    tick(0, act.action);
    const hit = library.base[skin].clips.hit.views.front.frames;
    assert.equal(op.display.cell, hit[Math.floor(hit.length / 2)]);
    assert.equal(op.display.clip, "basic");
    if (skin === "civil") {
      Object.assign(c, {
        flying: true,
        grounded: false,
        yaw: (3 * Math.PI) / 4,
        travelX: 5,
        travelZ: -5,
      });
      const bank = new Set();
      for (let i = 0; i < 130; i++) {
        tick(1 / 60);
        if (op.display.clip === "flight") bank.add(op.display.cell);
      }
      assert.deepEqual(
        [op.display.page, op.display.direction, bank.size],
        ["base", "backRight", 3],
      );
    }
    op.dispose();
    atlas.dispose();
  }
});
test("as quatro pinturas recentes não expulsam a reserva; a primeira textura é liberada uma vez", () => {
  const atlas = store(),
    base = library.base.civil.url,
    permanent = atlas.get(base),
    pages = Object.values(library.painted.civil).flatMap((g) =>
      Object.values(g.pages),
    );
  const urls = [...new Set(pages.map((d) => d.url))];
  assert(urls.length > 4);
  let releases = 0;
  atlas.get(urls[0], true).addEventListener("dispose", () => releases++);
  for (const url of urls.slice(1)) atlas.get(url, true);
  assert.equal(releases, 1);
  assert(!atlas.entries.has(urls[0]));
  assert.equal(atlas.entries.size, 5);
  assert.equal(atlas.get(base), permanent);
  atlas.dispose();
  assert.equal(releases, 1);
});
test("a vista exata da pele prevalece sobre movimento de outro ângulo", () => {
  const base = library.base,
    a = store(),
    e = createSpriteEntity({ catalog: base, store: a, groundAt: () => 0 });
  const extra = structuredClone(library.motion.civil.flight);
  extra.clips.flight.views = { front: extra.clips.flight.views.front };
  const painted = {
    pages: {},
    views: { ...base.civil.clips.flight.views, ...extra.clips.flight.views },
  };
  e.update({ x: 0, y: 2, z: 0, yaw: Math.PI }, cam, {
    skin: "civil",
    clip: "flight",
    painted,
    motionPage: extra,
    seconds: 0,
  });
  assert.deepEqual(
    [e.display.page, e.display.direction, e.display.fallback],
    ["base", "back", false],
  );
  e.dispose();
  a.dispose();
});
test("arquivo novo ausente ou antigo: movimento → corpo anterior → ficha civil → recorte embutido, cache sem loop", () => {
  for (const [bad, expected, label] of [
    [(u) => (u.includes("voo-vetor") ? "missing" : null), "vetor", "civil"],
    [(u) => (u.includes("voo-vetor") ? "stale" : null), "vetor", "civil"],
    [(u) => (/vetor\.png/.test(u) ? "missing" : null), "base", "civil"],
    [() => "missing", "base", "embedded"],
  ]) {
    const a = store(bad),
      state = session(),
      c = new SpatialController(state),
      op = createSpriteOperator({
        scene: new T.Scene(),
        state,
        store: a,
        sound() {},
      });
    Object.assign(c, {
      x: 0,
      y: 8,
      z: 0,
      flying: true,
      grounded: false,
      speed: 9,
      travelX: 9,
      travelZ: 0,
      yaw: Math.PI / 2,
    });
    const advance = () =>
      op.animate(c, cam, 0.04, {
        action: { remaining: 0 },
        reducedMotion: false,
      });
    advance();
    const count = a.entries.size;
    advance();
    assert.equal(a.entries.size, count);
    assert.deepEqual(
      [op.display.page, op.display.skin, op.display.fallback],
      [expected, label, true],
    );
    op.dispose();
    a.dispose();
    assert.equal(a.entries.size, 0);
  }
});
test("registro lazy: origens explícitas, Ooo só para o slot pós-Baía elegível", async () => {
  const s = session("dominio"),
    copy = structuredClone(s);
  assert.equal(
    (await SPATIAL_SECTORS.enter("sandbox", s)).spawn,
    LIMIAR.spawns.entry,
  );
  assert.equal(
    (await SPATIAL_SECTORS.enter(RUPTURE_ID, s)).spawn,
    LIMIAR.spawns.rupture,
  );
  assert.deepEqual(s, copy);
  assert(!OOO_DESTINATION.eligible(s.progress));
  await assert.rejects(
    SPATIAL_SECTORS.enter("terra_de_ooo", s),
    /indisponível/,
  );
  s.progress.mareMission = { completed: true };
  assert(OOO_DESTINATION.eligible(s.progress));
  assert(!OOO_DESTINATION.eligible({ ...s.progress, archetype: kits.mare }));
  assert.equal(
    (await SPATIAL_SECTORS.enter("terra_de_ooo", s)).sector.id,
    "terra_de_ooo",
  );
  for (const id of ["mare-cromatica:baia-v1", "toString"])
    await assert.rejects(SPATIAL_SECTORS.enter(id, s), /indisponível/);
  let loads = 0;
  const desc = {
    ...LIMIAR,
    id: "prova",
    spawns: { leste: { x: 5, y: 7, z: 3, yaw: -1 } },
  };
  const registry = createSectorRegistry(
    [
      {
        id: desc.id,
        eligible: (p) => p.open,
        load: () => {
          loads++;
          return desc;
        },
      },
    ],
    {
      teste: { sector: desc.id, spawn: "leste" },
      perdida: { sector: desc.id, spawn: "oeste" },
    },
  );
  await assert.rejects(registry.enter("teste", s));
  assert.equal(loads, 0);
  s.progress.open = true;
  assert.equal((await registry.enter("teste", s)).spawn, desc.spawns.leste);
  await assert.rejects(registry.enter("perdida", s), /Origem/);
  desc.space = { ...desc.space, extent: Infinity };
  await assert.rejects(registry.enter("teste", s), /Contrato/);
});
test("espaço seco abaixo de zero, costa elevada e limites injetados sem trocar player/slot", () => {
  const s = session("mare"),
    space = {
      minY: -18,
      ceiling: 9,
      extent: 6,
      sea: null,
      groundAt: () => -8,
      terrainHeight: () => -8,
      blocked: () => false,
    },
    spawn = { x: 2, z: -3, yaw: 1.3 };
  const c = new SpatialController(s, space, spawn);
  assert.deepEqual([c.x, c.y, c.z, c.yaw], [2, -8, -3, 1.3]);
  const input = { keys: new Set(["KeyD"]), pressed: new Set() };
  for (let i = 0; i < 110; i++) c.step(0.033, input);
  assert.equal(c.mode, "TERRA");
  assert.equal(c.x, 6);
  assert(!c.orbital);
  const coast = new SpatialController(
    s,
    { ...space, sea: 7 },
    { ...spawn, y: 6.55 },
  );
  coast.step(0.016, input);
  assert.equal(coast.mode, "NADO");
  assert.equal(s.player.x, undefined);
  const plain = createPoseLibrary({ base: library.base });
  assert(!Object.keys(plain.painted).length);
});
test("pilares e adereços trocam de dono com o Morfador; a cópia não vaza bits para o slot", () => {
  const state = session(),
    nav = createWayfinding({ state }),
    props = createLimiarProps({ state }),
    original = state.progress;
  const snapshot = structuredClone(original);
  state.progress = structuredClone(original);
  nav.syncSession();
  props.syncSession();
  nav.activate(nav.pylons[0]);
  props.activate(props.props.find((p) => p.def.kind === "crate"));
  assert.equal(nav.progress.lit, 1);
  assert.equal(props.lit, 1);
  assert.deepEqual(original, snapshot);
  state.progress = original;
  nav.syncSession();
  props.syncSession();
  assert.equal(nav.progress.lit, 0);
  assert.equal(props.lit, 0);
  assert.deepEqual(original, snapshot);
});
test("bracelete e Diário leem a sessão: energia, forma, recarga, relé e telemetria H-03 sem escrita", () => {
  for (const skin of Object.keys(kits)) {
    const s = session(skin),
      before = structuredClone(s),
      v = braceletReading(s);
    assert.equal(v.active, s.player.nucleoForm);
    assert.equal(v.x10, kits[skin] === kits.civil);
    if (!v.active) {
      assert.equal(v.timer, "64%");
      assert.equal(v.ratio, 0.64);
    }
    assert.deepEqual(s, before);
  }
  const s = session();
  s.player.nucleoRuntime = { form: "forma_veloz", remaining: 0, recharge: 3 };
  assert.equal(braceletReading(s).timer, "3 s");
  s.progress.mareMission = {
    completed: false,
    data: ["fita", "fita", "legado"],
  };
  const copy = structuredClone(s);
  const routes = fieldRoutes(
    s.progress,
    { record: () => ({ id: "teste" }) },
    {},
  );
  assert(routes[1].lines.includes("Estações sincronizadas · 1/3"));
  assert(!routes[1].complete);
  assert.deepEqual(s, copy);
});
