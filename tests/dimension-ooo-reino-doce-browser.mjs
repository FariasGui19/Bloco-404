// REINO DOCE (r16) — QA no browser real: mundo 2500 m com a cidadela a
// ~974 m da Casa (GLB nem baixa no spawn), FACHADA leve no lugar do GLB,
// troca por portão/voo, paleta doce, teto 460 e descarregamento ao voltar.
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

  const teleporta = ([x, z, flying]) =>
    p.evaluate(([x, z, flying]) => {
      const c = __dimension404.runtime.controller;
      c.x = x;
      c.z = z;
      c.vx = 0;
      c.vz = 0;
      c.vy = 0;
      c.flying = !!flying;
    }, [x, z, flying]);
  const estado = () => p.evaluate(() => __reinoDoce.estado());
  const gatePos = () =>
    p.evaluate(() => __reinoDoce.ancoras().portao);

  // 1) SPAWN (Casa na Árvore, 974 m do centro): GLB NEM BAIXA, fachada no
  //    lugar, checklist de separação no console.
  await p.waitForFunction(() => __reinoDoce.estado().fachada === true);
  const eSpawn = await estado();
  assert.equal(eSpawn.carregado, false, "GLB nem baixa na Casa (974 m)");
  assert.equal(eSpawn.fachada, true, "fachada representa o reino");
  assert.ok(eSpawn.trisFachada < 1000, `fachada ${eSpawn.trisFachada} tris`);
  assert.ok(
    logs.some((l) => l.includes("sobreposição: NENHUMA") && l.includes("Casa→centro 974")),
    "checklist de coordenadas no console",
  );
  // registro do MUNDO ABERTO no spawn (após o dissolve da entrada)
  await p.waitForTimeout(3200);
  await p.screenshot({ path: "qa/reino-doce-fora.png" });

  // 2) APROXIMAÇÃO pela estrada do istmo: GLB baixa, fachada ainda de pé.
  const gate = await gatePos();
  await teleporta([gate.x, gate.z + 190]);
  await p.waitForFunction(() => __reinoDoce.estado().carregado === true);
  assert.equal((await estado()).fachada, true, "fachada no caminho");
  assert.ok(
    logs.some((l) => l.includes("[Reino Doce] 4 grupos vinculados")),
    "console dos 4 grupos vinculados no 1º carregamento",
  );

  // 3) PORTÃO: cruzar a linha dos muros — GLB assume, paleta doce, teto 460.
  await teleporta([gate.x, gate.z - 18]);
  await p.waitForFunction(() => __reinoDoce.estado().dentro === true);
  await p.waitForFunction(() => __reinoDoce.estado().fator >= 1);
  const dentro = await p.evaluate(() => ({
    cor: "#" + __oooScene.fog.color.getHexString(),
    far: __dimension404.runtime.camera.far,
  }));
  assert.equal(dentro.cor, "#f7cfe0", `névoa doce aplicada (${dentro.cor})`);
  assert.ok(
    Math.abs(dentro.far - 460) < 1,
    `camera.far dentro = 460 (got ${dentro.far.toFixed(1)})`,
  );
  assert.equal((await estado()).fachada, false, "fachada oculta dentro");
  await p.waitForTimeout(600);
  await p.screenshot({ path: "qa/reino-doce-dentro.png" });
  const trisDentro = await p.evaluate(
    () => __dimension404.runtime.stats.triangles,
  );
  assert.ok(
    trisDentro > 30000,
    `triângulos dentro do reino (${trisDentro}) refletem o GLB`,
  );

  // 4) VOO: pre-swap aéreo a 40 m fora da pegada, antes do topo dos muros.
  await teleporta([gate.x - 160, gate.z + 60, true]);
  await p.evaluate(() => {
    const c = __dimension404.runtime.controller;
    c.x = __reinoDoce.ancoras().portao.x - 160;
    c.z = __reinoDoce.ancoras().portao.z + 60;
    c.y = 90;
    c.vy = 0;
    c.flying = true;
  });
  // a troca lê a CÂMERA (que desliza após o teleporte): espera chega ao ponto
  await p.waitForFunction(() => __reinoDoce.estado().dentro === false);
  await p.waitForFunction(() => __reinoDoce.estado().voandoPerto === true);
  assert.equal((await estado()).visivel, true, "interior ativo antes do topo");
  assert.equal((await estado()).fachada, false, "fachada trocada no ar");

  // 5) SAÍDA: de volta à Casa — paleta do mundo, GLB descarrega, fachada fica.
  // (esperas por EVENTOS: sob SwiftShader o fator desce devagar; o
  // descarregamento e a fachada são os comportamentos que importam)
  await teleporta([-37.3, -6.8, false]);
  await p.waitForFunction(() => __reinoDoce.estado().carregado === false);
  await p.waitForFunction(() => __reinoDoce.estado().fachada === true);
  await p.waitForFunction(() => __reinoDoce.estado().fator < 0.1);
  const deVolta = await p.evaluate(() => ({
    cor: "#" + __oooScene.fog.color.getHexString(),
    far: __dimension404.runtime.camera.far,
  }));
  assert.notEqual(deVolta.cor, "#f7cfe0", "paleta do mundo restaurada");
  assert.ok(deVolta.far < 200, `camera.far fora do regime doce (${deVolta.far})`);

  assert.deepEqual(errors, []);
  await browser.close();
  console.log("Reino Doce QA r16: mundo 2500 m, fachada LOD, portão/voo e descarte OK");
}
