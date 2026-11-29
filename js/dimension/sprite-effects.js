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
    shader.vertexShader =
      "attribute float bubble; varying float vBubble;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vBubble = bubble;",
      );
    shader.fragmentShader =
      "varying float vBubble;\n" +
      shader.fragmentShader.replace(
        "#include <alphatest_fragment>",
        `vec2 p = gl_PointCoord - 0.5;
       float rr = dot(p,p);
       diffuseColor.a *= (1.0 - smoothstep(0.16, 0.25, rr)) * mix(1., .25+.75*smoothstep(.06,.14,rr),vBubble);
       diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.52,.9,1.),vBubble);
       #include <alphatest_fragment>`,
      );
  };
  const bubbles = new T.BufferAttribute(new Float32Array(capacity), 1).setUsage(
    T.DynamicDrawUsage,
  );
  geo.setAttribute("bubble", bubbles);
  dust.frustumCulled = false;
  root.add(dust);
  // Quatro frentes de onda para toda a cena, em uma chamada instanciada.
  // Ficam onde a braçada/propulsão ocorreu; orbitar não gira o rastro.
  const wake = new T.InstancedMesh(
    new T.RingGeometry(0.89, 1, 14, 1, Math.PI * 0.12, Math.PI * 0.76),
    luminous(),
    4,
  );
  wake.frustumCulled = false;
  wake.visible = false;
  root.add(wake);
  const rings = Array.from({ length: 4 }, () => ({
    age: 2,
    frame: new T.Object3D(),
  }));
  const axis = new T.Vector3(0, 0, 1),
    thrust = new T.Vector3(),
    fade = new T.Color();
  let nextRing = 0,
    wakeTime = 0;
  function currents(c, dt, water, aerial, reduced, moving) {
    const surface =
      water && c.mode === "NADO" && c.y > (c.space?.sea ?? 0) - 0.85;
    wakeTime -= dt;
    if (
      !reduced &&
      moving &&
      (surface || (aerial && c.boosting)) &&
      wakeTime <= 0
    ) {
      const r = rings[nextRing++ % rings.length],
        f = r.frame;
      r.age = 0;
      r.water = surface;
      wakeTime = surface ? 0.29 : 0.17;
      thrust
        .set(c.travelX ?? c.vx ?? 0, c.vy || 0, c.travelZ ?? c.vz ?? 0)
        .normalize();
      f.position.set(
        c.x,
        surface ? (c.space?.sea ?? 0) + 0.075 : c.y + 0.48,
        c.z,
      );
      if (surface) {
        const side = nextRing % 2 ? 0.22 : -0.22;
        f.position.x += -Math.sin(c.yaw) * 0.29 + Math.cos(c.yaw) * side;
        f.position.z += -Math.cos(c.yaw) * 0.29 - Math.sin(c.yaw) * side;
        f.rotation.set(-Math.PI / 2, c.yaw + side * 1.8, 0, "YXZ");
      } else {
        f.position.addScaledVector(thrust, -0.65);
        f.quaternion.setFromUnitVectors(
          axis,
          thrust.lengthSq() ? thrust : axis,
        );
      }
    }
    let n = 0;
    for (const r of rings) {
      r.age = reduced || (r.water ? !surface : !aerial) ? 2 : r.age + dt;
      const u = r.age / (r.water ? 0.58 : 0.27);
      if (u >= 1) continue;
      const size = r.water ? 0.18 + 0.51 * u : 0.12 + 0.23 * u;
      r.frame.scale.set(size, size * (r.water ? 0.53 : 0.34), 1);
      r.frame.updateMatrix();
      wake.setMatrixAt(n, r.frame.matrix);
      fade.setHex(r.water ? 0x87dae2 : 0xa9fbd0).multiplyScalar((1 - u) * 0.55);
      wake.setColorAt(n++, fade);
    }
    wake.count = n;
    wake.visible = n > 0;
    if (n) {
      wake.instanceMatrix.needsUpdate = true;
      wake.instanceColor.needsUpdate = true;
    }
  }
  const launch = new T.Vector3(),
    dir = new T.Vector3();
  let emitted = 0,
    accumulator = 0,
    lastSerial = null;
  function update(
    c,
    dt,
    { effect, u, serial, accent, reduced, moving, medium, strike },
  ) {
    const assembly = effect === "transform",
      impact = effect === "impact",
      swipe = effect === "blade",
      jets = effect === "jets";
    const read = ["link", "echo", "tide", "ward", "select"].includes(effect);
    const water = medium === "water",
      aerial = medium === "air" || medium === "space";
    at.position.set(c.x, c.y, c.z);
    at.rotation.y = strike?.yaw ?? c.yaw;
    currents(c, dt, water, aerial, reduced, moving);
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
    if (strike) {
      const t = (u - strike.contactAt) / 0.44;
      const active = t >= -0.24 && t < 1,
        twin = strike.style === "double";
      const beat = twin && t > 0.46 ? (t - 0.46) * 2 : t;
      arc.visible = active && strike.style !== "palm"; // lê o punho civil, não uma lâmina de energia
      wave.visible = false;
      if (active) {
        const sweep = ["edge", "claw", "double"].includes(strike.style);
        arc.position.set(
          0,
          water ? 0.45 : 1.05,
          0.47 + 0.46 * Math.sin(Math.max(0, t) * Math.PI),
        );
        arc.rotation.set(
          sweep ? -1.1 : 0.3,
          sweep ? 0 : 0.56 - beat * 0.34,
          sweep ? 1.2 - beat * 3 : beat * 0.6,
        );
        arc.scale.setScalar(
          (strike.style === "hammer" ? 0.98 : sweep ? 0.78 : 0.45) +
            0.13 * Math.max(0, t),
        );
        arc.material.opacity = (reduced ? 0.3 : 0.78) * (1 - Math.max(0, t));
      }
    }
    const trail =
      !reduced &&
      (assembly ||
        jets ||
        impact ||
        water ||
        aerial ||
        (moving && (c.boosting || c.dash > 0 || c.actionBoost > 0)));
    accumulator = trail
      ? Math.min(
          4,
          accumulator +
            dt *
              (assembly ? 37 : !moving ? 6 : water ? 13 : c.boosting ? 38 : 22),
        )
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
      p.bubble = water && !assembly;
      if ((water || aerial) && !assembly) {
        const back = moving ? -0.52 : 0,
          side = (i % 2 ? 1 : -1) * (aerial ? 0.22 : 0.29);
        p.x = c.x + Math.sin(c.yaw) * back + Math.cos(c.yaw) * side;
        p.z = c.z + Math.cos(c.yaw) * back - Math.sin(c.yaw) * side;
        p.y = c.y + (water ? 0.14 : 0.46) + 0.055 * Math.sin(a);
        p.vx -= 0.15 * (c.travelX ?? c.vx ?? 0);
        p.vz -= 0.15 * (c.travelZ ?? c.vz ?? 0);
      }
      p.vy = water
        ? 0.65 + (i % 4) * 0.16
        : assembly
          ? 0.7
          : aerial
            ? -0.52 - Math.max(0, c.vy) * 0.19
            : 0.15;
      p.life = 0.24 + (i % 5) * 0.075;
    }
    let count = 0;
    for (const p of pool) {
      if (reduced) p.life = 0;
      if ((p.life -= dt) <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.bubble && (!water || p.y > (c.space?.sea ?? 0) + 0.06)) {
        p.life = 0;
        continue;
      }
      bubbles.setX(count, p.bubble ? 1 : 0);
      coords.setXYZ(count++, p.x, p.y, p.z);
    }
    dust.visible = count > 0;
    geo.setDrawRange(0, count);
    if (count) coords.needsUpdate = bubbles.needsUpdate = true;
  }
  function dispose() {
    root.removeFromParent();
    wake.dispose();
    for (const o of [wave, arc, bolt, dust, wake]) {
      o.geometry.dispose();
      o.material.dispose();
    }
    lamp.dispose();
  }
  return { update, dispose, wave, arc, bolt, lamp, dust, wake };
}
