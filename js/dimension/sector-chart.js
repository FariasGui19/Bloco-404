// Carta do levantamento. O relevo/curvas de nível são rasterizados uma vez;
// balizas, posição e a marca selecionada são desenhadas só ao abrir/usar M.
export function createSectorChart({
  canvas,
  world,
  sector,
  controller: c,
  wayfinding: nav,
  orbit,
}) {
  const N = 288,
    { space } = sector,
    ctx = canvas.getContext("2d"),
    base = document.createElement("canvas");
  canvas.width = canvas.height = base.width = base.height = N;
  const b = base.getContext("2d"),
    tile = b.createImageData(N, N),
    heights = new Float32Array(N * N);
  const axis = (n) => (n / (2 * space.mapHalf) + 0.5) * N;
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const k = z * N + x,
        h = (heights[k] = space.terrainHeight(
          (x / N - 0.5) * 2 * space.mapHalf,
          (z / N - 0.5) * 2 * space.mapHalf,
        ));
      const line =
        x &&
        z &&
        (Math.floor(h / 2.5) !== Math.floor(heights[k - 1] / 2.5) ||
          Math.floor(h / 2.5) !== Math.floor(heights[k - N] / 2.5));
      const sea = space.sea ?? -Infinity;
      const col =
          h < sea
            ? [26, 60, 72]
            : h < sea + 2
              ? [156, 143, 110]
              : [75, 101, 88],
        shade = h < sea ? Math.max(-12, h) : Math.min(32, h) * 0.95;
      const ink = world.layout.mapPalette;
      const at = ink?.index(
        (x / N - 0.5) * 2 * space.mapHalf,
        (z / N - 0.5) * 2 * space.mapHalf,
      );
      for (let ch = 0; ch < 3; ch++)
        tile.data[k * 4 + ch] =
          (ink ? ink.inks[at + ch] : col[ch] + shade) + (line ? 18 : 0);
      tile.data[k * 4 + 3] = 255;
    }
  b.putImageData(tile, 0, 0);
  b.lineWidth = 1;
  b.strokeStyle = "#c1ebd31a";
  b.beginPath();
  for (let i = 0; i <= N; i += N / 8) {
    b.moveTo(i, 0);
    b.lineTo(i, N);
    b.moveTo(0, i);
    b.lineTo(N, i);
  }
  b.stroke();
  for (const route of world.layout.routes ?? []) {
    b.strokeStyle = route.mode === "water" ? "#83cbd783" : "#e7ce9088";
    b.setLineDash(route.mode === "walk" ? [] : [3, 3]);
    b.beginPath();
    route.points.forEach(([x, z], i) =>
      i ? b.lineTo(axis(x), axis(z)) : b.moveTo(axis(x), axis(z)),
    );
    b.stroke();
  }
  let mark = null;
  function draw() {
    const proj = c.orbital
      ? (n) => N / 2 + (n / space.orbit.extent) * N * 0.46
      : axis;
    const dot = (x, z, color, r) => {
      ctx.beginPath();
      ctx.fillStyle = color;
      ctx.arc(proj(x), proj(z), r, 0, Math.PI * 2);
      ctx.fill();
    };
    const line = (from, to, color) => {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.moveTo(proj(from.x), proj(from.z));
      ctx.lineTo(proj(to.x), proj(to.z));
      ctx.stroke();
    };
    const label = (x, z, text, color) => {
      ctx.fillStyle = color;
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.fillText(text, proj(x), proj(z) + 3);
    };
    ctx.save();
    if (c.orbital) {
      ctx.fillStyle = "#171c33";
      ctx.fillRect(0, 0, N, N);
      for (const p of [
        { x: 0, z: 0, name: sector.name },
        ...(space.fields ?? []),
      ]) {
        dot(p.x, p.z, "#4e4769", 12);
        label(p.x, p.z, p.name.split(" ")[0], "#dddeee");
      }
    } else {
      ctx.drawImage(base, 0, 0);
      const path = nav.route ?? [];
      path
        .slice(1)
        .forEach(([x, z], i) =>
          line({ x: path[i][0], z: path[i][1] }, { x, z }, "#aff8d299"),
        );
      for (const p of world.props?.dots?.() ?? [])
        dot(p.x, p.z, p.on ? "#567a70" : "#e9c485", 2.1);
      for (const p of nav.dots?.() ?? [])
        dot(p.x, p.z, p.on ? "#a4f7ca" : "#354b45", 3.5);
      const focus =
        world.layout.pois.find((p) => p.id === mark) ?? nav.objective(c);
      ctx.setLineDash([4, 4]);
      line(c, focus, "#f7cf86");
      ctx.setLineDash([]);
      ctx.strokeStyle = "#ffe6a0";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(proj(focus.x), proj(focus.z), 12, 0, Math.PI * 2);
      ctx.stroke();
      for (const p of world.layout.pois) {
        dot(p.x, p.z, "#162829", 7.4);
        label(p.x, p.z, p.code, p.color);
      }
    }
    ctx.translate(proj(c.x), proj(c.z));
    ctx.rotate(-orbit.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 3);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fillStyle = "#faf9dd";
    ctx.fill();
    ctx.strokeStyle = "#192725";
    ctx.stroke();
    ctx.restore();
  }
  return {
    draw,
    select(id) {
      mark = id === mark ? null : id;
      nav.select?.(mark);
      draw();
      return mark;
    },
  };
}
