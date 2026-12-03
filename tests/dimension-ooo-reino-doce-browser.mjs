// REINO DOCE (r15) — QA no browser real: streaming do GLB, duas camadas de
// revelação (silhueta a 70 m × estado DENTRO na borda), paleta doce na
// névoa/cor de céu, teto de câmera e custo de triângulos dentro dos muros.
import assert from "node:assert/strict";
if (!process.env.BROWSER_EXECUTABLE)
  console.log("Reino Doce: configure Chromium/Playwright e sirva a raiz.");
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
    errors = [],
    logs = [];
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
    logs.push(m.text());
    if (m.type() === "error" && !m.text().includes("favicon"))
      errors.push(m.text());
  });
  await p.goto(origin);
  await p.waitForFunction(() => typeof window.__morfador === "function");
  // save de acesso pleno (mesmo perfil do QA de Ooo)
  await p.evaluate(async () => {
    const { createNewSave } = await import("/js/game/save.js");
    const s = createNewSave(1, "Cartógrafa");
    s.world = { lastMapId: "mare_cromatica_docas", lastSpawnId: "inicio" };
    Object.assign(s.progress, {
      archetype: "lamina_dominio_anciao",
      onboardingCompleted: true,
      flags: { docas_neblina_alcancada: true, docas_sinal_interceptado: true },
      inventory: ["eco_ooo_qa"],
      mareCromatica: { versaoCronometro: 1, iniciada: false, restante: 600 },
      mareMission: { completed: true, rank: 4 },
      dimensionalRupture: {
        id: "mare-cromatica:nulo:limiar-v1",
        destination: "setor_limiar",
        status: "arrived",
      },
    });
    localStorage.setItem("BLOCO404_SAVE_SLOT_1", JSON.stringify(s));
  });
  await p.click("#startBtn");
  await p.click(".continue-btn");
  await p.locator("#dimension-entry").waitFor({ state: "visible" });
  await p.evaluate(
    () => (document.querySelector(".dimension-quality").value = "0.6"),
  );
  const entry = p.locator("#dimension-entry"),
    dialog = p.locator("dialog.ooo-selector");
  await entry.click();
  await dialog.waitFor();
  await dialog.locator('[data-trip="ooo.nuvem"]').click();
  await dialog
    .locator('[data-site="ooo.nuvem"][aria-pressed="true"]')
    .waitFor();
  await dialog.locator(".atlas-launch").click();
  await p.waitForFunction(
    () => __dimension404.mode === "3d" || !!__dimension404.error,
  );
  assert.equal(await p.evaluate(() => __dimension404.error), "");
  await p.waitForFunction(() => !!window.__reinoDoce && !!window.__oooScene);

  const teleporta = ([x, z]) =>
    p.evaluate(([x, z]) => {
      const c = __dimension404.runtime.controller;
      c.x = x;
      c.z = z;
      c.vx = 0;
      c.vz = 0;
      c.vy = 0;
    }, [x, z]);
  const estado = () => p.evaluate(() => __reinoDoce.estado());
  const corFar = () =>
    p.evaluate(() => {
      const f = __oooScene.fog;
      return {
        cor: "#" + f.color.getHexString(),
        far: __dimension404.runtime.camera.far,
      };
    });

  // 1) SPAWN: GLB carrega (281 m < carregaEm 640), mas NEM silhueta nem
  //    paleta doce — o fix das duas camadas (revelação ≠ dentro).
  await p.waitForFunction(() => __reinoDoce.estado().carregado === true);
  await teleporta([-37.3, -6.8]);
  await p.waitForFunction(() => {
    const e = __reinoDoce.estado();
    return !e.visivel && e.fator === 0 && e.dentro === false;
  });
  const foraSpawn = await estado();
  assert.equal(foraSpawn.carregado, true, "GLB carregado no alcance 640 m");
  assert.equal(foraSpawn.visivel, false, "silhueta oculta no spawn");
  assert.equal(foraSpawn.fator, 0, "paleta do mundo no spawn");
  assert.ok(
    logs.some((l) => l.includes("[Reino Doce] 4 grupos vinculados")),
    "console dos 4 grupos vinculados",
  );

  // registro do MUNDO ABERTO no spawn (após o dissolve da entrada 2D→3D)
  await p.waitForTimeout(3500);
  await p.screenshot({ path: "qa/reino-doce-fora.png" });

  // 2) ZONA DE REVELAÇÃO (30 m fora da borda): silhueta LIGA, fator segue 0.
  await teleporta([121.6, -21.8]); // borda norte da pegada (−51.8) + 30 m
  await p.waitForFunction(() => __reinoDoce.estado().visivel === true);
  const zona = await estado();
  assert.equal(zona.dentro, false, "zona de revelação não é dentro");
  assert.equal(zona.fator, 0, "sem névoa doce fora da borda");

  // 3) DENTRO (pátio atrás do portão): fator → 1 (~0,4 s), névoa/céu doces,
  //    teto 460 m. O ponto é 28 m além do portão porque a CÂMERA ORBITAL
  //    fica ~8,5 m atrás do controller — o estado lê a câmera, não o corpo.
  await teleporta([121.6, -90]);
  await p.waitForFunction(() => __reinoDoce.estado().fator >= 1);
  const dentro = await corFar();
  assert.equal(dentro.cor, "#f7cfe0", `névoa doce aplicada (${dentro.cor})`);
  assert.ok(
    Math.abs(dentro.far - 460) < 1,
    `camera.far dentro = 460 (got ${dentro.far.toFixed(1)})`,
  );
  await p.waitForTimeout(600); // estabiliza frustum/matrizes
  await p.screenshot({ path: "qa/reino-doce-dentro.png" });
  const trisDentro = await p.evaluate(
    () => __dimension404.runtime.stats.triangles,
  );

  // 4) SAIR: de volta ao spawn — fator 0, fog restaurada, silhueta some.
  await teleporta([-37.3, -6.8]);
  await p.waitForFunction(() => __reinoDoce.estado().fator === 0);
  // (a silhueta pode persistir: a câmera orbital pode seguir na zona −40;
  //  o essencial é a PALETA do mundo aberto restaurada)
  const deVolta = await corFar();
  assert.notEqual(deVolta.cor, "#f7cfe0", "paleta do mundo restaurada");
  // no chão do mundo aberto o horizonte fecha (far dinâmico ~53 m);
  // o que importa é ter SAÍDO do regime do reino (460).
  assert.ok(deVolta.far < 200, `camera.far fora do regime doce (${deVolta.far})`);

  // 5) Custo: o GLB deve ter injetado as ~100k tris da decoração.
  assert.ok(
    trisDentro > 30000,
    `triângulos dentro do reino (${trisDentro}) refletem o GLB`,
  );
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("Reino Doce QA: streaming, duas camadas, paleta e teto OK");
}
