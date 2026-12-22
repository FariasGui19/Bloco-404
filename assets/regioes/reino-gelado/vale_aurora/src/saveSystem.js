// Progresso da região em JSON puro: guarde onde quiser (localStorage, servidor, save do seu jogo).
const VERSAO = 2;
export function createSave(region) {
  const { life, status, weather } = region;
  return {
    export: () => ({ versao: VERSAO, missao: life.quest.snapshot(), jornada: life.journey.snapshot(), prisao: life.prison.snapshot(),
      historia: life.lore.snapshot(), resistencia: life.resistance.snapshot(), ciclo: life.cycle.snapshot(), missoes: life.missions.snapshot(), regente: { enfraquecido: life.villain.state.enfraquecido, redimido: life.villain.state.redimido },
      jogador: { vida: status.state.vida, calor: status.state.calor, inventario: { ...status.state.inventario } },
      hora: weather.state.timeOfDay, clima: weather.state.weatherState }),
    /** Chame logo após mountRegion. Devolve false se os dados forem inválidos ou de outra versão. */
    import(d) {
      if (d?.versao !== VERSAO || !d.missao || !d.jornada || !d.prisao || !d.jogador) return false;
      life.quest.restore(d.missao); life.journey.restore(d.jornada); life.prison.restore(d.prisao);
      life.villain.restore(d.regente ?? {}); life.lore.restore(d.historia ?? {}); if (d.resistencia) life.resistance.restore(d.resistencia); if (d.missoes) life.missions.restore(d.missoes); if (d.ciclo) life.cycle.restore(d.ciclo);
      status.state.vida = d.jogador.vida; status.state.calor = d.jogador.calor; status.state.inventario = { ...d.jogador.inventario };
      weather.setTime(d.hora); weather.setWeather(d.clima);
      return true;
    },
  };
}
