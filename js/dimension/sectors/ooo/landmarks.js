// Maquete em metros: volumes independentes do ângulo da câmera. O mesmo plano
// descreve as peças visuais, as fundações sólidas e os terraços de pouso.
import {
  CLOUD,
  ICE,
  POIS,
  VOLCANOES,
  TEMPLE,
  STEAM,
  SHINY,
  PLAN,
  P,
  PEAKS,
  LAVA,
  POND,
  RED_ROCK,
  STREAMS,
  ROUTES,
  random,
  routeDistance,
  terrainHeight as H,
} from "./geography.js";
export function makeModel() {
  const pieces = [],
    solids = [],
    flowers = [],
    shadows = [],
    distant = [],
    entrances = [],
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
      h0 = shadows.length,
      e0 = entrances.length;
    build();
    const move = (o) => {
      o.x = ax + (o.x - ax) * k;
      o.y = ay + (o.y - ay) * k;
      o.z = az + (o.z - az) * k;
    };
    for (let i = e0; i < entrances.length; i++) {
      const e = entrances[i];
      move(e);
      if (e.door) {
        move(e.door);
        e.door.w *= k;
        e.door.h *= k;
      }
      if (e.lift) move(e.lift);
    }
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
  // Ponte pênsil: pranchas com barriga suave, mourões a cada três tábuas
  // e poste nas duas pontas — as pontas sempre nascem sobre um piso.
  function bridge(a, b, n) {
    const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        bx = a[0] + (b[0] - a[0]) * t,
        by = a[1] + (b[1] - a[1]) * t - Math.sin(t * pi) * 0.7,
        bz = a[2] + (b[2] - a[2]) * t;
      add(
        "plank",
        bx,
        by,
        bz,
        1.08,
        0.14,
        0.95,
        i % 2 ? "#c99a63" : "#b78a52",
        0,
        yaw,
      );
      if (i % 3 === 0)
        for (const s of [-1, 1])
          cyl(
            bx + Math.cos(yaw + pi / 2) * 0.5 * s,
            by + 0.5,
            bz + Math.sin(yaw + pi / 2) * 0.5 * s,
            0.075,
            1.05,
            0.075,
            "#8a6238",
          );
    }
    for (const [px, py, pz] of [a, b])
      pole([px, py, pz], [px, py + 1.2, pz], 0.13, "#8a6238");
  }
  function windowPane(x, y, z, w, h) {
    box(x, y, z, w, h, 0.18, "#563c45");
    box(x, y, z + 0.11, w * 0.7, h * 0.74, 0.09, "#ffe28e");
    box(x, y, z + 0.18, 0.12, h * 0.78, 0.08, "#855737");
    box(x, y, z + 0.18, w * 0.74, 0.11, 0.08, "#855737");
  }
  function hut(x, y, z, w, h, d, wall, roof) {
    add("plank", x, y + h / 2, z, w, h, d, wall);
    add("shingle", x, y + h + w * 0.2, z, w * 1.24, w * 0.4, d * 1.23, roof);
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
  // Acesso externo: moldura, degrau e lanternas são volumes estáticos; a folha
  // da porta e o farol de sinalização são animados por doors.js. `face` é o
  // rumo da normal para FORA da fachada; (x, y, z) é a base do vão.
  function entrance(id, name, kind, x, y, z, face, w, h, opts = {}) {
    const nx = Math.sin(face),
      nz = Math.cos(face),
      tx = Math.cos(face),
      tz = -Math.sin(face),
      frame = opts.frame ?? "#5d4038",
      trim = opts.trim ?? "#ffd77a";
    if (kind === "porta") {
      for (const s of [-1, 1])
        box(
          x + tx * s * (w / 2 + 0.14),
          y + h / 2 + 0.05,
          z + tz * s * (w / 2 + 0.14),
          0.28,
          h + 0.1,
          0.34,
          frame,
          0,
          face,
        );
      box(x, y + h + 0.2, z, w + 0.6, 0.32, 0.38, frame, 0, face);
      box(x, y + h + 0.42, z, w * 0.55, 0.14, 0.4, trim, 0, face);
      // Vão escuro atrás da folha: lê como porta mesmo aberta.
      box(
        x - nx * 0.06,
        y + h / 2,
        z - nz * 0.06,
        w,
        h,
        0.06,
        "#2a1d24",
        0,
        face,
      );
    }
    if (kind === "caverna") {
      // Boca escura semienterrada, emoldurada por blocos de rocha.
      ball(
        x - nx * 0.4,
        y + h * 0.42,
        z - nz * 0.4,
        w,
        h * 1.1,
        1.2,
        "#1d1520",
        0,
        face,
      );
      for (let i = 0; i < 7; i++) {
        const a = (i / 6) * pi,
          r = w * 0.62;
        rock(
          x + tx * Math.cos(a) * r + nx * 0.25,
          y + Math.sin(a) * h * 0.78 + 0.2,
          z + tz * Math.cos(a) * r + nz * 0.25,
          1.5 + (i % 2) * 0.5,
          1.4,
          1.2,
          opts.frame ?? "#6b5a52",
          0.2 * (i - 3),
          face,
        );
      }
    }
    if (kind === "portal")
      for (const s of [-1, 1]) {
        const px = x + tx * s * (w / 2 + 0.5),
          pz = z + tz * s * (w / 2 + 0.5);
        add("taper", px, y + h / 2, pz, 1, h, 1, frame, 0, face);
        ball(px, y + h + 0.4, pz, 0.8, 0.8, 0.8, trim);
      }
    if (kind === "portal")
      box(x, y + h + 0.1, z, w + 2, 0.6, 0.7, frame, 0, face);
    if (kind !== "escada")
      box(
        x + nx * 0.55,
        y + 0.06,
        z + nz * 0.55,
        w + 0.9,
        0.14,
        1.1,
        opts.step ?? "#a18a72",
        0,
        face,
      );
    for (const s of kind === "escada" ? [] : [-1, 1]) {
      const lx = x + tx * s * (w / 2 + 0.55) + nx * 0.3,
        lz = z + tz * s * (w / 2 + 0.55) + nz * 0.3;
      cyl(lx, y + h * 0.78, lz, 0.1, 0.5, 0.1, "#3c3134");
      ball(lx, y + h * 0.78 + 0.32, lz, 0.32, 0.38, 0.32, trim);
    }
    const out = opts.out ?? 1.5;
    entrances.push({
      id,
      name,
      kind,
      note: opts.note ?? "interior em preparo",
      color: opts.color ?? trim,
      x: x + nx * out,
      y: opts.standY ?? y,
      z: z + nz * out,
      face,
      door:
        kind === "porta"
          ? {
              x,
              y,
              z,
              w,
              h,
              yaw: face,
              color: opts.leaf ?? "#8b5a3c",
            }
          : null,
      lift: opts.lift ?? null,
    });
  }
  function treehouse() {
    const [x, z] = P(-8, -1),
      y = H(x, z);
    treehouseCore(x, y, z);
    treehouseYard(x, y, z);
  }
  // Fort da Árvore monumental: tronco colossal em casca, raízes que viram
  // escada, copa alta com chaminé e fumaça, varanda com toldo, cabanas nos
  // galhos, torre secundária e ponte pênsil. Tudo em metros de pessoa.
  // Fort da Árvore — fiel à cartela oficial do desenho: tronco torneado
  // (perfil sinuoso que afina para o alto), raízes-butress que mergulham no
  // gramado, copa em bulbo contínuo com borda caída e moitas de contorno,
  // chaminé curva emergindo da coroa, escada frontal entre longarunas,
  // varanda leste com toldo de telhas, cabana principal sobre a varanda,
  // cabana alta no braço oeste, oficina de base sobre alicerce de pedra na
  // margem da poça, torre-mirante a sudeste e duas pontes pênseis. Tudo
  // encaixado: nenhum volume nasce solto.
  function treehouseCore(x, y, z) {
    shadow(x, z, 22, 19);
    // Tronco torneado: perfil sinuoso que afina para o alto, escalado para
    // ~15 m na base — porta, janelas e escada ficam NA casca (a casca passa
    // a ~5,9 m do eixo nas janelas e ~6,7 m na soleira) e o colisor
    // acompanha o visual: nada de atravessar a árvore.
    const tcx = x + 1.1,
      tcz = z + 0.9;
    add("trunk", tcx, y + 15.5, tcz, 10.6, 31, 9.8, "#fff2cd", 0, 0, 0.035);
    body(tcx, y - 0.6, tcz, 12.0, 32, 11.2, "ellipse");
    // Janelas na face sul, seguindo a flauta do perfil.
    windowPane(tcx - 2.4, y + 6.4, tcz + 5.75, 1.0, 1.3);
    windowPane(tcx + 2.6, y + 10.8, tcz + 5.85, 1.0, 1.3);
    windowPane(tcx + 0.4, y + 16.6, tcz + 5.8, 0.9, 1.2);
    // Colarinho: caudas curtas de casca na base ligam o tronco às raízes.
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4 + 0.45;
      pole(
        [tcx + Math.cos(a) * 5.0, y + 3.8, tcz + Math.sin(a) * 5.0],
        [tcx + Math.cos(a) * 7.8, y + 0.8, tcz + Math.sin(a) * 7.8],
        3.2,
        "#96673e",
        "bark",
      );
    }
    // Raízes-butress: dois segmentos grossos que mergulham no gramado —
    // emergem da casca a ~6,5 m do eixo e somem NO chão a 13,8 m.
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8 + 0.18;
      if (Math.abs(a - pi / 2) < 0.5) continue; // sul fica para a escada
      const ux = Math.cos(a),
        uz = Math.sin(a),
        ex = tcx + ux * 13.8,
        ez = tcz + uz * 13.8;
      pole(
        [tcx + ux * 5.4, y + 3.4, tcz + uz * 5.4],
        [tcx + ux * 9.8, y + 1.6, tcz + uz * 9.8],
        3.1,
        "#a06c40",
        "bark",
      );
      pole(
        [tcx + ux * 9.8, y + 1.6, tcz + uz * 9.8],
        [ex, H(ex, ez) - 1.0, ez],
        2.0,
        "#96673e",
        "bark",
      );
    }
    // Escada frontal: 11 degraus entre duas longarunas de casca, da clareira
    // até a soleira da porta do tronco.
    const sill = y + 1.65; // = topo do último degrau: soleira contínua
    for (let i = 0; i < 11; i++) {
      const Z = z + 12.2 - i * 0.5,
        top = y + 0.15 * (i + 1);
      add(
        "plank",
        x + 1.2,
        top - 0.3,
        Z,
        3.1,
        1.2,
        0.46,
        i % 2 ? "#d3a76e" : "#c99a63",
      );
      body(
        x + 1.2,
        H(x + 1.2, Z) - 0.4,
        Z,
        3.1,
        top - H(x + 1.2, Z) + 0.4,
        0.46,
      );
    }
    for (const sx of [x - 0.15, x + 2.55])
      pole([sx, y + 0.4, z + 12.6], [sx, y + 1.95, z + 6.4], 0.15, "#8a6238");
    // Braços grossos saem do tronco alto e mergulham nos domos; moitas de
    // folha cobrem o vão visível para não ler como tora atravessada.
    const arms = [
      [
        [tcx - 4.4, y + 13.8, tcz + 0.2],
        [tcx - 10.9, y + 17.7, tcz + 1.2],
        2.2,
      ],
      [
        [tcx + 4.4, y + 14.4, tcz + 1.5],
        [tcx + 10.8, y + 18.3, tcz + 2.3],
        2.1,
      ],
      [[tcx - 2.6, y + 12.8, tcz - 3.4], [tcx - 5.6, y + 16.5, tcz - 7.6], 1.8],
      [[tcx + 2.8, y + 13.2, tcz - 3.2], [tcx + 6.2, y + 16.7, tcz - 7.4], 1.8],
    ];
    for (const [a, b, r] of arms) {
      pole(a, b, r, "#d29b65", "bark");
      // uma bola de folha por braço basta: as moitas-recorte cobrem o resto
      add(
        "leaf",
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2 + 0.9,
        (a[2] + b[2]) / 2,
        3.2 + r * 0.5,
        2.2,
        3.0 + r * 0.4,
        "#5f9b3c",
      );
    }
    // Copa em bulbo: domo principal + três lobos fundidos, ~2,3× a largura
    // do tronco como na cartela; perfis fechados em cima e embaixo — o céu
    // não vaza nem por baixo (sem cumbuca oca).
    add("canopy", tcx, y + 24.0, tcz, 22, 14, 19, "#5f9b3c", 0, 0, -0.05);
    add(
      "canopy",
      tcx - 11.7,
      y + 20.6,
      tcz + 0.6,
      13,
      9.5,
      12,
      "#5f9b3c",
      0,
      0.22,
      0.1,
    );
    add(
      "canopy",
      tcx + 11.6,
      y + 22.4,
      tcz + 1.9,
      12.5,
      9,
      11.5,
      "#578f36",
      0,
      -0.18,
      -0.08,
    );
    add(
      "canopy",
      tcx + 1.4,
      y + 21.6,
      tcz - 8.8,
      11,
      8.5,
      10.5,
      "#549336",
      0,
      0.1,
      0.12,
    );
    // Borda orgânica: moitas-recorte (planos com alfa) pingando do lábio dos
    // domos + bolas de folha intercaladas completam o volume cheio.
    const clump = (cx, cy, cz, w, h, ry) =>
      add("clump", cx, cy, cz, w, h, 0.2, "#ffffff", 0, ry, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8 + 0.18,
        r = 14.2 + (i % 3) * 0.9;
      clump(
        tcx + Math.cos(a) * r,
        y + 21.8 - (i % 3) * 0.75,
        tcz + Math.sin(a) * r * 0.86,
        3.4 + (i % 2) * 0.8,
        2.7 + (i % 3) * 0.5,
        a,
      );
      if (i % 4 === 1)
        add(
          "leaf",
          tcx + Math.cos(a + 0.35) * 13.2,
          y + 23.4,
          tcz + Math.sin(a + 0.35) * 13.2 * 0.86,
          3.6,
          2.8,
          3.4,
          "#69a944",
        );
    }
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5 + 0.51;
      clump(
        tcx + Math.cos(a) * 11.4,
        y + 20.1,
        tcz + Math.sin(a) * 11.4 * 0.86,
        3.0,
        2.3,
        a,
      );
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4 + 0.5;
      clump(
        tcx - 11.7 + Math.cos(a) * 7.4,
        y + 17.9 - (i % 2) * 0.5,
        tcz + 0.6 + Math.sin(a) * 7.4 * 0.83,
        2.8,
        2.2,
        a,
      );
    }
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3 + 0.3;
      clump(
        tcx + 11.6 + Math.cos(a) * 6.9,
        y + 18.6,
        tcz + 1.9 + Math.sin(a) * 6.9 * 0.83,
        2.6,
        2.0,
        a,
      );
      const b = (i * tau) / 3 + 0.85;
      clump(
        tcx + 1.4 + Math.cos(b) * 6.3,
        y + 19.0,
        tcz - 8.8 + Math.sin(b) * 6.3 * 0.83,
        2.5,
        1.9,
        b,
      );
    }
    // Coroa e gorro fecham o alto; chaminé curva emerge de dentro da coroa.
    add("leaf", tcx + 0.3, y + 30.2, tcz - 0.3, 9.6, 6.2, 8.8, "#69a944");
    add("leaf", tcx + 1.0, y + 32.0, tcz - 0.6, 5.0, 3.4, 4.6, "#72b24b");
    const cyy = y + 34.8;
    pole(
      [tcx + 1.6, cyy - 2.6, tcz - 1.4],
      [tcx + 3.0, cyy - 0.6, tcz - 0.9],
      0.66,
      "#5d4a41",
      "bark",
    );
    cyl(tcx + 3.0, cyy, tcz - 0.9, 0.95, 0.4, 0.95, "#4a3a35");
    ball(tcx + 3.15, cyy + 0.55, tcz - 0.85, 0.34, 0.3, 0.34, "#ffd36e");
    pennant(tcx - 1.8, y + 35.6, tcz + 0.4, 2.4, "#f28c42");
    // Varanda leste embutida no tronco: piso, postes verticais + viga, toldo
    // (a copa passa por cima do toldo — folhagem sobre o canto é natural).
    const deckY = y + 14.2,
      yaw = -0.1,
      c0 = Math.cos(yaw),
      s0 = Math.sin(yaw),
      deckC = [x + 10.05, z + 4.05];
    add(
      "plank",
      deckC[0],
      deckY - 0.24,
      deckC[1],
      6.9,
      0.48,
      5.7,
      "#d3a76e",
      0,
      yaw,
    );
    body(deckC[0], deckY - 0.5, deckC[1], 6.9, 0.52, 5.7, "box", yaw);
    for (let i = 0; i < 3; i++) {
      const t = (i + 0.5) / 3;
      cyl(
        deckC[0] + c0 * (-3 + 6 * t) + s0 * 2.6,
        deckY + 0.32,
        deckC[1] - s0 * (-3 + 6 * t) + c0 * 2.6,
        0.13,
        1.0,
        0.13,
        "#8a6238",
      );
    }
    pole(
      [
        deckC[0] - c0 * 3 + s0 * 2.9,
        deckY + 1.25,
        deckC[1] + s0 * 3 + c0 * 2.9,
      ],
      [
        deckC[0] + c0 * 3 + s0 * 2.9,
        deckY + 1.25,
        deckC[1] - s0 * 3 + c0 * 2.9,
      ],
      0.15,
      "#a8764a",
    );
    for (const t of [0.06, 0.94])
      pole(
        [
          deckC[0] + c0 * (-3.2 + 6.4 * t),
          deckY + 0.1,
          deckC[1] - s0 * (-3.2 + 6.4 * t),
        ],
        [
          deckC[0] + c0 * (-3.2 + 6.4 * t),
          deckY + 3.5,
          deckC[1] - s0 * (-3.2 + 6.4 * t),
        ],
        0.17,
        "#8a6238",
      );
    pole(
      [deckC[0] - c0 * 3.2, deckY + 3.5, deckC[1] + s0 * 3.2],
      [deckC[0] + c0 * 3.2, deckY + 3.5, deckC[1] - s0 * 3.2],
      0.13,
      "#8a6238",
    );
    add(
      "shingle",
      deckC[0],
      deckY + 3.95,
      deckC[1] - 0.55,
      7.1,
      0.32,
      5.9,
      "#bd5936",
      -0.2,
      yaw,
    );
    // Cabana principal sob o toldo, recuada na metade oeste da varanda.
    hut(x + 8.3, deckY - 0.02, z + 2.5, 3.5, 2.9, 3.1, "#e7b76e", "#bd5936");
    // Cabana alta no braço oeste, apoiada no galho (pilar contínuo).
    pole(
      [tcx - 3.4, y + 11.4, tcz - 0.9],
      [x - 10.4, y + 14.1, z - 1.6],
      1.3,
      "#d29b65",
      "bark",
    );
    add("plank", x - 10.4, y + 14.35, z - 1.4, 3.4, 0.44, 3.2, "#d3a76e");
    body(x - 10.4, y + 14.1, z - 1.4, 3.4, 0.46, 3.2);
    hut(x - 10.4, y + 14.56, z - 1.6, 2.5, 2.1, 2.3, "#edc68a", "#c5653f");
    for (let i = 0; i < 3; i++)
      cyl(x - 11.5 + i * 1.05, y + 15.3, z - 0.05, 0.11, 0.8, 0.11, "#8a6238");
    // Cabana de base (oficina) na margem sudoeste da poça, com alicerce;
    // `wy` fica no escopo da função porque a entrada da oficina o usa.
    const wy =
      Math.max(
        H(x - 16, z + 2.6),
        H(x - 18.6, z + 2.6),
        H(x - 13.4, z + 2.6),
        H(x - 16, z + 4.7),
        H(x - 16, z + 0.5),
      ) + 0.15;
    {
      body(x - 16, wy - 1.55, z + 2.6, 5.9, 3.2, 4.9);
      hut(x - 16, wy - 0.02, z + 2.6, 5.2, 3.3, 4.2, "#dfb077", "#b25f4e");
      add("plank", x - 13.3, wy + 0.4, z + 2.6, 1.5, 0.24, 2.0, "#d3a76e");
      body(x - 13.0, wy - 0.78, z + 2.6, 1.5, 0.5, 1.7);
      body(x - 12.7, wy - 1.28, z + 2.6, 1.5, 0.5, 1.7);
    }
    // Torre-mirante a sudeste: fuste mais fino, coroa proporcionada.
    const sx = x + 20.6,
      sz = z - 8.6,
      sy = H(sx, sz);
    add("trunk", sx, sy + 6.6, sz, 3.9, 13.5, 3.6, "#fff2cd");
    body(sx, sy - 0.5, sz, 4.6, 14.3, 4.2, "ellipse");
    pole([tcx, y + 12.0, tcz], [sx, sy + 6.8, sz], 1.1, "#d29b65", "bark");
    add("canopy", sx, sy + 11.3, sz, 6.6, 5.4, 6.2, "#5f9b3c");
    add("plank", sx - 1.5, sy + 8.15, sz + 0.75, 2.9, 0.42, 2.5, "#d3a76e");
    body(sx - 1.5, sy + 7.9, sz + 0.75, 2.9, 0.44, 2.5);
    for (let i = 0; i < 3; i++)
      cyl(sx - 2.6 + i * 0.92, sy + 8.75, sz + 1.75, 0.1, 0.75, 0.1, "#8a6238");
    pennant(sx + 0.9, sy + 14.2, sz + 0.2, 2.2, "#f28c42");
    // Pontes pênseis: varanda → torre e varanda → cabana alta.
    const b0 = [deckC[0] + c0 * 4.6, deckY + 0.1, deckC[1] - s0 * 4.6 + 1.2],
      b1 = [sx - 1.9, sy + 8.35, sz + 0.8];
    bridge(b0, b1, 9);
    bridge(
      [deckC[0] - c0 * 3.6, deckY + 0.1, deckC[1] + s0 * 3.6],
      [x - 8.9, y + 14.6, z - 1.3],
      6,
    );
    // Varal de lanternas pendurado na barriga da copa, ao sul do tronco;
    // cada lanterna pende de um cipoá que desce da folhagem.
    for (let i = 0; i < 6; i++) {
      const t = i / 5,
        gx = x - 10.5 + t * 22,
        gz = z + 8.6 - Math.sin(t * pi) * 0.9,
        gy = y + 20.6 - Math.sin(t * pi) * 0.5;
      pole([gx, gy + 2.0, gz], [gx, gy + 0.25, gz], 0.05, "#6b454b");
      ball(
        gx,
        gy,
        gz,
        0.36,
        0.46,
        0.36,
        i % 3 === 0 ? "#ffcf62" : i % 3 === 1 ? "#ff9c7a" : "#a8e6ff",
      );
    }
    // Acessos registrados (os mesmos seis de sempre).
    entrance(
      "casa.tronco",
      "Porta do tronco",
      "porta",
      x + 1.2,
      sill,
      z + 7.2,
      0,
      1.7,
      2.6,
      {
        leaf: "#be824b",
        frame: "#533d36",
        out: 0.7,
        color: "#f8d275",
        note: "a toca do tronco ainda está sendo arrumada",
      },
    );
    entrance(
      "casa.escada",
      "Escada da varanda",
      "escada",
      x + 3.6,
      y,
      z + 10.4,
      0,
      1.3,
      0,
      {
        out: 0.6,
        color: "#ffe9a8",
        lift: { x: deckC[0] - 1.5, y: deckY + 0.05, z: deckC[1] },
        note: "subida até a varanda",
      },
    );
    entrance(
      "casa.cabana",
      "Porta da cabana",
      "porta",
      x + 8.3,
      deckY - 0.02,
      z + 4.12,
      0,
      1.0,
      2.05,
      {
        leaf: "#a8693f",
        frame: "#654247",
        out: 0.8,
        standY: deckY,
        color: "#ffcf62",
        note: "a cabana guarda o mapa do tesouro — interior em preparo",
      },
    );
    entrance(
      "casa.oficina",
      "Oficina da base",
      "porta",
      x - 13.3,
      wy - 0.02,
      z + 2.6,
      pi / 2,
      1.1,
      2.2,
      {
        leaf: "#a8693f",
        frame: "#6b454b",
        out: 0.9,
        color: "#ffd36e",
        note: "martelos, tintas e um fogão de lenha — interior em preparo",
      },
    );
    entrance(
      "casa.descida",
      "Descer a escada",
      "escada",
      x + 9.3,
      deckY,
      z + 5.9,
      0,
      1,
      0,
      {
        out: 0,
        standY: deckY,
        color: "#ffe9a8",
        lift: { x: x + 3.6, y: 0, z: z + 12.6, ground: true },
        note: "de volta ao quintal",
      },
    );
  }
  function treehouseYard(x, y, z) {
    // Anel de margem gramada: tufos altos entre o fort e a clareira, para a
    // base da árvore "assentar" no relevo em vez de espremer a poça.
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16 + 0.2,
        r = 15.5 + (i % 3) * 1.6,
        X = x + Math.cos(a) * r,
        Z = z + Math.sin(a) * r * 0.86,
        Y = H(X, Z);
      cone(X, Y + 0.2, Z, 0.85, 0.7, 0.75, i % 2 ? "#4f8c33" : "#5f9b3c");
    }
    // Caminhos de pedras redondas: chegada (sul) → escada de raiz; ramal
    // oeste → oficina; ramal sudoeste → poça (com pedras de passo).
    const stone = (X, Z, r) =>
      cyl(
        X + (rng() - 0.5) * 0.24,
        H(X, Z) + 0.05,
        Z + (rng() - 0.5) * 0.24,
        r,
        0.15,
        r * 0.85,
        pick(["#b8b2a3", "#a8a294", "#c4beae", "#9d9889"]),
        0,
        rng() * tau,
      );
    const walk = (points, r0, r1) => {
      for (let i = 1; i < points.length; i++) {
        const [a, b] = points[i - 1],
          [u, v] = points[i],
          n = Math.ceil(Math.hypot(u - a, v - b) / 1.3);
        for (let k = 0; k < n; k++)
          stone(
            a + ((u - a) * k) / n,
            b + ((v - b) * k) / n,
            r0 + (r1 - r0) * (k / n),
          );
      }
    };
    walk(
      [
        [x + 1.2, z + 21],
        [x + 1.6, z + 16],
        [x + 2.6, z + 12.2],
        [x + 3.2, z + 9.4],
      ],
      0.95,
      0.72,
    );
    walk(
      [
        [x - 1.8, z + 6.4],
        [x - 7.8, z + 3.2],
        [x - 11.6, z + 1.2],
        [x - 12.4, z + 2.2],
      ],
      0.68,
      0.68,
    );
    walk(
      [
        [x - 2.8, z + 5.6],
        [x - 9.6, z + 3.2],
        [x - 16.2, z + 2.2],
        [x - 22.6, z + 4.4],
        [x - 27.4, z + 6.4],
      ],
      0.7,
      0.6,
    );
    // Horta: canteiros, abóboras e espantalho (a cerca baixa fecha o quintal;
    // a paliçada antiga cortava a água da poça e virou poluição visual).
    const k = 1.6;
    for (let i = 0; i < 15; i++) {
      const X = x - 6 * k + (i % 5) * 0.8,
        Z = z + 2.5 * k + Math.floor(i / 5) * 0.7,
        Y = H(X, Z);
      ball(X, Y + 0.23, Z, 0.7, 0.53, 0.67, i % 2 ? "#d18c47" : "#d49b4f");
      cyl(X, Y + 0.56, Z, 0.12, 0.21, 0.12, "#706e46");
    }
    for (const [dx, dz] of [
      [-2.2, 1.2],
      [-1.5, 1.9],
      [-2.7, 2.3],
    ]) {
      const X = x - 11 + dx,
        Z = z + 4.2 + dz,
        Y = H(X, Z);
      ball(X, Y + 0.42, Z, 1.05, 0.82, 1.0, "#e08a2d");
      cyl(X, Y + 0.95, Z, 0.1, 0.26, 0.1, "#5d7a35");
    }
    {
      const X = x - 9.4,
        Z = z + 7.4,
        Y = H(X, Z);
      cyl(X, Y + 1.05, Z, 0.11, 2.3, 0.11, "#8a6238");
      pole([X - 0.85, Y + 1.65, Z], [X + 0.85, Y + 1.62, Z], 0.09, "#8a6238");
      ball(X, Y + 2.05, Z, 0.42, 0.5, 0.42, "#e8c98e");
      cone(X, Y + 2.5, Z, 0.62, 0.5, 0.62, "#b0653a");
      add("flag", X + 0.35, Y + 1.3, Z, 1.1, 0.55, 0.06, "#b0653a");
    }
    // Cerca baixa fechando o quintal ao sul da horta.
    for (let i = 2; i < 14; i++) {
      const X = x - 8.6 + i * 1.35,
        Z = z + 10.6 + Math.sin(i * 0.9) * 0.5,
        Y = H(X, Z);
      box(X, Y + 0.62, Z, 0.17, 1.3, 0.13, "#c49661", -0.05 * Math.sin(i));
      if (i < 13) box(X + 0.68, Y + 0.95, Z, 1.36, 0.14, 0.1, "#976d4c");
    }
    // Poço de pedra com telhadinho e roldana, junto ao ramal da oficina.
    {
      const X = x - 6.8,
        Z = z + 8.8,
        Y = H(X, Z);
      for (let i = 0; i < 9; i++) {
        const a = (i * tau) / 9;
        rock(
          X + Math.cos(a) * 1.35,
          Y + 0.5,
          Z + Math.sin(a) * 1.35,
          1.0,
          1.0,
          0.8,
          pick(["#a8a294", "#b8b2a3", "#989284"]),
          0.2 * (i % 3),
          a,
        );
      }
      body(X, Y - 0.3, Z, 3.0, 1.5, 3.0, "ellipse");
      for (const s of [-1, 1])
        pole(
          [X + s * 0.95, Y + 0.9, Z],
          [X + s * 0.95, Y + 2.6, Z],
          0.14,
          "#8a6238",
        );
      add("shingle", X, Y + 3.05, Z, 2.9, 0.7, 2.5, "#b25f4e");
      cyl(X, Y + 1.7, Z, 0.3, 0.42, 0.3, "#7d5434");
      pole([X, Y + 2.45, Z], [X, Y + 1.9, Z], 0.05, "#d9c9a8");
    }
    // Poça dos lírios (a 8–14 m da base, com margem própria): pedras de
    // passo na borda leste, píer a nordeste, lírios dentro, juncos na margem.
    {
      const px = POND.x,
        pz = POND.z,
        erx = POND.rx,
        erz = POND.rz;
      for (const [dx, dz, r] of [
        [erx * 0.98, -erz * 0.1, 0.78],
        [erx * 0.7, erz * 0.52, 0.72],
        [erx * 0.36, erz * 0.86, 0.8],
      ]) {
        const X = px + dx,
          Z = pz + dz;
        cyl(X, -0.2, Z, r, 0.46, r * 0.9, "#b0aa9b");
        body(X, -0.6, Z, r * 1.9, 0.85, r * 1.75, "ellipse");
      }
      const dZ = pz - erz * 0.25;
      for (let i = 0; i < 6; i++) {
        const X = px + erx * 0.92 - i * 1.24;
        add(
          "plank",
          X,
          0.12,
          dZ,
          1.34,
          0.2,
          2.0,
          i % 2 ? "#c99a63" : "#bd8f58",
        );
        body(X, -0.12, dZ, 1.34, 0.45, 2.0);
        if (i % 2 === 0)
          for (const dz of [-0.85, 0.85])
            cyl(X, -0.35, dZ + dz, 0.11, 0.9, 0.11, "#8a6238");
      }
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
      // Portas N e S: vão proporcional ao mundo (uma rota atravessa o anel).
      if (Math.abs(mx - x) < 3.5 * (PLAN / 1.5)) continue;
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
      if (i % 3 === 0 || Math.abs(mx - x) < 6 * (PLAN / 1.5))
        sweetTower(mx, y, mz, 2.5, 5);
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
    // Arco do Portão Sul: faixa de bala listrada entre os pilares de glacê,
    // placa de boas-vindas e portão de grade erguido (o vão fica livre).
    {
      const Z = z + rz,
        Y = H(x, Z);
      for (let i = 0; i < 9; i++) {
        const t = i / 8,
          a = t * pi;
        box(
          x - Math.cos(a) * 4.3,
          Y + 6.6 + Math.sin(a) * 2.2,
          Z,
          1.2,
          0.7,
          1.1,
          i % 2 ? "#ff6f91" : "#fff4f0",
          pi / 2 - a,
        );
      }
      box(x, Y + 7.1, Z + 0.7, 3.8, 1.1, 0.2, "#fff0cf");
      box(x, Y + 7.1, Z + 0.82, 3.2, 0.62, 0.08, "#d74e83");
      for (let i = 0; i < 6; i++)
        cyl(x - 2.5 + i, Y + 5.95, Z - 0.3, 0.16, 1.3, 0.16, "#ffd66c");
      box(x, Y + 5.3, Z - 0.3, 5.6, 0.22, 0.22, "#ffd66c");
      entrance(
        "doce.portao",
        "Portão Sul do Reino Doce",
        "arco",
        x,
        Y,
        Z,
        0,
        5.6,
        6,
        {
          trim: "#ff9cc8",
          step: "#f3c6d2",
          color: "#ff8fbf",
          out: 3.2,
          note: "Bem-vindo ao Reino Doce! A praça está aberta",
        },
      );
      // Escadaria de glacê do pátio até a soleira: degraus baixos (≤ 0,1 m)
      // que o passo normal sobe sem pular.
      const foot = H(x, z + 6),
        n = Math.max(1, Math.ceil((y - foot) / 0.1));
      let topStep = -Infinity;
      for (let i = 0; i < n; i++) {
        const top = y - ((y - foot) * (i + 1)) / (n + 1) + 0.04,
          Z = z + 0.95 + i * 0.32,
          ground = H(x, Z);
        if (top < ground + 0.05) break;
        if (i === 0) {
          // O degrau da soleira é mais largo: fica acima dos vizinhos num
          // raio de passo, então o ponto de interação não nasce bloqueado.
          topStep = top;
          box(
            x,
            (top + ground) / 2 - 0.2,
            Z,
            3.6,
            top - ground + 0.4,
            1.15,
            i % 2 ? "#ffb5be" : "#fff0cf",
          );
          body(x, ground - 0.4, Z, 3.6, top - ground + 0.4, 1.15);
          continue;
        }
        box(
          x,
          (top + ground) / 2 - 0.2,
          Z,
          3.6,
          top - ground + 0.4,
          0.34,
          i % 2 ? "#ffb5be" : "#fff0cf",
        );
        body(x, ground - 0.4, Z, 3.6, top - ground + 0.4, 0.34);
      }
      // Porta do castelo, na face sul da torre-mestra; o operador interage
      // em pé no degrau da soleira.
      entrance(
        "doce.castelo",
        "Portas do Castelo Doce",
        "porta",
        x,
        y,
        z - 0.25,
        0,
        2.6,
        4,
        {
          leaf: "#f06b98",
          frame: "#b84576",
          trim: "#ffd66c",
          step: "#fff0cf",
          color: "#ff9cc8",
          out: 1.2,
          standY: topStep + 0.03,
          note: "a princesa Jujuba está no laboratório — salão em preparo",
        },
      );
    }
  }
  function ice() {
    const { x, z } = ICE,
      y = H(x, z);
    // Picos: o relevo É a montanha; aqui só calotas facetadas, agulhas de
    // cristal e línguas de geleira, todas enterradas no chão (sem bases soltas).
    for (const [pu, pv, r, h] of PEAKS) {
      const X = pu * PLAN,
        Z = pv * PLAN,
        Y = H(X, Z),
        R = r * PLAN,
        cap = 6 + h * 0.16;
      add(
        "crag",
        X,
        Y + cap * 0.18,
        Z,
        R * 0.3,
        cap,
        R * 0.26,
        "#f4fcff",
        0.03,
        pu * 0.37,
      );
      add(
        "crag",
        X + R * 0.07,
        Y - cap * 0.2,
        Z + R * 0.05,
        R * 0.42,
        cap * 0.8,
        R * 0.34,
        "#d3eef6",
        -0.04,
        pu * 0.37 + 1.4,
      );
      for (let i = 0; i < 5; i++) {
        const a = (i * tau) / 5 + pu * 0.31,
          d = R * (0.3 + 0.09 * i),
          cx = X + Math.cos(a) * d,
          cz = Z + Math.sin(a) * d;
        if (routeDistance(cx, cz) < 9 || Math.hypot(cx - x, cz - z) < 40)
          continue;
        const ch = 6 + (i % 3) * 3.2,
          cy = H(cx, cz);
        add(
          "crag",
          cx,
          cy + ch * 0.32,
          cz,
          2.3 + (i % 2),
          ch,
          2,
          i % 2 ? "#8fdcef" : "#c6f2fb",
          0.1 * (i - 2),
          a,
        );
        add(
          "crag",
          cx + 1.4,
          cy + ch * 0.18,
          cz + 0.6,
          1.4,
          ch * 0.62,
          1.2,
          "#e9fbff",
          -0.12,
          a + 1,
        );
      }
      // Língua de geleira descendo a encosta sul, rente ao chão.
      for (let k = 1; k <= 3; k++) {
        const gx = X + Math.sin(pu) * 2,
          gz = Z + R * (0.25 + k * 0.17);
        if (routeDistance(gx, gz) < 7) continue;
        add(
          "rock",
          gx,
          H(gx, gz) + 0.15,
          gz,
          R * (0.32 - k * 0.05),
          1.1,
          R * 0.22,
          k % 2 ? "#e2f5fb" : "#cdeaf3",
          0.04,
          pu * 0.2,
        );
      }
    }
    grown(1.5, x, y, z, () => {
      for (const [dx, dz, w, h] of [
        [0, 0, 6, 13],
        [-4.2, 0.8, 3.1, 7],
        [4.2, 0.8, 3.1, 8.2],
        [-2.6, -4, 2.6, 11],
        [2.6, -4, 2.6, 10],
        [-6.8, -2.2, 2, 6],
        [6.8, -2.2, 2, 6.6],
      ]) {
        const k = 1.5,
          X = x + dx * k,
          Z = z + dz * k,
          W = w * k,
          Hh = h * k;
        add("taper", X, y + Hh / 2, Z, W, Hh, W, "#97dded");
        // Anéis de gelo translúcido e coroa de agulhas em cada torre.
        cyl(X, y + Hh * 0.55, Z, W * 0.86, 0.35, W * 0.86, "#d6f6ff");
        cone(X, y + Hh + W * 0.68, Z, W * 1.16, W * 1.4, W * 1.16, "#4fa7d3");
        cone(X, y + Hh + W * 1.45, Z, W * 0.3, W * 0.9, W * 0.3, "#e8fbff");
        windowPane(X, y + Hh * 0.63, Z + W * 0.4, W * 0.28, Hh * 0.24);
        body(X, y - 0.4, Z, W * 0.86, Hh + 0.45, W * 0.86, "ellipse");
      }
      rock(x, y + 24, z, 3.6, 7.6, 3.6, "#d8f8ff");
      // Escadaria de gelo e arco do portão principal (sul).
      for (let i = 0; i < 5; i++)
        box(
          x,
          y + 0.08 + i * 0.05,
          z + 5.2 + i * 0.6,
          4.4 - i * 0.2,
          0.18,
          0.62,
          i % 2 ? "#cfeff8" : "#b7e5f2",
        );
      for (const sd of [-1, 1]) {
        add(
          "crag",
          x + sd * 2.6,
          y + 2.2,
          z + 5.4,
          1.2,
          4.6,
          1.1,
          "#bdeefa",
          sd * 0.12,
          sd,
        );
        ball(x + sd * 2.6, y + 4.6, z + 5.4, 0.7, 0.7, 0.7, "#7fe2ff");
      }
      box(x, y + 4.5, z + 4.9, 5.6, 0.5, 0.6, "#a8e3f2");
      entrance(
        "gelo.castelo",
        "Portão do Castelo de Gelo",
        "porta",
        x,
        y,
        z + 4.45,
        0,
        2.2,
        3.6,
        {
          leaf: "#7fc6e3",
          frame: "#4b8fb3",
          trim: "#e8fbff",
          step: "#cfeff8",
          color: "#aee7ff",
          out: 1.6,
          note: "as salas congeladas do rei ainda não abriram",
        },
      );
    });
    // Coroa de espigões de gelo ao redor do castelo, assentada no relevo.
    for (let i = 0; i < 18; i++) {
      const a = (i * tau) / 18,
        X = x + Math.cos(a) * 23,
        Z = z - 4 + Math.sin(a) * 17;
      if (Math.sin(a) > 0.5) continue; // abertura para o colo e a trilha
      const h = 6.5 + (i % 3) * 2.2;
      add(
        "crag",
        X,
        H(X, Z) + h * 0.3,
        Z,
        2.4,
        h,
        2.1,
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
      // Veios de magma escorrendo pelas paredes de basalto.
      for (const t of [0.3, 0.62])
        cyl(X, y + Hh * t, Z, W * 0.9, 0.22, W * 0.9, "#ff7a2a");
      cone(X, y + Hh + 2.6, Z, W * 0.93, 5.8, W * 0.93, "#cc5033");
      cone(X + 0.4, y + Hh + 5, Z, 2.2, 4.5, 2.2, "#ffb334", -0.16);
      body(X, y - 0.5, Z, W * 0.86, Hh + 0.5, W * 0.86, "ellipse");
    }
    entrance(
      "fogo.fortaleza",
      "Portão da Fortaleza de Fogo",
      "porta",
      x,
      y,
      z + 3.68,
      0,
      2.4,
      3.4,
      {
        leaf: "#3a2026",
        frame: "#2b1a20",
        trim: "#ff9a3a",
        step: "#4b2f3b",
        color: "#ff7a2a",
        out: 1.8,
        note: "a Princesa Chama não abre o salão de magma por enquanto",
      },
    );
    for (const s of [-1, 1]) {
      // Braseiros ladeando a escadaria.
      cyl(x + s * 3.2, y + 0.6, z + 6.4, 0.9, 1.2, 0.9, "#4b2f3b");
      cone(x + s * 3.2, y + 1.7, z + 6.4, 0.9, 1.4, 0.9, "#ffb334");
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
    entrance(
      "limao.castelo",
      "Portão do Condado Limão",
      "porta",
      x,
      y,
      z + 4.62,
      0,
      2.2,
      3.3,
      {
        leaf: "#c9a23a",
        frame: "#8a6a35",
        trim: "#f6e56b",
        step: "#dcb25e",
        color: "#f2e05a",
        out: 1.7,
        note: "INACEITÁVEL! O Conde Limão não recebe visitas hoje",
      },
    );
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
    entrance(
      "geleca.gruta",
      "Boca da Gruta Geleca",
      "arco",
      x,
      H(x, z + 5.6),
      z + 5.6,
      0,
      6,
      5.4,
      {
        trim: "#7ee08f",
        step: "#5a746d",
        color: "#7ee08f",
        out: 1.2,
        note: "as galerias de geleca descem ao subterrâneo — túneis em preparo",
      },
    );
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
    entrance(
      "nuvem.castelo",
      "Portão do Castelo Nuvem",
      "porta",
      x - 1.45,
      y,
      z - 0.3,
      0,
      2.2,
      3.4,
      {
        leaf: "#dfb9d5",
        frame: "#c79ab8",
        trim: "#ffe59a",
        step: "#f4e3d5",
        color: "#f0d7ff",
        out: 1.7,
        note: "o salão das nuvens ainda flutua fechado",
      },
    );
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
  function darkTree() {
    // Floresta Negra: árvore-mãe retorcida, oca, com raízes em garra.
    const [px, pz] = [-227.3, -149],
      x = px,
      z = pz,
      y = H(x, z);
    let cx = x,
      cz = z,
      cy = y - 0.6;
    for (let i = 0; i < 7; i++) {
      const nx = x + Math.sin(i * 0.9) * 1.6,
        nz = z + Math.cos(i * 1.3) * 1.1,
        ny = cy + 3.2;
      pole(
        [cx, cy, cz],
        [nx, ny, nz],
        6.2 - i * 0.55,
        i % 2 ? "#3d2c3c" : "#4a3546",
        "bark",
      );
      cx = nx;
      cz = nz;
      cy = ny;
    }
    body(x, y - 1, z, 5.2, 18, 5.2, "ellipse");
    for (let i = 0; i < 9; i++) {
      const a = (i * tau) / 9 + 0.2,
        L = 9 + (i % 3) * 3,
        bx = cx + Math.cos(a) * L,
        bz = cz + Math.sin(a) * L,
        by = cy - 2 + (i % 2) * 4;
      pole([cx, cy - 4, cz], [bx, by, bz], 1.1, "#3a2a38", "bark");
      pole(
        [bx, by, bz],
        [bx + Math.cos(a + 1) * 3, by + 2.4, bz + Math.sin(a + 1) * 3],
        0.5,
        "#3a2a38",
        "bark",
      );
      ball(bx, by + 1.6, bz, 5, 3.4, 5, i % 2 ? "#3f3a5a" : "#2f3b45");
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6 + 0.5;
      pole(
        [x + Math.cos(a) * 1.8, y + 3, z + Math.sin(a) * 1.8],
        [x + Math.cos(a) * 6.4, y - 0.8, z + Math.sin(a) * 6.4],
        1.3,
        "#3d2c3c",
        "bark",
      );
    }
    entrance(
      "negra.arvore",
      "Oco da Árvore Retorcida",
      "caverna",
      x,
      y,
      z + 2.7,
      0,
      2.4,
      3,
      {
        frame: "#3d2c3c",
        trim: "#b58cff",
        step: "#3a3240",
        color: "#b58cff",
        out: 1.6,
        note: "algo sussurra lá dentro… o oco ainda está fechado",
      },
    );
    // Olhos luminosos e cogumelos-lanterna no breu.
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8,
        X = x + Math.cos(a) * 11,
        Z = z + Math.sin(a) * 9,
        Y = H(X, Z);
      cyl(X, Y + 0.5, Z, 0.25, 1, 0.25, "#c8bfd9");
      ball(X, Y + 1.1, Z, 1.1, 0.5, 1.1, i % 2 ? "#9b7cff" : "#5fd4c8");
    }
    shadow(x, z, 16, 14);
  }
  function redRock() {
    // Passagem da Rocha Vermelha: torres de arenito e a caverna de Marceline,
    // com a casinha cinza e o baixo-machado à porta.
    const { x, z } = RED_ROCK,
      face = 0.94,
      y = H(x, z),
      nx = Math.sin(face),
      nz = Math.cos(face),
      tx = Math.cos(face),
      tz = -Math.sin(face);
    for (let i = 0; i < 9; i++) {
      const a = (i * tau) / 9,
        r = 13 + (i % 3) * 4,
        X = x + Math.cos(a) * r,
        Z = z + Math.sin(a) * r;
      if (Math.cos(a) * nx + Math.sin(a) * nz > 0.55) continue;
      if (routeDistance(X, Z) < 9) continue;
      const h = 7 + (i % 4) * 2.6,
        Y = H(X, Z);
      add(
        "crag",
        X,
        Y + h * 0.42,
        Z,
        3.2,
        h,
        2.8,
        i % 2 ? "#b8543f" : "#cf6a48",
        0.08 * (i - 4),
        a,
      );
      rock(X + 0.6, Y + h * 0.86, Z, 3.6, 1.1, 3, "#e3895d", 0.1, a);
    }
    // Parede curva de arenito atrás da boca da caverna.
    for (let i = -3; i <= 3; i++) {
      const X = x - nx * 3 + tx * i * 2.6,
        Z = z - nz * 3 + tz * i * 2.6,
        Y = H(X, Z),
        h = 9 - Math.abs(i) * 1.1;
      rock(
        X,
        Y + h * 0.45,
        Z,
        3.4,
        h,
        3,
        i % 2 ? "#a94a39" : "#c45d42",
        0.05 * i,
        face,
      );
      body(X, Y - 0.5, Z, 2.8, h, 2.6, "ellipse", face);
    }
    entrance(
      "rocha.caverna",
      "Caverna da Rocha Vermelha",
      "caverna",
      x - nx * 0.8,
      y,
      z - nz * 0.8,
      face,
      4,
      4.4,
      {
        frame: "#8f3f33",
        trim: "#ff8f70",
        step: "#a5584a",
        color: "#ff8f70",
        out: 5.2,
        note: "a casa da Marceline fica no fundo da caverna — em preparo",
      },
    );
    // Casinha cinza junto à boca e o baixo-machado encostado.
    const hx = x + nx * 2.6 + tx * 5.2,
      hz = z + nz * 2.6 + tz * 5.2,
      hy = H(hx, hz);
    box(hx, hy + 1.3, hz, 3.2, 2.6, 2.6, "#9a9aa6", 0, face);
    add("roof", hx, hy + 3.1, hz, 3.8, 1.2, 3.1, "#5b5866", 0, face);
    box(
      hx + nx * 1.32,
      hy + 0.9,
      hz + nz * 1.32,
      0.8,
      1.6,
      0.1,
      "#4a3d48",
      0,
      face,
    );
    body(hx, hy - 0.4, hz, 3.2, 3.2, 2.6, "box", face);
    const ax = hx - tx * 2.4 + nx,
      az = hz - tz * 2.4 + nz,
      ay = H(ax, az);
    pole([ax, ay, az], [ax + 0.2, ay + 2.2, az], 0.22, "#5a1d24");
    box(ax + 0.2, ay + 2.1, az, 0.8, 1, 0.18, "#c73a3a", 0.3, face);
  }
  function thievesDen() {
    // Cidade dos Ladrões: alçapão para o covil subterrâneo e arco da muralha.
    const [x, z] = P(73, 80),
      cx = x - 2,
      cz = z - 19,
      cy = H(cx, cz);
    rock(cx, cy + 1.2, cz - 2.2, 8, 4, 4.4, "#7d6f6a", 0.05);
    entrance(
      "ladroes.covil",
      "Covil Subterrâneo dos Ladrões",
      "caverna",
      cx,
      cy,
      cz,
      0,
      3,
      3.2,
      {
        frame: "#5d5050",
        trim: "#ffd166",
        step: "#6d5f58",
        color: "#ffd166",
        out: 1.6,
        note: "a escadaria desce às catacumbas dos ladrões — em preparo",
      },
    );
    const [gx, gz] = [x - 19, z - 8],
      gy = H(gx, gz),
      face = -1.95;
    entrance(
      "ladroes.portao",
      "Portão da Cidade dos Ladrões",
      "portal",
      gx,
      gy,
      gz,
      face,
      6,
      5,
      {
        frame: "#8a6448",
        trim: "#ffd166",
        color: "#ffcf62",
        out: 2,
        note: "bem-vindo — e segure a bolsa",
      },
    );
  }
  function wasteBones() {
    // Terras Baldias: esqueleto colossal semienterrado no barro rachado.
    const [x, z] = P(120, -30),
      y = H(x, z);
    for (let i = 0; i < 10; i++) {
      const X = x - 12 + i * 2.6,
        Y = H(X, z) + 1.4 + Math.sin(i * 0.33) * 1.5;
      ball(X, Y, z, 1.6, 1.4, 1.5, "#efe2c4");
      if (i > 1 && i < 8)
        for (const s of [-1, 1])
          pole(
            [X, Y, z],
            [X + 0.6, H(X, z + s * 5) - 0.4, z + s * 5.2],
            0.55,
            "#e8dab8",
          );
    }
    ball(x + 15, H(x + 15, z) + 2.4, z, 4.4, 3.6, 3.8, "#f3e8cd");
    box(x + 16.4, H(x + 15, z) + 2.6, z - 1, 0.7, 1, 0.9, "#3a2c2c");
    box(x + 16.4, H(x + 15, z) + 2.6, z + 1, 0.7, 1, 0.9, "#3a2c2c");
    shadow(x, z, 18, 9);
    body(x + 15, y - 0.5, z, 4, 4.2, 3.6, "ellipse");
  }
  function shinyIsles() {
    // Ilhas Brilhantes: agulhas de cristal coloridas em cada ilhota do NO.
    const tones = ["#ff9ce6", "#9cf2ff", "#fff39c", "#b6a3ff", "#9cffc8"];
    SHINY.forEach(([x, z, rx, rz], n) => {
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4 + n,
          d = 0.18 + 0.07 * (i % 5),
          X = x + Math.cos(a) * rx * d,
          Z = z + Math.sin(a) * rz * d,
          Y = H(X, Z),
          h = 5 + ((i * 7 + n * 3) % 6) * 1.6;
        if (Y < 0.5) continue;
        add(
          "crag",
          X,
          Y + h * 0.38,
          Z,
          1.5 + (i % 2),
          h,
          1.3,
          tones[(i + n) % 5],
          0.12 * Math.sin(a),
          a,
        );
        add(
          "crag",
          X + 1.1,
          Y + h * 0.2,
          Z + 0.4,
          0.9,
          h * 0.5,
          0.8,
          "#ffffff",
          -0.2,
          a + 1,
        );
      }
    });
  }
  function lavaBridges() {
    // Pontes de basalto onde as trilhas cruzam o fosso de lava.
    for (const route of ROUTES)
      if (route.mode === "walk")
        for (let i = 1; i < route.points.length; i++) {
          const [a, b] = route.points[i - 1],
            [c, d] = route.points[i];
          for (let j = 1; j < LAVA.length; j++) {
            const [e, f] = LAVA[j - 1],
              [g, h] = LAVA[j],
              den = (c - a) * (h - f) - (d - b) * (g - e);
            if (Math.abs(den) < 1e-6) continue;
            const t = ((e - a) * (h - f) - (f - b) * (g - e)) / den,
              u = ((e - a) * (d - b) - (f - b) * (c - a)) / den;
            if (t < 0 || t > 1 || u < 0 || u > 1) continue;
            const X = a + (c - a) * t,
              Z = b + (d - b) * t,
              yaw = Math.atan2(c - a, d - b),
              ux = Math.sin(yaw),
              uz = Math.cos(yaw),
              L = 7;
            // Tabuleiro assentado no próprio chão (a vala some sob a trilha):
            // nenhuma rampa sólida, só pranchas de basalto e guarda-corpos.
            for (let k = -L * 2; k <= L * 2; k++) {
              const s = k / 2,
                bx = X + ux * s,
                bz = Z + uz * s;
              box(
                bx,
                H(bx, bz) + 0.02,
                bz,
                3.8,
                0.16,
                0.48,
                k % 2 ? "#4b2f3b" : "#563643",
                0,
                yaw,
              );
            }
            const top = H(X, Z) + 0.1;
            for (const s of [-1, 1])
              for (let k = -2; k <= 2; k++) {
                const bx = X + uz * s * 2 + ux * k * 3.2,
                  bz = Z - ux * s * 2 + uz * k * 3.2;
                rock(
                  bx,
                  top + 0.35,
                  bz,
                  0.8,
                  0.9,
                  0.8,
                  "#3a242c",
                  0.1 * k,
                  yaw,
                );
                if (k % 2 === 0)
                  ball(bx, top + 0.95, bz, 0.4, 0.4, 0.4, "#ffb334");
              }
          }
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
  darkTree();
  redRock();
  thievesDen();
  wasteBones();
  shinyIsles();
  lavaBridges();
  dock();
  fords();
  return {
    pieces,
    solids,
    entrances,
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
