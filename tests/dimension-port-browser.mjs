// O mesmo UI/runtime em outro setor, sem chão, IDs, roteiro, alvo, órbita,
// guia, páginas opcionais nem chunks do Limiar. Não cria um mapa no jogo.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
if (!process.env.BROWSER_EXECUTABLE)
  console.log("Contrato espacial: configure Chromium/Playwright.");
else {
  const { chromium } = await import(
    process.env.PLAYWRIGHT_MODULE ?? "playwright-core"
  );
  const b = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE,
    headless: true,
    args: [
      "--no-sandbox",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
    env: {
      ...process.env,
      LD_LIBRARY_PATH: process.env.BROWSER_LIBRARY_PATH ?? "",
    },
  });
  try {
    mkdirSync(".qa", { recursive: true });
    const p = await b.newPage({
        viewport: { width: 680, height: 580 },
        reducedMotion: "reduce",
        hasTouch: true,
      }),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400 && !r.url().endsWith("favicon.ico"))
        errors.push(r.url());
    });
    await p.goto(
      (process.env.PREVIEW_ORIGIN ?? "http://127.0.0.1:8000") +
        "/tests/fixtures/sector-port.html",
    );
    await p.click("#dimension-entry");
    await p.waitForFunction(
      () => window.resumeLoad && manager.mode === "loading",
    );
    assert(await p.locator(".arrival-seal svg").isVisible());
    assert(await p.locator(".dimension-exit").isVisible());
    assert(!(await p.locator(".dimension-settings select").isVisible()));
    assert(!(await p.locator(".dimension-status").isVisible()));
    assert(
      await p
        .locator(".dimension-portrait")
        .evaluate((im) => im.complete && im.naturalWidth > 0),
    );
    await p.screenshot({ path: ".qa/caderno-chegada.png" });
    await p.evaluate(() => resumeLoad());
    await p.waitForFunction(() => manager.mode === "3d" || manager.error);
    assert.equal(await p.evaluate(() => manager.error), "");
    assert.deepEqual(
      await p.evaluate(() => {
        const r = manager.runtime;
        return [
          r.sectorId,
          r.controller.x,
          r.controller.y,
          r.controller.z,
          r.controller.mode,
          !!r.resonator,
          !!r.surveyor,
        ];
      }),
      ["qa", -4, -4, 7, "TERRA", false, false],
    );
    assert(await p.locator('.dimension-nucleo[data-mode="relay"]').isVisible());
    await p.waitForFunction(() =>
      /ALT -4\.0 m\s+PROF 0\.0 m/.test(
        document.querySelector(".dimension-flight").textContent,
      ),
    );
    await p.keyboard.press("e");
    await p.waitForFunction(
      () =>
        document.querySelector(".dimension-notice").textContent === "Fita lida",
    );
    for (const [key, page] of [
      ["i", "cargo"],
      ["p", "tree"],
      ["m", "routes"],
    ]) {
      await p.keyboard.press(key);
      assert(await p.locator(`dialog[open][data-page="${page}"]`).isVisible());
      const [t, id] = await p.evaluate(() => [
        manager.runtime.controller.time,
        manager.runtime.actions.action.id,
      ]);
      if (key === "i")
        assert((await p.locator(".specimen").innerText()).includes("CORAL"));
      if (key === "p") {
        await p.locator(".skill-node[data-plan]").first().click();
        assert(
          (await p.locator(".skill-leaves").innerText()).includes("Em projeto"),
        );
      }
      if (key === "m") {
        assert(
          (await p.locator(".field-console").innerText()).includes(
            "Registro de ensaio",
          ),
        );
        await p.locator('[data-poi-id="qc.fita"]').click();
        assert(
          (await p.locator(".chart-caption").innerText()).includes(
            "Fita de ensaio",
          ),
        );
      }
      await p.keyboard.press("x");
      await p.evaluate(() => {
        for (let i = 0; i < 10; i++) manager.tick(0.04);
      });
      assert.equal(await p.evaluate(() => manager.runtime.controller.time), t);
      assert.equal(
        await p.evaluate(() => manager.runtime.actions.action.id),
        id,
      );
      await p.keyboard.press(key);
      assert(!(await p.locator(".field-console").isVisible()));
      assert.equal(await p.evaluate(() => manager.mode), "3d");
    }
    // Telefone deitado. Não basta constar no DOM: o centro de cada botão
    // precisa receber o toque, inclusive o primeiro/último em cada fileira.
    await p.setViewportSize({ width: 740, height: 360 });
    for (const code of ["KeyR", "KeyF"])
      assert.equal(
        await p
          .locator(
            `.dimension-touch [data-spatial-key="${code}"],.dimension-combat-touch [data-spatial-key="${code}"]`,
          )
          .isVisible(),
        false,
        `${code} não pertence à Forja`,
      );
    const hiddenTouches = await p
      .locator(
        ".dimension-touch button:not([hidden]),.dimension-combat-touch button:not([hidden]),.field-dock button",
      )
      .evaluateAll((nodes) =>
        nodes.flatMap((b) => {
          const r = b.getBoundingClientRect(),
            top = document.elementFromPoint(
              r.x + r.width / 2,
              r.y + r.height / 2,
            );
          return r.width > 0 &&
            r.y >= 0 &&
            r.bottom <= innerHeight &&
            b.contains(top)
            ? []
            : [b.textContent];
        }),
      );
    assert.deepEqual(hiddenTouches, [], "ações acessíveis em tela baixa");
    await p.locator('[data-field="routes"]').tap();
    assert(await p.locator(".field-console[open] .dimension-map").isVisible());
    await p.getByRole("button", { name: "Fechar painel" }).tap();
    await p.keyboard.press("m");
    await p.keyboard.press("Escape");
    assert.equal(await p.evaluate(() => manager.mode), "3d");
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => manager.mode === "2d");
    assert.deepEqual(
      await p.evaluate(() => [
        manager.state.player.x,
        manager.state.player.y,
        manager.state.world.currentMapId,
        Object.keys(manager.state.progress.flags),
      ]),
      [42, 9, "mapa_2d", []],
    );
    assert.deepEqual(errors, []);
    console.log(
      "Setor alternativo WebGL: chegada com selo embutido, toque em 740×360, origem/piso/kit/registro/POI próprios, bracelete, I/P/M pausa/recolhe, retorno 2D sem flags Limiar OK.",
    );
  } finally {
    await b.close();
  }
}
