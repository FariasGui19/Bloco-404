// Selos de geada e portão levadiço. `gate` vem do loader: { open(), isOpen(), update(dt) }.
import * as THREE from 'three';

const LOCAIS = { gruta: 'na gruta', lago: 'na ponta do píer', mirante: 'no mirante' };
export function createQuestSystem({ scene, config, anchors, status, gate, onMessage, blocked = () => null }) {
  const root = new THREE.Group(); root.name = 'missao'; scene.add(root);
  const geo = new THREE.CylinderGeometry(.28, .28, .09, 6), mat = new THREE.MeshStandardMaterial({ color: 0x9ff4ff, emissive: 0x2fc8e8, emissiveIntensity: 1.3 });
  const seals = [];
  for (const id in LOCAIS) {
    const a = anchors['ancora_selo_' + id]; if (!a) continue;
    const m = new THREE.Mesh(geo, mat); m.position.copy(a.position); m.position.y += 1.1; root.add(m);
    seals.push({ id, m, taken: false, y: m.position.y });
  }
  let n = 0, time = 0, freed = false;
  return {
    seals, count: () => n, isOpen: () => gate.isOpen(),
    hint: () => seals.filter((s) => !s.taken).map((s) => LOCAIS[s.id]).join(', ') || 'todos já são seus, vá ao portão.',
    nearest(player) { for (const s of seals) if (!s.taken && s.m.position.distanceTo(player.position) < 2.8) return s; return null; },
    take(s) { const why = blocked(s.id); if (why) { onMessage(why); return; } s.taken = true; s.m.visible = false; n++; status.give('selo de geada'); onMessage(`Selo recolhido (${n}/${config.portao.selosNecessarios}).`); },
    tryOpen() { if (gate.isOpen()) return 'O caminho está livre. Cuidado com as sentinelas.'; if (n < Math.min(config.portao.selosNecessarios, seals.length)) return `O gelo não cede. Faltam selos: ${this.hint()}`; gate.open(); return 'Os selos brilham e o portão levadiço começa a subir.'; },
    free() { if (freed) return 'As celas já estão vazias.'; if (!status.state.inventario['chave das celas']) return 'Trancado. O carcereiro leva a chave na cintura.'; freed = true; status.warm(200); status.give('gratidão dos rebeldes'); return 'Você rompe os cadeados. "O Regente teme o fogo", avisam.'; },
    prisonersFree: () => freed,
    snapshot: () => ({ selos: seals.filter((s) => s.taken).map((s) => s.id), portao: gate.isOpen(), soltos: freed }),
    restore(d) { n = 0; for (const s of seals) { s.taken = d.selos.includes(s.id); s.m.visible = !s.taken; if (s.taken) n++; } if (d.portao) gate.open(); freed = d.soltos; },
    update(dt) { time += dt; for (const s of seals) { s.m.rotation.set(Math.PI / 2, 0, time * 1.4); s.m.position.y = s.y + Math.sin(time * 2) * .12; } },
    dispose() { scene.remove(root); geo.dispose(); mat.dispose(); },
  };
}
