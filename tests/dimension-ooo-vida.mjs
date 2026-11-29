// Lapidação da Terra de Ooo: escala 1,5×, relevo, riachos vadeáveis, ilhas de
// alto-mar, fauna/doces do atlas vida-de-ooo.png e climas por bioma.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

import {
  PLAN,
  P,
  HALF,
  SHORE,
  POIS,
  ROUTES,
  STREAMS,
  TEMPLE,
  STEAM,
  VOLCANOES,
  CLOUD,
  terrainHeight as H,
  habitatAt,
  regionAt,
  streamDistance,
} from "../js/dimension/sectors/ooo/geography.js";
import { model, OOO_SPACE } from "../js/dimension/sectors/ooo/space.js";
import {
  LIFE_ATLAS,
  CLIMATES,
  climateAt,
  lifeCensus,
} from "../js/dimension/sectors/ooo/life.js";

const ART = new URL("../assets/sprites/terra-de-ooo/", import.meta.url);

test("continente 1,5× maior, ainda ~1,15:1, com domínio e mar ao redor", () => {
  assert.equal(PLAN, 1.5);
  const span = (k) =>
    Math.max(...SHORE.map((p) => p[k])) - Math.min(...SHORE.map((p) => p[k]));
  assert(span(0) > 440 && span(1) > 380, `${span(0)} × ${span(1)}`);
  assert(Math.abs(span(0) / span(1) - 1.15) < 0.02);
  assert(OOO_SPACE.extent > Math.max(...SHORE.flat().map(Math.abs)) + 30);
  // Cordilheira gelada domina o norte; vulcões continuam acima do pântano.
  const gelo = POIS.find((p) => p.id === "ooo.gelo");
  assert(gelo.y > 45, `colo do gelo a ${gelo.y}`);
  let peak = 0;
  for (let x = -120; x <= 120; x += 4)
    for (let z = -200; z <= -120; z += 4) peak = Math.max(peak, H(x, z));
  assert(peak > 55 && peak < CLOUD.y + 20, `pico ${peak}`);
  for (const [x, z, , h] of VOLCANOES) assert(H(x, z) > h * 0.5);
});

test("riachos são rasos e vadeáveis em toda travessia de trilha", () => {
  assert.equal(STREAMS.length, 3);
  for (const line of STREAMS)
    for (let i = 1; i < line.length; i++) {
      const [a, b] = line[i - 1],
        [c, d] = line[i];
      for (let t = 0; t <= 1; t += 0.1) {
        const x = a + (c - a) * t,
          z = b + (d - b) * t;
        if (H(x, z) > 0.5) assert(streamDistance(x, z) < 0.01);
      }
    }
  // Onde uma trilha a pé cruza o leito, o chão nunca entra no modo de nado.
  for (const r of ROUTES.filter((r) => r.mode === "walk" && r.id !== "cais"))
    for (let i = 1; i < r.points.length; i++) {
      const [a, b] = r.points[i - 1],
        [c, d] = r.points[i],
        n = Math.ceil(Math.hypot(c - a, d - b) / 0.5);
      for (let k = 0; k <= n; k++) {
        const x = a + ((c - a) * k) / n,
          z = b + ((d - b) * k) / n;
        if (streamDistance(x, z) < 6)
          assert(
            H(x, z) > -0.6,
            `${r.id} afunda em ${x.toFixed(1)},${z.toFixed(1)}`,
          );
      }
    }
});

test("ilhas de alto-mar: Templo e Vapor emergem, têm nome e marco construído", () => {
  for (const [isle, name] of [
    [TEMPLE, "Ilha do Templo"],
    [STEAM, "Ilha do Vapor"],
  ]) {
    const [x, z] = isle;
    assert(H(x, z) > 4, name);
    assert(Math.abs(x) < HALF - 20 && Math.abs(z) < HALF - 20, name);
    assert.equal(regionAt(x, H(x, z) + 1, z), name);
    assert(
      model.solids.some((b) => Math.hypot(b.x - x, b.z - z) < 10),
      `${name} sem construção`,
    );
  }
  // Os reinos ganharam massa construída, não só mais terreno.
  assert(model.solids.length > 450);
  assert(model.pieces.length > 11000 && model.pieces.length < 16000);
});

test("atlas de vida: uma folha, dez recortes válidos e orçamento de imagens", () => {
  const png = readFileSync(new URL("vida-de-ooo.png", ART));
  assert.equal(png.readUInt32BE(16), 1024);
  assert.equal(png.readUInt32BE(20), 768);
  assert(png.length < 200_000);
  const names = Object.keys(LIFE_ATLAS);
  assert.equal(names.length, 10);
  for (const [u, v, w, h, aspect] of Object.values(LIFE_ATLAS)) {
    assert(u >= 0 && v >= 0 && u + w <= 1 && v + h <= 1);
    assert(Math.abs((w * 1024) / (h * 768) - aspect) < 0.02);
  }
  // 4 imagens herdadas + 1 atlas novo; nada solto na pasta.
  assert.deepEqual(readdirSync(ART).sort(), [
    "carta-de-chegada.jpg",
    "casca-da-casa.png",
    "flores-da-trilha.png",
    "grama-de-ooo.png",
    "vida-de-ooo.png",
  ]);
});

test("fauna, mobs e doces: censo leve e cada espécie no seu meio", () => {
  const census = lifeCensus(),
    total = Object.values(census).reduce((a, b) => a + b, 0);
  assert(total > 200 && total < 400, `total ${total}`);
  for (const name of Object.keys(LIFE_ATLAS)) assert(census[name] > 0, name);
});

test("climas: cada reino escolhe seu ar; debaixo d'água e no alto prevalecem", () => {
  const at = (id) => {
    const p = POIS.find((p) => p.id === "ooo." + id);
    return climateAt(p.x, p.y + 1.6, p.z);
  };
  assert.equal(at("casa"), "campo");
  assert.equal(at("gelo"), "gelo");
  assert.equal(at("fogo"), "fogo");
  assert.equal(at("negra"), "bosque");
  assert.equal(at("limao"), "baldio");
  assert.equal(at("geleca"), "geleca");
  assert.equal(at("nuvem"), "nuvem");
  assert.equal(
    climateAt(...P(-150, 54).flatMap((v, i) => (i ? [-6, v] : [v])), true),
    "fundo",
  );
  for (const c of Object.values(CLIMATES)) {
    assert(c.near < c.far && c.alpha <= 1 && c.size > 0);
    assert.match(c.fog, /^#[0-9a-f]{6}$/);
  }
  assert.equal(habitatAt(...P(22, -54)), "candy");
});
