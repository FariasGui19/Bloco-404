import * as THREE from 'three';
/** Textura radial gerada em memória (sem arquivos nem URLs). */
export function softTexture(size = 32, power = 1.6) {
  const d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot(x + .5 - size / 2, y + .5 - size / 2) / (size / 2), i = (y * size + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.round(255 * Math.pow(Math.max(0, 1 - r), power));
  }
  const t = new THREE.DataTexture(d, size, size); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
/** Conjunto fixo de pontos; devolve o buffer para animar sem alocar. */
export function pointCloud(count, options) {
  const pos = new Float32Array(count * 3), geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const material = new THREE.PointsMaterial({ transparent: true, depthWrite: false, ...options });
  const points = new THREE.Points(geometry, material); points.frustumCulled = false;
  return { points, pos, geometry, material, touch: () => { geometry.attributes.position.needsUpdate = true; }, dispose: () => { geometry.dispose(); material.dispose(); } };
}
