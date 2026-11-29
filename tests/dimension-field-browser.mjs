// Exercício do painel modal, entradas reais e pixels das duas páginas opcionais.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
if (!process.env.BROWSER_EXECUTABLE)
  console.log("Instrumentos do Limiar: configure Chromium/Playwright.");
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
    const url = `${process.env.PREVIEW_ORIGIN ?? "http://127.0.0.1:8000"}/docs/setor-limiar-3d.html`;
    const p = await browser.newPage({ viewport: { width: 960, height: 640 } }),
      errors = [];
    p.setDefaultTimeout(90000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error" && !m.text().includes("favicon"))
        errors.push(m.text());
    });
    await p.addInitScript(() => {
      window.tones = 0;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...args) {
        window.tones++;
        return start.apply(this, args);
      };
    });
    await p.goto(url);
    const png = await p.evaluate(async () => {
      const { MOTION_STRIPS } = await import("/js/dimension/motion-strips.js");
      const result = {};
      for (const [page, { count }] of Object.entries(MOTION_STRIPS)) {
        const bitmap = await createImageBitmap(
          await (
            await fetch(`/assets/sprites/limiar-entidades/${page}.png`)
          ).blob(),
        );
        const c = document.createElement("canvas");
        c.width = bitmap.width;
        c.height = bitmap.height;
        const ctx = c.getContext("2d");
        ctx.drawImage(bitmap, 0, 0);
        bitmap.close();
        const a = ctx.getImageData(0, 0, c.width, c.height).data;
        let guard = 256,
          filled = 0;
        for (let i = 0; i < 64; i++) {
          let visible = 0;
          for (let y = 0; y < 256; y++)
            for (let x = 0; x < 256; x++) {
              const alpha =
                a[
                  ((Math.floor(i / 8) * 256 + y) * c.width +
                    (i % 8) * 256 +
                    x) *
                    4 +
                    3
                ];
              if (!alpha) continue;
              if (i >= count) throw Error("slot vazio com tinta");
              guard = Math.min(guard, x, y, 255 - x, 255 - y);
              if (alpha >= 96) visible++;
            }
          if (visible > 900) filled++;
        }
        result[page] = { filled, guard };
      }
      return result;
    });
    assert.equal(png.vetor.filled, 63);
    assert.equal(png.corrente.filled, 64);
    assert(png.vetor.guard >= 16 && png.corrente.guard >= 16);
    const storage = await p.evaluate(() => JSON.stringify(localStorage));
    await p.evaluate(() => {
      const progress = labDimension.state.progress;
      progress.inventory = [
        "registro_de_calibracao",
        "fragmento_sincronizacao",
      ];
      progress.activeQuest = {
        title: "Rota do metrô",
        description: "Retorne ao terminal.",
      };
      progress.questLog = {
        mare_cromatica_ancora: { counters: [1, 0, 0], status: "active" },
      };
    });
    await p.click("#enter");
    await p.waitForFunction(() => labDimension.mode === "3d");
    await p.selectOption(".dimension-quality", "0.6");
    await p.locator(".dimension-viewport canvas").focus();
    await p.evaluate(() => {
      window.r = labDimension.runtime;
      window.c = r.controller;
    });
    await p.keyboard.down("w");
    await p.waitForFunction(() => c.speed > 1);
    await p.keyboard.press("i");
    await p.click('[data-channel="fragmento_sincronizacao"]');
    assert(
      (await p.locator(".field-detail").innerText()).includes(
        "alinhar os terminais",
      ),
    );
    const paused = await p.evaluate(() => [
      c.x,
      c.z,
      c.time,
      r.actions.action.id,
    ]);
    await p.keyboard.press("x");
    await p.keyboard.press("t");
    await p.keyboard.press("p");
    assert.equal(
      await p.locator(".field-rack button:not(:disabled)").count(),
      0,
    );
    await p.keyboard.press("m");
    await p
      .locator(".field-console")
      .screenshot({ path: ".qa/field-mesa.png" });
    await p.click('[data-channel="quest:mare_cromatica_ancora"]');
    assert((await p.locator(".field-detail").innerText()).includes("1/1"));
    await p.getByRole("button", { name: "Fixar no visor" }).click();
    assert.deepEqual(
      await p.evaluate(() => [c.x, c.z, c.time, r.actions.action.id]),
      paused,
    );
    await p.keyboard.up("w");
    await p.keyboard.press("Escape");
    assert.equal(await p.evaluate(() => labDimension.mode), "3d");
    await p.waitForFunction(() =>
      document
        .querySelector(".field-goal")
        .textContent.includes("Abrir o selo"),
    );
    await p.evaluate(() => {
      c.state.progress.archetypeProgress.nucleo_dez_forma = { level: 4, xp: 8 };
    });
    await p.click('[data-field="tree"]');
    await p
      .locator(".field-rack button:not(:disabled)")
      .filter({ hasText: "QUEBRA" })
      .click();
    assert.equal(
      await p.evaluate(() => c.state.progress.tools.nucleo_dez_forma),
      "nucleo_bruto",
    );
    await p.getByRole("button", { name: "Fechar painel" }).click();
    await p.locator(".dimension-viewport canvas").focus();
    await p.evaluate(() => {
      const v = r.resonator.target;
      Object.assign(c, {
        x: v.x,
        z: v.z + 1.35,
        y: v.y - 1.05,
        vy: 0,
        vx: 0,
        vz: 0,
        yaw: Math.PI,
      });
    });
    await p.keyboard.press("x");
    await p.waitForFunction(
      () =>
        r.resonator.lastHit &&
        r.operator.display.clip === "basic" &&
        r.operator.display.page === "pulso-civil",
    );
    assert.match(
      await p.locator(".dimension-notice").innerText(),
      /ressonador · impacto \d+.*carga \d+\/36/i,
    );
    assert.equal(await p.evaluate(() => window.tones), 0);
    await p.waitForFunction(() => r.actions.action.remaining === 0);
    await p.click(".dimension-sound");
    const tones = await p.evaluate(() => window.tones);
    await p.locator(".dimension-viewport canvas").focus();
    await p.keyboard.press("x");
    await p.keyboard.down("w");
    await p.waitForFunction(
      () =>
        r.actions.action.contacted &&
        r.actions.action.serial === r.resonator.lastHit.serial &&
        c.speed > 0 &&
        r.actions.action.remaining > 0,
    );
    assert(await p.evaluate((t) => window.tones >= t + 3, tones));
    await p.waitForFunction(
      () =>
        r.actions.action.remaining === 0 && r.operator.display.clip === "walk",
    );
    await p.keyboard.up("w");
    await p.keyboard.press("f");
    await p.keyboard.down("Space");
    await p.waitForFunction(
      () =>
        r.operator.display.clip === "ascent" &&
        r.operator.display.page === "voo-lastro" &&
        r.operator.display.cell >= 8,
    );
    await p.keyboard.up("Space");
    await p.keyboard.down("d");
    await p.keyboard.down("Shift");
    await p.waitForFunction(
      () =>
        r.operator.display.clip === "boostFlight" &&
        r.operator.display.page === "voo-vetor" &&
        r.operator.effects.wake.visible &&
        r.operator.display.direction === "right",
    );
    await p.screenshot({ path: ".qa/field-vetor.png" });
    await p.keyboard.up("Shift");
    await p.keyboard.up("d");
    await p.selectOption("#archetype", "mare_astral");
    await p.evaluate(() => {
      Object.assign(c, {
        x: 83,
        z: 86,
        y: -0.42,
        vx: 0,
        vz: 0,
        vy: 0,
        flying: false,
        grounded: false,
      });
      c.state.player.equippedSuit = "mare";
    });
    await p.locator(".dimension-viewport canvas").focus();
    await p.keyboard.down("d");
    await p.waitForFunction(
      () =>
        r.operator.display.skin === "mare" &&
        r.operator.display.clip === "swim" &&
        r.operator.effects.wake.visible &&
        r.operator.display.page === "nado-arrasto",
    );
    await p.keyboard.down("Control");
    await p.waitForFunction(
      () =>
        c.y < -3 &&
        r.operator.display.clip === "dive" &&
        r.operator.display.page === "nado-arrasto" &&
        r.operator.display.cell >= 8 &&
        r.operator.effects.dust.visible,
    );
    await p.screenshot({ path: ".qa/field-corrente.png" });
    await p.keyboard.up("Control");
    await p.keyboard.up("d");
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.waitForFunction(
      () =>
        !r.operator.effects.dust.visible && !r.operator.effects.wake.visible,
    );
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => labDimension.mode === "2d");
    assert.equal(await p.locator(".field-console").count(), 0);
    assert.equal(await p.evaluate(() => JSON.stringify(localStorage)), storage);
    assert.deepEqual(errors, []);
    // Outro mundo: falha seletiva das duas camadas opcionais, arte da pele continua disponível.
    const touch = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    touch.setDefaultTimeout(90000);
    touch.on("pageerror", (e) => errors.push(e.message));
    let misses = 0;
    await touch.route(/\/(vetor|corrente)\.png(?:\?.*)?$/, (route) => {
      misses++;
      return route.abort();
    });
    let absentPaint = 0;
    await touch.route(
      /\/sprites\/campo-dimensional\/[^/?]+\.png(?:\?.*)?$/,
      (route) => {
        absentPaint++;
        return route.abort();
      },
    );
    await touch.goto(url);
    await touch.click("#enter");
    await touch.waitForFunction(() => labDimension.mode === "3d");
    await touch.locator('[data-field="routes"]').tap();
    assert(
      await touch.locator(".field-console[open] .dimension-map").isVisible(),
    );
    await touch.getByRole("button", { name: "Fechar painel" }).tap();
    await touch
      .locator('.dimension-combat-touch [data-spatial-key="KeyX"]')
      .tap();
    await touch.waitForFunction(
      () =>
        labDimension.runtime.operator.display.clip === "basic" &&
        labDimension.runtime.operator.display.fallback,
    );
    await touch.waitForFunction(
      () => labDimension.runtime.actions.action.remaining === 0,
    );
    await touch.locator('.dimension-touch [data-spatial-key="KeyF"]').tap();
    await touch.waitForFunction(() => labDimension.runtime.controller.flying);
    assert.equal(
      await touch.evaluate(() => labDimension.runtime.operator.display.skin),
      "civil",
    );
    await touch.selectOption("#archetype", "mare_astral");
    await touch.evaluate(() => {
      const c = labDimension.runtime.controller;
      c.state.player.equippedSuit = "mare";
      Object.assign(c, { x: 84, z: 86, y: -4, grounded: false, vy: 0 });
    });
    await touch.waitForFunction(() => {
      const d = labDimension.runtime.operator.display;
      return (
        d.skin === "mare" &&
        d.fallback &&
        d.page === "base" &&
        d.clip === "tread"
      );
    });
    assert.equal(misses, 2);
    const point = await touch
        .locator('.dimension-touch [data-spatial-key="KeyD"]')
        .boundingBox(),
      touchSession = await touch.context().newCDPSession(touch);
    await touchSession.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [
        { x: point.x + point.width / 2, y: point.y + point.height / 2 },
      ],
    });
    await touch.waitForFunction(() => {
      const d = labDimension.runtime.operator.display;
      return (
        d.skin === "mare" &&
        d.direction === "right" &&
        d.page === "base" &&
        d.fallback
      );
    });
    await touchSession.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    assert(absentPaint > 0);
    assert(
      await touch
        .locator(".dimension-status")
        .evaluate(
          (panel) =>
            panel.scrollWidth <= panel.clientWidth &&
            [...panel.querySelectorAll(".dimension-vitals > span")].every(
              (value) =>
                value.getBoundingClientRect().right <=
                panel.getBoundingClientRect().right,
            ),
        ),
      "vida e energia cabem no cartão de toque sem cortar valores",
    );
    await touch.screenshot({ path: ".qa/field-toque.png" });
    await touch.keyboard.press("Escape");
    await touch.waitForFunction(() => labDimension.mode === "2d");
    assert.deepEqual(errors, []);
    console.log(
      "Instrumentos WebGL2: consulta sem escrita, bloqueios/instalação, fixação, foco/Esc, movimento e impacto com áudio opt-in, voo/nado, motion reduzido e toque com pintura e movimento opcionais bloqueados OK.",
      png,
    );
  } finally {
    await browser.close();
  }
}
