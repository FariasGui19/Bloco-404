// VARREDURA ANTI-FLUTUANTE NO BROWSER (análise constante): percorre todas
// as instâncias anim-* e rotina-* renderizadas e compara a altura real com
// o terreno do relevo. Afundados (y=0 sem âncora) e flutuantes (âncora
// perdida) que escaparem da auditoria node falham aqui, no mundo vivo.
import assert from "node:assert/strict";
import test from "node:test";

test("mundo vivo: nenhuma instância de fauna/flora afundada ou flutuando", async () => {
  const browser = await launch();
  const p = await browser.newPage({ viewport: { width: 940, height: 620 } });
  p.setDefaultTimeout(60000);
  await p.goto(process.env.PREVIEW_ORIGIN ?? "http://127.0.0.1:8000");
  await p.waitForFunction(() => typeof window.__morfador === "function");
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
      dimensionalRupture: { id: "mare-cromatica:nulo:limiar-v1", destination: "setor_limiar", status: "arrived" },
    });
    localStorage.setItem("BLOCO404_SAVE_SLOT_1", JSON.stringify(s));
  });
  await p.click("#startBtn");
  await p.click(".continue-btn");
  const entry = p.locator("#dimension-entry");
  await entry.click();
  const dialog = p.locator("dialog.ooo-selector");
  await dialog.waitFor();
  await dialog.locator('[data-tab="expedition"]').click();
  await dialog.locator('[data-trip="ooo.nuvem"]').click();
  await dialog.locator('[data-site="ooo.nuvem"][aria-pressed="true"]').waitFor();
  await dialog.locator(".atlas-launch").click();
  await p.waitForFunction(() => __dimension404.mode === "3d", { timeout: 60000 });
  await p.waitForTimeout(4000);
  // chega perto do fort para acender a vida (raio 172) e esperar o pato
  await p.evaluate(() => {
    const c = __dimension404.runtime.controller;
    Object.assign(c, { x: -6, z: 24, y: 6.6, vx: 0, vy: 0, vz: 0, flying: false, grounded: true });
  });
  await p.waitForTimeout(2500);
  const res = await p.evaluate(async () => {
    const { terrainHeight: H } = await import("/js/dimension/sectors/ooo/geography.js");
    const { TREEFORT_GLB } = await import("/js/dimension/sectors/ooo/treefort-glb-data.js");
    const { BASE_FOLHA } = await import("/js/dimension/sectors/ooo/anim.js");
    const l = TREEFORT_GLB.lagoon;
    const lamina = l.waterY + (window.__ecossistema.estado().lagoaM ?? 0);
    const scene = window.__oooScene;
    const violas = [];
    let total = 0;
    // folhas cujas instâncias vivem no ar por design (shader/altura fixa)
    const AR = /voo|nuvens|coruja|pica-pau|vagalumes|borboletas|polen|neblina|beija-flor|abelha|bandeirinha|rampa/;
    const LAMINA = /peixes|splash|lirios|tartaruga|perereca|libelula/;
    scene.traverse((o) => {
      // lote 3D (r14): coelhos com volume — InstancedMesh por matrizes,
      // corpo/pernas no chão + salto; sombra rasante própria
      if (o.isInstancedMesh && /coelhos3d-/.test(o.name)) {
        const m = o.instanceMatrix.array;
        for (let i = 0; i < o.count; i++) {
          const x = m[i * 16 + 12],
            y = m[i * 16 + 13],
            z = m[i * 16 + 14];
          if (x === 0 && y === 0 && z === 0) continue;
          total++;
          const gy = H(x, z),
            gap = y - gy;
          if (o.name === "coelhos3d-sombras") {
            if (gap < -0.05 || gap > 0.25)
              violas.push(`${o.name}[${i}] sombra gap ${gap.toFixed(2)}`);
          } else if (gap < -0.02 || gap > 0.55)
            violas.push(`${o.name}[${i}] gap ${gap.toFixed(2)}`);
        }
        return;
      }
      if (!o.isInstancedMesh && !(o.isMesh && o.geometry.getAttribute?.("aOffset"))) return;
      const off = o.geometry.getAttribute("aOffset");
      const esc = o.geometry.getAttribute("aScale");
      if (!off) return;
      let maxS = 0;
      for (let i = 0; i < esc.count; i++) maxS = Math.max(maxS, esc.getX(i));
      for (let i = 0; i < off.count; i++) {
        const x = off.getX(i), y = off.getY(i), z = off.getZ(i);
        if (y < -500) continue; // instância nula (recusa do place)
        total++;
        if (o.name === "rotina-sombras" || o.name === "anim-sombras") {
          const gap = y - H(x, z);
          if (gap < -0.08 || gap > 0.25) violas.push(`${o.name}[${i}] sombra gap ${gap.toFixed(2)}`);
          continue;
        }
        if (o.name === "rotina-pato") {
          if (Math.abs(y - (lamina + 0.26)) > 0.15)
            violas.push(`pato[${i}] fora da lâmina (Δ${(y - lamina).toFixed(2)})`);
          continue;
        }
        if (o.name === "rotina-coelho" || o.name === "rotina-sapo") {
          const gap = y - H(x, z);
          if (gap < -0.12 || gap > 0.45)
            violas.push(`${o.name}[${i}] gap ${gap.toFixed(2)}`);
          continue;
        }
        if (LAMINA.test(o.name)) {
          if (y < lamina - 0.55 || y > lamina + 1.45)
            violas.push(`${o.name}[${i}] fora da lâmina (${(y - lamina).toFixed(2)})`);
          continue;
        }
        if (AR.test(o.name)) continue;
        // terra: âncora raiz pela base de contato medida (r12) — o pé da
        // arte fica no chão exato; folhas não-raiz com place explícito têm
        // folga pequena (hover próprio já coberto por AR/LAMINA)
        const gy = H(x, z);
        const gap = y - gy;
        const base = BASE_FOLHA[o.name.replace(/^anim-anim-/, "anim-")] ?? 0.94;
        const maxGap = (1 - base) * maxS + 0.45;
        if (gap < -(1 - base) * maxS - 0.3 || gap > maxGap)
          violas.push(`${o.name}[${i}] (${x.toFixed(1)},${z.toFixed(1)}) gap ${gap.toFixed(2)} (máx ${maxGap.toFixed(2)})`);
      }
    });
    return { total, violas, lamina };
  });
  console.log(`varredura: ${res.total} instâncias vivas, lâmina ${res.lamina.toFixed(2)} m, ${res.violas.length} violações`);
  if (res.violas.length) console.log(res.violas.join("\n"));
  assert.equal(res.violas.length, 0, `${res.violas.length} instâncias fora do chão`);
  await browser.close();
});

import { chromium } from "playwright-core";
function launch() {
  return chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE,
    headless: true,
    args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
    env: { ...process.env, LD_LIBRARY_PATH: process.env.BROWSER_LIBRARY_PATH ?? "" },
  });
}
