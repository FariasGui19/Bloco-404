// ENTRAR e teclas/toques reais. A bancada prepara a origem dos percursos e
// o nível do cartucho no lab sem save; nenhuma pose é imposta pelo teste.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
if (!process.env.BROWSER_EXECUTABLE)
  console.log("Refino em jogo: configure Chromium/Playwright.");
else {
  const { chromium } = await import(
    process.env.PLAYWRIGHT_MODULE ?? "playwright-core"
  );
  const b = await chromium.launch({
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
  const p = await b.newPage({
    viewport: { width: 900, height: 620 },
    hasTouch: true,
  });
  p.setDefaultTimeout(80000);
  const errors = [],
    folder = ".qa/fino/provas";
  mkdirSync(folder, { recursive: true });
  const cartridges = [];
  p.on("request", (req) => {
    if (/\/ui\/nucleo-(roda|forma-veloz|quebra-sistemas)\.png$/.test(req.url()))
      cartridges.push(req.url());
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (
      m.type() === "error" &&
      !m.text().includes("favicon") &&
      !m.text().includes("404")
    )
      errors.push(m.text());
  });
  const until = (f) => p.waitForFunction(f),
    key = (k) => p.keyboard.press(k),
    down = (k) => p.keyboard.down(k),
    up = (k) => p.keyboard.up(k),
    focus = () => p.locator(".dimension-viewport canvas").focus(),
    photo = (name) => p.screenshot({ path: `${folder}/${name}.png` });
  try {
    await p.goto(
      (process.env.PREVIEW_ORIGIN ?? "http://127.0.0.1:8000") +
        "/docs/setor-limiar-3d.html",
    );
    const storage = await p.evaluate(() => JSON.stringify(localStorage));
    await p.selectOption("#archetype", "mare_astral");
    await p.locator(".dimension-quality").evaluate((el) => {
      el.value = "0.6";
    });
    // Reter só o módulo pesado: observar o primeiro quadro real de loading,
    // sem sequer a possibilidade de o operador 3D já ter montado o mostrador.
    let resume;
    await p.route("**/js/dimension/runtime.js", (route) => {
      resume = () => route.continue();
    });
    const pending = p.waitForRequest("**/js/dimension/runtime.js");
    await p.click("#enter");
    await pending;
    await until(
      () =>
        labDimension.mode === "loading" &&
        document.querySelector(".arrival-seal svg"),
    );
    assert.equal(
      await p.locator("#dimension-root").getAttribute("data-kit"),
      "mare_astral",
    );
    assert.equal(await p.locator(".arrival-seal .dial-trace").count(), 0);
    assert.equal(await p.locator(".dimension-status").isVisible(), false);
    await photo("sinal-de-mare");
    await resume();
    await until(() => labDimension.mode === "3d" || labDimension.error);
    assert.equal(await p.evaluate(() => labDimension.error), "");
    await p.selectOption(".dimension-quality", "0.6");
    await p.evaluate(() => {
      window.r = labDimension.runtime;
      window.c = r.controller;
      window.d = r.operator.display;
      window.skin = () => document.querySelector(".dimension-portrait").src;
      window.seen = new Set();
      window.bridges = new Set();
      let frame = r.frame;
      r.frame = (dt, t) => {
        frame(dt, t);
        seen.add(d.clip + ":" + d.page);
        if (r.operator.pose.transfer)
          bridges.add(r.operator.pose.transfer + ":" + c.mode);
      };
      r.orbit.wheel(-235);
    });
    const x = "nucleo_dez_forma",
      statuses = [];
    for (const [id, suit, caption] of [
      ["motor_bio_forja", "bio_forja", "TERMINAL DA FORJA"],
      ["lamina_dominio_anciao", "dominio", "SELO DO DOMÍNIO"],
      ["mare_astral", "mare", "SONDA DE MARÉ"],
    ]) {
      await p.selectOption("#archetype", id);
      await p.waitForFunction(
        (id) => document.querySelector("#dimension-root").dataset.kit === id,
        id,
      );
      await focus();
      const beforeKeys = await p.evaluate(() => c.time);
      await key("r");
      await key("f");
      await p.waitForFunction((t) => c.time > t + 0.05, beforeKeys);
      assert(
        !(await p.evaluate(
          () =>
            c.flying || document.querySelector(".dimension-notice").textContent,
        )),
      );
      assert.equal(await p.locator(".wrist-caption").textContent(), caption);
      assert.equal(
        await p
          .locator(
            '#dimension-root .dial-trace,.dimension-nucleo details,.dimension-nucleo [data-spatial-key="KeyR"]',
          )
          .count(),
        0,
      );
      for (const code of ["KeyR", "KeyF"])
        assert.equal(
          await p
            .locator(
              `.dimension-combat-touch [data-spatial-key="${code}"],.dimension-touch [data-spatial-key="${code}"]`,
            )
            .isVisible(),
          false,
        );
      await p.waitForFunction(
        (id) => skin().endsWith(`ultimate-${id}.png`),
        id,
      );
      assert.equal(await p.evaluate(() => r.actions.action.id), null);
      await key("t");
      await p.waitForFunction(
        (s) => d.skin === s && r.actions.action.remaining === 0,
        suit,
      );
      await until(() => skin().includes("/ui/archetypes/"));
      statuses.push(
        await p.evaluate(() => [
          r.operator.root.userData.identity.archetype,
          skin().split("/").at(-1),
        ]),
      );
      await key("r");
      await until(() => r.actions.action.remaining === 0);
      assert.notEqual(await p.evaluate(() => r.actions.action.id), "select");
    }
    // A foto pertence ao kit/corpo, não à câmera, velocidade, vida ou energia.
    const portrait = await p.evaluate(() => {
      c.x = 7;
      c.z = 62;
      c.y = c.space.groundAt(c.x, c.z);
      c.vx = c.vy = c.vz = 0;
      c.grounded = true;
      return skin();
    });
    await down("s");
    await until(
      () =>
        d.clip === "swim" &&
        d.direction === "front" &&
        c.z > 76 &&
        d.page === "nado-arrasto",
    );
    await up("s");
    await down("d");
    await until(
      () =>
        d.clip === "swim" &&
        d.direction === "right" &&
        r.operator.effects.wake.visible,
    );
    await photo("bracada-lateral");
    await down("w");
    await until(
      () =>
        d.clip === "swim" &&
        d.direction === "backRight" &&
        d.page === "nado-esteira",
    );
    await photo("nado-tres-quartos");
    await up("w");
    await up("d");
    await down("Control");
    await until(
      () =>
        c.y < -1.65 &&
        d.clip === "swimDown" &&
        !r.operator.effects.wake.visible,
    );
    await up("Control");
    await until(() => d.clip === "tread" && !r.operator.locator.visible);
    await photo("suspensao-na-agua");
    // Ao boiar após a diagonal, a câmera pode ver as costas em vez do perfil.
    // A subida precisa sair precisamente na página da vista em que a boia parou.
    const scull = await p.evaluate(() => d.page);
    assert(["nado-arrasto", "nado-esteira"].includes(scull));
    await down("Space");
    await p.waitForFunction(
      (page) => seen.has("swimRise:" + page) && c.mode === "NADO" && c.y > -0.5,
      scull,
    );
    await up("Space");
    await down("w");
    await until(() => c.grounded && d.clip === "walk" && c.mode === "TERRA");
    await up("w");
    assert.equal(await p.evaluate(() => skin()), portrait);
    assert(
      await p.evaluate(
        () => bridges.has("tread:NADO") && bridges.has("tread:TERRA"),
      ),
    );
    assert.deepEqual(cartridges, [], "o relé não pede arte da roda X10");
    await p.selectOption("#archetype", x);
    await p.evaluate(() => {
      c.state.progress.archetypeProgress.nucleo_dez_forma = { level: 4, xp: 7 };
      c.x = -2;
      c.z = 24;
      c.y = c.space.groundAt(c.x, c.z);
      c.vx = c.vy = c.vz = 0;
    });
    await until(
      () =>
        document.querySelector(".dimension-nucleo details") &&
        !document.querySelector(".nucleo-card.locked"),
    );
    await focus();
    await key("f");
    await until(
      () =>
        c.flying &&
        d.clip === "hover" &&
        (d.page === "voo-vetor" || d.page === "voo-lastro"),
    );
    await photo("sustentacao-x10");
    await down("d");
    await down("Shift");
    await until(
      () =>
        d.clip === "boostFlight" &&
        d.direction === "right" &&
        d.page === "voo-vetor",
    );
    await photo("voo-lateral");
    await up("Shift");
    await up("d");
    await down("Space");
    await until(() => d.clip === "ascent");
    await up("Space");
    await down("Control");
    await until(() => d.clip === "descent");
    await until(() => !c.flying && c.grounded && d.clip === "idle");
    await up("Control");
    const summary = p.locator(".nucleo-selected");
    await summary.click();
    await photo("seletor-x10");
    await p.locator(".nucleo-card").nth(1).click();
    await until(() => r.actions.selected === "forma_bruta");
    await focus();
    await key("t");
    await until(
      () =>
        skin().endsWith("nucleo-quebra-sistemas.png") &&
        r.actions.action.remaining === 0,
    );
    await p
      .locator(".wrist-line")
      .evaluate((el) => el.scrollIntoView({ block: "nearest" }));
    await photo("pistao-no-pulso");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.selectOption("#archetype", "mare_astral");
    await until(
      () =>
        document.querySelector("#dimension-root").dataset.kit === "mare_astral",
    );
    await p.locator('.dimension-combat-touch [data-spatial-key="KeyT"]').tap();
    await until(() => r.operator.root.userData.identity.clothing === "mare");
    await until(
      () =>
        d.skin === "mare" &&
        d.clip === "idle" &&
        r.actions.action.remaining === 0,
    );
    await p.locator('[data-field="tree"]').tap();
    assert((await p.locator(".field-link").innerText()).includes("NÍVEL"));
    await p.getByRole("button", { name: "Fechar painel" }).tap();
    await photo("toque-mare");
    await key("Escape");
    await until(() => labDimension.mode === "2d");
    assert.equal(await p.evaluate(() => JSON.stringify(localStorage)), storage);
    assert.deepEqual(errors, []);
    console.log(
      "ENTRAR: três relés sem R/F; retratos civil/traje, X10/Bruta e roda; marcha→nado frontal e lateral→mergulho→boia→superfície→praia; F/impulso/subida/descida/pouso; toque/Trama/ESC sem save.",
      statuses,
    );
  } catch (e) {
    console.error(
      await p.evaluate(() => ({
        error: labDimension?.error,
        mode: labDimension?.mode,
        clips: [...(window.seen ?? [])],
        bridges: [...(window.bridges ?? [])],
        display: window.d && { ...d },
        at: window.c && [c.x, c.y, c.z],
        notice: document.querySelector(".dimension-notice")?.textContent,
      })),
    );
    await photo("refino-erro").catch(() => {});
    throw e;
  } finally {
    await b.close();
  }
}
