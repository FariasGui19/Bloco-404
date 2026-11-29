// Maquete em metros: volumes independentes do ângulo da câmera. O mesmo plano
// descreve as peças visuais, as fundações sólidas e os terraços de pouso.
import {
  CLOUD,
  ICE,
  POIS,
  VOLCANOES,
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
    const x = -8,
      z = -1,
      y = H(x, z);
    shadow(x, z, 18, 14);
    add("bark", x, y + 5.8, z, 6.8, 12.8, 6.2, "#fff2cd", -0.08);
    body(x, y - 1, z, 5.6, 12, 5, "ellipse");
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7;
      pole(
        [x + Math.cos(a) * 0.95, y + 3.4, z + Math.sin(a) * 0.95],
        [
          x + Math.cos(a) * 4.9,
          H(x + Math.cos(a) * 4.9, z + Math.sin(a) * 4.9),
          z + Math.sin(a) * 4.9,
        ],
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
    // Horta, paliçada e toldo listrado tornam a escala legível já na chegada.
    for (let i = 0; i < 8; i++) {
      const X = x - 6.8 + i * 0.81,
        Z = z + 5.2,
        Y = H(X, Z);
      box(X, Y + 0.51, Z, 0.25, 1.15, 0.19, "#c49661", -0.055 * Math.sin(i));
      cone(X, Y + 1.12, Z, 0.35, 0.32, 0.3, "#d5aa78");
      if (i < 7) box(X + 0.4, Y + 0.63, Z, 0.85, 0.18, 0.16, "#976d4c");
    }
    for (let i = 0; i < 9; i++) {
      const X = x - 6 + (i % 3) * 0.8,
        Z = z + 2.5 + Math.floor(i / 3) * 0.7,
        Y = H(X, Z);
      ball(X, Y + 0.23, Z, 0.7, 0.53, 0.67, i % 2 ? "#d18c47" : "#d49b4f");
      cyl(X, Y + 0.56, Z, 0.12, 0.21, 0.12, "#706e46");
    }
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
  function candy() {
    const x = 22,
      z = -54,
      rx = 18,
      rz = 13,
      N = 28;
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
      box(mx, y + 1.15, mz, len, 3.3, 1.1, sweetWall, 0, angle);
      box(mx, y + 2.9, mz, len, 0.35, 1.28, frosting, 0, angle);
      box(mx, y + 2.03, mz, len, 0.26, 1.18, "#d97997", 0, angle);
      body(mx, y - 0.65, mz, len, 3.65, 1.1, "box", angle);
      if (i % 3 === 0 || Math.abs(mx - x) < 6) sweetTower(mx, y, mz, 2.15, 3.5);
    }
    const y = H(x, z - 3);
    sweetTower(x, y, z - 3, 6.2, 11);
    sweetTower(x - 5, y - 0.4, z - 4, 3.4, 7.5);
    sweetTower(x + 5, y - 0.4, z - 4, 3, 8.6);
    ball(x, y + 8.6, z - 2.8, 6.8, 4.6, 6.1, "#ffb5be");
    cone(x, y + 13.9, z - 3, 5.9, 6, 5.9, "#b84576");
    pennant(x, y + 16.8, z - 3, 2.2, "#fa8e42");
    for (const d of [-1, 1])
      for (const s of [-1, 1]) {
        const X = x + 4.3 * s,
          Z = z + rz * d,
          Y = H(X, Z);
        cyl(X, Y + 2.5, Z, 1.12, 5, 1.12, frosting);
        for (let i = 0; i < 4; i++)
          cyl(X, Y + 0.4 + i * 1.12, Z, 1.18, 0.43, 1.18, "#ee6e88");
        ball(X, Y + 5.15, Z, 2.0, 2.0, 2.0, "#f99fba");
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
    ]) {
      const X = x + dx,
        Z = z + dz,
        Y = H(X, Z);
      add(
        "crag",
        X,
        Y + h * 0.38,
        Z,
        w * 1.52,
        h * 1.4,
        w * 1.15,
        "#74b5d2",
        dx * 0.002,
        dx * 0.09,
      );
      add(
        "crag",
        X + Math.cos(dx * 0.09) * w * 0.095,
        Y + h * 0.81,
        Z - Math.sin(dx * 0.09) * w * 0.095,
        w * 0.77,
        h * 0.67,
        w * 0.59,
        "#eaf9fa",
        dx * 0.002,
        dx * 0.09,
      );
      for (const side of [-1, 1])
        add(
          "crag",
          X + side * w * 0.48,
          Y + h * 0.22,
          Z + w * 0.17,
          w * 0.65,
          h * (side < 0 ? 0.83 : 0.68),
          w * 0.55,
          side < 0 ? "#b8e6ec" : "#8acdDF",
          side * 0.12,
          0.2 * dx,
        );
      body(X, Y - 0.3, Z, w * 0.44, h * 0.74, w * 0.42, "ellipse");
    }
    for (const [dx, dz, w, h] of [
      [0, 0, 6, 13],
      [-4.2, 0.8, 3.1, 7],
      [4.2, 0.8, 3.1, 8.2],
      [-2.6, -4, 2.6, 11],
      [2.6, -4, 2.9, 10],
    ]) {
      const X = x + dx,
        Z = z + dz;
      add("taper", X, y + h / 2, Z, w, h, w, "#97dded");
      cone(X, y + h + w * 0.68, Z, w * 1.16, w * 1.4, w * 1.16, "#4fa7d3");
      windowPane(X, y + h * 0.63, Z + w * 0.4, w * 0.28, h * 0.24);
      body(X, y - 0.4, Z, w * 0.86, h + 0.45, w * 0.86, "ellipse");
    }
    rock(x, y + 16, z, 2.4, 5.1, 2.4, "#d8f8ff");
  }
  function fruitCity() {
    for (const [x, z, s] of [
      [-107, -16, 1.2],
      [-100, -15, 0.85],
      [-111, -11, 0.75],
    ]) {
      const y = H(x, z);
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
  }
  function fire() {
    for (const [x, z, r, h] of VOLCANOES) {
      const y = H(x, z);
      cyl(x, y + 0.1, z, r * 0.42, 0.35, r * 0.41, "#ffad32");
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8,
          X = x + Math.cos(a) * r * 0.16,
          Z = z + Math.sin(a) * r * 0.16;
        rock(X, H(X, Z) + 0.4, Z, 1.7, 1.6, 1.6, "#683d44");
      }
    }
    const x = -52,
      z = 78,
      y = H(x, z);
    for (const [dx, dz, w, h] of [
      [0, 0, 5, 5],
      [-3.8, 1, 2.3, 4],
      [3.8, 1, 2.3, 4],
      [1, -2.8, 2.6, 7],
    ]) {
      add("taper", x + dx, y + h / 2, z + dz, w, h, w, "#623c4b");
      cone(x + dx, y + h + 1.8, z + dz, w * 0.93, 4, w * 0.93, "#cc5033");
      cone(x + dx + 0.4, y + h + 3.5, z + dz, 1.5, 3.1, 1.5, "#ffb334", -0.16);
      body(x + dx, y - 0.5, z + dz, w * 0.86, h + 0.5, w * 0.86, "ellipse");
    }
  }
  function lemon() {
    const x = 99,
      z = -11,
      y = H(x, z);
    for (const [dx, dz, w, h] of [
      [0, 0, 6.5, 6],
      [-4.7, 1.4, 2.6, 4.1],
      [4.2, 0.6, 2.6, 5],
    ]) {
      cyl(x + dx, y + h / 2 - 0.2, z + dz, w, h + 0.6, w, "#dcb25e");
      ball(
        x + dx,
        y + h + 0.8,
        z + dz,
        w * 1.18,
        w * 1.27,
        w * 1.13,
        "#efd14b",
        -0.1,
      );
      rock(
        x + dx + 0.45,
        y + h + w * 0.78,
        z + dz,
        1.55,
        0.61,
        1.1,
        "#71935a",
        0.35,
      );
      windowPane(x + dx, y + h * 0.66, z + dz + w * 0.49, w * 0.27, h * 0.32);
      body(x + dx, y - 0.6, z + dz, w * 0.95, h + 0.6, w * 0.95, "ellipse");
    }
    for (let i = 0; i < 9; i++) {
      const a = (i * tau) / 9;
      const X = 121 + 6 * Math.cos(a),
        Z = -5 + 8 * Math.sin(a);
      const Y = H(X, Z);
      add("taper", X, Y + 1.6, Z, 3, 4, 3, "#c68d61");
      rock(X, Y + 4, Z, 4.2, 2.8, 3.9, "#e7b576");
    }
  }
  function thieves() {
    const x = 73,
      z = 80;
    for (const [dx, dz, w, h, d, t] of [
      [-5, -6, 4, 3, 4, "#967071"],
      [3, -8, 5, 3.7, 4.1, "#a86853"],
      [8, -1, 3.8, 3.2, 3, "#5f8482"],
      [5, 5.5, 4.6, 3.4, 3.9, "#b96c4f"],
      [-5, 4.5, 3, 2.6, 2.8, "#997187"],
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
  }
  function grotto() {
    // Galeria coberta (não um portal pintado). Entrada ao sul, saída a norte.
    const x = 104,
      z = 46,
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
  }
  function cloud() {
    const { x, y, z, rx, rz } = CLOUD;
    function raft(X, Y, Z, a, b) {
      cyl(X, Y - 0.55, Z, a * 2, 1.1, b * 2, "#f8f1e2");
      body(X, Y - 1.1, Z, a * 2, 1.1, b * 2, "ellipse");
      for (let i = 0; i < 18; i++) {
        const t = (i * tau) / 18;
        ball(
          X + Math.cos(t) * a * 0.92,
          Y - 1.6 + Math.sin(3 * t) * 0.45,
          Z + Math.sin(t) * b * 0.9,
          a * 0.52,
          3.7,
          b * 0.59,
          i % 3 ? "#f5ecf0" : "#e6d8ed",
        );
      }
      ball(X, Y - 2.3, Z, a * 1.8, 5.1, b * 1.66, "#ded5ed");
    }
    raft(x, y, z, rx, rz);
    raft(x - 24, y - 3.3, z + 8, 5.1, 3.8);
    raft(x + 18, y + 3, z - 9, 5.7, 3.6);
    for (const [dx, dz, w, h] of [
      [-1, -3, 5.4, 5],
      [-5.8, -1.8, 2.1, 3.1],
      [3.8, -3.3, 2.1, 3.8],
    ]) {
      cyl(x + dx, y + h / 2, z + dz, w, h, w, "#f4e3d5");
      cyl(x + dx, y + h, z + dz, w * 1.09, 0.33, w * 1.09, "#dcaa63");
      ball(
        x + dx,
        y + h + 0.66,
        z + dz,
        w * 1.16,
        w * 0.8,
        w * 1.16,
        "#dfb9d5",
      );
      cone(x + dx, y + h + w * 0.62, z + dz, 0.69, 1.8, 0.69, "#e5b362");
      body(x + dx, y, z + dz, w, h, w, "ellipse");
      windowPane(x + dx, y + h * 0.52, z + dz + w * 0.49, w * 0.27, h * 0.6);
    }
    for (const dx of [-6.5, 6.5]) {
      cyl(x + dx, y + 1.1, z + 5, 0.68, 2.2, 0.68, "#e6c689");
      ball(x + dx, y + 2.25, z + 5, 0.88, 0.88, 0.88, "#f3dba2");
    }
  }
  function nautical() {
    const X = -149,
      Z = 22;
    add("hull", X, 0.62, Z, 2.2, 1.25, 4.3, "#895a3c");
    box(X, 1.03, Z, 1.5, 0.18, 3.25, "#d6a776");
    cyl(X, 3.35, Z, 0.16, 5.1, 0.16, "#75513b");
    add("sail", X + 0.09, 3.55, Z, 2.2, 4.1, 0.18, "#fff1c7", -0.03, -0.3);
    pennant(X, 5.4, Z, 1, "#e48a53");
    for (const [x, z] of [
      [-146, 5],
      [-153, 54],
      [-138, 34],
      [129, 91],
    ]) {
      cyl(x, 0.05, z, 1.15, 0.59, 1.15, "#f1c672");
      cyl(x, 0.72, z, 0.49, 1.4, 0.49, "#db714c");
      ball(x, 1.5, z, 0.68, 0.66, 0.68, "#fff0ad");
    }
    const p = POIS.at(-1);
    for (const d of [-1, 1])
      rock(p.x + d * 2.7, p.y + 0.6, p.z, 2.55, 5.6, 2.8, "#629b99", d * 0.15);
    rock(p.x, p.y + 3.2, p.z, 6.7, 2.3, 2.5, "#72aaa3");
  }
  function dock() {
    const x = -146,
      z = 4;
    for (let i = 0; i < 22; i++) {
      const X = x + i * 0.56;
      box(X, 1.04, z, 0.53, 0.25, 2.5, "#bb9164");
      if (i % 4 === 0)
        for (const s of [-1, 1])
          cyl(X, 0.16, z + s * 1.24, 0.22, 3.55, 0.22, "#8c6e52");
    }
    body(x + 5.88, 0.915, z, 12.32, 0.25, 2.5);
  }
  function southLookout() {
    const x = -10,
      z = 114,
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
  ])
    signpost(x, z, t);
  southLookout();
  treehouse();
  candy();
  ice();
  fruitCity();
  fire();
  lemon();
  thieves();
  grotto();
  cloud();
  nautical();
  dock();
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
