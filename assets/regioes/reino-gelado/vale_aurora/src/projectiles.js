// Projéteis de gelo compartilhados (lacaios e chefe). Pool fixo.
import * as THREE from 'three';
export function createProjectiles({ scene, status }) {
  const geo = new THREE.ConeGeometry(.14, .8, 6); geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color: 0xbff4ff, emissive: 0x2a9ac0 });
  const list = Array.from({ length: 48 }, () => { const m = new THREE.Mesh(geo, mat); m.visible = false; scene.add(m); return { m, vx: 0, vy: 0, vz: 0, life: 0, dmg: 0, who: '' }; });
  const aim = new THREE.Vector3();
  function fire(x, y, z, tx, ty, tz, speed, dmg, who) {
    for (let i = 0; i < list.length; i++) {
      const p = list[i]; if (p.life > 0) continue;
      const dx = tx - x, dy = ty - y, dz = tz - z, d = Math.hypot(dx, dy, dz) || 1;
      p.vx = dx / d * speed; p.vy = dy / d * speed; p.vz = dz / d * speed; p.life = 3; p.dmg = dmg; p.who = who;
      p.m.position.set(x, y, z); p.m.visible = true; p.m.lookAt(aim.set(tx, ty, tz)); return;
    }
  }
  function update(dt, player) {
    for (let i = 0; i < list.length; i++) {
      const p = list[i]; if (p.life <= 0) continue;
      p.life -= dt; const q = p.m.position; q.x += p.vx * dt; q.y += p.vy * dt; q.z += p.vz * dt;
      if (Math.hypot(q.x - player.position.x, q.z - player.position.z) < .55 && Math.abs(q.y - player.position.y + .6) < 1.1) { p.life = 0; status.damage(p.dmg, p.who); }
      if (p.life <= 0) p.m.visible = false;
    }
  }
  const clear = () => { for (const p of list) { p.life = 0; p.m.visible = false; } };
  return { fire, update, clear, dispose() { list.forEach((p) => scene.remove(p.m)); geo.dispose(); mat.dispose(); } };
}
