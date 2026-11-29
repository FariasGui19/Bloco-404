// Oito tempos no controlador real. Amostrar logo depois do render (antes da
// invalidação do framebuffer). A bancada só alinha a câmera/posição inicial;
// nenhuma UV, aparência, célula nem pose é escrita por este teste.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
if (!process.env.BROWSER_EXECUTABLE)
  console.log("Operador: configure Chromium/Playwright.");
else {
  const { chromium } = await import(
    process.env.PLAYWRIGHT_MODULE ?? "playwright-core"
  );
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE,
    args: [
      "--no-sandbox",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--disable-dev-shm-usage",
    ],
    env: {
      ...process.env,
      LD_LIBRARY_PATH: process.env.BROWSER_LIBRARY_PATH ?? "",
    },
  });
  const folder = process.env.OPERATOR_EVIDENCE ?? ".qa/onda/jogo";
  mkdirSync(folder, { recursive: true });
  const report = {},
    gates = {};
  const errors = [];
  async function enter(absent) {
    const p = await browser.newPage({ viewport: { width: 860, height: 600 } });
    p.setDefaultTimeout(90000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (q) => {
      if (q.url().includes("/source-art/campo-dimensional/"))
        errors.push("matriz de produção pedida pelo jogo");
    });
    if (absent)
      await p.route(
        /\/sprites\/(campo-dimensional\/[^/]+|limiar-entidades\/(vetor|corrente))\.png(?:\?.*)?$/,
        (route) => route.abort(),
      );
    await p.goto(
      (process.env.PREVIEW_ORIGIN ?? "http://127.0.0.1:8000") +
        "/docs/setor-limiar-3d.html",
    );
    await p.locator(".dimension-quality").evaluate((s) => (s.value = "0.85"));
    await p.click("#enter");
    await p.waitForFunction(
      () => labDimension.mode === "3d" || labDimension.error,
    );
    assert.equal(await p.evaluate(() => labDimension.error), "");
    await p.evaluate(async () => {
      window.r = labDimension.runtime;
      window.c = r.controller;
      window.d = r.operator.display;
      const { groundAt } = await import("/js/dimension/sector-data.js");
      const gl = document.querySelector(".dimension-viewport canvas"),
        frame = r.frame;
      const buffer = document.createElement("canvas");
      buffer.width = gl.width;
      buffer.height = gl.height;
      const ctx = buffer.getContext("2d"),
        cell = document.createElement("canvas");
      cell.width = cell.height = 256;
      const ink = cell.getContext("2d", { willReadFrequently: true });
      function bounds() {
        const quad = r.operator.quad,
          im = quad.material.map.image,
          cols = im.width / 256;
        ink.clearRect(0, 0, 256, 256);
        ink.drawImage(
          im,
          256 * (d.cell % cols),
          256 * Math.floor(d.cell / cols),
          256,
          256,
          0,
          0,
          256,
          256,
        );
        const bytes = ink.getImageData(0, 0, 256, 256).data;
        let l = 256,
          t = 256,
          h = 0,
          b = 0;
        for (let j = 0; j < 256 * 256; j++)
          if (bytes[j * 4 + 3] >= 96) {
            l = Math.min(l, j % 256);
            h = Math.max(h, (j % 256) + 1);
            t = Math.min(t, j >> 8);
            b = Math.max(b, (j >> 8) + 1);
          }
        const points = [];
        for (const x of [l, h])
          for (const y of [t, b]) {
            const v = quad.position
              .clone()
              .set((d.flip ? 1 - x / 256 : x / 256) - 0.5, 0.5 - y / 256, 0)
              .applyMatrix4(quad.matrixWorld)
              .project(r.camera);
            points.push([
              ((v.x + 1) * gl.width) / 2,
              ((1 - v.y) * gl.height) / 2,
            ]);
          }
        return [
          Math.min(...points.map((p) => p[0])),
          Math.min(...points.map((p) => p[1])),
          Math.max(...points.map((p) => p[0])),
          Math.max(...points.map((p) => p[1])),
        ].map(Math.round);
      }
      window.shot = null;
      window.reel = [];
      // Não exigir quatro células *dentro dos cinco primeiros draws*. Sob
      // carga a cadência de apresentação pode saltar uma; esperar a próxima
      // volta do pé real, sem fabricar fases que o WebGL não exibiu.
      window.complete = () =>
        shot &&
        reel.length >= shot.count &&
        new Set(reel.map((f) => f.cell)).size >= Math.min(4, shot.count);
      window.stage = (octant = 0) => {
        const x = 1,
          z = 26;
        Object.assign(c, {
          x,
          z,
          y: groundAt(x, z),
          yaw: r.orbit.yaw + (octant * Math.PI) / 4,
          vx: 0,
          vy: 0,
          vz: 0,
          speed: 0,
          travelX: 0,
          travelZ: 0,
          grounded: true,
          flying: false,
        });
        for (let i = 0; i < 25; i++) {
          r.orbit.input(0.04);
          r.orbit.resolve(c, 0.04, {});
        }
      };
      r.orbit.drag(r.orbit.yaw / 0.006, (0.17 - r.orbit.pitch) / 0.004);
      r.orbit.wheel(-370);
      stage();
      r.frame = (dt, t) => {
        // Apenas durante o registro de uma ação curta: não perder sua estreia
        // aguardando o primeiro decode no SwiftShader. O X/R ainda inicia,
        // consome a duração nativa e entra em contato com o relógio de ações.
        const action = r.actions.action;
        const wait =
          shot?.short &&
          action.remaining > 0 &&
          action.id === shot.clip &&
          d.clip === shot.clip &&
          d.page !== shot.page;
        frame(wait ? 0 : shot?.short ? Math.min(dt, 0.024) : dt, t);
        if (
          !shot ||
          d.page !== shot.page ||
          d.clip !== shot.clip ||
          d.direction !== shot.view ||
          d.skin !== shot.skin ||
          d.fallback !== shot.fallback ||
          complete() ||
          reel.at(-1)?.cell === d.cell
        )
          return;
        ctx.drawImage(gl, 0, 0);
        reel.push({
          cell: d.cell,
          box: bounds(),
          x: c.x,
          z: c.z,
          hit: action.id === "basic" && action.contacted,
          image: buffer.toDataURL("image/png").split(",")[1],
        });
      };
    });
    await p.locator(".dimension-viewport canvas").focus();
    return p;
  }
  async function record(p, name, clip, page, view, skin, key, opts = {}) {
    const fallback = !!opts.fallback,
      short = ["basic", "select"].includes(clip),
      count = opts.count ?? 8;
    if (
      clip === "basic" &&
      (await p.evaluate(() => r.actions.action.id === "basic"))
    ) {
      const start = await p.evaluate(() => c.time);
      await p.waitForFunction((t) => c.time > t + 1.3, start);
    }
    if (opts.stage !== undefined) await p.evaluate((o) => stage(o), opts.stage);
    await p.evaluate(
      (o) => {
        window.reel = [];
        window.shot = o;
      },
      { page, clip, skin, view, short, count, fallback },
    );
    const keys = Array.isArray(key) ? key : key ? [key] : [];
    for (const k of keys) {
      if (short) await p.keyboard.press(k);
      else await p.keyboard.down(k);
    }
    try {
      await p.waitForFunction(() => complete());
    } catch (e) {
      throw Error(
        name +
          ": " +
          JSON.stringify(
            await p.evaluate(() => ({
              display: d,
              action: r.actions.action.id,
              cells: reel.map((f) => f.cell),
            })),
          ),
        { cause: e },
      );
    }
    for (const k of keys) if (!short) await p.keyboard.up(k);
    const seq = await p.evaluate(() => {
      shot = null;
      return reel;
    });
    for (let i = 0; i < seq.length; i++)
      writeFileSync(
        `${folder}/${name}-${i}.png`,
        Buffer.from(seq[i].image, "base64"),
      );
    gates[name] = seq.map((f) => f.box);
    report[name] = {
      page,
      view,
      skin,
      cells: seq.map((v) => v.cell),
      distance: +Math.hypot(
        seq.at(-1).x - seq[0].x,
        seq.at(-1).z - seq[0].z,
      ).toFixed(2),
    };
    assert(new Set(seq.map((v) => v.cell)).size >= Math.min(4, count), name);
    if (clip === "basic")
      assert(
        seq.some((v) => v.hit),
        name + ": sem contato",
      );
    if (short) await p.waitForFunction(() => r.actions.action.remaining === 0);
    return seq;
  }
  try {
    const p = await enter(false),
      civil = "civil";
    await record(p, "repouso", "idle", "civil-eixo", "front", civil, null, {
      stage: 0,
    });
    await record(p, "marcha", "walk", "civil-perfil", "right", civil, "d");
    assert(report.marcha.distance > 0.4);
    const dash = await record(
      p,
      "arrancada",
      "boost",
      "civil-perfil",
      "right",
      civil,
      ["d", "Shift"],
      { count: 2, stage: 2 },
    );
    assert(dash.every((f) => f.cell >= 16 && f.cell < 24));
    assert(report.arrancada.distance > 0);
    await record(p, "direto", "basic", "pulso-civil", "right", civil, "x", {
      stage: 2,
    });
    const cross = await record(
      p,
      "guarda",
      "basic",
      "pulso-civil",
      "front",
      civil,
      "x",
      { stage: 0 },
    );
    assert(cross.every((f) => f.cell >= 8 && f.cell < 16));
    await record(
      p,
      "mostrador",
      "select",
      "civil-mostrador",
      "front",
      civil,
      "r",
    );
    for (const [kit, skin, punch] of [
      ["motor_bio_forja", "bio_forja", "punho-forja"],
      ["lamina_dominio_anciao", "dominio", "fio-dominio"],
      ["mare_astral", "mare", "duplo-mare"],
    ]) {
      await p.selectOption("#archetype", kit);
      await p.evaluate(() => stage(0));
      await p.waitForFunction(
        () => d.skin === "civil" && d.page === "civil-eixo",
      );
      await p.locator(".dimension-viewport canvas").focus();
      await p.keyboard.press("t");
      await p.waitForFunction(
        (id) => d.skin === id && d.clip === "idle" && !d.fallback,
        skin,
      );
      await record(p, skin, "basic", punch, "frontRight", skin, "x", {
        stage: 1,
      });
    }
    await p.selectOption("#archetype", "nucleo_dez_forma");
    await p.locator(".dimension-viewport canvas").focus();
    await p.evaluate(() => stage(3));
    await p.keyboard.press("f");
    await p.waitForFunction(() => c.flying);
    const bank = await record(
      p,
      "curva",
      "flight",
      "voo-lastro",
      "backRight",
      civil,
      ["w", "d"],
    );
    assert(bank.every((f) => f.cell >= 32 && f.cell < 40));
    assert(report.curva.distance > 0.5);
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => labDimension.mode === "2d");
    await p.close();
    const offline = await enter(true);
    await record(offline, "reserva", "walk", "base", "right", civil, "d", {
      count: 5,
      fallback: true,
    });
    await offline.selectOption("#archetype", "motor_bio_forja");
    await offline.locator(".dimension-viewport canvas").focus();
    await offline.keyboard.press("t");
    await offline.waitForFunction(
      () => d.skin === "bio_forja" && d.clip === "idle" && d.page === "base",
    );
    await record(
      offline,
      "reserva-forja",
      "basic",
      "base",
      "front",
      "bio_forja",
      "x",
      { stage: 0, count: 4, fallback: true },
    );
    await offline.keyboard.press("Escape");
    await offline.waitForFunction(() => labDimension.mode === "2d");
    assert.deepEqual(errors, []);
    writeFileSync(`${folder}/enquadramentos.json`, JSON.stringify(gates));
    writeFileSync(`${folder}/registro.json`, JSON.stringify(report, null, 2));
    console.log(
      "Operador no WebGL: ENTRAR, passada, direto/cruzado e três golpes de traje, R, T, curva F e duas reservas sem as páginas opcionais.",
      report,
    );
  } finally {
    await browser.close();
  }
}
