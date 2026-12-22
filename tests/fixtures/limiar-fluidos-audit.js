// Usa o ator do ENTRAR e seu relógio normal; não escreve célula, UV, material
// ou fase. A lente de prova cobre 256 texels na escala física para que se possa
// comparar o readback com a tinta da célula, inclusive sob espelhamento.
import * as T from "../../js/vendor/three.module.js";
import { OPERATOR_LIBRARY } from "../../js/dimension/pose-library.js";

export async function auditFluidDraws(r) {
  const op = r.operator,
    c = r.controller,
    oldFrame = r.frame;
  const target = new T.WebGLRenderTarget(256, 256);
  target.texture.colorSpace = T.SRGBColorSpace;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: false });
  renderer.setClearColor(0, 0);
  renderer.setRenderTarget(target);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ink = canvas.getContext("2d", { willReadFrequently: true });
  const cam = new T.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.01, 50);
  const rgba = new Uint8Array(256 * 256 * 4),
    unique = new Set();
  const views = [
    "front",
    "frontRight",
    "right",
    "backRight",
    "back",
    "backLeft",
    "left",
    "frontLeft",
  ];
  const step = () =>
    op.animate(c, cam, 1 / 60, {
      reducedMotion: true,
      action: { remaining: 0 },
    });
  let draws = 0,
    worstMask = 0,
    maxColorError = 0,
    maxPivotError = 0;
  // O loop do mundo não deve mover a bancada durante uma espera de decode.
  r.frame = () => {};
  try {
    for (const [skin, names] of [
      ["civil", ["flight", "boostFlight", "hover", "ascent", "descent"]],
      ["mare", ["swim", "surge", "swimDown", "dive", "tread", "swimRise"]],
    ]) {
      const wet = skin === "mare",
        centre = wet ? 0.44 : 1.23;
      c.state.progress.archetype = wet ? "mare_astral" : "nucleo_dez_forma";
      c.state.player.equippedSuit = wet ? "mare" : null;
      c.state.player.nucleoForm = null;
      for (const clip of names)
        for (const [oct, view] of views.entries()) {
          const still = ["tread", "hover"].includes(clip),
            vertical =
              { ascent: 5, descent: -5, swimDown: -4, swimRise: 4 }[clip] ?? 0,
            yaw = (oct * Math.PI) / 4,
            speed = still || vertical ? 0 : 7;
          Object.assign(c, {
            x: 0,
            y: 36,
            z: 0,
            yaw,
            grounded: false,
            flying: !wet,
            boating: false,
            mode: wet ? (clip === "dive" ? "SUBMERSO" : "NADO") : "VOO LIVRE",
            vy: vertical,
            vx: speed * Math.sin(yaw),
            vz: speed * Math.cos(yaw),
            travelX: speed * Math.sin(yaw),
            travelZ: speed * Math.cos(yaw),
            speed: Math.hypot(speed, vertical),
            dash: 0,
            actionBoost: 0,
            boosting: ["boostFlight", "surge"].includes(clip),
          });
          const pitch = [-0.3, 0.15, 0.42, 0.72][oct % 4];
          const chest = new T.Vector3(c.x, c.y + centre, c.z);
          cam.position
            .copy(chest)
            .add(new T.Vector3(0, 12 * Math.sin(pitch), 12 * Math.cos(pitch)));
          cam.lookAt(chest);
          cam.updateMatrixWorld();
          for (let i = 0; i < 150; i++) step();
          const plate = OPERATOR_LIBRARY.painted[skin][clip].pages[view];
          for (let i = 0; i < 180 && op.display.page !== plate.page; i++) {
            await new Promise(requestAnimationFrame);
            step();
          }
          const wanted = plate.clips[clip].views[view],
            seen = new Set();
          for (let i = 0; i < 240 && seen.size < 8; i++) {
            step();
            const d = op.display;
            if (
              d.page !== plate.page ||
              d.direction !== view ||
              d.clip !== clip ||
              d.skin !== skin ||
              d.fallback ||
              !wanted.frames.includes(d.cell)
            )
              throw Error(`${clip}/${view}: ${JSON.stringify(d)}`);
            if (seen.has(d.cell)) continue;
            seen.add(d.cell);
            unique.add(d.page + ":" + d.cell);
            draws++;
            const size = op.quad.getWorldScale(new T.Vector3());
            if (Math.abs(size.x - 3) > 1e-5 || Math.abs(size.y - 3) > 1e-5)
              throw Error(`escala ${clip}/${view}: ${size.toArray()}`);
            const error = op.quad
              .getWorldPosition(new T.Vector3())
              .distanceTo(chest);
            maxPivotError = Math.max(maxPivotError, error);
            if (error > 1e-4) throw Error(`esterno deslizou ${error} m`);
            renderer.render(op.root, cam);
            if (renderer.info.render.calls !== 1)
              throw Error("desenho adicional por baixo do corpo");
            renderer.readRenderTargetPixels(target, 0, 0, 256, 256, rgba);
            const col = d.cell % 8,
              row = d.cell >> 3;
            ink.clearRect(0, 0, 256, 256);
            ink.drawImage(
              op.quad.material.map.image,
              col * 256,
              row * 256,
              256,
              256,
              0,
              0,
              256,
              256,
            );
            const src = ink.getImageData(0, 0, 256, 256).data;
            let different = 0,
              covered = 0,
              delta = 0;
            for (let y = 0; y < 256; y++)
              for (let x = 0; x < 256; x++) {
                const to = ((255 - y) * 256 + x) * 4,
                  from = (y * 256 + (wanted.flip ? 255 - x : x)) * 4;
                const expected = src[from + 3] >= 96,
                  actual = rgba[to + 3] !== 0;
                if (expected !== actual) different++;
                else if (expected) {
                  covered++;
                  for (let k = 0; k < 3; k++)
                    delta += Math.abs(src[from + k] - rgba[to + k]);
                }
              }
            const colorError = delta / (covered * 3);
            worstMask = Math.max(worstMask, different);
            maxColorError = Math.max(maxColorError, colorError);
            if (covered <= 2400 || different > 6 || colorError > 2)
              throw Error(
                `${d.page}:${d.cell}/${view}: área=${covered} máscara=${different} cor=${colorError}`,
              );
          }
          if (seen.size !== 8)
            throw Error(`${clip}/${view}: só ${seen.size} fases`);
        }
    }
    return {
      draws,
      cells: unique.size,
      worstMask,
      maxColorError,
      maxPivotError,
    };
  } finally {
    renderer.setRenderTarget(null);
    target.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    r.frame = oldFrame;
  }
}
