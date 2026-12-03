import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../js/vendor/three.module.js";

import { SpatialController } from "../js/dimension/controller.js";
import { LIMIAR_SPACE } from "../js/dimension/sector-data.js";
import { SPATIAL_SECTORS } from "../js/dimension/sector-registry.js";
import { RUPTURE_ID } from "../js/dimension/rupture.js";
import { OOO } from "../js/dimension/sectors/ooo.js";
import { createDoors } from "../js/dimension/sectors/ooo/doors.js";
import { model as oooModel } from "../js/dimension/sectors/ooo/space.js";
import {
  SHORE,
  POIS,
  ROUTES,
  HALF,
  GRID,
  CELL,
  HEIGHTS,
  CUT_X,
  CUT_Z,
  CLOUD,
  terrainHeight as H,
  SPAWN,
  P,
} from "../js/dimension/sectors/ooo/geography.js";
const state = () => ({
  player: { energy: 100, maxEnergy: 100 },
  progress: {
    archetype: "lamina_dominio_anciao",
    inventory: ["eco"],
    mareMission: { completed: true },
  },
});
const space = OOO.space,
  dt = 1 / 60,
  ctrl = (spawn = SPAWN, s = state()) => new SpatialController(s, space, spawn);
const input = (held = [], edges = []) => ({
  keys: new Set(held),
  pressed: new Set(edges),
});
function toward(c, [x, z], held = ["KeyW"]) {
  const keys = input(held),
    limit = Math.ceil((8 + Math.hypot(c.x - x, c.z - z) / 4) / dt);
  let ticks = 0;
  while (Math.hypot(c.x - x, c.z - z) > 0.31 && ticks < limit) {
    c.step(dt, keys, Math.atan2(c.x - x, c.z - z));
    ticks++;
  }
  assert(
    ticks < limit,
    `trajeto bloqueado: ${c.x.toFixed(1)},${c.z.toFixed(1)} → ${x},${z} (${c.mode})`,
  );
}
const tick = (c, n, held, edge = []) => {
  for (let t = 0; t < n; t++) c.step(dt, input(held, t === 0 ? edge : []));
};
test("só Domínio + Baía concluída entra no mapa oficial; a Fenda e o sandbox não mudam", async () => {
  const s = state(),
    saved = structuredClone(s);
  const arrival = await SPATIAL_SECTORS.enter("terra_de_ooo", s);
  assert.equal(arrival.sector, OOO);
  assert.equal(arrival.spawn, SPAWN);
  assert.notEqual(space, LIMIAR_SPACE);
  for (const reason of ["sandbox", "rupture-event", RUPTURE_ID])
    assert.equal(
      (await SPATIAL_SECTORS.enter(reason, s)).sector.id,
      "setor_limiar",
    );
  assert.deepEqual(s, saved);
  for (const [kit, completed] of [
    ["lamina_dominio_anciao", false],
    ["lamina_dominio_anciao", "true"],
    ["nucleo_dez_forma", true],
    ["mare_astral", true],
  ])
    await assert.rejects(
      SPATIAL_SECTORS.enter(OOO.id, {
        progress: { archetype: kit, mareMission: { completed } },
      }),
      /indisponível/,
    );
});
test("matriz, proporção continental, batimetria e diagonal exata do chão visível", () => {
  const range = (k) =>
    Math.max(...SHORE.map((p) => p[k])) - Math.min(...SHORE.map((p) => p[k]));
  // r16: a península nordeste do Reino Doce estica o continente ao norte
  // (302 × 354 plantas) — proporção atual ~0,85 (mais alto que largo)
  assert(Math.abs(range(0) / range(1) - 0.85) < 0.02);
  assert(space.extent > Math.max(...SHORE.flat().map(Math.abs)) + 30);
  assert.equal(POIS.length, 13);
  assert.equal(new Set(POIS.map((p) => p.code)).size, 13);
  for (let j = 1; j < GRID; j += 9)
    for (let i = 1; i < GRID; i += 7) {
      const a = j * (GRID + 1) + i,
        x = i * CELL - HALF,
        z = j * CELL - HALF;
      assert(
        Math.abs(
          H(x + 0.2 * CELL, z + 0.4 * CELL) -
            (0.4 * HEIGHTS[a] +
              0.2 * HEIGHTS[a + 1] +
              0.4 * HEIGHTS[a + GRID + 1]),
        ) < 1e-6,
      );
      assert(
        Math.abs(
          H(x + 0.8 * CELL, z + 0.6 * CELL) -
            (0.4 * HEIGHTS[a + GRID + 2] +
              0.4 * HEIGHTS[a + 1] +
              0.2 * HEIGHTS[a + GRID + 1]),
        ) < 1e-6,
      );
    }
  assert(
    H(...P(27, 12)) < -5 &&
      H(...P(-59, 39)) < -2 &&
      H(...P(0, -97)) > H(...P(22, -48)) + 24,
  );
  assert(H(...P(-152, 29)) > 3 && H(...P(-150, 54)) < -8);
  for (const p of POIS) assert(!space.blocked(p.x, p.y, p.z), p.name);
  for (let x = -2; x <= 2; x++)
    for (let z = -2; z <= 2; z++)
      assert(
        !space.blocked(SPAWN.x + x, H(SPAWN.x + x, SPAWN.z + z), SPAWN.z + z),
      );
});
test("as estradas não são trechos soltos: uma rede parte da clareira e respeita os quadrantes", () => {
  const graph = new Map(),
    xy = (p) => p.join(",");
  for (const { points } of ROUTES.filter((r) => r.mode === "walk"))
    for (let i = 1; i < points.length; i++) {
      const a = xy(points[i - 1]),
        b = xy(points[i]);
      for (const [from, to] of [
        [a, b],
        [b, a],
      ]) {
        if (!graph.has(from)) graph.set(from, []);
        graph.get(from).push(to);
      }
    }
  const seen = new Set([xy([SPAWN.x, SPAWN.z])]);
  for (const p of seen) for (const q of graph.get(p) ?? []) seen.add(q);
  assert.equal(seen.size, graph.size);
  const band = (n, cuts) =>
    n < cuts[1] * CELL - HALF ? 0 : n < cuts[2] * CELL - HALF ? 1 : 2;
  const sectors = ["NO", "N", "NE", "O", "C", "L", "SO", "S", "SE"];
  for (const [id, where] of [
    ["casa", "C"],
    ["lago", "C"],
    ["gelo", "N"],
    // r16: o POI doce é o PORTÃO do GLB na península nordeste — setor NE
    ["doce", "NE"],
    ["negra", "NO"],
    ["fruta", "O"],
    ["fogo", "SO"],
    ["limao", "L"],
    ["ladroes", "SE"],
    ["geleca", "SE"],
    ["pantano", "O"],
  ]) {
    const p = POIS.find((p) => p.id === "ooo." + id);
    assert(seen.has(xy([p.x, p.z])), id);
    assert.equal(sectors[band(p.z, CUT_Z) * 3 + band(p.x, CUT_X)], where, id);
  }
});
test("doze trilhas terrestres percorridas nos dois sentidos com o controlador de produção, sem salto/fly/teleporte", () => {
  for (const { points, id } of ROUTES.filter((r) => r.mode === "walk"))
    for (const path of [points, points.slice().reverse()]) {
      const [x, z] = path[0],
        c = ctrl({
          x,
          z,
          y: space.groundAt(x, z, id === "cais" ? Infinity : H(x, z) + 0.8),
        });
      for (const pt of path.slice(1)) toward(c, pt);
      // Assentar: o fim de trilha pode pegar o passo no ar numa encosta
      // (beira de praia/duna) — a canário é a travessia completa em terra,
      // não o instante exato de parada.
      tick(c, 12, []);
      assert(!c.flying);
      assert(c.grounded);
    }
});
test("corrida sustentada e salto na clareira; acesso de corpo inteiro sob o teto de Geleca", () => {
  const a = ctrl(),
    b = ctrl();
  tick(a, 55, ["KeyW"]);
  tick(b, 55, ["KeyW", "ShiftLeft"], ["ShiftLeft"]);
  assert(SPAWN.z - b.z > (SPAWN.z - a.z) * 1.4);
  const y = a.y;
  tick(a, 12, ["Space"], ["Space"]);
  assert(a.y > y + 0.8 && !a.grounded);
  tick(a, 100, []);
  assert(a.grounded);
  const cave = POIS.find((p) => p.id === "ooo.geleca");
  assert(space.groundAt(cave.x, cave.z) > cave.y + 5);
  assert.equal(space.groundAt(cave.x, cave.z, cave.y + 0.4), cave.y);
  for (const z of [51, 49, 47, 45, 43, 41]) {
    const [x, Z] = P(104, z);
    assert(!space.blocked(x, H(x, Z), Z));
  }
});
test("mar: cais → canal navegável → arco submerso → superfície; sem mudar de arquétipo", () => {
  const s = state(),
    p = structuredClone(s.progress),
    [dx, dz] = P(-145, 4),
    c = ctrl({ x: dx, z: dz }, s);
  toward(c, P(-145.5, 4));
  tick(c, 90, []);
  assert.equal(c.mode, "NADO");
  const route = ROUTES.find((r) => r.mode === "water");
  for (const pt of route.points.slice(1)) {
    toward(c, pt);
    assert.equal(c.mode, "NADO");
  }
  tick(c, 123, ["ControlLeft"]);
  assert.equal(c.mode, "SUBMERSO");
  const nav = OOO.navigation();
  assert.equal(nav.near(c)?.id, "ooo.recife");
  tick(c, 160, ["Space"]);
  assert.equal(c.mode, "NADO");
  assert(c.y > -0.7);
  for (const pt of route.points.slice(0, -1).reverse()) toward(c, pt);
  toward(c, P(-145, 0));
  toward(c, P(-135, 0));
  tick(c, 70, []);
  assert.equal(c.mode, "TERRA");
  assert(c.grounded);
  assert.deepEqual(s.progress, p);
  assert(!new SpatialController(s, LIMIAR_SPACE).canDive);
});
test("voo: decolagem do ponto de entrada, navegação e pouso a 65 m; chão distinto no mesmo X/Z", () => {
  const s = state(),
    p = structuredClone(s.progress),
    c = ctrl(SPAWN, s);
  // Voo de jornada: subida e travessia mais lentas (jornada épica) —
  // mais ticks para decolar e cruzar até a plataforma da nuvem.
  tick(c, 900, ["Space"], ["KeyF"]);
  assert(c.flying && c.y > CLOUD.y + 8);
  const mark = POIS.find((p) => p.id === "ooo.nuvem");
  toward(c, [mark.x, mark.z]);
  tick(c, 420, ["ControlLeft"]);
  assert.equal(c.mode, "TERRA");
  assert(!c.flying && c.grounded);
  assert.equal(c.y, CLOUD.y);
  assert.equal(OOO.navigation().near(c)?.id, mark.id);
  const under = space.groundAt(mark.x, mark.z, CLOUD.y - 3);
  assert(under < 20);
  assert(space.blocked(mark.x, CLOUD.y - 2.3, mark.z));
  assert(!space.blocked(mark.x, under, mark.z));
  assert.deepEqual(s.progress, p);
  assert(!new SpatialController(s, LIMIAR_SPACE).canFly);
});
test("selos em qualquer ordem e rumo selecionável só nesta visita", () => {
  const nav = OOO.navigation(),
    p = POIS.at(-1),
    s = state(),
    copy = structuredClone(s);
  nav.select(p.id);
  assert.equal(nav.objective(ctrl()).id, p.id);
  assert.equal(nav.near({ ...p, y: 0 }), undefined);
  nav.stamp(p);
  nav.stamp(p);
  assert.equal(nav.progress.lit, 1);
  nav.select(null);
  assert.equal(nav.objective(ctrl()).id, POIS[0].id);
  for (const p of POIS) nav.stamp(p);
  assert(nav.record(s.progress, ctrl()).complete);
  assert.deepEqual(s, copy);
  assert.equal(OOO.navigation().progress.lit, 0);
});

test("acessos externos: 14 entradas livres, sinalizadas e acionáveis", () => {
  const scene = new T.Scene(),
    doors = createDoors(scene, oooModel.entrances);
  // r15: o reino procedural tinha 2 entradas próprias (portão sul e castelo);
  // substituído pelo GLB do Reino Doce (interações internas viram população
  // futura — dinamicos_export do GLB guarda as 24 portas para depois).
  assert(doors.list.length >= 14, `${doors.list.length} entradas`);
  for (const e of oooModel.entrances) {
    // Nascem desbloqueadas e identificáveis no próprio ponto.
    const g = space.groundAt(e.x, e.z, e.y + 1);
    assert(!space.blocked(e.x, g + 0.02, e.z), `${e.id} bloqueada`);
    assert.equal(doors.near({ x: e.x, z: e.z, y: e.y }), e, e.id);
    assert.match(doors.prompt(e), /^E · /);
  }
  // Escada da Casa na Árvore teletransporta ao varanda com chão firme.
  const escada = oooModel.entrances.find((e) => e.lift),
    c = { x: escada.x, z: escada.z, y: escada.y, vy: 9, grounded: false };
  assert.match(doors.use(escada, c), new RegExp(escada.name.split(" ")[0]));
  assert(c.grounded && c.vy === 0 && c.y === space.groundAt(c.x, c.z, c.y));
  // Folha de porta abre perto (suave) e o faróis e folhas ficam na cena.
  const porta = oooModel.entrances.find((e) => e.door);
  const operador = { x: porta.x, z: porta.z, y: porta.y };
  for (let i = 0; i < 40; i++) doors.update(operador, i / 60, false);
  assert(doors.isOpen(porta.id));
  assert(
    scene.children.some((m) => m.name === "ooo-portas") &&
      scene.children.some((m) => m.name === "ooo-farois"),
  );
  doors.dispose();
});
