// Perfil reproduzível: amostra intervalos de rAF durante o desenho real, não tempo de cinco chamadas a
// render() enfileiradas. Executar sozinho para não disputar o rasterizador.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
if (!process.env.BROWSER_EXECUTABLE)
  console.log("Perfil de Ooo: configure Chromium/Playwright.");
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
      "--disable-dev-shm-usage",
    ],
    env: {
      ...process.env,
      LD_LIBRARY_PATH: process.env.BROWSER_LIBRARY_PATH ?? "",
    },
  });
  try {
    const p = await b.newPage({
        viewport: { width: 960, height: 600 },
        deviceScaleFactor: 1,
      }),
      errors = [];
    p.setDefaultTimeout(120000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto(
      (process.env.PREVIEW_ORIGIN ?? "http://127.0.0.1:8000") +
        "/docs/terra-de-ooo.html",
    );
    const quality = process.env.OOO_QUALITY ?? "0.85";
    assert(["0.6", "0.85", "1"].includes(quality));
    await p
      .locator(".dimension-quality")
      .evaluate((input, q) => (input.value = q), quality);
    await p.click('[data-trip="ooo.nuvem"]');
    await p.locator('[data-site="ooo.nuvem"][aria-pressed="true"]').waitFor();
    await p.click(".atlas-launch");
    await p.waitForFunction(
      () => __dimension404.mode === "3d" || __dimension404.error,
    );
    assert.equal(await p.evaluate(() => __dimension404.error), "");
    await p.waitForFunction(() =>
      document.querySelector(".field-goal").textContent.includes("Reino Nuvem"),
    );
    assert.equal(
      await p.evaluate(() => __dimension404.state.progress.mareMission),
      undefined,
    );
    const report = await p.evaluate(() => {
      const canvas = document.querySelector(".dimension-viewport canvas"),
        gl = canvas.getContext("webgl2"),
        ext = gl.getExtension("WEBGL_debug_renderer_info");
      return {
        renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "WebGL2",
        buffer: [canvas.width, canvas.height],
        window: [innerWidth, innerHeight],
        samples: [],
      };
    });
    for (const mode of ["terra", "nado", "mergulho", "voo", "câmera"]) {
      const stats = await p.evaluate(async (mode) => {
        const r = __dimension404.runtime,
          c = r.controller,
          frame = () => new Promise(requestAnimationFrame),
          key = (event, code) =>
            window.dispatchEvent(new KeyboardEvent(event, { code })),
          ground = c.space.terrainHeight;
        const [x, z, y, keys] = {
          // Pontos da planta original × 3 (PLAN) no mundo ampliado.
          terra: [15, 120, ground(15, 120), ["KeyW", "ShiftLeft"]],
          // pontos re-ancorados ao mundo ampliado (água a oeste, ×PLAN)
          nado: [-788, 24, -0.42, ["KeyA"]],
          mergulho: [-790, 60, -10, ["KeyD"]],
          voo: [-282, 157, 154, ["KeyW"]],
          câmera: [-12, 21, ground(-12, 21), []],
        }[mode];
        Object.assign(c, {
          x,
          z,
          y,
          vx: 0,
          vy: 0,
          vz: 0,
          flying: false,
          grounded: mode === "câmera" || mode === "terra",
          surfaceFloat: mode === "nado",
          boating: false,
          orbital: false,
        });
        if (mode === "voo") {
          key("keydown", "KeyF");
          key("keyup", "KeyF");
        }
        for (const k of keys) key("keydown", k);
        for (let i = 0; i < 10; i++) await frame();
        const modes = new Set(),
          times = [],
          draw = [],
          tri = [];
        let last = await frame();
        for (let i = 0; i < 48; i++) {
          if (mode === "câmera") r.orbit.drag(10.5, 1.2 * Math.cos(i * 0.11));
          const now = await frame();
          times.push(now - last);
          last = now;
          const s = r.stats;
          draw.push(s.calls);
          tri.push(s.triangles);
          modes.add(c.mode);
        }
        for (const k of keys) key("keyup", k);
        const sorted = times.slice().sort((a, b) => a - b),
          round = (n) => +n.toFixed(2);
        return {
          mode,
          states: [...modes],
          frames: times.length,
          meters: round(Math.hypot(c.x - x, c.y - y, c.z - z)),
          fps: round((1000 * times.length) / times.reduce((a, b) => a + b, 0)),
          p50ms: round(sorted[23]),
          p95ms: round(sorted[45]),
          calls: [Math.min(...draw), Math.max(...draw)],
          triangles: [Math.min(...tri), Math.max(...tri)],
        };
      }, mode);
      console.log(JSON.stringify(stats));
      // Teto histórico de 225.000 tris não cabia mais no fort em GLB: a Casa
      // da Árvore (cenario-otimizado.glb) acrescenta 74.001 tris em 28
      // chamadas de draw — o herói visual da dimensão substitui o fort
      // procedural antigo (~4k tris). O orçamento sobe para 300.000 tris;
      // Teto de CHAMADAS 138: camada de vida (30 folhas + sombras
      // instanciadas + 3 Points) + 4 silhuetas do horizonte; tris seguem
      // abaixo de 300k e o FPS não move
      // em GPU real (SwiftShader inclui).
      assert(
        stats.calls[0] > 0 &&
          // r14: coelhos 3D instanciados (+6 chamadas sempre — corpo, 4
          // pernas e sombras; frustumCulled=false de propósito) e lampiões
          // nas portas (culled fora do quadro) — teto sobe para 148.
          stats.calls[1] < 148 &&
          stats.triangles[1] < 300000,
        "orçamento de submissão",
      );
      assert.deepEqual(stats.states, [
        {
          terra: "TERRA",
          nado: "NADO",
          mergulho: "SUBMERSO",
          voo: "VOO LIVRE",
          câmera: "TERRA",
        }[mode],
      ]);
      if (mode !== "câmera") assert(stats.meters > 1);
      report.samples.push(stats);
    }
    await p.keyboard.press("Escape");
    await p.waitForFunction(
      () =>
        __dimension404.mode === "2d" &&
        !document.querySelector(".dimension-viewport canvas"),
    );
    assert(
      await p
        .locator(".atlas-launch")
        .evaluate(
          (el) => el === document.activeElement && !el.closest("[inert]"),
        ),
    );
    assert.deepEqual(errors, []);
    mkdirSync(".qa/ooo", { recursive: true });
    writeFileSync(
      `.qa/ooo/perfil-${Math.round(Number(quality) * 100)}.json`,
      JSON.stringify(report, null, 2),
    );
    console.log(report.renderer, report.buffer);
  } finally {
    await b.close();
  }
}
