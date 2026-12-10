// Abertura ao entrar no reino: portal de neve + voo de câmera. O jogo chama update(dt) enquanto active for true.
import * as THREE from 'three';
import { softTexture, pointCloud } from './particles.js';

export function createIntro({ scene, camera, config, spawn }) {
  const D = config.abertura.duracao, tex = softTexture(), swirl = pointCloud(700, { map: tex, color: 0xcff4ff, size: .7, blending: THREE.AdditiveBlending });
  scene.add(swirl.points);
  // [posição da câmera, ponto observado]
  const K = [[[0, 8, 150], [0, 9, 92]], [[0, 8, 106], [0, 8, 60]], [[34, 20, 62], [0, 18, 0]], [[46, 46, 20], [0, 30, -2]], [[10, 14, 66], [0, 10, 0]], [[spawn.x, spawn.y + config.jogador.altura, spawn.z], [spawn.x, spawn.y + 3, spawn.z - 20]]];
  const look = new THREE.Vector3();
  let t = 0, active = true;
  const spline = (i, which, axis, u) => { const g = (n) => K[Math.max(0, Math.min(K.length - 1, n))][which][axis]; const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u); };
  function finish() { if (!active) return; active = false; scene.remove(swirl.points); swirl.dispose(); tex.dispose(); const e = K[K.length - 1]; camera.position.set(...e[0]); camera.lookAt(look.set(...e[1])); }
  function update(dt) {
    if (!active) return;
    t += dt; if (t >= D) { finish(); return; }
    const s = t / D * (K.length - 1), i = Math.min(K.length - 2, Math.floor(s)), u = s - i;
    camera.position.set(spline(i, 0, 0, u), spline(i, 0, 1, u), spline(i, 0, 2, u));
    camera.lookAt(look.set(spline(i, 1, 0, u), spline(i, 1, 1, u), spline(i, 1, 2, u)));
    const p = swirl.pos;
    for (let k = 0; k < 700; k++) { const f = (k / 700 + t * .22) % 1, a = k * 2.4 + t * 2.5, r = 2 + (k % 23) * .32; p[k * 3] = Math.cos(a) * r; p[k * 3 + 1] = 8 + Math.sin(a) * r; p[k * 3 + 2] = 80 + f * 60; }
    swirl.touch(); swirl.material.opacity = Math.max(0, 1 - t / (D * .45));
  }
  return {
    update, skip: finish, dispose: finish, get active() { return active; },
    /** 0..1 para o seu fade/título em HTML */
    get fade() { return Math.max(0, 1 - t / 1.4); },
    get titleAlpha() { return !active ? 0 : Math.max(0, Math.min(1, (t - D * .3) / 1.2, (D * .85 - t) / 1.2)); },
  };
}
