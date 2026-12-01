import * as T from "../../../vendor/three.module.js";
import {
  HALF,
  CELL,
  CUT_X,
  CUT_Z,
  terrainHeight as H_,
} from "./geography.js";
import { TREEFORT_GLB } from "./treefort-glb-data.js";
const asset = (name) =>
  new URL("../../../../assets/sprites/terra-de-ooo/" + name, import.meta.url)
    .href;
function facets(vertices) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices.flat(2), 3));
  g.computeVertexNormals();
  return g;
}
// Só os recortes finos precisam de uma segunda face. Volumes opacos descartam o verso.
const paper = (faces) =>
  facets([...faces, ...faces.map(([a, b, c]) => [c, b, a])]);
// Telhado unitário com UV: duas águas de telhas e empenas de cor lisa.
function prism() {
  const g = new T.BufferGeometry(),
    A = [-0.5, 0.5, 0],
    B = [0.5, 0.5, 0],
    C = [-0.6, -0.5, 0.55],
    D = [0.6, -0.5, 0.55],
    E = [-0.6, -0.5, -0.55],
    F = [0.6, -0.5, -0.55],
    pos = [],
    uv = [],
    idx = [];
  const quad = (p, q, r, t, u0, v0, u1, v1) => {
    const base = pos.length / 3;
    for (const [x, y, z] of [p, q, r, t]) pos.push(x, y, z);
    uv.push(u0, v1, u1, v1, u0, v0, u1, v0);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  // Água sul (virada para +Z) e água norte, com meia tábua de tile cada.
  quad(A, B, D, C, 0, 0, 0.5, 1);
  quad(B, A, E, F, 0, 0, 0.5, 1);
  const tri = (p, q, r) => {
    const base = pos.length / 3;
    for (const [x, y, z] of [p, q, r]) pos.push(x, y, z);
    uv.push(0.72, 1, 0.72, 0, 1, 0.5);
    idx.push(base, base + 1, base + 2);
  };
  tri(B, D, F);
  const gable = (p, q, r) => {
    const base = pos.length / 3;
    for (const [x, y, z] of [p, q, r]) pos.push(x, y, z);
    uv.push(0.72, 1, 0.72, 0, 0.44, 0);
    idx.push(base, base + 2, base + 1);
  };
  gable(A, E, C);
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function templates() {
  const a = [-0.5, -0.5, 0.5],
    b = [0.5, -0.5, 0.5],
    c = [0, 0.5, 0.5],
    d = [-0.5, -0.5, -0.5],
    e = [0.5, -0.5, -0.5],
    f = [0, 0.5, -0.5];
  const puff = new T.SphereGeometry(0.5, 6, 4),
    faces = [],
    apex = [0.16, 0.5, -0.06],
    middle = [],
    foot = [];
  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI * 2) / 7,
      r = 0.47 + 0.08 * Math.cos(i * 3);
    foot.push([r * Math.cos(a), -0.5, r * Math.sin(a)]);
    middle.push([
      0.08 + r * 0.63 * Math.cos(a),
      -0.15 + Math.sin(i * 2.2) * 0.08,
      r * 0.63 * Math.sin(a),
    ]);
  }
  for (let i = 0; i < 7; i++) {
    const j = (i + 1) % 7;
    faces.push(
      [foot[i], middle[i], foot[j]],
      [middle[i], middle[j], foot[j]],
      [middle[i], apex, middle[j]],
    );
  }

  return {
    crag: facets(faces),
    stone: new T.IcosahedronGeometry(0.55, 0),
    crown: new T.SphereGeometry(0.5, 6, 3),
    bud: new T.IcosahedronGeometry(0.5, 0),
    stem: new T.CylinderGeometry(0.45, 0.5, 1, 5, 1, true),
    box: new T.BoxGeometry(),
    drum: new T.CylinderGeometry(0.5, 0.5, 1, 9),
    bark: new T.CylinderGeometry(0.4, 0.5, 1, 9),
    taper: new T.CylinderGeometry(0.34, 0.5, 1, 8),
    cone: new T.ConeGeometry(0.5, 1, 8),
    puff,
    // Feitio do fort: tábuas = caixa, telhas = prisma, folhas = moita baixa.
    plank: new T.BoxGeometry(),
    leaf: new T.SphereGeometry(0.5, 5, 3),
    // Tronco sinuoso e copa em bulbo com borda caída: perfis torneados —
    // a silhueta vem da geometria, não de bolas empilhadas.
    trunk: new T.LatheGeometry(
      [
        [0.62, -0.5],
        [0.74, -0.4],
        [0.56, -0.24],
        [0.68, -0.06],
        [0.54, 0.12],
        [0.62, 0.28],
        [0.42, 0.42],
        [0.26, 0.5],
        [0.02, 0.5],
      ].map(([r, y]) => new T.Vector2(r, y)),
      10,
    ),
    canopy: new T.LatheGeometry(
      [
        [0.0, 0.5],
        [0.34, 0.45],
        [0.6, 0.33],
        [0.75, 0.16],
        [0.8, 0.02],
        [0.74, -0.1],
        [0.62, -0.18],
        [0.44, -0.24],
        [0.12, -0.28],
        [0.02, -0.29],
      ].map(([r, y]) => new T.Vector2(r, y)),
      10,
    ),
    rock: new T.DodecahedronGeometry(0.56),
    hull: new T.CylinderGeometry(0.5, 0.3, 1, 6),
    roof: prism(),
    shingle: prism(),
    flag: paper([
      [
        [-0.5, 0.5, 0],
        [-0.5, -0.5, 0],
        [0.5, 0.05, 0],
      ],
    ]),
    sail: paper([
      [
        [-0.5, -0.5, 0],
        [0.5, -0.3, 0.48],
        [-0.48, 0.5, 0],
      ],
    ]),
    blade: paper([
      [
        [-0.5, -0.5, 0],
        [0.5, -0.5, 0.14],
        [0.18, 0.5, 0],
      ],
    ]),
  };
}
// Um buffer estático por célula/material, não um Mesh por flor, telha ou janela.
function bake(list, shapes, uvs) {
  const shape = (p) =>
    p.kind === "puff" && Math.hypot(p.x, p.z) > HALF * 1.12
      ? shapes.crown
      : p.kind === "puff" && p.w < 1.1
        ? shapes.bud
        : p.kind === "drum" && p.w < 0.65
          ? shapes.stem
          : p.kind === "rock" && p.w < 2.7
            ? shapes.stone
            : shapes[p.kind];
  let v = 0,
    n = 0;
  for (const p of list) {
    const g = shape(p),
      count = g.attributes.position.count;
    v += count;
    n += g.index?.count ?? count;
  }
  const pos = new Float32Array(v * 3),
    col = new Float32Array(v * 3),
    uv = uvs ? new Float32Array(v * 2) : null,
    idx = v > 65535 ? new Uint32Array(n) : new Uint16Array(n);
  let start = 0,
    off = 0;
  const m = new T.Matrix4(),
    normal = new T.Matrix3(),
    q = new T.Quaternion(),
    r = new T.Euler(0, 0, 0, "YXZ"),
    t = new T.Vector3(),
    s = new T.Vector3(),
    tmp = new T.Vector3(),
    tint = new T.Color();
  for (const p of list) {
    const g = shape(p),
      { position: P, normal: N, uv: U } = g.attributes;
    m.compose(
      t.set(p.x, p.y, p.z),
      q.setFromEuler(r.set(p.rx, p.ry, p.rz, "YXZ")),
      s.set(p.w, p.h, p.d),
    );
    normal.getNormalMatrix(m);
    tint.set(p.color);
    for (let i = 0; i < P.count; i++) {
      const k = start + i;
      tmp
        .fromBufferAttribute(P, i)
        .applyMatrix4(m)
        .toArray(pos, 3 * k);
      // A luz do atlas é fixa: guardar a incidência nas cores evita luz por
      // fragmento e elimina o atributo de normais dos lotes estáticos na GPU.
      tmp.fromBufferAttribute(N, i).applyNormalMatrix(normal);
      const sky = (tmp.y + 1) * 0.5,
        sun = Math.max(0, -0.49 * tmp.x + 0.78 * tmp.y + 0.36 * tmp.z);
      const light = p.kind === "puff" ? 0.89 + 0.16 * (P.getY(i) + 0.5) : 1;
      col[k * 3] = tint.r * light * (0.53 + 0.19 * sky + 0.55 * sun);
      col[k * 3 + 1] = tint.g * light * (0.48 + 0.26 * sky + 0.49 * sun);
      col[k * 3 + 2] = tint.b * light * (0.36 + 0.34 * sky + 0.38 * sun);
      if (uv) {
        uv[k * 2] = U.getX(i) * 2;
        uv[k * 2 + 1] = U.getY(i);
      }
    }
    const count = g.index?.count ?? P.count;
    for (let i = 0; i < count; i++)
      idx[off++] = start + (g.index?.getX(i) ?? i);
    start += P.count;
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setAttribute("color", new T.BufferAttribute(col, 3));
  if (uv) g.setAttribute("uv", new T.BufferAttribute(uv, 2));
  g.setIndex(new T.BufferAttribute(idx, 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
export function scenery(scene, chunks, model) {
  const ldr = new T.TextureLoader(),
    base = new T.MeshBasicMaterial({ vertexColors: true }),
    shapes = templates();
  // Texturas do fort: casca, tábuas, telhas e copa. Cada balde tem material
  // próprio e cor de fallback; NearestFilter mantém o traço do desenho.
  const grain = (file, fallback) => {
    const mat = base.clone(),
      tex = ldr.load(asset(file), undefined, undefined, () => {
        mat.map = null;
        mat.color.set(fallback);
        mat.needsUpdate = true;
      });
    tex.colorSpace = T.SRGBColorSpace;
    tex.magFilter = T.NearestFilter;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    mat.map = tex;
    return mat;
  };
  const woods = {
    bark: grain("casca-da-casa.png", "#b38456"),
    plank: grain("pranchas-do-fort.png", "#c99a63"),
    shingle: grain("telhado-do-fort.png", "#56434a"),
    leaf: grain("folhagem-da-copa.png", "#6f9f43"),
  };
  const buckets = Array.from({ length: 9 }, () => []),
    trunk = [],
    horizon = [],
    clumps = [];
  for (const k of Object.keys(woods)) woods[k].pieces = [];
  const band = (n, cuts) =>
    n < cuts[1] * CELL - HALF ? 0 : n < cuts[2] * CELL - HALF ? 1 : 2;
  const groves = new Map(),
    grassland = new Map(),
    details = [];
  function grove(p) {
    const i = Math.floor(p.tree[0] / 38),
      j = Math.floor(p.tree[1] / 38),
      k = i + 32 * j;
    if (!groves.has(k))
      groves.set(k, {
        x: (i + 0.5) * 38,
        z: (j + 0.5) * 38,
        near: [],
        far: [],
      });
    return groves.get(k);
  }
  for (const p of model.distant) grove(p).far.push(p);
  for (const p of model.pieces) {
    if (p.kind === "clump") {
      clumps.push(p);
      continue;
    }
    if (p.tree) {
      grove(p).near.push(p);
      continue;
    }
    if (p.detail) {
      const k = Math.floor(p.x / 48) + 64 * Math.floor(p.z / 48);
      if (!grassland.has(k)) grassland.set(k, []);
      grassland.get(k).push(p);
      continue;
    }
    (p.kind in woods || p.kind === "trunk"
      ? woods[p.kind === "trunk" ? "bark" : p.kind].pieces
      : p.kind === "canopy"
        ? woods.leaf.pieces
        : Math.max(Math.abs(p.x), Math.abs(p.z)) > HALF
          ? horizon
          : buckets[band(p.z, CUT_Z) * 3 + band(p.x, CUT_X)]
    ).push(p);
  }
  buckets.forEach((list, i) => {
    if (list.length)
      chunks[i].group.add(new T.Mesh(bake(list, shapes, false), base));
  });
  // Uma malha global por madeira: poucas chamadas, geometria miúda.
  for (const [kind, mat] of Object.entries(woods))
    if (mat.pieces.length)
      scene.add(new T.Mesh(bake(mat.pieces, shapes, true), mat));
  const sky = new T.Mesh(bake(horizon, shapes, false), base);
  scene.add(sky);
  for (const parts of grassland.values()) {
    const mesh = new T.Mesh(bake(parts, shapes, false), base),
      center = mesh.geometry.boundingSphere.center;
    chunks[band(center.z, CUT_Z) * 3 + band(center.x, CUT_X)].group.add(mesh);
    details.push(mesh);
  }
  const lod = [];
  for (const g of groves.values()) {
    const near = new T.Mesh(bake(g.near, shapes, false), base),
      far = new T.Mesh(bake(g.far, shapes, false), base);
    chunks[band(g.z, CUT_Z) * 3 + band(g.x, CUT_X)].group.add(near, far);
    lod.push({
      x: g.x,
      z: g.z,
      y: near.geometry.boundingSphere.center.y,
      near,
      far,
    });
  }
  Object.values(shapes).forEach((g) => g.dispose());
  // Recortes em quads mesclados: flores (4 variantes da folha 2×2) e os
  // lírios da poça. Uma chamada de desenho por folha, sem ordenação alpha.
  const cutMat = (file, fallback) => {
    const m = new T.MeshLambertMaterial({ alphaTest: 0.5, side: T.DoubleSide });
    m.map = ldr.load(asset(file), undefined, undefined, () => {
      m.map = null;
      m.color.set(fallback);
      m.needsUpdate = true;
    });
    m.map.colorSpace = T.SRGBColorSpace;
    m.map.magFilter = T.NearestFilter;
    return m;
  };
  // Quad deitado no plano da água; rect = [u0, v0, uc, vc].
  const flat = (items) => {
    const pos = [],
      uv = [],
      idx = [];
    for (const [x, y, z, w, d, ry, rect] of items) {
      const [u0, v0, uc, vc] = rect,
        c = Math.cos(ry),
        n = Math.sin(ry),
        base = pos.length / 3;
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ])
        pos.push(
          x + (c * sx * w - n * sz * d) / 2,
          y,
          z + (n * sx * w + c * sz * d) / 2,
        );
      uv.push(u0, v0, u0 + uc, v0, u0 + uc, v0 + vc, u0, v0 + vc);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  };
  // Dois planos cruzados por item, ancorados no solo; rect = [u0, v0, uc, vc].
  const crossed = (items) => {
    const pos = [],
      uv = [],
      idx = [];
    for (const [x, y, z, w, h, ry, rect] of items) {
      const [u0, v0, uc, vc] = rect;
      for (let j = 0; j < 2; j++) {
        const a = ry + (j * Math.PI) / 2,
          cx = Math.cos(a) * (w / 2),
          cz = Math.sin(a) * (w / 2),
          base = pos.length / 3;
        pos.push(
          x - cx,
          y,
          z - cz,
          x + cx,
          y,
          z + cz,
          x + cx,
          y + h,
          z + cz,
          x - cx,
          y + h,
          z - cz,
        );
        uv.push(u0, v0, u0 + uc, v0, u0 + uc, v0 + vc, u0, v0 + vc);
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  };
  const flowers = new T.Mesh(
    crossed(
      model.flowers.map(([x, y, z, h, ry], i) => {
        const v = i & 3;
        return [x, y, z, h, h, ry, [(v % 2) * 0.5, v > 1 ? 0 : 0.5, 0.5, 0.5]];
      }),
    ),
    cutMat("flores-da-trilha.png", "#7ab54e"),
  );
  scene.add(flowers);
  // Lagoa do fort em GLB (TREEFORT_GLB.lagoon): vitórias-régias DEITADAS na
  // água (itens 1 e 2 da folha) e juncos verticais na margem (item 3) —
  // uma chamada de desenho cada. A poça procedural antiga virou o espelho
  // nativo da GLB; os lírios acompanham (a poça velha secou na escala 3×).
  const pondUV = (i) => {
    const v = i & 3;
    return [(v % 2) * 0.5, v > 1 ? 0 : 0.5, 0.5, 0.5];
  };
  const LG = TREEFORT_GLB.lagoon,
    lotus = [],
    reeds = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * 2.399 + 0.7) % (Math.PI * 2),
      r = 0.3 + ((i * 29) % 10) / 16,
      w = 1.5 + ((i * 17) % 5) / 8;
    lotus.push([
      LG.x + Math.cos(a) * LG.rx * r * 0.92,
      LG.waterY + 0.05,
      LG.z + Math.sin(a) * LG.rz * r * 0.92,
      w,
      w * 0.88,
      a * 1.7,
      [i % 2 ? 1 / 3 : 0, 0, 1 / 3, 1],
    ]);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * 1.13 + 0.6) % (Math.PI * 2),
      rx = LG.x + Math.cos(a) * LG.rx * 1.04,
      rz = LG.z + Math.sin(a) * LG.rz * 1.04;
    reeds.push([
      rx,
      H_(rx, rz) + 0.06,
      rz,
      1.5,
      1.9,
      a * 1.4,
      [2 / 3, 0, 1 / 3, 1],
    ]);
  }
  // Exposto para o ambiente.js balançar (flutuação das vitórias-régias).
  const lirios = new T.Mesh(
    flat(lotus),
    cutMat("lirios-da-poca.png", "#4a7f31"),
  );
  scene.add(lirios);
  scene.add(
    new T.Mesh(crossed(reeds), cutMat("lirios-da-poca.png", "#5d7a35")),
  );
  // Moitas-recorte da copa: borda orgânica com lóbulos caídos (folha 2×2),
  // uma chamada de desenho, sem ordenação alpha (alphaTest recorta firme).
  scene.add(
    new T.Mesh(
      crossed(
        clumps.map((p, i) => [
          p.x,
          p.y,
          p.z,
          p.w,
          p.h,
          p.ry ?? 0,
          [(i % 2) * 0.5, i % 4 > 1 ? 0 : 0.5, 0.5, 0.5],
        ]),
      ),
      cutMat("moitas-da-copa.png", "#6f9f43"),
    ),
  );
  const proxies = [],
    pg = {
      box: new T.BoxGeometry(),
      ellipse: new T.CylinderGeometry(0.5, 0.5, 1, 10),
    },
    pm = new T.MeshBasicMaterial({ side: T.DoubleSide });
  for (const b of model.solids) {
    const mesh = new T.Mesh(pg[b.type], pm);
    mesh.scale.set(b.w, b.top - b.bottom, b.d);
    mesh.position.set(b.x, (b.top + b.bottom) / 2, b.z);
    mesh.rotation.y = b.yaw;
    mesh.visible = false;
    mesh.userData.cameraOnly = true;
    scene.add(mesh);
    mesh.updateMatrixWorld();
    proxies.push(mesh);
  }
  return {
    lirios,
    proxies,
    horizon: sky,
    setCamera(p) {
      for (const mesh of details) {
        const b = mesh.geometry.boundingSphere;
        mesh.visible =
          b.center.distanceToSquared(p) <
          (b.radius + (mesh.visible ? 23 : 20)) ** 2;
      }
      for (const g of lod) {
        const d = (p.x - g.x) ** 2 + (p.z - g.z) ** 2 + (p.y - g.y) ** 2;
        g.near.visible = d < (g.near.visible ? 35 : 31) ** 2;
        // Silhuetas distantes até 240 m; além disso a névoa já encobre o bosque.
        g.far.visible = !g.near.visible && d < 240 ** 2;
      }
    },
    dispose() {
      flowers.dispose();
    },
  };
}
