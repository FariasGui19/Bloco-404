import * as T from "../../../vendor/three.module.js";
import { HALF, CELL, CUT_X, CUT_Z } from "./geography.js";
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
    rock: new T.DodecahedronGeometry(0.56),
    hull: new T.CylinderGeometry(0.5, 0.3, 1, 6),
    roof: facets([
      [a, b, c],
      [e, d, f],
      [a, c, f],
      [a, f, d],
      [b, e, f],
      [b, f, c],
      [a, d, e],
      [a, e, b],
    ]),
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
    wood = base.clone(),
    shapes = templates();
  const bark = ldr.load(
    asset("casca-da-casa.png"),
    undefined,
    undefined,
    () => {
      wood.map = null;
      wood.color.set("#b38456");
      wood.needsUpdate = true;
    },
  );
  bark.colorSpace = T.SRGBColorSpace;
  bark.magFilter = T.NearestFilter;
  bark.wrapS = T.RepeatWrapping;
  wood.map = bark;
  const buckets = Array.from({ length: 9 }, () => []),
    trunk = [],
    horizon = [];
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
    if (p.tree) {
      grove(p).near.push(p);
      continue;
    }
    if (p.detail) {
      const k = Math.floor(p.x / 32) + 32 * Math.floor(p.z / 32);
      if (!grassland.has(k)) grassland.set(k, []);
      grassland.get(k).push(p);
      continue;
    }
    (p.kind === "bark"
      ? trunk
      : Math.max(Math.abs(p.x), Math.abs(p.z)) > HALF
        ? horizon
        : buckets[band(p.z, CUT_Z) * 3 + band(p.x, CUT_X)]
    ).push(p);
  }
  buckets.forEach((list, i) => {
    if (list.length)
      chunks[i].group.add(new T.Mesh(bake(list, shapes, false), base));
  });
  chunks[4].group.add(new T.Mesh(bake(trunk, shapes, true), wood));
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
  // Flores recortadas: dois planos cruzados, uma chamada, sem ordenação alpha ou face sempre voltada ao mapa.
  const fm = new T.MeshLambertMaterial({ alphaTest: 0.5, side: T.DoubleSide }),
    fg = new T.PlaneGeometry(1, 1),
    flowers = new T.InstancedMesh(fg, fm, model.flowers.length * 2),
    dummy = new T.Object3D();
  fm.map = ldr.load(asset("flores-da-trilha.png"), undefined, undefined, () => {
    flowers.visible = false;
  });
  fm.map.colorSpace = T.SRGBColorSpace;
  fm.map.magFilter = T.NearestFilter;
  model.flowers.forEach(([x, y, z, h, ry], i) => {
    for (let j = 0; j < 2; j++) {
      dummy.position.set(x, y + h / 2, z);
      dummy.rotation.y = ry + j * Math.PI * 0.5;
      dummy.scale.set(h, h, 1);
      dummy.updateMatrix();
      flowers.setMatrixAt(i * 2 + j, dummy.matrix);
    }
  });
  flowers.computeBoundingSphere();
  scene.add(flowers);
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
    proxies,
    horizon: sky,
    setCamera(p) {
      for (const mesh of details) {
        const b = mesh.geometry.boundingSphere;
        mesh.visible =
          b.center.distanceToSquared(p) <
          (b.radius + (mesh.visible ? 48 : 44)) ** 2;
      }
      for (const g of lod) {
        const d = (p.x - g.x) ** 2 + (p.z - g.z) ** 2 + (p.y - g.y) ** 2;
        g.near.visible = d < (g.near.visible ? 68 : 61) ** 2;
        g.far.visible = !g.near.visible;
      }
    },
    dispose() {
      flowers.dispose();
    },
  };
}
