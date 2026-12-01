// Jogo real, sem página de docs. Primeiro um navegador vazio, depois três
// operadores da campanha sem Baía. Auditamos escritas e os bytes, não só os IDs.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
if (!process.env.BROWSER_EXECUTABLE)
  console.log("Expedição: configure Playwright/Chromium e sirva o jogo.");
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
  try {
    const p = await b.newPage({
      viewport: { width: 960, height: 640 },
      reducedMotion: "reduce",
      hasTouch: true,
    });
    p.setDefaultTimeout(90000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      window.writes = [];
      window.timers = [];
      window.cells = [];
      for (const id of ["setItem", "removeItem", "clear"]) {
        const fn = Storage.prototype[id];
        Storage.prototype[id] = function (...args) {
          if (this === localStorage) writes.push([id, args[0]]);
          return fn.apply(this, args);
        };
      }
      const interval = window.setInterval;
      window.setInterval = (fn, dt, ...args) => {
        if (dt === 30000) timers.push(fn);
        return interval(fn, dt, ...args);
      };
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (im, ...args) {
        if (this.canvas.id === "game" && im.src?.includes("/restauro-")) {
          const file = im.src.split("/restauro-")[1].split(".png")[0];
          cells.push({
            file,
            col: args[0] / 256,
            row: args[1] / 256,
            sharp: !this.imageSmoothingEnabled,
          });
          if (cells.length > 900) cells.shift();
        }
        return draw.call(this, im, ...args);
      };
    });
    await p.goto(process.env.PREVIEW_ORIGIN ?? "http://127.0.0.1:8000");
    await p.waitForFunction(
      () => typeof window.__morfador === "function" && timers.length > 0,
    );
    await p.evaluate(() => {
      window.campaign = __dimension404;
      document.querySelector(".dimension-quality").value = "0.6";
    });
    const title = p.locator("#titleScreen [data-ooo-expedition]"),
      slots = p.locator("#saveMenu [data-ooo-expedition]");
    const evidence = process.env.OPERATOR_EVIDENCE;
    async function picture(name) {
      if (!evidence) return;
      mkdirSync(evidence, { recursive: true });
      await p.screenshot({ path: `${evidence}/${name}.png` });
    }
    const snapshot = () =>
      p.evaluate(() =>
        Object.fromEntries(
          Object.keys(localStorage)
            .sort()
            .map((k) => [k, localStorage.getItem(k)]),
        ),
      );
    const drill = () =>
      p.evaluate(() => {
        for (const fn of timers) fn();
        window.dispatchEvent(new Event("beforeunload"));
      });
    const reset = () =>
      p.evaluate(() => {
        writes.length = 0;
      });
    async function there() {
      await p.waitForFunction(
        () =>
          __dimension404.mode === "3d" ||
          !document.querySelector("#dimension-error").hidden,
      );
      const mark = await p.evaluate(() => {
        const m = __dimension404,
          r = m.runtime,
          c = r?.controller;
        return {
          error: m.error,
          sector: r?.sectorId,
          position: [c?.x, c?.z],
          bay: m.state.progress.mareMission,
          separates:
            m !== campaign &&
            m.state.world !== campaign.state.world &&
            m.state.progress !== campaign.state.progress &&
            m.state.player !== campaign.state.player,
          active: campaign.active,
          save: campaign.state.save.activeSlot,
          slotLoaded: campaign.state.save.loaded,
        };
      });
      assert.deepEqual(mark, {
        error: "",
        sector: "terra_de_ooo",
        position: [-37.29502, -6.751152], // clareira a oeste do tronco (spawn = casa[0]·PLAN)
        bay: undefined,
        separates: true,
        active: false,
        save: null,
        slotLoaded: false,
      });
      // O primeiro selo volta a ser o objetivo, inclusive depois de registrar
      // a Casa e de vestir um traje numa visita anterior.
      await p.waitForFunction(() =>
        document
          .querySelector(".field-goal")
          .textContent.includes("Casa na Árvore"),
      );
      assert(
        await p.evaluate(
          () => __dimension404.state.player.equippedSuit == null,
        ),
      );
      assert.equal(
        await p.locator(".dimension-exit").innerText(),
        "ESC · VOLTAR AO MENU",
      );
    }
    async function home(button, stored) {
      await p.waitForFunction(
        () => __dimension404 === campaign && !campaign.active,
      );
      assert(
        await button.evaluate(
          (el) => document.activeElement === el && !el.closest("[inert]"),
        ),
      );
      assert.equal(await p.locator(".dimension-viewport canvas").count(), 0);
      await drill();
      assert.deepEqual(await snapshot(), stored);
      assert.deepEqual(await p.evaluate(() => writes), []);
    }
    const empty = await snapshot();
    assert(!Object.keys(empty).some((k) => k.includes("SAVE_SLOT")));
    await reset();
    await p.setViewportSize({ width: 390, height: 700 });
    const v = await title.boundingBox();
    assert(
      v &&
        v.x >= 0 &&
        v.y >= 0 &&
        v.x + v.width <= 391 &&
        v.y + v.height <= 701,
    );
    await picture("titulo");
    await p.setViewportSize({ width: 960, height: 640 });
    await title.focus();
    await p.keyboard.press("Enter");
    await there();
    // Clique duplicado e pedido da campanha durante uma visita não montam outro RAF.
    await p.evaluate(() =>
      document.querySelector("#titleScreen [data-ooo-expedition]").click(),
    );
    assert.equal(
      await p.evaluate(() => campaign.enter({ reason: "sandbox" })),
      false,
    );
    assert.equal(await p.locator(".dimension-viewport canvas").count(), 1);
    await picture("clareira");
    await p.keyboard.press("m");
    await p.waitForSelector(".field-console[open]");
    await p.keyboard.press("Escape");
    assert.equal(await p.evaluate(() => __dimension404.mode), "3d");
    await p.keyboard.down("Shift");
    await p.keyboard.down("w");
    await p.waitForFunction(
      () => __dimension404.runtime.operator.display.clip === "boost",
    );
    await p.keyboard.up("w");
    await p.keyboard.up("Shift");
    // Alinhar apenas o ponto de amostragem. O E físico, o selo, o gesto e a
    // confirmação são da produção. A caminhada integral é exercitada na suíte Ooo.
    await p.evaluate(async () => {
      const { POIS } = await import("/js/dimension/sectors/ooo/geography.js");
      const c = __dimension404.runtime.controller;
      const pt = POIS.find((p) => p.id === "ooo.casa");
      Object.assign(c, {
        x: pt.x,
        y: pt.y,
        z: pt.z,
        vx: 0,
        vy: 0,
        vz: 0,
        speed: 0,
        yaw: 0,
        grounded: true,
      });
    });
    await p.keyboard.press("e");
    await p.waitForFunction(() =>
      document
        .querySelector(".dimension-notice")
        .textContent.includes("SELO 01"),
    );
    assert(
      !/10X|BRACELETE|RESSONADOR|CARTUCHO/i.test(
        await p.locator(".dimension-notice").innerText(),
      ),
    );
    await drill();
    await p.keyboard.press("Escape");
    await home(title, empty);
    await p.evaluate(async () => {
      const { createNewSave } = await import("/js/game/save.js");
      for (const [i, kit] of [
        "lamina_dominio_anciao",
        "motor_bio_forja",
        "mare_astral",
      ].entries()) {
        const slot = i + 2,
          s = createNewSave(slot);
        Object.assign(s.progress, {
          archetype: kit,
          onboardingCompleted: true,
          flags: {},
          inventory: ["registro-" + slot],
          mareMission: { completed: false, rank: 1 },
        });
        localStorage.setItem(
          "BLOCO404_SAVE_SLOT_" + slot,
          JSON.stringify(s, null, slot),
        );
      }
    });
    const stored = await snapshot();
    await reset();
    await p.click("#startBtn");
    await slots.waitFor({ state: "visible" });
    assert.equal(await p.locator(".continue-btn").count(), 3);
    await slots.tap();
    await there();
    assert.equal(await p.locator(".dimension-notice").textContent(), "");
    await p.keyboard.press("t");
    await p.waitForFunction(
      () => __dimension404.state.player.equippedSuit === "dominio",
    );
    await p.locator(".dimension-exit").tap();
    await home(slots, stored);
    // Perda do contexto também retorna à mesma assinatura, sem gravação.
    await slots.click();
    await there();
    await p.evaluate(() =>
      document
        .querySelector(".dimension-viewport canvas")
        .dispatchEvent(new Event("webglcontextlost", { cancelable: true })),
    );
    await home(slots, stored);
    assert(await p.locator("#dimension-error").isVisible());
    await p.click("#saveMenuBackBtn");
    await title.waitFor({ state: "visible" });
    await p.click("#startBtn");
    // O operador 02 só agora é carregado intencionalmente. Auditar as células
    // realmente passadas a drawImage pelo laço 2D, inclusive após voltar do 3D.
    await p.locator(".continue-btn").first().click();
    await p.waitForSelector("#dimension-entry:visible");
    await p.waitForFunction(() => cells.some((f) => f.file === "civil-eixo"));
    assert.match(
      await p.locator("#dimension-entry").innerText(),
      /SETOR LIMIAR/,
    );
    assert(!(await p.locator("#dimension-error").isVisible()));
    await picture("saguao");
    await p.keyboard.down("d");
    await p.waitForFunction(
      () =>
        new Set(
          cells
            .filter((f) => f.file === "civil-perfil" && f.row === 1)
            .map((f) => f.col),
        ).size >= 4,
    );
    await p.keyboard.up("d");
    await p.keyboard.down("Shift");
    await p.keyboard.down("a");
    await p.waitForFunction(
      () =>
        campaign.state.player.groundRunning &&
        new Set(
          cells
            .filter((f) => f.file === "civil-perfil" && f.row === 2)
            .map((f) => f.col),
        ).size >= 3,
    );
    await p.keyboard.up("a");
    await p.keyboard.up("Shift");
    await p.waitForFunction(() => !campaign.state.player.groundRunning);
    const hit = () =>
      p.evaluate(async () => {
        const { worldToScreen } = await import("/js/engine/camera.js");
        const s = campaign.state.player;
        const at = worldToScreen(s.x + 0.6, s.y - 0.6);
        const el = document.querySelector("#game");
        for (const name of ["mousedown", "mouseup"])
          el.dispatchEvent(
            new MouseEvent(name, {
              clientX: at.x,
              clientY: at.y,
              button: 0,
              bubbles: true,
            }),
          );
      });
    await hit();
    await p.waitForFunction(() => cells.some((f) => f.file === "pulso-civil"));
    // Primeiro decode pode chegar na recuperação; segundo golpe já reside no cache.
    await p.waitForFunction(() => !campaign.state.player.combat.cooldown);
    await hit();
    await p.waitForFunction(
      () =>
        new Set(cells.filter((f) => f.file === "pulso-civil").map((f) => f.col))
          .size >= 6,
    );
    assert(await p.evaluate(() => cells.every((f) => f.sharp)));
    assert.match(
      await p.locator("#abilitySecondary").innerText(),
      /LER FREQUÊNCIA/,
    );
    const where = () =>
      p.evaluate(() => {
        const { player, world } = campaign.state;
        return [player.x, player.y, world.currentMapId];
      });
    const origin = await where();
    await p.click("#dimension-entry");
    await p.waitForFunction(() => campaign.mode === "3d");
    assert.equal(
      await p.evaluate(() => campaign.runtime.sectorId),
      "setor_limiar",
    );
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => campaign.mode === "2d");
    assert.deepEqual(await where(), origin);
    const card = p.locator("#abilitySecondary");
    // Mesma tecla, três resultados reais: percepção sem alvo, terminal comum
    // e bloqueio. Aproximar o player do objeto do mapa, não inventar o sistema.
    await p.keyboard.press("r");
    await p.waitForFunction(
      () => campaign.state.player.ability.effect?.id === "postura_dominio",
    );
    assert.match(await card.innerText(), /RECARREGANDO/);
    assert(!(await card.evaluate((el) => el.classList.contains("ready"))));
    await p.evaluate(() => {
      const s = campaign.state,
        t = s.objects.find(
          (o) => o.moduleSystem?.id === "metro_navigation_core",
        );
      Object.assign(s.player, { x: t.x, y: t.y + 0.75, target: null });
    });
    await p.waitForFunction(() =>
      document
        .querySelector("#abilitySecondary.ready")
        ?.textContent.includes("LINHA • LER FREQUÊNCIA"),
    );
    await p.keyboard.press("r");
    await p.waitForSelector("#dialogueBox.visible");
    assert.match(await p.locator("#dialogueSpeaker").innerText(), /METRÔ/);
    assert.equal(
      await p.evaluate(() => campaign.state.player.ability.scanningOwner),
      "lamina_dominio_anciao",
    );
    await p.evaluate(async () => {
      (await import("/js/ui/dialogue.js")).closeDialogue();
      campaign.state.progress.abilities =
        campaign.state.progress.abilities.filter(
          (a) => a !== "postura_dominio",
        );
    });
    await p.waitForFunction(() =>
      document
        .querySelector("#abilitySecondary")
        .textContent.includes("AINDA NÃO LIBERADO"),
    );
    assert(!(await card.evaluate((el) => el.classList.contains("ready"))));
    await p.keyboard.press("r");
    assert.equal(await p.locator("#dialogueBox.visible").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      "Título vazio e seleção 02/03/04 sem Baía → clareira; 0 chamadas de escrita, bytes/foco preservados em Esc, toque e perda de contexto; selo local, corrida nos dois renderizadores, 2D/3D/2D, drawImage do soco e R do metrô verificados.",
    );
  } finally {
    await b.close();
  }
}
