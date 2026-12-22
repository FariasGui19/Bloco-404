import * as T from "../vendor/three.module.js";
import { ATLAS_LAYOUT, EMBEDDED_CIVIL } from "./sprite-strips.js";
import { spriteTexture, protectAtlasMips } from "./sprite-sampling.js";

const ANGLES = {
  front: 0,
  frontRight: 1,
  right: 2,
  backRight: 3,
  back: 4,
  backLeft: -3,
  left: -2,
  frontLeft: -1,
};
const arc = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
// Histerese angular, não temporal: girar devagar ou atravessar ±π não troca o lado a cada tick.
export function nearestView(views, angle, previous, margin = 0.14) {
  let best = null,
    error = Infinity;
  for (const dir in views) {
    if (!views[dir]?.frames?.length) continue;
    const d = arc(angle, (ANGLES[dir] * Math.PI) / 4);
    if (d < error) {
      error = d;
      best = dir;
    }
  }
  return views[previous]?.frames?.length &&
    arc(angle, (ANGLES[previous] * Math.PI) / 4) <= error + margin
    ? previous
    : best;
}
export function sampleCell(clip, direction, seconds, phase) {
  const t = clip.views[direction],
    n = t.frames.length;
  const i =
    phase != null
      ? Math.min(n - 1, Math.floor(Math.max(0, phase) * n))
      : Math.floor(Math.max(0, seconds) * (t.fps ?? clip.fps ?? 1)) % n;
  return t.frames[i];
}
function emergencyCutout() {
  // Synchronous, transparent civil sprite even on the first frame / total HTTP failure.
  const { rows, palette } = EMBEDDED_CIVIL,
    w = rows[0].length;
  const data = new Uint8Array(w * rows.length * 4);
  rows.forEach((row, y) =>
    [...row].forEach((id, x) => {
      if (id === ".") return;
      const c = palette[parseInt(id, 36)];
      data.set(
        [c >> 16, (c >> 8) & 255, c & 255, 255],
        ((rows.length - y - 1) * w + x) * 4,
      );
    }),
  );
  return spriteTexture(new T.DataTexture(data, w, rows.length), false);
}
// One owner per world. UVs live on each quad, never on a shared texture.
export function createAtlasStore(
  createImage = () => (typeof Image === "undefined" ? null : new Image()),
) {
  const entries = new Map(),
    emergency = emergencyCutout();
  let disposed = false,
    clock = 0;
  // As páginas de 8×8 podem ocupar ~21 MiB cada com mips. Manter só as
  // quatro pinturas vistas por último, não todos os ângulos dos quatro kits.
  // As reservas e os erros ficam no cache (sem retry a cada quadro).
  function trimPaint() {
    const ready = [...entries].filter(
      ([, e]) => e.painted && e.status === "ready",
    );
    if (ready.length <= 4) return;
    ready.sort((a, b) => a[1].used - b[1].used);
    for (const [url, e] of ready.slice(0, -4)) {
      e.image.onload = e.image.onerror = null;
      e.texture.dispose();
      e.texture = null;
      entries.delete(url);
    }
  }
  function get(url, painted = false) {
    if (!url || disposed) return null;
    let e = entries.get(url);
    if (!e) {
      const img = createImage();
      e = {
        image: img,
        texture: null,
        status: "loading",
        painted,
        used: ++clock,
      };
      entries.set(url, e);
      if (img) {
        img.onload = () => {
          if (!disposed && img.width > 0 && img.height > 0) {
            e.texture = spriteTexture(new T.Texture(img));
            e.status = "ready";
            if (painted) trimPaint();
          } else e.status = "error";
        };
        img.onerror = () => {
          e.status = "error";
        };
        img.src = url;
      } else e.status = "error";
    } else if (e.painted) e.used = ++clock;
    return e.texture;
  }
  return {
    get,
    emergency,
    entries,
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const e of entries.values()) {
        if (e.image) e.image.onload = e.image.onerror = null;
        e.texture?.dispose();
      }
      emergency.dispose();
      entries.clear();
    },
  };
}
const DEFAULT = {
  cols: 1,
  rows: 1,
  scale: 1.85,
  anchor: [0.5, 1],
  clips: { idle: { fps: 1, views: { front: { frames: [0] } } } },
};
const zero = [0, 0];
export function createSpriteEntity({
  catalog,
  store,
  base = "civil",
  groundAt = () => 0,
}) {
  const root = new T.Group(),
    facing = new T.Group(),
    pose = new T.Group();
  const quad = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: store.emergency,
      alphaTest: ATLAS_LAYOUT.cutoff / 255,
      transparent: false,
      depthTest: true,
      depthWrite: true,
      toneMapped: false,
    }),
  );
  const footprint = protectAtlasMips(quad.material);
  quad.name = "atlas-cutout";
  root.add(facing);
  facing.add(pose);
  pose.add(quad);
  const contact = new T.Mesh(
    new T.CircleGeometry(1, 20),
    new T.MeshBasicMaterial({
      color: 0x172333,
      transparent: true,
      depthWrite: false,
      opacity: 0.34,
    }),
  );
  const arrow = new T.Shape();
  arrow.moveTo(0, -1);
  arrow.lineTo(0.66, 0.38);
  arrow.lineTo(0, -0.3);
  arrow.lineTo(-0.66, 0.38);
  arrow.closePath();
  const vector = new T.ShapeGeometry(arrow);
  const locator = new T.Mesh(
    vector,
    new T.MeshBasicMaterial({
      color: 0x9ae8ed,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  root.add(contact, locator);
  contact.renderOrder = locator.renderOrder = 3;
  const normal = new T.Vector3(),
    forward = new T.Vector3(0, 0, 1);
  const display = {
    skin: null,
    clip: null,
    cell: -1,
    direction: null,
    flip: false,
    fallback: true,
    marker: "contact",
  };
  let lastTexture,
    lastDef,
    azimuth = 0;
  function show(
    def,
    name,
    id,
    texture,
    options,
    angle,
    forcedView,
    phase = options.phase,
  ) {
    const clip = def?.clips?.[name];
    if (!clip?.views || !texture || !(def.cols > 0 && def.rows > 0))
      return false;
    const view =
        forcedView ?? nearestView(clip.views, angle, display.direction),
      track = clip.views[view];
    if (!track?.frames?.length) return false;
    const cell = sampleCell(clip, view, options.seconds ?? 0, phase),
      flip = !!track.flip;
    // Slots transparentes no fim da última linha não são frames. Uma resposta
    // HTTP 200 com a folha antiga/em tamanho errado também aciona o fallback.
    const { width, height } = texture.image;
    if (
      !Number.isInteger(cell) ||
      cell < 0 ||
      cell >= (def.count ?? def.cols * def.rows) ||
      cell >= def.cols * def.rows ||
      width % def.cols ||
      height % def.rows ||
      (def.cellSize &&
        (width !== def.cols * def.cellSize ||
          height !== def.rows * def.cellSize))
    )
      return false;
    if (
      cell !== display.cell ||
      flip !== display.flip ||
      texture !== lastTexture ||
      lastDef !== def
    ) {
      const uv = quad.geometry.attributes.uv;
      const cx = cell % def.cols,
        cy = Math.floor(cell / def.cols),
        // Uma célula registrada mapeia borda→borda: o centro de cada texel
        // cai no centro do pixel correspondente. Inset só para ficha sem guarda.
        du = def.gutter ? 0 : 0.5 / width,
        dv = def.gutter ? 0 : 0.5 / height;
      const l = cx / def.cols + du,
        r = (cx + 1) / def.cols - du,
        top = 1 - cy / def.rows - dv,
        bottom = 1 - (cy + 1) / def.rows + dv;
      uv.setXY(0, flip ? r : l, top);
      uv.setXY(1, flip ? l : r, top);
      uv.setXY(2, flip ? r : l, bottom);
      uv.setXY(3, flip ? l : r, bottom);
      uv.needsUpdate = true;
      quad.material.map = lastTexture = texture;
      lastDef = def;
      footprint.value =
        2 ** Math.floor(Math.log2(Math.max(1, def.gutter ?? 1)));
    }
    const size =
        (def.scale ?? 1) * (def.cellScale?.[cell] ?? 1) * (clip.scale ?? 1),
      anchor = clip.anchor ?? def.anchor ?? DEFAULT.anchor;
    const offset = track.offset ?? clip.offset ?? def.offset ?? zero;
    const aspect =
      texture.image.width / def.cols / (texture.image.height / def.rows);
    const stretch = options.stretch ?? 1;
    pose.scale.set((size * aspect) / stretch, size * stretch, 1);
    // No ar/água a inclinação gira em torno do peito, não da borda inferior
    // da célula. O registro físico em repouso fica idêntico.
    const pivot = track.pivotY ?? anchor[1];
    quad.position.set(flip ? anchor[0] - 0.5 : 0.5 - anchor[0], pivot - 0.5, 0);
    const pivotHeight =
      (options.bob ?? 0) + offset[1] + (anchor[1] - pivot) * size;
    // O esterno é um ponto no MUNDO. Transladar no filho já virado para
    // a câmera fazia o peito orbitar o pé quando o jogador mudava o pitch.
    // Limpar a translação ao voltar a um golpe/apoio da grade terrestre.
    facing.position.y = track.pivotY != null ? pivotHeight : 0;
    pose.position.set(offset[0], track.pivotY != null ? 0 : pivotHeight, 0);
    pose.rotation.z = options.lean ?? 0;
    Object.assign(display, {
      skin: id,
      clip: name,
      cell,
      direction: view,
      flip,
      fallback: id !== options.skin || name !== options.clip,
    });
    return true;
  }
  function update(body, camera, options) {
    root.position.set(body.x, body.y, body.z);
    const dx = camera.position.x - body.x,
      dz = camera.position.z - body.z;
    if (dx * dx + dz * dz > 0.015) azimuth = Math.atan2(dx, dz);
    facing.quaternion.copy(camera.quaternion);
    const angle = (options.visualYaw ?? body.yaw ?? 0) - azimuth;
    const def = catalog[options.skin],
      tex = store.get(def?.url);
    const extra = options.motionPage,
      motionClip = options.motionClip ?? options.clip;
    const painted = options.painted,
      backup = options.backupClip ?? options.clip;
    const allViews =
      painted?.views ??
      (extra && {
        ...def?.clips[backup]?.views,
        ...extra.clips[motionClip]?.views,
      });
    const dir = allViews && nearestView(allViews, angle, display.direction);
    const plate = painted?.pages[dir];
    const fromPainting =
      plate &&
      show(
        plate,
        options.clip,
        options.skin,
        store.get(plate.url, true),
        options,
        angle,
        dir,
        options.phase ?? options.paintPhase,
      );
    const phase = options.phase ?? (painted ? options.paintPhase : undefined);
    // Propor a direção exata às duas camadas anteriores. Uma faixa nova só
    // frontal não toma o lugar das costas já desenhadas no atlas da pele.
    let fromExtra = false,
      fromBase = false;
    if (!fromPainting) {
      const motionTex = store.get(extra?.url),
        extraViews = motionTex && extra.clips[motionClip]?.views,
        baseViews = tex && def.clips[backup]?.views;
      // A diagonal pode existir SOMENTE na base. Escolher entre as vistas
      // disponíveis; não rotular a proa parada como um perfil nem preferir
      // a primeira folha carregada a uma vista exata da mesma roupa.
      const v =
        dir && (extraViews?.[dir] || baseViews?.[dir])
          ? dir
          : nearestView(
              { ...baseViews, ...extraViews },
              angle,
              display.direction,
            );
      const tryMotion = (d) =>
        show(
          extra,
          motionClip,
          options.skin,
          motionTex,
          options,
          angle,
          d,
          phase,
        );
      const tryBase = (d) =>
        show(def, backup, options.skin, tex, options, angle, d, phase);
      fromExtra = tryMotion(v);
      if (!fromExtra) fromBase = tryBase(v);
      // Uma resposta 200 antiga pode ter dimensões/índice errados. Tentar
      // a vizinha válida em vez de reter no material o desenho anterior.
      if (v && !fromExtra && !fromBase) {
        fromExtra = tryMotion();
        if (!fromExtra) fromBase = tryBase();
      }
    }
    if (
      !fromPainting &&
      !fromExtra &&
      !fromBase &&
      !show(def, "idle", options.skin, tex, options, angle)
    ) {
      const fallback = catalog[base],
        tex = store.get(fallback?.url);
      if (
        !show(fallback, options.clip, base, tex, options, angle) &&
        !show(fallback, "idle", base, tex, options, angle)
      )
        show(DEFAULT, "idle", "embedded", store.emergency, options, angle);
    }
    display.page = fromPainting ? plate.page : fromExtra ? extra.page : "base";
    if (
      !fromPainting &&
      (plate ||
        (extra && !fromExtra && (!dir || extra.clips[motionClip]?.views[dir])))
    )
      display.fallback = true;
    const medium = options.medium ?? "land",
      water = medium === "water",
      orbital = medium === "space";
    const floor = groundAt(body.x, body.z, body.y + 0.25),
      gap = Math.max(0, body.y - floor);
    contact.visible = !water && !orbital && medium !== "boat" && gap < 12;
    if (contact.visible) {
      const d = 0.24,
        slope = (n) => Math.max(-1, Math.min(1, n / (2 * d)));
      normal
        .set(
          -slope(
            groundAt(body.x + d, body.z, body.y + 0.25) -
              groundAt(body.x - d, body.z, body.y + 0.25),
          ),
          1,
          -slope(
            groundAt(body.x, body.z + d, body.y + 0.25) -
              groundAt(body.x, body.z - d, body.y + 0.25),
          ),
        )
        .normalize();
      contact.quaternion.setFromUnitVectors(forward, normal);
      contact.position.set(0, floor - body.y + 0.034, 0);
      const radius = (options.radius ?? 0.47) * (1 + gap * 0.035);
      contact.scale.set(radius, radius * 0.83, 1);
      contact.material.opacity = 0.38 * (1 - gap / 12);
    }
    // Uma seta só no espaço sem horizonte. Em água não há disco no pé nem
    // aro colado ao nadador enquanto as partículas já descrevem a braçada.
    locator.visible = orbital;
    if (orbital) {
      locator.position.y = -0.18;
      locator.rotation.set(-Math.PI / 2, body.yaw, 0, "YXZ");
      locator.scale.set(
        0.49,
        0.6 + Math.min(0.65, (body.speed || 0) * 0.015),
        1,
      );
      locator.material.color.setHex(0xbcaaff);
    }
    display.marker = orbital
      ? "vector"
      : contact.visible
        ? "contact"
        : water
          ? "immersion"
          : medium === "boat"
            ? "deck"
            : "air";
    return display;
  }
  function dispose() {
    root.removeFromParent();
    vector.dispose();
    for (const m of [quad, contact, locator]) {
      if (m !== locator) m.geometry.dispose();
      m.material.dispose();
    }
  }
  return { root, quad, contact, locator, display, update, dispose };
}
