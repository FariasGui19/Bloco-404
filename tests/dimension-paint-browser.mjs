// Fotogramas do Limiar real (não da galeria). O laboratório escolhe pele/câmera;
// a tecla aciona o controlador normal. Congelar só DEPOIS de desenhar o contato.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
if (!process.env.BROWSER_EXECUTABLE)
  console.log("Pranchas em jogo: configure Chromium/Playwright.");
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
    mkdirSync(".qa", { recursive: true });
    const p = await b.newPage({ viewport: { width: 1000, height: 720 } }),
      errors = [];
    p.setDefaultTimeout(100000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400 && !r.url().endsWith("favicon.ico"))
        errors.push(r.url());
    });
    await p.goto(
      (process.env.PREVIEW_ORIGIN ?? "http://127.0.0.1:8000") +
        "/docs/setor-limiar-3d.html",
    );
    await p.evaluate(() => {
      const g = labDimension.state.progress;
      g.inventory = [
        "registro_de_calibracao",
        "fragmento_sincronizacao",
        "amostra_coral_enseada",
        "carta_navegadores_enseada",
      ];
      g.archetypeProgress.nucleo_dez_forma = { level: 2, xp: 9, mastery: {} };
      g.questLog = {
        mare_cromatica_ancora: { status: "active", counters: [1, 0, 0] },
      };
      g.activeQuest = {
        title: "Rota do metrô",
        description: "Retorne ao terminal.",
      };
    });
    await p.click("#enter");
    await p.waitForFunction(
      () => labDimension.mode === "3d" || labDimension.error,
    );
    assert.equal(await p.evaluate(() => labDimension.error), "");
    await p.selectOption(".dimension-quality", "0.85");
    await p.locator(".dimension-viewport canvas").focus();
    for (const [key, name] of [
      ["i", "maleta"],
      ["p", "trama"],
      ["m", "atlas"],
    ]) {
      await p.keyboard.press(key);
      if (key === "i") await p.click('[data-channel="amostra_coral_enseada"]');
      if (key === "m") await p.locator('[data-poi-id="limiar.anchor"]').click();
      await p
        .locator(".field-console")
        .evaluate(async (d) =>
          Promise.all([...d.querySelectorAll("img")].map((im) => im.decode())),
        );
      await p
        .locator(".field-console")
        .screenshot({ path: `.qa/caderno-${name}.png` });
      await p.keyboard.press(key);
      assert.equal(await p.evaluate(() => labDimension.mode), "3d");
    }
    const meshes = await p.evaluate(async () => {
      const { FIELD_STRIPS } = await import("/js/dimension/pose-library.js"),
        stat = {};
      for (const [page, { rows, file, stamp }] of Object.entries(
        FIELD_STRIPS,
      )) {
        const image = await createImageBitmap(
          await (
            await fetch(
              `/assets/sprites/campo-dimensional/${file ?? page + ".png"}${stamp ? "?arte=" + stamp : ""}`,
            )
          ).blob(),
        );
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(image, 0, 0);
        image.close();
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let guard = 256,
          min = Infinity,
          max = 0;
        for (let n = 0; n < rows * 8; n++) {
          let ink = 0;
          for (let y = 0; y < 256; y++)
            for (let x = 0; x < 256; x++) {
              const a =
                data[
                  ((y + Math.floor(n / 8) * 256) * canvas.width +
                    x +
                    (n % 8) * 256) *
                    4 +
                    3
                ];
              if (a) guard = Math.min(guard, x, y, 255 - x, 255 - y);
              if (a >= 96) ink++;
            }
          min = Math.min(min, ink);
          max = Math.max(max, ink);
        }
        stat[page] = { cells: rows * 8, guard, min, max };
      }
      return stat;
    });
    assert(Object.values(meshes).every((m) => m.guard >= 16 && m.min > 2400));
    await p.evaluate(() => {
      window.r = labDimension.runtime;
      window.c = r.controller;
      window.keep = null;
      window.frozen = false;
      const frame = r.frame;
      window.thaw = () => {
        keep = null;
        frozen = false;
      };
      r.frame = (dt, t) => {
        if (frozen) return;
        const wait =
          keep &&
          r.actions.action.id === "basic" &&
          r.actions.action.contacted &&
          r.operator.display.page !== keep;
        frame(wait ? 0 : dt, t);
        if (
          keep &&
          r.operator.display.page === keep &&
          r.actions.action.contacted
        ) {
          frozen = true;
        }
      };
      r.orbit.wheel(-230);
      r.masterMorpher.enable();
    });
    const photos = [];
    for (const [page, kit, skin, view] of [
      ["pulso-civil", "nucleo_dez_forma", "civilian", 2],
      ["atuador-bio", "motor_bio_forja", "suit", 3],
      ["duplo-mare", "mare_astral", "suit", 1],
      ["gume-dominio", "lamina_dominio_anciao", "suit", 4],
      ["garra-veloz", "nucleo_dez_forma", "forma_veloz", 2],
      ["pistao-bruta", "nucleo_dez_forma", "forma_bruta", 2],
    ]) {
      await p.evaluate(
        ({ page, kit, skin, view }) => {
          thaw();
          // Cada corpo enfrenta a mesma bancada pronta. Avançar somente o
          // relógio de recalibração se a batida anterior esgotou a carga.
          if (r.resonator.lastHit?.charge === 0)
            r.resonator.update(1.45, c.time, true);
          const m = r.masterMorpher;
          m.selectArchetype(kit);
          m.setAppearance(skin);
          const t = r.resonator.target,
            yaw = r.orbit.yaw + (view * Math.PI) / 4;
          Object.assign(c, {
            x: t.x - Math.sin(yaw) * 1.05,
            z: t.z - Math.cos(yaw) * 1.05,
            y: t.y - 1.05,
            vx: 0,
            vy: 0,
            vz: 0,
            speed: 0,
            yaw,
          });
          for (let i = 0; i < 25; i++) {
            r.orbit.input(0.04);
            r.orbit.resolve(c, 0.04, {});
          }
          window.keep = page;
        },
        { page, kit, skin, view },
      );
      await p.keyboard.press("x");
      await p.waitForFunction(() => frozen);
      const mark = await p.evaluate(() => ({
        page: r.operator.display.page,
        cell: r.operator.display.cell,
        view: r.operator.display.direction,
        skin: r.operator.display.skin,
        hit: r.resonator.lastHit?.serial === r.actions.action.serial,
      }));
      assert(mark.cell === 3 || mark.cell === 4);
      assert(mark.hit, `golpe sem resposta da bancada: ${page}`);
      photos.push(mark);
      if (page === "pulso-civil" || page === "pistao-bruta")
        await p.screenshot({ path: `.qa/caderno-${page}.png` });
    }
    await p.evaluate(() => {
      thaw();
      r.masterMorpher.disable();
      r.orbit.wheel(125);
      Object.assign(c, {
        x: -12,
        y: 13,
        z: 66,
        yaw: r.orbit.yaw + Math.PI,
        vx: 0,
        vy: 0,
        vz: 0,
      });
    });
    await p.keyboard.press("f");
    await p.keyboard.down("w");
    await p.waitForFunction(
      () =>
        r.operator.display.page === "voo-lastro" &&
        r.operator.display.clip === "flight",
    );
    await p.keyboard.up("w");
    await p.keyboard.down("d");
    await p.keyboard.down("Shift");
    await p.waitForFunction(
      () =>
        r.operator.display.page === "voo-vetor" &&
        r.operator.display.cell >= 8 &&
        r.operator.effects.wake.visible,
    );
    await p.screenshot({ path: ".qa/caderno-impulso.png" });
    await p.keyboard.up("d");
    await p.keyboard.up("Shift");
    await p.selectOption("#archetype", "mare_astral");
    await p.evaluate(() => {
      Object.assign(c, {
        x: -23,
        z: 70,
        y: -0.45,
        yaw: r.orbit.yaw + Math.PI / 2,
        grounded: false,
        flying: false,
        vx: 0,
        vy: 0,
        vz: 0,
      });
      c.state.player.equippedSuit = "mare";
    });
    await p.locator(".dimension-viewport canvas").focus();
    await p.keyboard.down("d");
    await p.waitForFunction(
      () =>
        r.operator.display.page === "nado-arrasto" &&
        r.operator.display.clip === "swim" &&
        r.operator.effects.wake.visible,
    );
    await p.screenshot({ path: ".qa/caderno-bracada.png" });
    await p.keyboard.up("d");
    await p.keyboard.down("w");
    await p.keyboard.down("Control");
    await p.waitForFunction(
      () =>
        r.operator.display.page === "nado-esteira" &&
        ["dive", "swimDown"].includes(r.operator.display.clip) &&
        r.operator.display.direction.startsWith("back") &&
        c.y < -2,
    );
    await p.keyboard.up("w");
    await p.keyboard.up("Control");
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => labDimension.mode === "2d");
    assert.deepEqual(errors, []);
    console.log(
      `${Object.keys(meshes).length} páginas / ${Object.values(meshes).reduce((n, m) => n + m.cells, 0)} células decodificadas no navegador, 6 contatos no X e 4 vistas em voo/água, I/P/M OK.`,
      JSON.stringify({ meshes, photos }),
    );
  } finally {
    await b.close();
  }
}
