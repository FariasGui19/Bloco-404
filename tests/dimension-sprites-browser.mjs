// Real assets + WebGL2. Long flight legs advance the production controller in
// fixed ticks (no altitude patch); screenshots are from the actual lab runtime.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
if (!process.env.BROWSER_EXECUTABLE)
  console.log(
    "Sprites WebGL: configure BROWSER_EXECUTABLE e PLAYWRIGHT_MODULE.",
  );
else {
  const { chromium } = await import(
    process.env.PLAYWRIGHT_MODULE ?? "playwright-core"
  );
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE,
    headless: true,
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
  try {
    mkdirSync(".qa", { recursive: true });
    const page = await browser.newPage({
        viewport: { width: 960, height: 640 },
      }),
      errors = [];
    page.setDefaultTimeout(90000);
    page.on("console", (m) => {
      if (m.type() === "error" && !m.text().includes("favicon"))
        errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400 && !r.url().endsWith("favicon.ico"))
        errors.push(`${r.status()} ${r.url()}`);
    });
    await page.addInitScript(() => {
      window.tones = 0;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...args) {
        window.tones++;
        return start.apply(this, args);
      };
    });
    const url = `${process.env.PREVIEW_ORIGIN ?? "http://127.0.0.1:8000"}/docs/setor-limiar-3d.html`;
    await page.goto(url);
    const storage = await page.evaluate(() => JSON.stringify(localStorage));
    const { cells, footprints } = await page.evaluate(async () => {
      const { auditCells, auditMipGuard } = await import(
        "/tests/fixtures/limiar-atlas-audit.js"
      );
      return { cells: await auditCells(), footprints: await auditMipGuard() };
    });
    assert.equal(cells.filled, 334);
    assert.equal(cells.used, 332);
    assert.equal(cells.empty, 10);
    assert(cells.minGutter >= 16);
    await page.click("#enter");
    await page.waitForFunction(
      () =>
        window.labDimension.mode === "3d" &&
        !window.labDimension.runtime.operator.display.fallback,
    );
    for (const [quality, w, h, css] of [
      ["1", 960, 640, "pixelated"],
      ["0.85", 816, 544, "auto"],
      ["0.6", 576, 384, "auto"],
    ]) {
      await page.selectOption(".dimension-quality", quality);
      const buffer = await page
        .locator(".dimension-viewport canvas")
        .evaluate((c) => [
          c.width,
          c.height,
          getComputedStyle(c).imageRendering,
        ]);
      assert.deepEqual(buffer, [w, h, css]);
    }
    await page.locator(".dimension-viewport canvas").focus();
    await page.evaluate(() => {
      window.r = window.labDimension.runtime;
      window.op = r.operator;
      window.draw = () => r.frame(0, { mode: "3d", progress: 1 });
    });
    assert(
      await page.evaluate(
        () =>
          op.contact.visible &&
          op.display.skin === "civil" &&
          r.surveyor.display.skin === "nexo",
      ),
    );
    await page.screenshot({ path: ".qa/atlas-land.png" });
    // Physical orbit (not a forced direction enum); W then turns the operator's back to us.
    await page.mouse.move(405, 305);
    await page.mouse.down();
    await page.mouse.move(680, 310, { steps: 6 });
    await page.mouse.up();
    await page.waitForFunction(() => op.display.direction === "right");
    await page.keyboard.down("w");
    await page.waitForFunction(
      () => op.display.direction === "back" && op.display.clip === "walk",
    );
    await page.keyboard.up("w");
    await page.evaluate(() => {
      r.controller.vx = r.controller.vz = 0;
    });
    await page.keyboard.press("t");
    await page.waitForFunction(
      () => op.display.clip === "bracelet" && op.effects.wave.visible,
    );
    assert.equal(
      await page.evaluate(() => window.tones),
      0,
      "opt-in: mudo de verdade",
    );
    await page.waitForFunction(
      () => op.display.skin === "forma_veloz" && op.display.clip === "idle",
    );
    await page.click(".dimension-sound");
    await page.locator(".dimension-viewport canvas").focus();
    const tones = await page.evaluate(() => window.tones);
    await page.keyboard.press("t");
    await page.waitForFunction(
      () => r.actions.action.returning && op.effects.lamp.intensity > 0,
    );
    assert.equal(await page.evaluate(() => window.tones), tones + 2);
    await page.waitForFunction(
      () => op.display.skin === "civil" && op.display.clip === "idle",
    );
    // Registered sheets for each equipped kit: native T -> J/K/L; render at a sampled native impact.
    const played = [];
    for (const [kit, skin] of [
      ["motor_bio_forja", "bio_forja"],
      ["lamina_dominio_anciao", "dominio"],
      ["mare_astral", "mare"],
    ]) {
      await page.selectOption("#archetype", kit);
      await page.locator(".dimension-viewport canvas").focus();
      await page.keyboard.press("t");
      await page.waitForFunction(
        (id) => op.display.skin === id && op.display.clip === "transform",
        skin,
      );
      const casts = await page.evaluate(async () => {
        // A chamada síncrona não dá um turno ao decoder da primeira pintura
        // de J. Parar o relógio no impacto, nunca forçar UV/ready/fallback.
        const frame = r.frame;
        r.frame = (_, t) => frame(0, t);
        try {
          r.actions.update(1.06);
          draw();
          const out = [];
          for (const slot of ["primary", "secondary", "signature"]) {
            r.actions.update(2.1);
            const player = r.controller.state.player;
            player.energy = 100;
            if (!r.actions.trigger(slot, r.controller))
              throw Error(slot + " bloqueado");
            draw();
            r.actions.update(r.actions.action.duration * 0.59);
            draw();
            const until = performance.now() + 15000;
            while (op.display.fallback && performance.now() < until) {
              await new Promise(requestAnimationFrame);
              draw();
            }
            if (r.orbit.framing.mode !== "combat")
              throw Error("sem enquadramento de combate");
            out.push([
              r.actions.action.id,
              op.display.clip,
              op.display.cell,
              player.energy,
              op.display.fallback,
              op.effects.bolt.visible,
            ]);
          }
          return out;
        } finally {
          r.frame = frame;
        }
      });
      assert(
        casts.every((a) => a[3] < 100 && !a[4]),
        JSON.stringify({ skin, casts }),
      );
      assert.equal(casts[1][1], "scan");
      assert.equal(casts[2][1], "signature");
      if (skin === "mare") assert(casts[0][5]);
      played.push([skin, ...casts.map((a) => a[1])]);
      await page.screenshot({ path: `.qa/atlas-${skin}-skill.png` });
      await page.evaluate(() => r.actions.update(2));
    }
    // Start in navigable water with Maré; actual keys combine depth + horizontal travel.
    await page.evaluate(() =>
      Object.assign(r.controller, {
        x: 85,
        z: 80,
        y: -0.5,
        vx: 0,
        vy: 0,
        vz: 0,
        grounded: false,
      }),
    );
    await page.keyboard.down("Control");
    await page.keyboard.down("w");
    await page.waitForFunction(
      () =>
        r.controller.y < -4 &&
        Math.hypot(r.controller.x - 85, r.controller.z - 80) > 3 &&
        op.display.clip === "dive",
    );
    assert(
      await page.evaluate(
        () =>
          r.camera.position.y < -0.25 &&
          r.orbit.framing.mode === "water" &&
          !op.locator.visible &&
          !op.contact.visible,
      ),
    );
    await page.screenshot({ path: ".qa/atlas-dive.png" });
    await page.keyboard.up("Control");
    await page.keyboard.up("w");
    await page.keyboard.down("Space");
    await page.waitForFunction(() => r.controller.mode === "NADO");
    await page.keyboard.up("Space");
    await page.selectOption("#archetype", "nucleo_dez_forma");
    await page.locator(".dimension-viewport canvas").focus();
    await page.keyboard.press("f");
    await page.waitForFunction(
      () => r.controller.flying && r.orbit.framing.mode === "air",
    );
    // Accelerate wall-clock QA only: no y/mode/energy writes on either orbital leg.
    const orbital = await page.evaluate(async () => {
      const { STAR_FIELDS, ORBIT } = await import(
        "/js/dimension/orbit-zone.js"
      );
      const c = r.controller;
      const fly = (ticks, keys, yaw = 0) => {
        const input = { keys: new Set(keys), pressed: new Set() };
        for (let i = 0; i < ticks; i++) c.step(1 / 60, input, yaw, 0);
      };
      window.fly = fly;
      const start = c.y;
      fly(960, ["Space"]);
      const field = STAR_FIELDS[0],
        range = () => Math.hypot(c.x - field.x, c.y - field.y, c.z - field.z),
        distance = range();
      const bearing = Math.atan2(c.x - field.x, c.z - field.z);
      fly(150, ["KeyW", "ShiftLeft"], bearing);
      r.orbit.drag(
        (r.orbit.yaw - bearing) / 0.006,
        (0.22 - r.orbit.pitch) / 0.004,
      );
      draw();
      return {
        start,
        height: c.y,
        entered: c.y >= ORBIT.enter,
        closed: distance - range(),
        energy: c.state.player.energy,
      };
    });
    assert(
      orbital.start < 2 &&
        orbital.entered &&
        orbital.closed > 80 &&
        orbital.energy < 100,
      JSON.stringify(orbital),
    );
    await page.waitForFunction(
      () =>
        op.pose.state === "space" &&
        r.world.orbitFields.root.visible &&
        r.orbit.framing.distance > 1.5,
    );
    assert(
      await page.evaluate(
        () =>
          op.locator.visible &&
          !op.contact.visible &&
          r.world.environment.sky.material.uniforms.uOrbit.value === 1,
      ),
    );
    await page.screenshot({ path: ".qa/atlas-orbit.png" });
    await page.evaluate(() => {
      fly(1100, ["ControlLeft"]);
      draw();
    });
    await page.waitForFunction(
      () => !r.controller.orbital && r.controller.y < 60,
    );
    // Staged beside the actual lighthouse proxy. Turn the arm through its wall,
    // then out again; both the smoothed lens and the subject stay on our side.
    await page.evaluate(async () => {
      const { groundAt } = await import("/js/dimension/sector-data.js");
      Object.assign(r.controller, {
        x: 40,
        z: -26.8,
        y: groundAt(40, -26.8),
        grounded: true,
        flying: false,
        vx: 0,
        vy: 0,
        vz: 0,
      });
      r.orbit.drag(r.orbit.yaw / 0.006, (0.12 - r.orbit.pitch) / 0.004);
      draw();
    });
    await page.waitForFunction(
      () =>
        Math.cos(r.orbit.yaw) > 0.98 &&
        r.orbit.obstructed &&
        r.camera.position.z > -26.5 &&
        r.camera.position.z < -24.1 &&
        r.camera.position.distanceTo(r.orbit.target) < 3.35,
    );
    await page.evaluate(() => r.orbit.drag(Math.PI / 0.006, 0));
    await page.waitForFunction(
      () =>
        !r.orbit.obstructed && r.camera.position.distanceTo(r.orbit.target) > 5,
    );
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => window.labDimension.mode === "2d");
    assert.equal(
      await page.evaluate(() => JSON.stringify(localStorage)),
      storage,
    );
    assert.deepEqual(errors, []);
    // Total atlas failure on a NEW world still draws a cutout, executes T, moves and exits.
    let blocked = 0;
    const refusedPaint = new Set();
    await page.route(
      /\/sprites\/campo-dimensional\/[^/?]+\.png(?:\?.*)?$/,
      (route) => {
        refusedPaint.add(route.request().url());
        return route.abort();
      },
    );
    await page.route(
      /\/sprites\/limiar-entidades\/[^/?]+\.png(?:\?.*)?$/,
      (route) => {
        blocked++;
        return route.abort();
      },
    );
    await page.click("#enter");
    await page.waitForFunction(
      () =>
        window.labDimension.mode === "3d" &&
        window.labDimension.runtime.operator.display.skin === "embedded",
    );
    await page.keyboard.press("t");
    await page.keyboard.down("w");
    await page.waitForFunction(
      () =>
        window.labDimension.runtime.controller.speed > 3 &&
        window.labDimension.runtime.operator.root.userData.identity.form ===
          "forma_veloz",
    );
    await page.keyboard.up("w");
    assert(blocked >= 3 && blocked <= 4);
    assert(refusedPaint.size >= 1);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => window.labDimension.mode === "2d");
    assert.equal(await page.locator(".dimension-viewport canvas").count(), 0);
    console.log(
      "Sprites WebGL2: células RGBA, órbita/direção/contato, T com áudio opt-in, casts, nado, voo→espaço→retorno e 404 OK.",
      { cells, footprints, played, orbital, blocked },
    );
  } finally {
    await browser.close();
  }
}
