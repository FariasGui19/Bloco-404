// Dois slots de QA pelo menu real. As margens e o terraço são posições de
// amostragem, não um speedrun; as travessias contínuas estão em dimension-ooo.mjs.
import assert from "node:assert/strict";
if (!process.env.BROWSER_EXECUTABLE)
  console.log("Ooo: configure Chromium/Playwright e sirva a raiz do jogo.");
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
  const origin = process.env.PREVIEW_ORIGIN ?? "http://127.0.0.1:8000",
    errors = [];
  async function slot(completed) {
    const p = await browser.newPage({
      viewport: { width: 940, height: 620 },
      hasTouch: true,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(120000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400 && !r.url().endsWith("/favicon.ico"))
        errors.push(`${r.status()} ${r.url()}`);
    });
    p.on("console", (m) => {
      if (m.type() === "error" && !m.text().includes("favicon"))
        errors.push(m.text());
    });
    await p.goto(origin);
    await p.waitForFunction(() => typeof window.__morfador === "function");
    await p.evaluate(async (completed) => {
      const { createNewSave } = await import("/js/game/save.js");
      const s = createNewSave(1, "Cartógrafa");
      s.world = { lastMapId: "mare_cromatica_docas", lastSpawnId: "inicio" };
      Object.assign(s.progress, {
        archetype: "lamina_dominio_anciao",
        onboardingCompleted: true,
        flags: {
          docas_neblina_alcancada: true,
          docas_sinal_interceptado: true,
        },
        inventory: ["eco_ooo_qa"],
        mareCromatica: { versaoCronometro: 1, iniciada: false, restante: 600 },
        mareMission: { completed, rank: completed ? 4 : 1 },
        ...(completed && {
          dimensionalRupture: {
            id: "mare-cromatica:nulo:limiar-v1",
            destination: "setor_limiar",
            status: "arrived",
          },
        }),
      });
      localStorage.setItem("BLOCO404_SAVE_SLOT_1", JSON.stringify(s));
    }, completed);
    await p.click("#startBtn");
    await p.click(".continue-btn");
    await p.locator("#dimension-entry").waitFor({ state: "visible" });
    await p.evaluate(
      () => (document.querySelector(".dimension-quality").value = "0.6"),
    );
    return p;
  }
  const active = (p) =>
    p.waitForFunction(
      () => __dimension404.mode === "3d" || !!__dimension404.error,
    );
  try {
    const locked = await slot(false);
    assert.match(
      await locked.locator("#dimension-entry").innerText(),
      /SETOR LIMIAR/,
    );
    assert.equal(
      await locked.evaluate(() =>
        __dimension404.enter({ reason: "terra_de_ooo" }),
      ),
      false,
    );
    assert.equal(await locked.evaluate(() => __dimension404.mode), "2d");
    assert(
      !(await locked.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .some((r) => r.name.includes("/sectors/ooo")),
      )),
    );
    await locked.close();
    const p = await slot(true);
    const entry = p.locator("#dimension-entry"),
      dialog = p.locator("dialog.ooo-selector");
    assert.match(await entry.innerText(), /ESCOLHER DESTINO/);
    assert(
      !(await p.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .some(
            (r) =>
              r.name.includes("/sectors/ooo") ||
              r.name.includes("/terra-de-ooo/"),
          ),
      )),
    );
    await p.evaluate(async () => {
      const { state } = await import("/js/game/state.js");
      window.tripBefore = {
        player: state.player,
        progress: state.progress,
        bag: state.progress.inventory,
        bay: JSON.stringify(state.progress.mareMission),
        rupture: JSON.stringify(state.progress.dimensionalRupture),
        x: state.player.x,
        y: state.player.y,
        map: state.world.currentMapId,
      };
    });
    await entry.click();
    await dialog.waitFor();
    await p.keyboard.press("Escape");
    assert(!(await dialog.isVisible()));
    assert.equal(await p.evaluate(() => __dimension404.mode), "2d");
    await entry.click();
    await dialog.locator('[data-tab="guide"]').click();
    assert(
      await dialog.getByText("Sob a superfície", { exact: true }).isVisible(),
    );
    await dialog.locator('[data-tab="expedition"]').click();
    await dialog.locator('[data-trip="ooo.nuvem"]').click();
    await dialog
      .locator('[data-site="ooo.nuvem"][aria-pressed="true"]')
      .waitFor();
    await dialog.locator(".atlas-launch").click();
    await active(p);
    assert.equal(await p.evaluate(() => __dimension404.error), "");
    assert.deepEqual(
      await p.evaluate(() => {
        const r = __dimension404.runtime,
          c = r.controller;
        return [
          r.sectorId,
          c.mode,
          c.grounded,
          c.canFly,
          c.canDive,
          c.state.progress.archetype,
          c.space.blocked(c.x, c.y, c.z),
          r.world.chunks.length,
          r.world.layout.pois.length,
        ];
      }),
      [
        "terra_de_ooo",
        "TERRA",
        true,
        true,
        true,
        "lamina_dominio_anciao",
        false,
        9,
        13,
      ],
    );
    assert.equal(
      await p.locator('.dimension-nucleo [data-spatial-key="KeyR"]').count(),
      0,
    );
    await p.waitForFunction(() =>
      document.querySelector(".field-goal").textContent.includes("Reino Nuvem"),
    );
    await p.keyboard.down("w");
    await p.waitForFunction(() => __dimension404.runtime.controller.z < 116);
    await p.keyboard.up("w");
    await p.keyboard.press("Space");
    await p.waitForFunction(() => !__dimension404.runtime.controller.grounded);
    const yaw = await p.evaluate(() => __dimension404.runtime.orbit.yaw);
    await p.mouse.move(440, 251);
    await p.mouse.down();
    await p.mouse.move(520, 276, { steps: 4 });
    await p.mouse.up();
    await p.mouse.wheel(0, 180);
    await p.waitForFunction(
      (y) => Math.abs(__dimension404.runtime.orbit.yaw - y) > 0.19,
      yaw,
    );
    for (const [key, page] of [
      ["i", "cargo"],
      ["p", "tree"],
      ["m", "routes"],
    ]) {
      await p.keyboard.press(key);
      await p.locator(`.field-console[open][data-page="${page}"]`).waitFor();
    }
    assert.equal(
      await p.locator(".dimension-landmark-list button").count(),
      13,
    );
    await p.locator('[data-poi-id="ooo.recife"]').click();
    assert.match(
      await p.locator(".chart-caption").innerText(),
      /Arco do Recife/,
    );
    await p.keyboard.press("Escape");
    assert.equal(await p.evaluate(() => __dimension404.mode), "3d");
    await p.evaluate(() => {
      const c = __dimension404.runtime.controller;
      Object.assign(c, {
        x: -781,
        z: 293,
        y: -0.42,
        vx: 0,
        vy: 0,
        vz: 0,
        flying: false,
        grounded: false,
      });
    });
    await p.waitForFunction(
      () => __dimension404.runtime.controller.mode === "NADO",
    );
    await p.keyboard.down("Control");
    await p.waitForFunction(() => __dimension404.runtime.controller.y < -10);
    await p.keyboard.up("Control");
    await p.waitForFunction(() =>
      document
        .querySelector("#dimension-root")
        .classList.contains("underwater"),
    );
    await p.keyboard.press("e");
    await p.waitForFunction(() =>
      document
        .querySelector(".dimension-notice")
        .textContent.includes("SELO 13"),
    );
    await p.keyboard.down("Space");
    await p.waitForFunction(
      () => __dimension404.runtime.controller.mode === "NADO",
    );
    await p.keyboard.up("Space");
    const fly = p.locator('.dimension-touch [data-spatial-key="KeyF"]');
    assert(await fly.isVisible());
    await fly.tap();
    await p.keyboard.down("Space");
    await p.waitForFunction(
      () =>
        __dimension404.runtime.controller.flying &&
        __dimension404.runtime.controller.y > 2,
    );
    await p.keyboard.up("Space");
    await p.evaluate(() => {
      const c = __dimension404.runtime.controller;
      // Nuvem (terraço y 65) no mundo ampliado: POI real ×PLAN
      Object.assign(c, { x: -319.78, z: -119.24, y: 70, vx: 0, vy: 0, vz: 0 });
    });
    await p.keyboard.down("Control");
    // Tolerância de 5 cm: o pouso pode assentar a 65 ± épsilon de float.
    await p.waitForFunction(() => {
      const c = __dimension404.runtime.controller;
      return c.grounded && !c.flying && Math.abs(c.y - 65) < 0.05;
    });
    await p.keyboard.up("Control");
    await p.keyboard.press("e");
    await p.waitForFunction(() =>
      document
        .querySelector(".dimension-notice")
        .textContent.includes("SELO 12"),
    );
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => __dimension404.mode === "2d");
    const check = () =>
      p.evaluate(async () => {
        const { state } = await import("/js/game/state.js"),
          b = tripBefore,
          s = JSON.parse(localStorage.getItem("BLOCO404_SAVE_SLOT_1"));
        return [
          state.player === b.player,
          state.progress === b.progress,
          state.progress.inventory === b.bag,
          state.world.currentMapId === b.map,
          state.player.x === b.x && state.player.y === b.y,
          JSON.stringify(state.progress.mareMission) === b.bay,
          JSON.stringify(state.progress.dimensionalRupture) === b.rupture,
          s.progress.mareMission.completed,
          s.progress.archetype === "lamina_dominio_anciao",
          s.progress.inventory.includes("eco_ooo_qa"),
          document.querySelectorAll(".dimension-viewport canvas").length === 0,
        ];
      });
    assert((await check()).every(Boolean));
    await entry.click();
    await dialog.locator(".training").click();
    await active(p);
    assert.deepEqual(
      await p.evaluate(() => [
        __dimension404.runtime.sectorId,
        __dimension404.runtime.controller.canFly,
        __dimension404.runtime.controller.canDive,
      ]),
      ["setor_limiar", false, false],
    );
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => __dimension404.mode === "2d");
    await entry.click();
    await dialog.locator('[data-tab="expedition"]').click();
    await dialog.locator(".atlas-launch").click();
    await active(p);
    assert.equal(
      await p.evaluate(() => __dimension404.runtime.sectorId),
      "terra_de_ooo",
    );
    await p.evaluate(() =>
      document
        .querySelector(".dimension-viewport canvas")
        .getContext("webgl2")
        .getExtension("WEBGL_lose_context")
        .loseContext(),
    );
    await p.waitForFunction(() => __dimension404.mode === "2d");
    assert.match(
      await p.locator("#dimension-error").innerText(),
      /Contexto WebGL perdido/,
    );
    assert((await check()).every(Boolean));
    assert.deepEqual(errors, []);
    console.log(
      "Ooo WebGL: slot bloqueado + slot pós-Baía real, seletor/carta/guia, WASD/salto, órbita, I/P/M, NADO/SUBMERSO, toque F, pouso 65 m, selos 13 e 12, Esc/2D, Limiar sem empréstimo e reentrada/perda de contexto OK.",
    );
  } finally {
    await browser.close();
  }
}
