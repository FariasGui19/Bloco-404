import * as T from "../vendor/three.module.js";

// O rastro nasce no mundo e fica para trás mesmo quando se orbita a câmera.
// Um buffer de pontos, uma onda, um arco, um projétil e uma luz para toda a sessão.
export function createSpriteEffects(scene) {
  const root = new T.Group(),
    at = new T.Group();
  scene.add(root);
  root.add(at);
  const luminous = () =>
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.7,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    });
  const wave = new T.Mesh(new T.RingGeometry(0.94, 1, 48), luminous());
  const arc = new T.Mesh(
    new T.RingGeometry(0.78, 1, 22, 1, -1.1, 2.15),
    luminous(),
  );
  const bolt = new T.Mesh(new T.OctahedronGeometry(0.18), luminous());
  const lamp = new T.PointLight(0xa0ffff, 0, 5, 2);
  wave.rotation.x = -Math.PI / 2;
  at.add(wave, arc, lamp);
  root.add(bolt);
  const capacity = 56,
    pool = Array.from({ length: capacity }, () => ({ life: 0 }));
  const geo = new T.BufferGeometry(),
    coords = new T.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(
      T.DynamicDrawUsage,
    );
  geo.setAttribute("position", coords);
  geo.setDrawRange(0, 0);
  const dust = new T.Points(
    geo,
    new T.PointsMaterial({
      size: 0.075,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  );
  // Points sem máscara eram quadrados cheios junto ao contorno durante T/J.
  // Uma pluma circular no próprio ponto; nenhuma folha ou draw call adicional.
  dust.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <alphatest_fragment>",
      `vec2 p = gl_PointCoord - 0.5;
       diffuseColor.a *= 1.0 - smoothstep(0.065, 0.25, dot(p,p));
       #include <alphatest_fragment>`,
    );
  };
  dust.frustumCulled = false;
  root.add(dust);
  const launch = new T.Vector3(),
    dir = new T.Vector3();
  let emitted = 0,
    accumulator = 0,
    lastSerial = null;
  function update(
    c,
    dt,
    { effect, u, serial, accent, reduced, moving, medium },
  ) {
    const assembly = effect === "transform",
      impact = effect === "impact",
      swipe = effect === "blade",
      jets = effect === "jets";
    const read = ["link", "echo", "tide", "ward", "select"].includes(effect);
    const water = medium === "water",
      aerial = medium === "air" || medium === "space";
    at.position.set(c.x, c.y, c.z);
    at.rotation.y = c.yaw;
    if (effect && serial !== lastSerial) {
      lastSerial = serial;
      launch.set(c.x, c.y + 1.05, c.z);
      dir.set(Math.sin(c.yaw), 0.025, Math.cos(c.yaw)).normalize();
    }
    for (const m of [wave, arc, bolt, dust]) m.material.color.setHex(accent);
    lamp.color.setHex(accent);
    lamp.position.set(0, 1, 0);
    const envelope = Math.sin(u * Math.PI);
    lamp.intensity = reduced
      ? 0
      : assembly
        ? envelope * 3
        : effect
          ? envelope * 0.9
          : 0;
    wave.visible =
      assembly ||
      read ||
      (impact && u > 0.35) ||
      (effect === "pulse" && u > 0.3);
    if (wave.visible) {
      wave.position.y = assembly ? 0.1 + u * 1.8 : impact ? 0.12 : 0.72;
      const size = assembly
        ? 0.5 + envelope * 0.5
        : impact
          ? 0.35 + (u - 0.35) * 4
          : read
            ? 0.3 + u * 2.65
            : 0.4 + u * 1.3;
      wave.scale.setScalar(size);
      wave.material.opacity = reduced ? 0.24 : 0.16 + envelope * 0.55;
    }
    arc.visible = swipe || (assembly && !reduced) || effect === "ward";
    if (arc.visible) {
      arc.position.set(0, 1, swipe ? 0.7 : 0);
      arc.rotation.set(
        swipe ? -1.1 : 0.12,
        0.25,
        swipe ? 1.6 - u * 3 : u * 1.7,
      );
      arc.scale.setScalar(swipe ? 1.2 + envelope * 0.5 : 0.7);
      arc.material.opacity = 0.18 + envelope * 0.64;
    }
    bolt.visible = effect === "bolt" && u > 0.22;
    if (bolt.visible) {
      bolt.position.copy(launch).addScaledVector(dir, 0.6 + (u - 0.22) * 8);
      bolt.rotation.y = c.yaw;
      bolt.scale.set(1, 0.85, 2);
      bolt.material.opacity = 0.3 + 0.6 * envelope;
    }
    const trail =
      !reduced &&
      (assembly ||
        jets ||
        impact ||
        (moving &&
          (c.boosting || c.dash > 0 || c.actionBoost > 0 || water || aerial)));
    accumulator = trail
      ? Math.min(4, accumulator + dt * (assembly ? 37 : water ? 12 : 25))
      : 0;
    while (accumulator >= 1) {
      accumulator--;
      const i = emitted++,
        a = i * 2.39996,
        p = pool[i % capacity];
      const radius = assembly ? 0.65 : impact ? 0.5 : 0.2;
      p.x = c.x + Math.cos(a) * radius;
      p.y = c.y + (assembly ? 0.2 + (i % 9) * 0.19 : water ? 0.35 : 0.5);
      p.z = c.z + Math.sin(a) * radius;
      p.vx =
        (assembly ? -1 : 1) * Math.cos(a) * (impact ? 2 : 0.4) -
        (c.vx || 0) * 0.09;
      p.vz =
        (assembly ? -1 : 1) * Math.sin(a) * (impact ? 2 : 0.4) -
        (c.vz || 0) * 0.09;
      p.vy = water ? 0.9 : assembly ? 0.7 : aerial ? -0.32 : 0.15;
      p.life = 0.24 + (i % 5) * 0.075;
    }
    let count = 0;
    for (const p of pool) {
      if (reduced) p.life = 0;
      if ((p.life -= dt) <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      coords.setXYZ(count++, p.x, p.y, p.z);
    }
    dust.visible = count > 0;
    geo.setDrawRange(0, count);
    if (count) coords.needsUpdate = true;
  }
  function dispose() {
    root.removeFromParent();
    for (const o of [wave, arc, bolt, dust]) {
      o.geometry.dispose();
      o.material.dispose();
    }
    lamp.dispose();
  }
  return { update, dispose, wave, arc, bolt, lamp, dust };
}
