import { TREEFORT_GLB } from "./treefort-glb-data.js";
import {
  terrainHeight as H,
  habitatAt,
  routeDistance,
  ROUTES,
  POIS,
  ISLANDS,
  MARSH,
  LAGOON,
  POND,
  PLAN,
  P,
  dentroDoReino,
  HALF,
  ICE,
  SPAWN,
  RED_ROCK,
} from "./geography.js";
// A dispersão foi autorada para PLAN 1,5. Contagens crescem com a área^1,2:
// mantém os matos densos no mundo maior sem estourar o orçamento de triângulos
// (a câmera enxerga um raio fixo em metros, não o mapa inteiro).
const AREA = (PLAN / 1.5) ** 1.16,
  many = (n) => Math.round(n * AREA),
  [HOUSE_X, HOUSE_Z] = P(-8, -1),
  [LEMON_X, LEMON_Z] = P(99, -11),
  [FIRE_X, FIRE_Z] = P(-52, 78),
  [REEF_X, REEF_Z] = P(-150, 54);
// Dispersão determinística. Afastamentos deixam a clareira, estradas, portas e
// mirantes navegáveis; troncos grandes entram na mesma grade dos edifícios.
export function populate(m) {
  const {
      rng,
      pick,
      add,
      ball,
      box,
      cyl,
      cone,
      rock,
      body,
      pole,
      shadow,
      flowers,
    } = m,
    tau = Math.PI * 2;
  function tree(x, z, size, kind) {
    const first = m.pieces.length,
      y = H(x, z),
      s = size,
      candy = kind === "candy",
      wood = kind === "wood",
      fruit = kind === "fruit",
      mire = kind === "mire";
    const bark = candy
      ? "#dd987c"
      : wood
        ? "#594955"
        : mire
          ? "#716953"
          : "#927049";
    pole(
      [x, y - 0.4, z],
      [x - 0.16 * s, y + 2.5 * s, z + 0.18 * s],
      s * (wood ? 0.72 : 0.59),
      bark,
    );
    body(x, y - 0.4, z, 0.55 * s, 2.7 * s, 0.55 * s, "ellipse");
    shadow(x, z, 3.5 * s, 2.7 * s);
    const leaves = candy
      ? ["#f5a0b5", "#eda2c9", "#f4b3c5", "#e389b1"]
      : wood
        ? ["#506154", "#515c61", "#68596b"]
        : fruit
          ? ["#657f4e", "#7c9554", "#668454"]
          : mire
            ? ["#78895b", "#8e9c62"]
            : ["#80a752", "#90b552", "#79a75d", "#8aac51"];
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3 + rng() * 0.8,
        dx = Math.cos(a),
        dz = Math.sin(a),
        k = s * (0.9 + rng() * 0.38),
        tip = [
          x + dx * k * 1.5,
          y + s * (2.75 + rng() * 0.8),
          z + dz * k * 1.5,
        ],
        joint = [x + dx * k * 1.1, y + s * 1.96, z + dz * k * 1.1];
      pole([x - 0.13 * s, y + 1.39 * s, z + 0.11 * s], joint, s * 0.39, bark);
      pole(joint, tip, s * 0.27, bark);
      if (wood) {
        pole(
          tip,
          [tip[0] - dx * s * 0.54, tip[1] + 1.1 * s, tip[2] + dz * s * 0.33],
          s * 0.18,
          bark,
        );
        if (i === 0) continue;
      }
      const w = (candy ? 2.65 : wood ? 2.25 : mire ? 2.92 : 2.78) * k;
      ball(
        ...tip,
        w,
        w * (mire ? 0.53 : candy ? 0.94 : 0.76),
        w * 0.95,
        pick(leaves),
      );
      if (fruit)
        for (let j = 0; j < 3; j++)
          ball(
            tip[0] + (0.7 - j * 0.51) * s,
            tip[1] - 0.47 * s,
            tip[2] + s * 0.72,
            0.53 * s,
            0.53 * s,
            0.53 * s,
            pick(["#ad4668", "#c45772"]),
          );
    }
    if (!wood)
      ball(
        x - 0.18 * s,
        y + 3.73 * s,
        z,
        2.71 * s,
        (candy ? 2.9 : 2.3) * s,
        2.67 * s,
        pick(leaves),
      );
    for (let i = first; i < m.pieces.length; i++) {
      const p = m.pieces[i];
      p.tree = [x, z];
      if (p.kind === "drum") p.kind = "stem";
      if (p.kind === "puff" && p.w < 1.2) p.kind = "bud";
    }
    const far = (kind, dx, dy, dz, w, h, d, color) =>
      m.distant.push({
        kind,
        x: x + dx,
        y: y + dy * s,
        z: z + dz,
        w: w * s,
        h: h * s,
        d: d * s,
        color,
        rx: 0,
        ry: 0,
        rz: 0,
        tree: [x, z],
      });
    far("stem", 0, 1.2, 0, 0.64, 2.8, 0.64, bark);
    far("crown", 0, 3.05, 0, 4.6, wood ? 2.1 : 2.8, 4.1, leaves[1]);
    if (!wood) far("crown", s * 0.67, 4, 0, 2.7, 1.85, 2.6, leaves[0]);
  }
  const plots = [
    ["grass", -40, -15, 32, 32, 30],
    ["grass", 14, 43, 44, 21, 33],
    ["grass", 53, -25, 21, 23, 22],
    ["grass", -6, 70, 24, 25, 22],
    ["candy", 81, -90, 44, 27, 140], // r16: encosta sul do portão
    ["wood", -106, -65, 42, 29, 55],
    ["fruit", -106, -9, 31, 18, 45],
    ["mire", -61, 44, 26, 20, 28],
    ["grass", 72, 91, 27, 18, 24],
  ];
  const planted = [];
  for (const [kind, px, pz, prx, prz, pn] of plots)
    for (let i = 0, n = Math.round(pn * 1.75 * AREA); i < n; i++) {
      const [cx, cz] = P(px, pz),
        rx = prx * PLAN,
        rz = prz * PLAN,
        a = rng() * tau,
        r = Math.sqrt(rng()),
        x = cx + Math.cos(a) * rx * r,
        z = cz + Math.sin(a) * rz * r;
      if (
        H(x, z) < 1.15 ||
        routeDistance(x, z) < 3.55 ||
        POIS.some((p) => Math.hypot(x - p.x, z - p.z) < 8) ||
        Math.hypot(x - HOUSE_X, (z - HOUSE_Z) * 0.8) < 26 ||
        Math.hypot(x - RED_ROCK.x, z - RED_ROCK.z) < 30 ||
        planted.some((p) => (p[0] - x) ** 2 + (p[1] - z) ** 2 < 15)
      )
        continue;
      if (kind === "candy" && dentroDoReino(x, z, 12)) continue; // r15: GLB
      // Campos baixos no eixo de chegada; os marcos norte continuam à vista.
      if (x > -18 * PLAN && x < 38 * PLAN && z > -30 * PLAN && z < 36 * PLAN)
        continue;
      // Ombro da chegada: a câmera orbital nasce atrás do operador, ao sul.
      if (Math.hypot(x - SPAWN.x, (z - SPAWN.z - 10) * 0.8) < 22) continue;
      planted.push([x, z]);
      tree(
        x,
        z,
        (kind === "wood" ? 1.45 : kind === "candy" ? 1.04 : 0.94) +
          rng() * 0.65,
        kind,
      );
    }
  // r16: FAIXA DENSA DO ISTMO — arvoreda alta ladeando a estrada do doce
  // (oclusão natural do pop-in e escala real de viagem até a cidadela),
  // nos mesmos lotes instanciados: zero draw calls extras por árvore.
  {
    const rota = ROUTES.find((r) => r.id === "doce");
    if (rota) {
      const pts = rota.points,
        segs = [];
      let total = 0;
      for (let i = 1; i < pts.length; i++) {
        total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        segs.push(total);
      }
      for (let i = 0, n = 320; i < n; i++) {
        const d = rng() * total;
        let sIdx = 0;
        while (segs[sIdx] < d) sIdx++;
        const a = pts[sIdx],
          b = pts[sIdx + 1],
          base = sIdx ? segs[sIdx - 1] : 0,
          t = (d - base) / (segs[sIdx] - base || 1),
          x0 = a[0] + (b[0] - a[0]) * t,
          z0 = a[1] + (b[1] - a[1]) * t,
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          L = Math.hypot(dx, dz) || 1,
          lado = rng() < 0.5 ? -1 : 1,
          off = 10 + rng() * 24,
          x = x0 + (-dz / L) * lado * off,
          z = z0 + (dx / L) * lado * off;
        if (H(x, z) < 1.15) continue;
        if (dentroDoReino(x, z, 16)) continue;
        if (routeDistance(x, z) < 8.5) continue; // a estrada fica livre
        if (POIS.some((p) => Math.hypot(x - p.x, z - p.z) < 10)) continue;
        planted.push([x, z]);
        tree(x, z, 1.5 + rng() * 0.8, rng() < 0.85 ? "wood" : "fruit");
      }
    }
  }
  for (const [x, z, rx, rz] of ISLANDS)
    if (rx > 9) tree(x - 0.4, z, 0.8 + rng() * 0.25, "grass");
  // Ramos de junco e canas de taboa: contornam só as margens rasas.
  for (const [cx, cz, rx, rz] of [
    [LAGOON.x, LAGOON.z, LAGOON.rx, LAGOON.rz],
    [POND.x, POND.z, POND.rx, POND.rz],
    ...MARSH,
  ])
    for (let i = 0; i < many(66); i++) {
      const a = rng() * tau,
        r = 0.9 + rng() * 0.23,
        x = cx + Math.cos(a) * rx * r,
        z = cz + Math.sin(a) * rz * r,
        y = H(x, z);
      if (y < -1.4 || routeDistance(x, z) < 1.5) continue;
      for (let j = 0; j < 3; j++) {
        const X = x + (rng() - 0.5) * 0.6,
          Z = z + (rng() - 0.5) * 0.6,
          h = 0.65 + rng() * 1.2;
        add(
          "blade",
          X,
          y + h * 0.5,
          Z,
          0.2,
          h,
          0.14,
          pick(["#859f55", "#9fbb6d", "#709761"]),
          rng() * 0.35,
          rng() * tau,
        );
        if (j === 0) {
          cyl(X, y + h * 0.52, Z, 0.055, h, 0.055, "#7d8f50");
          ball(X, y + h, Z, 0.12, 0.37, 0.12, "#995f4c");
        }
      }
    }
  for (let i = 0; i < many(170); i++) {
    const [x, z] = P(77 + rng() * 62, -47 + rng() * 101),
      y = H(x, z);
    if (
      y < 2 ||
      habitatAt(x, z) !== "waste" ||
      routeDistance(x, z) < 3.8 ||
      Math.hypot(x - LEMON_X, z - LEMON_Z) < 26
    )
      continue;
    const s = 0.55 + rng() * 1.7;
    if (i % 3 === 0) {
      cyl(x, y + s, z, 0.44 * s, 2 * s, 0.44 * s, "#779267");
      ball(x, y + 2 * s, z, 0.48 * s, 0.75 * s, 0.48 * s, "#84a171");
      pole([x, y + s, z], [x + 0.52 * s, y + s * 1.24, z], 0.22 * s, "#759263");
      cyl(
        x + 0.52 * s,
        y + 1.44 * s,
        z,
        0.24 * s,
        0.67 * s,
        0.24 * s,
        "#759263",
      );
    } else {
      rock(
        x,
        y + s * 0.29,
        z,
        s * 1.65,
        s * 0.84,
        s * 1.22,
        pick(["#ce9b69", "#b98668", "#dfb077"]),
        rng() * 0.21,
        rng() * tau,
      );
    }
  }
  for (let i = 0; i < many(95); i++) {
    const [x, z] = P(-99 + rng() * 58, 68 + rng() * 48),
      y = H(x, z);
    if (
      y < 1 ||
      routeDistance(x, z) < 3.2 ||
      Math.hypot(x - FIRE_X, z - FIRE_Z) < 30
    )
      continue;
    const s = 0.6 + rng() * 1.8;
    add(
      "taper",
      x,
      y + 0.68 * s,
      z,
      s,
      1.8 * s,
      s,
      "#634753",
      rng() * 0.18,
      rng() * tau,
    );
    rock(x + 0.7 * s, y + 0.3 * s, z, s, 0.77 * s, 0.8 * s, "#7c514c");
  }
  for (let i = 0, n = many(2500); i < n; i++) {
    const x = (rng() * 280 - 140) * PLAN,
      z = (rng() * 232 - 116) * PLAN,
      y = H(x, z);
    if (y < 1.2 || routeDistance(x, z) < 1.8) continue;
    const kind = habitatAt(x, z);
    if (!["grass", "fruit", "candy", "mire", "thieves"].includes(kind))
      continue;
    // Sobre a lâmina da lagoa do fort não há grama: o platô mantém o chão
    // acima de 1,2 m embaixo d'água, enganando a porta de altitude.
    {
      const LG = TREEFORT_GLB.lagoon,
        ldx = (x - LG.x) / (LG.rx + 1),
        ldz = (z - LG.z) / (LG.rz + 1);
      if (ldx * ldx + ldz * ldz < 1 && Math.abs(y - LG.waterY) < 0.5)
        continue;
    }
    for (let j = 0; j < 1; j++) {
      const X = x + (rng() - 0.5) * 0.9,
        Z = z + (rng() - 0.5) * 0.9,
        h = 0.24 + rng() * 0.43;
      add(
        "blade",
        X,
        H(X, Z) + h * 0.44,
        Z,
        0.2 + rng() * 0.17,
        h,
        0.13,
        pick(["#719746", "#93ae55", "#87a94b"]),
        rng() * 0.4,
        rng() * tau,
      );
    }
    if (i % 6 === 0 && kind !== "mire")
      flowers.push([x, y - 0.02, z, 0.43 + rng() * 0.33, rng() * tau]);
  }
  // Pontuação miúda nas curvas da primeira trilha; não são cercas em billboard.
  for (let i = 0; i < 170; i++) {
    const [x, z] = P(-16 + rng() * 41, -3 + rng() * 43),
      dist = routeDistance(x, z);
    if (
      dist < 1.75 ||
      dist > 6.4 ||
      H(x, z) < 1 ||
      Math.hypot(x + 12, z + 1.5) < 9
    )
      continue;
    flowers.push([x, H(x, z) - 0.01, z, 0.43 + rng() * 0.36, rng() * tau]);
  }
  for (let i = 0; i < many(300); i++) {
    const [x, z] = P(-178 + rng() * 71, -6 + rng() * 92),
      y = H(x, z);
    if (y > -0.9 || Math.hypot(x - REEF_X, z - REEF_Z) < 5) continue;
    const s = 0.5 + rng() * 1.5;
    rock(x, y + 0.23 * s, z, 1.4 * s, 0.82 * s, s, "#81a997");
    for (let j = 0; j < 3; j++)
      add(
        "blade",
        x + (rng() - 0.5) * s,
        y + 0.66 * s,
        z + (rng() - 0.5) * s,
        0.24 * s,
        1.6 * s,
        0.24 * s,
        pick(["#68ac8b", "#779f82", "#70b6a4"]),
        rng() * 0.47,
        rng() * tau,
      );
    if (i % 6 === 0) {
      pole([x, y, z], [x + 0.12, y + 1.26 * s, z], 0.18 * s, "#d78d82");
      for (const d of [-1, 1])
        pole(
          [x, y + 0.51 * s, z],
          [x + d * 0.56 * s, y + 1.01 * s, z + 0.16],
          0.15 * s,
          "#e3a08e",
        );
    }
  }
  // Agulhas de gelo e abetos na linha de neve. Mesas tabulares com estratos
  // contrastam com as torres arredondadas do Condado Limão.
  for (let i = 0; i < many(110); i++) {
    const [x, z] = P(-66 + rng() * 139, -70 - rng() * 33),
      y = H(x, z);
    if (
      y < 4 ||
      routeDistance(x, z) < 3.5 ||
      Math.hypot(x - ICE.x, z - ICE.z) < 34
    )
      continue;
    const s = 0.7 + rng() * 1.05;
    if (i % 3 === 0) {
      add(
        "crag",
        x,
        y + 1.15 * s,
        z,
        1.4 * s,
        3.6 * s,
        1.25 * s,
        "#a9d9e5",
        0.11,
        rng() * tau,
      );
    } else {
      cyl(x, y + s, z, 0.42 * s, 2 * s, 0.42 * s, "#827d69");
      cone(x, y + 1.61 * s, z, 2.15 * s, 2.65 * s, 2.15 * s, "#668d85");
      cone(x, y + 2.62 * s, z, 1.88 * s, 2.3 * s, 1.88 * s, "#bed7c8");
    }
  }
  for (const [px, pz, pw, ph] of [
    [75, -16, 8, 4],
    [83, -25, 9, 6],
    [126, 12, 10, 7],
    [132, 23, 6, 4],
    [127, 47, 9, 5],
    [88, 36, 6, 3],
    [114, -27, 12, 5],
    [96, 22, 9, 6],
    [135, 0, 7, 8],
  ]) {
    const [x, z] = P(px, pz),
      w = pw * 1.4,
      h = ph * 1.4,
      y = H(x, z);
    add("taper", x, y + h * 0.4, z, w, h * 1.2, w * 0.83, "#bd895e");
    cyl(x, y + h * 0.93, z, w * 0.8, 0.5, w * 0.69, "#deab79");
    rock(x, y + h * 1.13, z, w * 0.93, h * 0.49, w * 0.77, "#e2b77c");
    body(x, y - 0.4, z, w * 0.8, h + 0.4, w * 0.7, "ellipse");
  }
  for (let i = 0; i < many(75); i++) {
    const [x, z] = P(52 + rng() * 52, -90 + rng() * 29),
      y = H(x, z);
    if (y < 2 || routeDistance(x, z) < 3.1) continue;
    const s = 0.8 + rng() * 1.05;
    cyl(x, y + s, z, 0.43 * s, 2.2 * s, 0.43 * s, "#876e53");
    cone(x, y + 2 * s, z, 2.5 * s, 3.9 * s, 2.5 * s, "#728f73");
    cone(x, y + 3.39 * s, z, 2.0 * s, 2.8 * s, 2.0 * s, "#94ae88");
  }
  // Silhuetas leves sobre o horizonte, distintas dos terraços pousáveis do reino.
  biomeExtras(m, tree);
  for (let i = 0; i < 30; i++) {
    const a = (tau * i) / 30,
      r = HALF * 1.18 + rng() * 110,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      y = 30 + rng() * 45,
      w = 12 + rng() * 24;
    for (let j = -1; j <= 1; j++)
      ball(
        x + j * w * 0.45,
        y + (1 - Math.abs(j)) * 2,
        z,
        w * (0.68 + rng() * 0.26),
        w * (0.19 + rng() * 0.13),
        w * 0.44,
        "#fff5dd",
      );
  }
}

// Vegetação de identidade por bioma: arbustos de algodão-doce, palmeiras de
// praia, troncos mortos do brejo e pedras de lava. Tudo em lote estático.
function biomeExtras(m, tree) {
  const { rng, pick, add, ball, cyl, rock, pole, body, shadow, flowers } = m,
    tau = Math.PI * 2;
  const clear = (x, z, gap) =>
    routeDistance(x, z) > gap &&
    !POIS.some((p) => Math.hypot(x - p.x, z - p.z) < 9);
  // Algodão-doce baixo entre as árvores do reino.
  for (let i = 0; i < many(160); i++) {
    const [x, z] = P(-25 + rng() * 95, -82 + rng() * 55),
      y = H(x, z);
    if (y < 1.4 || habitatAt(x, z) !== "candy" || !clear(x, z, 3)) continue;
    if (Math.hypot((x - 33) / 30, (z + 81) / 21.5) < 1.08) continue;
    const s = 0.7 + rng() * 0.9,
      tone = pick(["#f7b3cf", "#bfe3ff", "#ffd1e6", "#e7c3ff"]);
    for (let j = 0; j < 3; j++)
      ball(
        x + (j - 1) * 0.6 * s,
        y + 0.55 * s + (j === 1 ? 0.3 * s : 0),
        z + (rng() - 0.5) * 0.5,
        1.3 * s,
        1.1 * s,
        1.2 * s,
        tone,
      );
  }
  // Palmeiras nas praias e nas ilhas de alto-mar.
  let palms = 0;
  for (let i = 0; i < many(2600) && palms < many(70); i++) {
    const x = (rng() * 2 - 1) * HALF * 0.97,
      z = (rng() * 2 - 1) * HALF * 0.97,
      y = H(x, z);
    if (y < 0.9 || y > 2.6 || !clear(x, z, 3)) continue;
    const kind = habitatAt(x, z);
    if (!["grass", "thieves", "fruit"].includes(kind)) continue;
    palms++;
    const s = 0.9 + rng() * 0.5,
      lean = rng() * tau,
      tx = x + Math.cos(lean) * 1.6 * s,
      tz = z + Math.sin(lean) * 1.6 * s,
      ty = y + 6.2 * s;
    const mid = [
      x + Math.cos(lean) * 0.5 * s,
      y + 3.2 * s,
      z + Math.sin(lean) * 0.5 * s,
    ];
    pole([x, y - 0.3, z], mid, 0.5 * s, "#a07a52");
    pole(mid, [tx, ty, tz], 0.42 * s, "#b08a5c");
    body(x, y - 0.3, z, 0.6 * s, 3 * s, 0.6 * s, "ellipse");
    shadow(x, z, 3 * s, 3 * s);
    for (let j = 0; j < 7; j++) {
      const a = (j * tau) / 7 + rng() * 0.3;
      add(
        "blade",
        tx + Math.cos(a) * 1.5 * s,
        ty - 0.35 * s,
        tz + Math.sin(a) * 1.5 * s,
        1.1 * s,
        3.4 * s,
        0.4 * s,
        pick(["#5f9f4a", "#73b356", "#4d8e45"]),
        1.25,
        -a + Math.PI / 2,
      );
    }
    for (let j = 0; j < 3; j++)
      ball(
        tx + (j - 1) * 0.3,
        ty - 0.45,
        tz + 0.2,
        0.42,
        0.45,
        0.42,
        "#8a5a33",
      );
  }
  // Troncos mortos e lanternas-de-brejo no pântano.
  for (let i = 0; i < many(70); i++) {
    const [x, z] = P(-82 + rng() * 44, 28 + rng() * 34),
      y = H(x, z);
    if (y < 0.4 || habitatAt(x, z) !== "mire" || !clear(x, z, 2.6)) continue;
    const s = 0.8 + rng() * 0.9;
    if (i % 3) {
      pole([x, y - 0.3, z], [x + 0.4 * s, y + 3.4 * s, z], 0.45 * s, "#5e5648");
      for (const d of [-1, 1])
        pole(
          [x + 0.2 * s, y + 2.2 * s, z],
          [x + d * 1.4 * s, y + 3.3 * s, z + 0.3 * d],
          0.2 * s,
          "#5e5648",
        );
      body(x, y - 0.3, z, 0.5 * s, 3.4 * s, 0.5 * s, "ellipse");
    } else {
      cyl(x, y + 0.6, z, 0.08, 1.2, 0.08, "#4a4a3a");
      ball(x, y + 1.3, z, 0.34, 0.4, 0.34, "#d9ff9a");
    }
  }
  // Floresta Negra: raízes arqueadas e pedras musgosas entre os troncos.
  for (let i = 0; i < many(80); i++) {
    const [x, z] = P(-145 + rng() * 75, -90 + rng() * 50),
      y = H(x, z);
    if (y < 1.4 || habitatAt(x, z) !== "wood" || !clear(x, z, 3)) continue;
    const s = 0.7 + rng() * 0.9,
      a = rng() * tau;
    pole(
      [x, y - 0.2, z],
      [x + Math.cos(a) * 1.4 * s, y + 1.3 * s, z + Math.sin(a) * 1.4 * s],
      0.35 * s,
      "#4d3f4c",
    );
    pole(
      [x + Math.cos(a) * 1.4 * s, y + 1.3 * s, z + Math.sin(a) * 1.4 * s],
      [x + Math.cos(a) * 2.8 * s, y - 0.2, z + Math.sin(a) * 2.8 * s],
      0.3 * s,
      "#4d3f4c",
    );
    rock(
      x - Math.cos(a) * 1.5,
      y + 0.3 * s,
      z - Math.sin(a) * 1.5,
      1.2 * s,
      0.8 * s,
      1 * s,
      pick(["#4f6b58", "#5c6a5e"]),
    );
  }
  // Flores extras nos campos centrais, sempre fora do leito das trilhas.
  for (let i = 0; i < many(260); i++) {
    const [x, z] = P(-60 + rng() * 140, -30 + rng() * 110),
      y = H(x, z);
    if (y < 1.4 || habitatAt(x, z) !== "grass" || routeDistance(x, z) < 1.8)
      continue;
    flowers.push([x, y - 0.02, z, 0.43 + rng() * 0.33, rng() * tau]);
  }
  void cyl;
  void tree;
}
