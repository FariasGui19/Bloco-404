// Maquete em metros: volumes independentes do ângulo da câmera. O mesmo plano
// descreve as peças visuais, as fundações sólidas e os terraços de pouso.
import {
  CLOUD,
  ICE,
  POIS,
  VOLCANOES,
  TEMPLE,
  STEAM,
  PLAN,
  P,
  STREAMS,
  ROUTES,
  random,
  terrainHeight as H,
} from "./geography.js";
export function makeModel() {
  const pieces = [],
    solids = [],
    flowers = [],
    shadows = [],
    distant = [],
    rng = random(404001),
    pi = Math.PI,
    tau = pi * 2;
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const add = (kind, x, y, z, w, h, d, color, rz = 0, ry = 0, rx = 0) =>
    pieces.push({ kind, x, y, z, w, h, d, color, rx, ry, rz });
  const ball = (...p) => add("puff", ...p),
    box = (...p) => add("box", ...p),
    cyl = (...p) => add("drum", ...p),
    cone = (...p) => add("cone", ...p),
    rock = (...p) => add("rock", ...p);
  const body = (x, bottom, z, w, h, d, type = "box", yaw = 0) =>
    solids.push({ x, z, w, d, bottom, top: bottom + h, type, yaw });
  const shadow = (x, z, w, d) => shadows.push([x, z, w, d]);
  // Amplia um monumento inteiro em torno da sua âncora: volumes, fundações
  // e sombra crescem juntos, então colisão e silhueta continuam idênticas.
  function grown(k, ax, ay, az, build) {
    const p0 = pieces.length,
      s0 = solids.length,
      h0 = shadows.length;
    build();
    for (let i = p0; i < pieces.length; i++) {
      const p = pieces[i];
      p.x = ax + (p.x - ax) * k;
      p.y = ay + (p.y - ay) * k;
      p.z = az + (p.z - az) * k;
      p.w *= k;
      p.h *= k;
      p.d *= k;
    }
    for (let i = s0; i < solids.length; i++) {
      const b = solids[i];
      b.x = ax + (b.x - ax) * k;
      b.z = az + (b.z - az) * k;
      b.w *= k;
      b.d *= k;
      b.bottom = ay + (b.bottom - ay) * k;
      b.top = ay + (b.top - ay) * k;
    }
    for (let i = h0; i < shadows.length; i++) {
      const sh = shadows[i];
      sh[0] = ax + (sh[0] - ax) * k;
      sh[1] = az + (sh[1] - az) * k;
      sh[2] *= k;
      sh[3] *= k;
    }
  }
  function pole(a, b, diameter, color, kind = "drum") {
    const [dx, dy, dz] = b.map((n, i) => n - a[i]);
    const h = Math.hypot(dx, dy, dz);
    // Euler YXZ: azimute em Y, inclinação em X.
    add(
      kind,
      a[0] + dx / 2,
      a[1] + dy / 2,
      a[2] + dz / 2,
      diameter,
      h,
      diameter,
      color,
      0,
      Math.atan2(dx, dz),
      Math.acos(dy / h),
    );
  }
  function windowPane(x, y, z, w, h) {
    box(x, y, z, w, h, 0.18, "#563c45");
    box(x, y, z + 0.11, w * 0.7, h * 0.74, 0.09, "#ffe28e");
    box(x, y, z + 0.18, 0.12, h * 0.78, 0.08, "#855737");
    box(x, y, z + 0.18, w * 0.74, 0.11, 0.08, "#855737");
  }
  function hut(x, y, z, w, h, d, wall, roof) {
    box(x, y + h / 2, z, w, h, d, wall);
    add("roof", x, y + h + w * 0.2, z, w * 1.24, w * 0.4, d * 1.23, roof);
    box(x, y + 0.13, z, w * 1.08, 0.26, d * 1.06, "#694d45");
    box(x, y + h * 0.31, z + d / 2 + 0.02, w * 0.2, h * 0.62, 0.16, "#654247");
    for (const s of [-1, 1]) {
      windowPane(
        x + s * w * 0.31,
        y + h * 0.6,
        z + d / 2 + 0.03,
        w * 0.18,
        h * 0.34,
      );
      box(
        x + s * w * 0.46,
        y + h / 2,
        z + d / 2 + 0.09,
        0.16,
        h,
        0.16,
        "#875937",
      );
    }
    body(x, y - 0.35, z, w, h + 0.4, d);
    shadow(x, z, w * 1.3, d * 1.35);
  }
  function pennant(x, y, z, h, color) {
    cyl(x, y + h / 2, z, 0.15, h, 0.15, "#775137");
    ball(x, y + h + 0.09, z, 0.31, 0.31, 0.31, "#ffda82");
    add("flag", x + 1, y + h - 0.45, z, 2, 0.95, 0.09, color);
  }
  function treehouse() {
    const [x, z] = P(-8, -1),
      y = H(x, z);
    grown(1.4, x, y, z, () => treehouseCore(x, y, z));
    treehouseYard(x, y, z);
  }
  function treehouseCore(x, y, z) {
    shadow(x, z, 18, 14);
    add("bark", x, y + 5.8, z, 6.8, 12.8, 6.2, "#fff2cd", -0.08);
    body(x, y - 1, z, 5.6, 12, 5, "ellipse");
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7;
      pole(
        [x + Math.cos(a) * 0.95, y + 3.4, z + Math.sin(a) * 0.95],
        [x + Math.cos(a) * 4.9, y - 0.9, z + Math.sin(a) * 4.9],
        1.6,
        "#a06c40",
        "bark",
      );
    }
    for (const [dx, dy, dz, w, tone] of [
      [-5.8, 12, 0, 7.5, "#75aa43"],
      [4.8, 15, -0.4, 8.4, "#79ad46"],
      [-2, 19, -1, 10, "#75a540"],
      [0.6, 23, -1, 8.1, "#8dbb4d"],
      [-6, 16, -2, 5, "#8ab448"],
    ]) {
      pole([x, y + 7, z], [x + dx, y + dy + 1, z + dz], 2.3, "#d29b65", "bark");
      ball(x + dx, y + dy, z + dz, w, w * 0.85, w * 0.9, tone, dx * 0.015);
      for (let i = 0; i < 5; i++) {
        const a = (i * tau) / 5;
        ball(
          x + dx + Math.cos(a) * w * 0.34,
          y + dy - 0.4 + Math.sin(a * 2) * 0.8,
          z + dz + Math.sin(a) * w * 0.32,
          w * 0.56,
          w * 0.53,
          w * 0.6,
          i % 2 ? tone : "#93b94c",
        );
      }
    }
    // Dois abrigos de madeira, telhados de cumeeira, janelas, passarela e escada de corda.
    hut(x + 2.2, y + 7.8, z + 1, 4.8, 3.7, 3.5, "#e7b76e", "#bd5936");
    hut(x - 3.6, y + 12.7, z + 0.4, 3.3, 2.7, 2.6, "#edc68a", "#c5653f");
    for (let i = 0; i < 14; i++)
      box(x - 2.4 + i * 0.47, y + 7.65, z + 2.4, 0.43, 0.32, 3.2, "#966343");
    for (let i = 0; i < 7; i++)
      box(x - 2.4 + i * 0.99, y + 8.13, z + 3.9, 0.18, 1.1, 0.18, "#855831");
    box(x + 0.55, y + 8.63, z + 3.9, 6.3, 0.19, 0.18, "#d59b62");
    for (const dx of [3.6, 4.55])
      pole(
        [x + dx, y + 0.15, z + 4.55],
        [x + dx, y + 7.65, z + 3.8],
        0.13,
        "#634e37",
      );
    for (let i = 0; i < 14; i++)
      box(
        x + 4.08,
        y + 0.45 + i * 0.51,
        z + 4.51 - i * 0.051,
        1.12,
        0.15,
        0.19,
        "#d7ac72",
      );
    ball(x - 0.4, y + 1.5, z + 2.96, 2.1, 3.1, 0.36, "#533d36");
    ball(x - 0.4, y + 1.4, z + 3.13, 1.53, 2.6, 0.17, "#be824b");
    ball(x + 0.06, y + 1.34, z + 3.25, 0.18, 0.18, 0.14, "#ffe18a");
    pennant(x + 2.6, y + 13.2, z + 1, 2.1, "#f28c42");
    for (let i = 0; i < 6; i++)
      box(
        x - 0.2 + i * 0.85,
        y + 9.98,
        z + 3.11,
        0.86,
        0.13,
        1.22,
        i % 2 ? "#ddb86f" : "#a86a45",
        0,
        0,
        -0.27,
      );
    for (const s of [-1, 1])
      pole(
        [x + s * 1.45, y + 4.9, z + 1.9],
        [x + s * 2.55, y + 7.55, z + 3.55],
        0.3,
        "#936941",
      );
    box(x + 3.6, y + 12.94, z + 1.6, 0.84, 2.7, 0.78, "#a88c78");
    box(x + 3.6, y + 14.3, z + 1.6, 1.0, 0.29, 0.91, "#785e54");
    // Varal de lanternas entre os galhos e a gávea do topo.
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      ball(
        x - 5 + t * 10,
        y + 10.6 - Math.sin(t * Math.PI) * 1.1,
        z + 3.4,
        0.36,
        0.46,
        0.36,
        i % 3 === 0 ? "#ffcf62" : i % 3 === 1 ? "#ff9c7a" : "#a8e6ff",
      );
    }
    cyl(x + 0.6, y + 25.2, z - 1, 2.4, 0.3, 2.4, "#a2714a");
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      cyl(
        x + 0.6 + Math.cos(a) * 1.1,
        y + 25.8,
        z - 1 + Math.sin(a) * 1.1,
        0.12,
        1,
        0.12,
        "#7d5434",
      );
    }
  }
  function treehouseYard(x, y, z) {
    // Horta, paliçada e toldo listrado tornam a escala legível já na chegada.
    const k = 1.4;
    for (let i = 0; i < 12; i++) {
      const X = x - 6.8 * k + i * 0.81,
        Z = z + 5.2 * k,
        Y = H(X, Z);
      box(X, Y + 0.51, Z, 0.25, 1.15, 0.19, "#c49661", -0.055 * Math.sin(i));
      cone(X, Y + 1.12, Z, 0.35, 0.32, 0.3, "#d5aa78");
      if (i < 11) box(X + 0.4, Y + 0.63, Z, 0.85, 0.18, 0.16, "#976d4c");
    }
    for (let i = 0; i < 15; i++) {
      const X = x - 6 * k + (i % 5) * 0.8,
        Z = z + 2.5 * k + Math.floor(i / 5) * 0.7,
        Y = H(X, Z);
      ball(X, Y + 0.23, Z, 0.7, 0.53, 0.67, i % 2 ? "#d18c47" : "#d49b4f");
      cyl(X, Y + 0.56, Z, 0.12, 0.21, 0.12, "#706e46");
    }
    // Canoa amarrada e caixotes: a margem do lago vira cais de casa.
    const [bx, bz] = P(22, 22);
    add("hull", bx, 0.32, bz, 1.4, 0.62, 3.8, "#b57b4b", 0, 0.6);
    box(bx, 0.62, bz, 1, 0.12, 3, "#e0b17a", 0, 0.6);
    for (const [dx, dz] of [
      [3.2, 7.8],
      [4, 8.6],
      [3.6, 8.2],
    ]) {
      const X = x + dx * k,
        Z = z + dz,
        Y = H(X, Z);
      box(X, Y + 0.35, Z, 0.7, 0.7, 0.7, "#b98a58", 0, dx);
    }
  }
  const sweetWall = "#f6a3ab",
    frosting = "#fff0cf",
    berry = "#d74e83";
  function sweetTower(x, y, z, w, h) {
    cyl(x, y + h / 2, z, w, h, w, sweetWall);
    body(x, y - 0.3, z, w * 0.92, h + 0.3, w * 0.92, "ellipse");
    for (const t of [0.1, 0.76, 0.93])
      cyl(
        x,
        y + h * t,
        z,
        w * 1.09,
        0.4,
        w * 1.09,
        t === 0.76 ? "#db728e" : frosting,
      );
    windowPane(x, y + h * 0.63, z + w * 0.48, w * 0.26, h * 0.24);
    cone(x, y + h + w * 0.52, z, w * 1.3, w * 1.06, w * 1.3, berry);
    ball(x, y + h + w * 1.1, z, 0.9, 1.14, 0.9, "#ffd66c");
  }
  function lollipop(x, z, h, a, b, turn = 0) {
    const y = H(x, z);
    cyl(x, y + h / 2, z, 0.28, h, 0.28, "#fff4e6");
    for (let i = 0; i < 3; i++)
      cyl(x, y + h * (0.2 + i * 0.27), z, 0.31, 0.22, 0.31, "#e8577a");
    // Disco espiral: anéis alternados, de pé e voltados para a rua.
    for (let i = 0; i < 4; i++) {
      const r = 2.2 * (1 - i * 0.22);
      add(
        "drum",
        x,
        y + h + 1.6,
        z,
        r,
        0.36 + i * 0.04,
        r,
        i % 2 ? b : a,
        0,
        turn,
        Math.PI / 2,
      );
    }
    ball(x, y + h + 1.6, z, 0.5, 0.5, 0.5, "#fff7ee");
  }
  function gumdrop(x, z, r, color) {
    const y = H(x, z);
    ball(x, y + r * 0.32, z, r * 2, r * 1.5, r * 2, color);
    ball(
      x - r * 0.3,
      y + r * 0.8,
      z + r * 0.4,
      r * 0.35,
      r * 0.25,
      r * 0.3,
      "#fff8f2",
    );
  }
  function candy() {
    const [x, z] = P(22, -54),
      rx = 18 * PLAN,
      rz = 13 * PLAN,
      N = 40;
    for (let i = 0; i < N; i++) {
      const a = (i * tau) / N,
        b = ((i + 1) * tau) / N,
        mx = x + ((Math.cos(a) + Math.cos(b)) * rx) / 2,
        mz = z + ((Math.sin(a) + Math.sin(b)) * rz) / 2;
      const dx = (Math.cos(b) - Math.cos(a)) * rx,
        dz = (Math.sin(b) - Math.sin(a)) * rz,
        angle = Math.atan2(-dz, dx),
        len = Math.hypot(dx, dz) + 0.22,
        y = H(mx, mz);
      if (Math.abs(mx - x) < 3.5) continue; // Portas N e S: uma rota atravessa o anel inteiro.
      box(mx, y + 1.5, mz, len, 4.4, 1.3, sweetWall, 0, angle);
      box(mx, y + 3.82, mz, len, 0.4, 1.5, frosting, 0, angle);
      box(mx, y + 2.5, mz, len, 0.3, 1.38, "#d97997", 0, angle);
      // Gotas de glacê escorrendo pelo muro.
      for (const t of [-0.3, 0.1, 0.36])
        ball(
          mx + Math.cos(angle) * len * t,
          y + 3.45,
          mz - Math.sin(angle) * len * t,
          0.42,
          0.8,
          1.56,
          frosting,
          0,
          angle,
        );
      body(mx, y - 0.65, mz, len, 4.75, 1.3, "box", angle);
      if (i % 3 === 0 || Math.abs(mx - x) < 6) sweetTower(mx, y, mz, 2.5, 5);
    }
    const y = H(x, z - 4);
    // Castelo: torre-mestra, quatro agulhas, cúpula de morango e ponte suspensa.
    sweetTower(x, y, z - 4.5, 8.4, 15);
    sweetTower(x - 7.2, y - 0.4, z - 6, 4.6, 10.5);
    sweetTower(x + 7.2, y - 0.4, z - 6, 4.2, 12);
    sweetTower(x - 4, y - 0.4, z - 11, 3.4, 17);
    sweetTower(x + 4.2, y - 0.4, z - 11, 3.2, 19);
    ball(x, y + 12, z - 4.2, 9.2, 6.2, 8.4, "#ffb5be");
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10;
      ball(
        x + Math.cos(a) * 4.3,
        y + 13.6,
        z - 4.2 + Math.sin(a) * 3.9,
        1,
        1.4,
        1,
        i % 2 ? "#ff6f91" : frosting,
      );
    }
    cone(x, y + 19, z - 4.5, 8, 8.4, 8, "#b84576");
    pennant(x, y + 23, z - 4.5, 2.6, "#fa8e42");
    for (let i = 0; i < 9; i++)
      box(
        x - 3.6 + i * 0.9,
        y + 9.6 + Math.sin((i / 8) * Math.PI) * -0.5,
        z - 6,
        0.85,
        0.22,
        1.6,
        i % 2 ? "#f3c6d2" : "#c9e8f2",
      );
    for (const d of [-1, 1])
      for (const s of [-1, 1]) {
        const X = x + 4.3 * s,
          Z = z + rz * d,
          Y = H(X, Z);
        cyl(X, Y + 3, Z, 1.3, 6, 1.3, frosting);
        for (let i = 0; i < 5; i++)
          cyl(X, Y + 0.4 + i * 1.2, Z, 1.36, 0.46, 1.36, "#ee6e88");
        ball(X, Y + 6.2, Z, 2.3, 2.3, 2.3, "#f99fba");
      }
    // Pátio: casinhas de gengibre, pirulitos gigantes e balas de goma.
    for (const [dx, dz, w, tone] of [
      [-14, 3, 4.2, "#c98a55"],
      [-17, -4, 3.6, "#d39a63"],
      [-11, 9, 3.4, "#bf7f4c"],
      [13, 4, 4, "#c98a55"],
      [17, -3, 3.4, "#d8a26b"],
      [11, 10, 3.6, "#c48450"],
    ]) {
      const X = x + dx,
        Z = z + dz;
      hut(X, H(X, Z), Z, w, w * 0.78, w * 0.82, tone, "#fff1f4");
      for (let i = 0; i < 5; i++)
        ball(
          X - w / 2 + (i + 0.5) * (w / 5),
          H(X, Z) + w * 0.78 + 0.1,
          Z + w * 0.42,
          0.4,
          0.32,
          0.32,
          ["#ff6f91", "#7ad3f0", "#ffe07a"][i % 3],
        );
    }
    for (const [dx, dz, h, c1, c2] of [
      [-7, 7, 3.4, "#ff7aa2", "#fff0f5"],
      [7.5, 8, 3, "#7ccff2", "#fff7ea"],
      [-21, 0, 3.8, "#ffd36e", "#ff8a65"],
      [21, 1, 3.6, "#b18cff", "#fff0f5"],
    ])
      lollipop(x + dx, z + dz, h, c1, c2, dx * 0.1);
    for (const [dx, dz, r, c] of [
      [-5, 12, 0.9, "#7fdc8f"],
      [5, 13, 0.8, "#ff8fb1"],
      [-9, -2, 1, "#ffcf6a"],
      [9, -1, 0.9, "#a28bff"],
    ])
      gumdrop(x + dx, z + dz, r, c);
    // Bengalas gigantes ladeiam a estrada que chega pelo sul.
    for (let i = 0; i < 4; i++)
      for (const s of [-1, 1]) {
        const X = x + s * 3.2,
          Z = z + rz + 4 + i * 5,
          Y = H(X, Z);
        for (let j = 0; j < 5; j++)
          cyl(
            X,
            Y + 0.3 + j * 0.6,
            Z,
            0.34,
            0.6,
            0.34,
            j % 2 ? "#e8445e" : "#fff4f0",
          );
        pole([X, Y + 3, Z], [X - s * 0.9, Y + 3.7, Z], 0.32, "#fff4f0");
        ball(X - s * 0.9, Y + 3.5, Z, 0.36, 0.5, 0.36, "#e8445e");
      }
  }
  function ice() {
    const { x, z } = ICE,
      y = H(x, z);
    for (const [dx, dz, w, h] of [
      [-37, 0, 15, 15],
      [-25, -4, 17, 21],
      [-16, -8, 13, 24],
      [13, -9, 15, 23],
      [26, -6, 14, 19],
      [42, -5, 18, 22],
      [56, 1, 14, 16],
      [-48, 6, 12, 13],
      [68, 6, 12, 12],
      [4, -16, 16, 27],
    ]) {
      const X = x + dx * PLAN,
        Z = z + dz * PLAN,
        Y = H(X, Z),
        W = w * 1.45,
        Hh = h * 1.45;
      add(
        "crag",
        X,
        Y + Hh * 0.38,
        Z,
        W * 1.52,
        Hh * 1.4,
        W * 1.15,
        "#74b5d2",
        dx * 0.002,
        dx * 0.09,
      );
      add(
        "crag",
        X + Math.cos(dx * 0.09) * W * 0.095,
        Y + Hh * 0.81,
        Z - Math.sin(dx * 0.09) * W * 0.095,
        W * 0.77,
        Hh * 0.67,
        W * 0.59,
        "#eaf9fa",
        dx * 0.002,
        dx * 0.09,
      );
      for (const side of [-1, 1])
        add(
          "crag",
          X + side * W * 0.48,
          Y + Hh * 0.22,
          Z + W * 0.17,
          W * 0.65,
          Hh * (side < 0 ? 0.83 : 0.68),
          W * 0.55,
          side < 0 ? "#b8e6ec" : "#8acddf",
          side * 0.12,
          0.2 * dx,
        );
      body(X, Y - 0.3, Z, W * 0.44, Hh * 0.74, W * 0.42, "ellipse");
      // Língua de geleira descendo a encosta sul de cada pico.
      add(
        "rock",
        X + 2,
        H(X + 2, Z + W * 0.9) + 0.4,
        Z + W * 0.9,
        W * 0.7,
        1.6,
        W * 1.1,
        "#e3f6fb",
        0.05,
        dx * 0.05,
      );
    }
    for (const [dx, dz, w, h] of [
      [0, 0, 6, 13],
      [-4.2, 0.8, 3.1, 7],
      [4.2, 0.8, 3.1, 8.2],
      [-2.6, -4, 2.6, 11],
      [2.6, -4, 2.6, 10],
    ]) {
      const k = 1.5,
        X = x + dx * k,
        Z = z + dz * k,
        W = w * k,
        Hh = h * k;
      add("taper", X, y + Hh / 2, Z, W, Hh, W, "#97dded");
      cone(X, y + Hh + W * 0.68, Z, W * 1.16, W * 1.4, W * 1.16, "#4fa7d3");
      windowPane(X, y + Hh * 0.63, Z + W * 0.4, W * 0.28, Hh * 0.24);
      body(X, y - 0.4, Z, W * 0.86, Hh + 0.45, W * 0.86, "ellipse");
    }
    rock(x, y + 24, z, 3.6, 7.6, 3.6, "#d8f8ff");
    // Coroa de espigões de gelo ao redor do castelo.
    for (let i = 0; i < 14; i++) {
      const a = (i * tau) / 14,
        X = x + Math.cos(a) * 15,
        Z = z - 3 + Math.sin(a) * 11;
      if (Math.sin(a) > 0.55) continue; // abertura para o colo e a trilha
      add(
        "crag",
        X,
        H(X, Z) + 1.6,
        Z,
        1.6,
        4.4 + (i % 3) * 1.4,
        1.4,
        i % 2 ? "#bff0f7" : "#8fd3e6",
        0.1,
        a,
      );
    }
  }
  function fruitCity() {
    for (const [px, pz, s] of [
      [-107, -16, 1.5],
      [-100, -15, 1.1],
      [-111, -11, 1],
      [-114, -19, 0.9],
      [-103, -21, 1.2],
      [-97, -8, 0.85],
    ]) {
      const [x, z] = P(px, pz),
        y = H(x, z);
      cyl(x, y + 1.4 * s, z, 3.1 * s, 3.3 * s, 3.1 * s, "#e5ac83");
      body(x, y - 0.5, z, 3 * s, 3.6 * s, 3 * s, "ellipse");
      for (let i = 0; i < 7; i++) {
        const a = (i * tau) / 7;
        ball(
          x + Math.cos(a) * 1.4 * s,
          y + 3.3 * s,
          z + Math.sin(a) * 1.2 * s,
          2.1 * s,
          2.4 * s,
          2.1 * s,
          i % 2 ? "#bc4672" : "#90375b",
        );
      }
      ball(x, y + 4.5 * s, z, 2.7 * s, 2.6 * s, 2.7 * s, "#cf5481");
      rock(
        x + 0.4 * s,
        y + 5.9 * s,
        z,
        2 * s,
        0.8 * s,
        0.95 * s,
        "#65804c",
        0.35,
      );
      windowPane(x, y + 1.4 * s, z + 1.57 * s, 1.1 * s, 1.6 * s);
    }
    // Barracas do pomar: cestos de frutas e toldos listrados.
    for (const [px, pz] of [
      [-104, -6],
      [-109, -5],
    ]) {
      const [x, z] = P(px, pz),
        y = H(x, z);
      box(x, y + 0.5, z, 2.6, 1, 1.4, "#a8744b");
      for (let i = 0; i < 4; i++)
        ball(
          x - 0.9 + i * 0.6,
          y + 1.15,
          z,
          0.55,
          0.5,
          0.55,
          ["#d4365c", "#7a3fb0", "#f08a3a", "#e8445e"][i],
        );
      for (let i = 0; i < 5; i++)
        box(
          x - 1.2 + i * 0.6,
          y + 2.3,
          z + 0.2,
          0.6,
          0.1,
          1.9,
          i % 2 ? "#fff1d8" : "#d4365c",
          0,
          0,
          -0.25,
        );
      for (const d of [-1, 1])
        cyl(x + d * 1.25, y + 1.1, z - 0.6, 0.1, 2.2, 0.1, "#7d5434");
    }
  }
  function hotdogVillage() {
    // Reino Cachorro-Quente: casas-sanduíche na costa noroeste.
    for (const [px, pz, turn] of [
      [-126, -52, 0.4],
      [-121, -47, -0.2],
      [-130, -46, 0.9],
    ]) {
      const [x, z] = P(px, pz),
        y = H(x, z);
      add("puff", x, y + 1.3, z, 7.2, 2.6, 3.2, "#e0a25a", 0, turn);
      add("puff", x, y + 2.35, z, 7.8, 1.7, 1.9, "#c8473c", 0, turn);
      for (let i = 0; i < 6; i++) {
        const t = -2.8 + i * 1.1;
        ball(
          x + Math.cos(turn) * t,
          y + 3.18,
          z - Math.sin(turn) * t,
          0.9,
          0.24,
          0.5,
          "#ffd34d",
          0,
          turn + (i % 2 ? 0.5 : -0.5),
        );
      }
      windowPane(
        x + Math.sin(turn) * 1.55,
        y + 1.2,
        z + Math.cos(turn) * 1.55,
        0.9,
        0.9,
      );
      body(x, y - 0.5, z, 6.4, 3.2, 2.9, "ellipse", turn);
      shadow(x, z, 7, 4);
    }
    const [x, z] = P(-124, -49);
    pennant(x, H(x, z), z, 4, "#ffd34d");
  }
  function fire() {
    for (const [x, z, r, h] of VOLCANOES) {
      const y = H(x, z);
      cyl(x, y + 0.1, z, r * 0.42, 0.35, r * 0.41, "#ffad32");
      cyl(x, y + 0.25, z, r * 0.24, 0.3, r * 0.24, "#fff07a");
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12,
          X = x + Math.cos(a) * r * 0.2,
          Z = z + Math.sin(a) * r * 0.2;
        rock(X, H(X, Z) + 0.6, Z, 2.4, 2.2, 2.2, i % 2 ? "#683d44" : "#4d2f3a");
      }
    }
    const [x, z] = P(-52, 78),
      y = H(x, z);
    for (const [dx, dz, w, h] of [
      [0, 0, 5, 5],
      [-3.8, 1, 2.3, 4],
      [3.8, 1, 2.3, 4],
      [1, -2.8, 2.6, 7],
      [-2, -4, 2, 9],
    ]) {
      const k = 1.45,
        X = x + dx * k,
        Z = z + dz * k,
        W = w * k,
        Hh = h * k;
      add("taper", X, y + Hh / 2, Z, W, Hh, W, "#623c4b");
      cone(X, y + Hh + 2.6, Z, W * 0.93, 5.8, W * 0.93, "#cc5033");
      cone(X + 0.4, y + Hh + 5, Z, 2.2, 4.5, 2.2, "#ffb334", -0.16);
      body(X, y - 0.5, Z, W * 0.86, Hh + 0.5, W * 0.86, "ellipse");
    }
    // Muralha de basalto em arco pelo norte; o sul fica aberto para a trilha.
    for (let i = 0; i < 11; i++) {
      const a = pi * 1.05 + (i * pi * 0.9) / 10,
        X = x + Math.cos(a) * 12,
        Z = z + Math.sin(a) * 10,
        Y = H(X, Z);
      add("taper", X, Y + 1.6, Z, 2.4, 3.6, 2.4, "#4b2f3b", 0, a);
      cone(X, Y + 3.9, Z, 1.6, 1.4, 1.6, "#e2603a");
      body(X, Y - 0.5, Z, 2.1, 4.1, 2.1, "ellipse");
    }
    // Rios de lava petrificados e poças incandescentes.
    for (const [dx, dz, w] of [
      [-16, 6, 4],
      [-9, 14, 3],
      [8, 14, 3.4],
    ]) {
      const X = x + dx,
        Z = z + dz,
        Y = H(X, Z);
      cyl(X, Y + 0.06, Z, w, 0.14, w * 0.7, "#ff8a2a");
      cyl(X, Y + 0.1, Z, w * 0.55, 0.14, w * 0.38, "#ffe066");
    }
  }
  function lemon() {
    const [x, z] = P(99, -11),
      y = H(x, z);
    for (const [dx, dz, w, h] of [
      [0, 0, 6.5, 6],
      [-4.7, 1.4, 2.6, 4.1],
      [4.2, 0.6, 2.6, 5],
      [1, -4.5, 3.4, 8],
    ]) {
      const k = 1.4,
        X = x + dx * k,
        Z = z + dz * k,
        W = w * k,
        Hh = h * k;
      cyl(X, y + Hh / 2 - 0.2, Z, W, Hh + 0.6, W, "#dcb25e");
      ball(X, y + Hh + 0.8, Z, W * 1.18, W * 1.27, W * 1.13, "#efd14b", -0.1);
      rock(
        X + 0.45,
        y + Hh + W * 0.78,
        Z,
        1.55 * k,
        0.61 * k,
        1.1 * k,
        "#71935a",
        0.35,
      );
      windowPane(X, y + Hh * 0.66, Z + W * 0.49, W * 0.27, Hh * 0.32);
      body(X, y - 0.6, Z, W * 0.95, Hh + 0.6, W * 0.95, "ellipse");
    }
    const [rx, rz] = P(121, -5);
    for (let i = 0; i < 11; i++) {
      const a = (i * tau) / 11;
      const X = rx + 9 * Math.cos(a),
        Z = rz + 12 * Math.sin(a);
      const Y = H(X, Z);
      add("taper", X, Y + 2.2, Z, 3.6, 5.4, 3.6, "#c68d61");
      rock(X, Y + 5.3, Z, 5, 3.3, 4.6, "#e7b576");
    }
    // Ossadas e arcos de arenito na estrada hostil do condado.
    for (const [px, pz] of [
      [86, -2],
      [112, 6],
    ]) {
      const [X, Z] = P(px, pz),
        Y = H(X, Z);
      for (const d of [-1, 1])
        add("taper", X + d * 3.4, Y + 2.6, Z, 1.8, 6, 1.8, "#c99668", d * 0.12);
      rock(X, Y + 5.9, Z, 9, 1.8, 2.2, "#dcae78");
    }
  }
  function thieves() {
    const [x, z] = P(73, 80);
    for (const [dx, dz, w, h, d, t] of [
      [-7, -9, 4, 3, 4, "#967071"],
      [4, -12, 5, 3.7, 4.1, "#a86853"],
      [12, -1, 3.8, 3.2, 3, "#5f8482"],
      [8, 8, 4.6, 3.4, 3.9, "#b96c4f"],
      [-7, 7, 3, 2.6, 2.8, "#997187"],
      [-13, -1, 4.2, 3.6, 3.6, "#7b6f8e"],
      [0, 13, 3.6, 3, 3.2, "#a65f5f"],
    ])
      hut(x + dx, H(x + dx, z + dz), z + dz, w, h, d, "#d4ac85", t);
    for (let i = 0; i < 7; i++) {
      const X = x - 3 + i * 0.97,
        Y = H(x, z) + 3.6;
      box(
        X,
        Y + Math.sin(i * 0.55) * 0.43,
        z - 1,
        0.99,
        0.12,
        3.8,
        i % 2 ? "#c46d53" : "#f3cca0",
        0,
        0,
        -0.12,
      );
    }
    for (const dx of [-3, 3])
      pole(
        [x + dx, H(x + dx, z - 1), z - 1],
        [x + dx, H(x, z) + 4.1, z - 1],
        0.21,
        "#725741",
      );
    // Barracas de muamba e baús espalhados pela praça.
    for (const [dx, dz, tone] of [
      [-4, 4, "#6a8fb5"],
      [5, 3, "#b5566a"],
      [-1, -6, "#d39b3c"],
    ]) {
      const X = x + dx,
        Z = z + dz,
        Y = H(X, Z);
      box(X, Y + 0.45, Z, 1.8, 0.9, 1, "#8d6448");
      box(X, Y + 2.1, Z, 2.2, 0.1, 1.5, tone, 0, 0, -0.18);
      for (const s of [-1, 1])
        cyl(X + s * 0.85, Y + 1, Z - 0.4, 0.08, 2.1, 0.08, "#6f5038");
      box(X + 0.3, Y + 1.05, Z, 0.6, 0.3, 0.45, "#ffd166");
    }
  }
  function grotto() {
    // Galeria coberta (não um portal pintado). Entrada ao sul, saída a norte.
    const [x, z] = P(104, 46),
      y = H(x, z),
      roof = y + 5.9;
    for (const s of [-1, 1])
      for (let i = -2; i <= 2; i++) {
        const X = x + s * (3.7 + 0.3 * Math.cos(i)),
          Z = z + i * 2.2,
          base = H(X, Z) - 1;
        rock(
          X,
          (base + roof) / 2,
          Z,
          3.1,
          roof - base + 1.2,
          3.1,
          "#5a746d",
          s * 0.08,
        );
        body(X, base, Z, 2.7, roof - base, 2.7, "ellipse");
        if (i % 2 === 0)
          ball(X - s * 0.89, base + 2.1, Z, 1.1, 2.2, 1.35, "#59c69a");
      }
    for (let i = -2; i <= 2; i++) {
      rock(x, roof + 0.51, z + i * 2, 9, 2.4, 3.6, "#779885");
      ball(x + 1.1, roof + 1.15, z + i * 2, 4.9, 1.1, 2.7, "#8dbd74");
    }
    body(x, roof - 0.58, z, 8.35, 2.05, 10.3);
    for (const dx of [-2.6, 1.8, 2.7])
      ball(
        x + dx,
        roof - 0.51,
        z + 4.7,
        0.54,
        1.4 + Math.abs(dx) / 3,
        0.61,
        "#68d4a3",
      );
    for (const dx of [-2.55, 2.63])
      for (const dz of [-3, 0.6, 3.3]) {
        const X = x + dx,
          Z = z + dz,
          Y = H(X, Z);
        rock(X, Y + 0.53, Z, 0.64, 1.45, 0.61, "#a9f4b3", -0.15);
      }
    // Poças de geleca e cogumelos luminosos ao redor da boca da gruta.
    for (const [dx, dz, w] of [
      [-9, 8, 3.2],
      [8, 10, 2.6],
      [11, -4, 3.6],
      [-10, -6, 2.4],
    ]) {
      const X = x + dx,
        Z = z + dz,
        Y = H(X, Z);
      cyl(X, Y + 0.05, Z, w, 0.18, w * 0.8, "#7ee08f");
      ball(X + w * 0.2, Y + 0.25, Z, w * 0.4, 0.5, w * 0.35, "#b8ffc0");
    }
  }
  function cloud() {
    const { x, y, z, rx, rz } = CLOUD;
    function raft(X, Y, Z, a, b) {
      cyl(X, Y - 0.55, Z, a * 2, 1.1, b * 2, "#f8f1e2");
      body(X, Y - 1.1, Z, a * 2, 1.1, b * 2, "ellipse");
      const n = Math.max(14, Math.round(a * 1.1));
      for (let i = 0; i < n; i++) {
        const t = (i * tau) / n;
        ball(
          X + Math.cos(t) * a * 0.92,
          Y - 1.6 + Math.sin(3 * t) * 0.45,
          Z + Math.sin(t) * b * 0.9,
          Math.min(a * 0.52, 9),
          3.7,
          Math.min(b * 0.59, 8),
          i % 3 ? "#f5ecf0" : "#e6d8ed",
        );
      }
      ball(X, Y - 2.3, Z, a * 1.8, 5.1, b * 1.66, "#ded5ed");
    }
    raft(x, y, z, rx, rz);
    const side = [
      [x - 36, y - 3.3, z + 12, 7.6, 5.6],
      [x + 27, y + 3, z - 14, 8.5, 5.4],
      [x - 8, y + 7, z - 30, 6, 4.4],
    ];
    for (const r of side) raft(...r);
    for (const [dx, dz, w, h] of [
      [-1, -3, 5.4, 5],
      [-5.8, -1.8, 2.1, 3.1],
      [3.8, -3.3, 2.1, 3.8],
      [-9, -8, 2.6, 6.4],
      [8, -9, 2.4, 7.2],
      [0, -11, 3.2, 9],
    ]) {
      const k = 1.45,
        X = x + dx * k,
        Z = z + dz * k,
        W = w * k,
        Hh = h * k;
      cyl(X, y + Hh / 2, Z, W, Hh, W, "#f4e3d5");
      cyl(X, y + Hh, Z, W * 1.09, 0.33, W * 1.09, "#dcaa63");
      ball(X, y + Hh + 0.66 * k, Z, W * 1.16, W * 0.8, W * 1.16, "#dfb9d5");
      cone(X, y + Hh + W * 0.62, Z, 0.69 * k, 1.8 * k, 0.69 * k, "#e5b362");
      body(X, y, Z, W, Hh, W, "ellipse");
      windowPane(X, y + Hh * 0.52, Z + W * 0.49, W * 0.27, Hh * 0.6);
    }
    for (const dx of [-6.5, 6.5]) {
      cyl(x + dx, y + 1.1, z + 5, 0.68, 2.2, 0.68, "#e6c689");
      ball(x + dx, y + 2.25, z + 5, 0.88, 0.88, 0.88, "#f3dba2");
    }
    // Arco-íris ligando o terraço principal às jangadas laterais.
    const bands = [
      "#ff7b8a",
      "#ffb067",
      "#ffe27a",
      "#8fe39a",
      "#7cc9f5",
      "#b59cf5",
    ];
    for (const [X0, Y0, Z0, X1, Y1, Z1] of [
      [x - rx * 0.8, y, z + 4, side[0][0] + 3, side[0][1], side[0][2]],
      [x + rx * 0.8, y, z - 4, side[1][0] - 3, side[1][1], side[1][2]],
    ]) {
      const L = Math.hypot(X1 - X0, Z1 - Z0),
        yaw = Math.atan2(X1 - X0, Z1 - Z0),
        segs = 22;
      for (let i = 0; i < segs; i++) {
        const t = (i + 0.5) / segs,
          arc = Math.sin(t * Math.PI) * L * 0.42,
          slope = Math.cos(t * Math.PI) * Math.PI * 0.42;
        bands.forEach((c, b) => {
          const off = (b - 2.5) * 0.55;
          box(
            X0 + (X1 - X0) * t + Math.cos(yaw) * off,
            Y0 + (Y1 - Y0) * t + arc + 0.4,
            Z0 + (Z1 - Z0) * t - Math.sin(yaw) * off,
            0.56,
            0.22,
            (L / segs) * 1.12,
            c,
            0,
            yaw,
            -Math.atan(slope),
          );
        });
      }
    }
  }
  function nautical() {
    const [X, Z] = P(-150, 12);
    add("hull", X, 0.62, Z, 2.6, 1.4, 5.4, "#895a3c");
    box(X, 1.1, Z, 1.8, 0.18, 4.1, "#d6a776");
    cyl(X, 4.1, Z, 0.18, 6.2, 0.18, "#75513b");
    add("sail", X + 0.09, 4.2, Z, 2.8, 5, 0.18, "#fff1c7", -0.03, -0.3);
    pennant(X, 6.8, Z, 1, "#e48a53");
    for (const [x, z] of [
      [-146, 5],
      [-153, 54],
      [-138, 34],
      [129, 91],
      [150, 40],
      [-60, 140],
    ].map(([a, b]) => P(a, b))) {
      cyl(x, 0.05, z, 1.15, 0.59, 1.15, "#f1c672");
      cyl(x, 0.72, z, 0.49, 1.4, 0.49, "#db714c");
      ball(x, 1.5, z, 0.68, 0.66, 0.68, "#fff0ad");
    }
    const p = POIS.at(-1);
    for (const d of [-1, 1])
      rock(p.x + d * 2.7, p.y + 0.6, p.z, 2.55, 5.6, 2.8, "#629b99", d * 0.15);
    rock(p.x, p.y + 3.2, p.z, 6.7, 2.3, 2.5, "#72aaa3");
    // Corais e um casco naufragado no leito do recife.
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16,
        r = 6 + (i % 4) * 2.2,
        x = p.x + Math.cos(a) * r,
        z = p.z + Math.sin(a) * r,
        y = H(x, z);
      add(
        "crag",
        x,
        y + 0.9,
        z,
        1.2,
        2.2 + (i % 3),
        1.1,
        ["#ff8f7a", "#ffb3c8", "#f7d06b", "#9be3c8"][i % 4],
        0.1,
        a,
      );
    }
    const wx = p.x + 9,
      wz = p.z - 10;
    add("hull", wx, H(wx, wz) + 0.8, wz, 3, 1.8, 7, "#5e4a3c", 0.5, 0.9);
    pole(
      [wx, H(wx, wz) + 1, wz],
      [wx + 2, H(wx, wz) + 6, wz + 1.2],
      0.2,
      "#4d3a2c",
    );
    // Farol no promontório da enseada ocidental.
    const [fx, fz] = P(-141, -6),
      fy = H(fx, fz);
    if (fy > 1) {
      add("taper", fx, fy + 4.5, fz, 2.6, 9, 2.6, "#fff4e6");
      for (const t of [0.25, 0.6])
        cyl(fx, fy + 9 * t, fz, 2.3, 1, 2.3, "#d9534f");
      cyl(fx, fy + 9.6, fz, 2.2, 1.2, 2.2, "#ffe58a");
      cone(fx, fy + 11, fz, 2.8, 1.8, 2.8, "#c0453f");
      body(fx, fy - 0.5, fz, 2.4, 10, 2.4, "ellipse");
    }
  }
  function isles() {
    // Ilha do Templo: pirâmide escalonada com colunata e chama no topo.
    {
      const [x, z] = TEMPLE,
        y = H(x, z);
      for (let i = 0; i < 4; i++) {
        const w = 13 - i * 3;
        box(x, y + 0.6 + i * 1.4, z, w, 1.4, w, i % 2 ? "#d9c8a0" : "#c9b58a");
      }
      body(x, y - 0.5, z, 13, 6.2, 13);
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8;
        cyl(
          x + Math.cos(a) * 2.6,
          y + 7.4,
          z + Math.sin(a) * 2.6,
          0.5,
          2.4,
          0.5,
          "#f2e6c8",
        );
      }
      cyl(x, y + 8.8, z, 6.4, 0.5, 6.4, "#b99e6f");
      cone(x, y + 10.3, z, 5.2, 2.4, 5.2, "#5da6a0");
      ball(x, y + 12, z, 0.9, 1.4, 0.9, "#ffcf5a");
      for (const d of [-1, 1]) {
        const X = x + d * 9,
          Y = H(X, z + 6);
        add("taper", X, Y + 2, z + 6, 1.4, 4, 1.4, "#cbbb93");
        rock(X, Y + 4.4, z + 6, 1.8, 1, 1.8, "#e2d4ad");
      }
    }
    // Ilha do Vapor: caldeira de cobre, chaminés e casa de máquinas.
    {
      const [x, z] = STEAM,
        y = H(x, z);
      box(x, y + 1.8, z, 7, 3.6, 5, "#8a6d5e");
      add("roof", x, y + 4.4, z, 8.4, 1.8, 6, "#5f7c86");
      body(x, y - 0.5, z, 7, 4.3, 5);
      cyl(x + 5.2, y + 2, z - 1, 3.4, 4, 3.4, "#c07a46");
      for (const t of [0.3, 0.7])
        cyl(x + 5.2, y + 4 * t, z - 1, 3.6, 0.3, 3.6, "#7d4e30");
      body(x + 5.2, y - 0.5, z - 1, 3.4, 4.5, 3.4, "ellipse");
      for (const [dx, dz, h] of [
        [-2, -1, 7],
        [1.5, 1, 9],
        [5.2, -1, 7.5],
      ]) {
        cyl(x + dx, y + h / 2 + 1, z + dz, 0.9, h, 0.9, "#4f4a4f");
        cyl(x + dx, y + h + 1, z + dz, 1.2, 0.4, 1.2, "#3a3539");
      }
      windowPane(x, y + 2, z + 2.55, 1.2, 1.2);
    }
  }
  function fords() {
    // Pedras de vau onde as trilhas cruzam os riachos: legíveis, sem colisão.
    for (const line of STREAMS)
      for (const route of ROUTES)
        if (route.mode === "walk")
          for (let i = 1; i < route.points.length; i++) {
            const [a, b] = route.points[i - 1],
              [c, d] = route.points[i];
            for (let j = 1; j < line.length; j++) {
              const [e, f] = line[j - 1],
                [g, h] = line[j],
                den = (c - a) * (h - f) - (d - b) * (g - e);
              if (Math.abs(den) < 1e-6) continue;
              const t = ((e - a) * (h - f) - (f - b) * (g - e)) / den,
                u = ((e - a) * (d - b) - (f - b) * (c - a)) / den;
              if (t < 0 || t > 1 || u < 0 || u > 1) continue;
              const X = a + (c - a) * t,
                Z = b + (d - b) * t,
                L = Math.hypot(g - e, h - f);
              for (let k = -3; k <= 3; k++) {
                const sx = X + ((g - e) / L) * k * 1.3 + (k % 2) * 0.6,
                  sz = Z + ((h - f) / L) * k * 1.3;
                if (Math.abs(k) < 2) continue; // o leito da trilha segue livre
                rock(
                  sx,
                  H(sx, sz) + 0.12,
                  sz,
                  1,
                  0.42,
                  0.85,
                  "#a6a08c",
                  0.1,
                  k,
                );
              }
            }
          }
  }
  function southLookout() {
    const [x, z] = P(-10, 114),
      y = H(x, z);
    hut(x, y, z, 3.7, 2.65, 3.2, "#d6b988", "#72988e");
    cyl(x - 2.7, y + 4.2, z - 1, 0.26, 8.5, 0.26, "#a67b54");
    pole([x - 2.7, y + 7.1, z - 1], [x + 0.7, y + 6.8, z - 1], 0.18, "#8f704e");
    add("sail", x - 1.3, y + 5.5, z - 1, 2.5, 2.7, 0.1, "#ffdc94");
    for (const d of [-1, 1]) {
      const X = x + 7 + d * 1.6,
        Z = z + 6,
        Y = H(X, Z);
      rock(X, Y + 0.62, Z, 2.7, 1.8, 2.4, "#9eaa91");
    }
  }
  function dock() {
    const [x0, z] = P(-146, 4),
      [x1] = P(-134, 4),
      n = Math.ceil((x1 - x0) / 0.56) + 1;
    for (let i = 0; i < n; i++) {
      const X = x0 + i * 0.56;
      box(X, 1.04, z, 0.53, 0.25, 2.5, "#bb9164");
      if (i % 4 === 0)
        for (const s of [-1, 1])
          cyl(X, 0.16, z + s * 1.24, 0.22, 3.55, 0.22, "#8c6e52");
    }
    const len = (n - 1) * 0.56 + 0.53;
    body(x0 - 0.265 + len / 2, 0.915, z, len, 0.25, 2.5);
  }
  function signpost(x, z, turn) {
    const y = H(x, z);
    cyl(x, y + 1, z, 0.21, 2.1, 0.21, "#885f42");
    for (const [k, tone] of [
      [0, "#9c5c42"],
      [1, "#6c8c75"],
    ]) {
      box(
        x + (k ? -0.32 : 0.35),
        y + 1.85 - k * 0.42,
        z,
        1.25,
        0.33,
        0.17,
        tone,
        0,
        turn,
      );
      add(
        "flag",
        x + (k ? -1 : 0.99),
        y + 1.85 - k * 0.42,
        z,
        0.35,
        0.46,
        0.13,
        tone,
        0,
        k ? turn + pi : turn,
      );
    }
  }
  for (const [x, z, t] of [
    [0.1, 26, 0.12],
    [1, -2, -0.23],
    [-68, -12, -0.42],
    [-44, 33, 0.2],
    [91, 65, -0.15],
    [40, 24, 0.1],
    [21, -76, 0.3],
    [-92, 46, -0.2],
  ])
    signpost(...P(x, z), t);
  southLookout();
  treehouse();
  candy();
  ice();
  fruitCity();
  hotdogVillage();
  fire();
  lemon();
  thieves();
  grotto();
  cloud();
  nautical();
  isles();
  dock();
  fords();
  return {
    pieces,
    solids,
    flowers,
    shadows,
    distant,
    add,
    ball,
    box,
    cyl,
    cone,
    rock,
    body,
    pole,
    shadow,
    pick,
    rng,
  };
}
