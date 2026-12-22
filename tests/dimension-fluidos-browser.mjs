import assert from "node:assert/strict";
if (!process.env.BROWSER_EXECUTABLE)
  console.log("Prova de projeção: configure Chromium/Playwright.");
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
  try {
    const p = await browser.newPage({ viewport: { width: 800, height: 600 } }),
      errors = [];
    p.setDefaultTimeout(90000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(
      (process.env.PREVIEW_ORIGIN ?? "http://127.0.0.1:8000") +
        "/docs/setor-limiar-3d.html",
    );
    const save = await p.evaluate(() => JSON.stringify(localStorage));
    await p.locator(".dimension-quality").evaluate((el) => {
      el.value = "0.6";
    });
    await p.click("#enter");
    await p.waitForFunction(
      () => labDimension.mode === "3d" || labDimension.error,
    );
    assert.equal(await p.evaluate(() => labDimension.error), "");
    const proof = await p.evaluate(async () => {
      const { auditFluidDraws } = await import(
        "/tests/fixtures/limiar-fluidos-audit.js"
      );
      return auditFluidDraws(labDimension.runtime);
    });
    assert.equal(proof.draws, 704);
    assert.equal(proof.cells, 256);
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => labDimension.mode === "2d");
    assert.equal(await p.evaluate(() => JSON.stringify(localStorage)), save);
    await p.goto(new URL("limiar-lupa-de-movimento.html", p.url()).href);
    await p.selectOption("#clip", "mare:swimDown");
    await p.check("#left");
    await p.click("#next");
    await p.waitForFunction(() =>
      document
        .querySelectorAll("figcaption span")[1]
        ?.textContent.includes("célula 57 · espelho"),
    );
    assert.equal(await p.locator("#beat").textContent(), "2 / 8");
    assert.deepEqual(errors, []);
    console.log(
      "256 células no operador do ENTRAR, 11 clipes × 8 azimutes × 8 fases, saída sem save:",
      proof,
    );
  } finally {
    await browser.close();
  }
}
