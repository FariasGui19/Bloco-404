// Contexto compartilhado de construção: sacos de triângulos por material, âncoras, nós de rota, objetos dinâmicos e LOD.
import { Bag, Chunked, box, cyl, cone, prism, ngon, rect, rng, mul, hex, flameBlade, blob, pane, floorTiles } from './geo.js';

export function criarCtx(terr) {
  const CELL = 170;
  const ctx = {
    terr, H: (x, z) => terr.height(x, z), rnd: rng(404),
    chao: new Chunked(CELL),      // pisos/escadas/rampas/pontes (além dos tiles de terreno)
    parede: new Chunked(CELL),    // proxies de colisão
    deco: new Chunked(CELL),      // visual opaco (material basalto)
    brasa: new Chunked(CELL),     // visual emissivo (material brasa, sem iluminação)
    vidro: new Bag(),             // janelas/frestas/cristais (material vidro)
    lavaMeshes: [],               // { id, bag, baseY }
    anchors: [], dyn: [], rotas: new Map(), lodSolid: new Bag(), lodGlow: new Bag(),
    cores: {},
  };

  ctx.A = (name, x, y, z, data = {}) => { ctx.anchors.push({ name, x, y, z, data }); return ctx.anchors[ctx.anchors.length - 1]; };
  // nó de rota (grafo de caminhos dos habitantes). links = ids vizinhos (bidirecional).
  ctx.R = (id, x, z, y = null, links = []) => {
    const yy = y == null ? ctx.H(x, z) : y;
    ctx.rotas.set(id, { id, x, y: yy, z, links: new Set(links) });
    return id;
  };
  ctx.L = (...ids) => { for (let i = 0; i < ids.length - 1; i++) { const a = ctx.rotas.get(ids[i]), b = ctx.rotas.get(ids[i + 1]); if (a && b) { a.links.add(b.id); b.links.add(a.id); } } };

  // sólido visual + proxy de colisão (mesmo volume). o.noCol desliga o proxy; o.colH altera a altura do proxy.
  ctx.solid = (x, y, z, w, h, d, col, o = {}) => {
    box(ctx.deco.at(x, z), x, y, z, w, h, d, col, o);
    if (!o.noCol) box(ctx.parede.at(x, z), x, y, z, w, o.colH ?? h, d, [1, 1, 1], { rot: o.rot || 0, cap: true, jit: 0, ao: 1 });
  };
  ctx.col = (x, y, z, w, h, d, o = {}) => box(ctx.parede.at(x, z), x, y, z, w, h, d, [1, 1, 1], { rot: o.rot || 0, jit: 0, ao: 1 });
  ctx.colCyl = (x, y, z, r, h, seg = 6) => prism(ctx.parede.at(x, z), { x, y, z, h, poly: ngon(seg, r), col: [1, 1, 1], jit: 0, ao: 1 });
  ctx.pillar = (x, y, z, r, h, col, o = {}) => {
    prism(ctx.deco.at(x, z), { x, y, z, h, poly: ngon(o.seg || 6, r), s0: o.s0 ?? 1, s1: o.s1 ?? 1, col, ao: o.ao ?? 0.7, jit: o.jit ?? 0.06 });
    if (!o.noCol) ctx.colCyl(x, y, z, r, o.colH ?? h, o.seg || 6);
  };
  // fresta incandescente (vidro)
  ctx.slit = (x, y, z, w, h, rot, a = hex(0xff5a14), b = hex(0xffc04a)) => pane(ctx.vidro, x, y, z, w, h, rot, a, b);
  // chama decorativa: lâmina de basalto + ponta brilhante
  ctx.blade = (x, y, z, r, h, lean = [0, 0], curl = [0, 0], o = {}) => {
    const cb = o.base || hex(0x24161c), cm = o.mid || hex(0x7a2a1a), ct = o.tip || hex(0xffa23a);
    flameBlade(ctx.deco.at(x, z), ctx.brasa.at(x, z), x, y, z, r, h, lean, curl, cb, cm, ct, { seg: o.seg || 4, seed: o.seed || 0 });
  };
  // braseiro: bacia de basalto + fogo (3 línguas)
  ctx.braseiro = (x, y, z, s = 1, o = {}) => {
    const D = ctx.deco.at(x, z), G = ctx.brasa.at(x, z), bc = hex(0x30262c);
    prism(D, { x, y, z, h: 1.1 * s, poly: ngon(6, 0.35 * s), s0: 1, s1: 1.0, col: bc, ao: 0.7 });
    prism(D, { x, y: y + 1.1 * s, z, h: 0.7 * s, poly: ngon(8, 0.35 * s), s0: 1, s1: 1.9, col: bc, top: hex(0x4a3a40), ao: 0.8 });
    prism(G, { x, y: y + 1.78 * s, z, h: 0.12 * s, poly: ngon(8, 0.62 * s), col: hex(0xff8a2a), top: hex(0xffc860), ao: 1, jit: 0 });
    const r = ctx.rnd;
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + r() * 0.6, ox = Math.cos(a) * 0.2 * s, oz = Math.sin(a) * 0.2 * s;
      prism(G, { x: x + ox, y: y + 1.85 * s, z: z + oz, h: (1.0 + r() * 0.7) * s, poly: ngon(4, 0.26 * s, 0.7), s1: 0, l1: [ox * 0.4, oz * 0.4], col: hex(0xff6a1a), top: hex(0xffd070), ao: 0.9, jit: 0.02 });
    }
    if (!o.noCol) ctx.colCyl(x, y, z, 0.5 * s, 1.9 * s, 6);
    if (o.anchorLuz) ctx.A(o.anchorLuz, x, y + 2, z, { type: 'luz' });
  };
  // objeto dinâmico (balança com o vento): geometria local em torno do pivô
  ctx.dynObj = (name, px, py, pz, build, sway, glow = false) => {
    const bag = new Bag(); build(bag, [px, py, pz]);
    ctx.dyn.push({ name, pos: [px, py, pz], bag, sway, glow });
  };
  // bandeira pendurada (pivô no topo)
  ctx.bandeira = (name, x, y, z, w, h, rot, col, emblem, sway = { amp: 0.14, axis: 'z', freq: 1.3 }) => {
    ctx.dynObj(name, x, y, z, (bag, p) => {
      const c = Math.cos(rot), s = Math.sin(rot), L = (u, v) => [p[0] + (u * c), p[1] + v, p[2] - (u * s)];
      const N = 5;
      for (let i = 0; i < N; i++) {
        const v0 = -h * i / N, v1 = -h * (i + 1) / N, k = 1 - i * 0.05;
        const a = mul(col, k), b = mul(col, k - 0.05);
        const hw = w / 2 * (i === N - 1 ? 0.6 : 1);
        const hw0 = w / 2 * (i === N - 2 ? 1 : 1);
        bag.quad(L(-hw0, v0), L(hw0, v0), L(hw, v1), L(-hw, v1), a, a, b, b);
        bag.quad(L(-hw0, v0), L(-hw, v1), L(hw, v1), L(hw0, v0), a, b, b, a);
      }
      const e = emblem || hex(0xffc040), m = -h * 0.42;
      bag.quad(L(0, m + w * 0.22), L(w * 0.18, m), L(0, m - w * 0.22), L(-w * 0.18, m), e);
      bag.quad(L(0, m + w * 0.22), L(-w * 0.18, m), L(0, m - w * 0.22), L(w * 0.18, m), e);
    }, sway);
  };
  ctx.lanterna = (name, x, y, z, drop = 1.6, sway = { amp: 0.1, axis: 'x', freq: 1.9 }) => {
    ctx.dynObj(name, x, y, z, (bag, p) => {
      bag.quad([p[0] - .02, p[1], p[2]], [p[0] + .02, p[1], p[2]], [p[0] + .02, p[1] - drop, p[2]], [p[0] - .02, p[1] - drop, p[2]], hex(0x222020));
      prism(bag, { x: p[0], y: p[1] - drop - 0.9, z: p[2], h: 0.9, poly: ngon(6, 0.35), s0: 0.7, s1: 1, col: hex(0xff9a2a), top: hex(0xffe090), ao: 1, jit: 0.02 });
      prism(bag, { x: p[0], y: p[1] - drop, z: p[2], h: 0.3, poly: ngon(6, 0.42), s1: 0, col: hex(0x4a2a24), ao: 1 });
    }, sway, true);
  };
  // LOD helpers
  ctx.lodTower = (x, y, z, r, h, col = hex(0x2b2530), seg = 5, flame = 0) => {
    prism(ctx.lodSolid, { x, y, z, h, poly: ngon(seg, r), s1: 0.85, col, ao: 0.8, jit: 0 });
    if (flame) prism(ctx.lodGlow, { x, y: y + h, z, h: flame, poly: ngon(4, r * 0.55), s1: 0, col: hex(0xff7a1f), top: hex(0xffd070), ao: 1, jit: 0 });
  };
  ctx.lodBox = (x, y, z, w, h, d, col = hex(0x2b2530)) => box(ctx.lodSolid, x, y, z, w, h, d, col, { ao: 0.8, jit: 0 });
  return ctx;
}
