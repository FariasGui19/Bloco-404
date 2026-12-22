// Vida, calor e inventário do jogador. O jogo lê `state` e `speedFactor()`; nada de DOM aqui.
export function createPlayerStatus({ config, anchors, weather, onMessage }) {
  const c = config.jogadorStatus;
  const state = { vida: c.vida, calor: c.calor, nearFire: false, buff: 0, hurt: 0, inventario: {} };
  const fires = Object.keys(anchors).filter((n) => n === 'ancora_interacao_lareira' || n.startsWith('ancora_tocha')).map((n) => anchors[n].position);
  let respawn = false, warned = false;
  function update(dt, player) {
    const w = weather.state, p = player.position;
    state.nearFire = false;
    for (let i = 0; i < fires.length; i++) if (p.distanceToSquared(fires[i]) < (i === 0 ? c.raioFogo ** 2 : 6)) { state.nearFire = true; break; }
    let delta = 0;
    if (state.nearFire) delta = c.ganhoFogo;
    else if (w.sheltered) delta = c.ganhoAbrigo;
    else if (w.temperature > 0) delta = .5 - w.wetness * c.perdaMolhado;
    else delta = -(-w.temperature * c.perdaFrio + w.windStrength * c.perdaVento + w.wetness * c.perdaMolhado) * .35;
    if (delta < 0 && state.buff > 0) delta *= .35;
    state.buff = Math.max(0, state.buff - dt); state.hurt = Math.max(0, state.hurt - dt);
    state.calor = Math.max(0, Math.min(c.calor, state.calor + delta * dt));
    if (state.calor < 25 && !warned) { warned = true; onMessage('Você está congelando. Procure fogo ou abrigo.'); } else if (state.calor > 40) warned = false;
    if (state.calor <= 0) state.vida -= c.danoCongelado * dt; else if (state.calor > 60) state.vida = Math.min(c.vida, state.vida + dt);
    if (state.vida <= 0) faint();
  }
  function faint() { state.vida = c.vida; state.calor = c.calor; respawn = true; onMessage('Você desmaiou e foi levado de volta à entrada do vale.'); }
  return {
    state, update,
    damage(n, who) { state.vida -= n; state.hurt = .5; onMessage(`Um ${who} atacou! (-${n})`); if (state.vida <= 0) faint(); },
    warm(seconds) { state.buff = Math.max(state.buff, seconds); state.calor = Math.min(c.calor, state.calor + 30); },
    give(item, n = 1) { state.inventario[item] = (state.inventario[item] ?? 0) + n; },
    speedFactor: () => (state.calor < 25 ? .65 : 1) * (state.hurt > 0 ? .8 : 1) * (1 - weather.state.exposure * .3),
    /** true uma única vez depois de desmaiar: o jogo deve levar o jogador ao spawn. */
    consumeRespawn() { const r = respawn; respawn = false; return r; },
  };
}
