// Minimapa opcional em canvas 2D (norte para cima). Chame draw() poucas vezes por segundo.
export function createMinimap({ canvas, region, config }) {
  const g = canvas.getContext('2d'), W = canvas.width, L = config.limites, k = W / (L.maxX - L.minX);
  const X = (x) => (x - L.minX) * k, Z = (z) => (z - L.minZ) * k;
  const dot = (x, z, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(X(x), Z(z), r, 0, 7); g.fill(); };
  function draw(player, yaw) {
    const p = player.position; g.fillStyle = p.y < -5 ? '#141a30' : '#dce8f6'; g.fillRect(0, 0, W, W);
    if (p.y > -5) {
      dot(config.agua.centro[0], config.agua.centro[1], 23 * k, '#6fb4d8');
      g.strokeStyle = '#34457e'; g.lineWidth = 2; g.strokeRect(X(-27), Z(-25), 54 * k, 53 * k); g.fillStyle = '#34457e'; g.fillRect(X(-14), Z(-10), 28 * k, 20 * k);
      for (const [n, c] of [['ancora_acampamento', '#e8892a'], ['ancora_passagem_gruta', '#5b6478'], ['ancora_mirante', '#7a52c8']]) { const a = region.anchors[n]; if (a) dot(a.position.x, a.position.z, 3, c); }
    }
    for (const h of region.life.hostiles.list) if (h.m.g.visible && Math.abs(h.m.g.position.y - p.y) < 8 && h.m.g.position.distanceTo(p) < 35) dot(h.m.g.position.x, h.m.g.position.z, 2, '#d6304a');
    g.save(); g.translate(X(p.x), Z(p.z)); g.rotate(-yaw); g.fillStyle = '#ff3da8'; g.beginPath(); g.moveTo(0, -6); g.lineTo(4, 4); g.lineTo(-4, 4); g.fill(); g.restore();
  }
  return { draw };
}
