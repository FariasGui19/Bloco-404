# Reino Geleca v11 (Bloco 404): superfície + subterrâneo

## Como abrir
- **`reino-geleca-subterraneo-3d.html`**: arquivo único, abre com duplo clique (precisa de internet só para three r160 e JSZip).
- **Zip exportado** (`exemplo-index.html` + `modulos/`): versão modular; sirva a pasta por HTTP (`npx serve .`).
- **Exportar GLB + módulos** gera `reino-geleca-subterraneo-pacote.zip` (3 `.glb`, módulos, exemplo, `LEIA-ME.md`, `LORE.md`). Erros aparecem numa caixa vermelha.
- Controles: WASD, Espaço, Shift, mouse, **[E]** interagir/ler/trocar, **[F]** atacar. Seletores de clima, evento, "ir para" e qualidade; painel de **Missões** e **Previsão** do tempo na tela.

## Módulos (`modulos/`)
`regionConfig.reinoGeleca.js` · geração: `builderKit.js`, `regionDetails.js`, `regionStory.js` (castelo, cenas de história, estruturas simples), `regionBuilder.js` · simulação: `weatherSystem.js`, `lifeAndRoutinesSystem.js`, `eventsSystem.js`, `activitiesSystem.js`, `audioSystem.js` · dados: `loreData.js` · `sceneLoaderAndMount.js`.

## Integração
```js
const region = mountRegion({ scene, glbUrl: { superficie: '...glb', subterraneo: '...glb' }, config, playerRef, lights });
await region.ready;            // glbUrl = null usa a geração procedural
// por frame: playerRef.yaw = suaCameraYaw; region.update(dt)
// no clique do usuário: region.audio.start()
// region.interact(), region.attack(), region.groundAt(x,y,z), region.blocked(pos,dx,dz)
// region.transition('subterraneo'|'superficie'), region.respawn(), region.teleport(nomeAncora), region.pois()
// region.setQuality('baixa'|'media'|'alta')      // partículas, chuva e raio de simulação/visibilidade dos seres
// region.weather.state (hour, temp, wet, fx, forecast, shake, overload...), .setClimate(layer,i), .names(layer)
// region.events.trigger(id) / .list(layer) / .testEvent() / .state.auto
// region.activities.state.list[layer]  → missões ativas {text, prog, need, rw}; .board(layer), .reroll(layer)
// region.bus.on('dano'|'abate'|'coleta'|'evento'|'fim_evento'|'quest'|'lore'|'caca'|'trovao'|..., fn)  // '*' recebe tudo
```
`playerRef = { position, velocity?, yaw? }` (o módulo adiciona hp/maxHp/inv). `lights = { sun, hemi }`. Só uma camada é simulada por vez; o clima das duas evolui em segundo plano.

## O que há de novo (v11)
- **Castelo Geleca** (plataforma de 100 m): muralha com 3 portões e torres, 8 torres de gota, salão central com pista e DJ, e 8 salas: Audiências, Armaria, Quartel, Cozinha/Refeitório, Biblioteca (mural da história em 5 cenas), Calabouço, Tesouro (vitrines e relíquia), Jardim de esporos com a estátua da Primeira Geleca. ~30 guardas com postos, rondas, treino e combate contra monstros. Estruturas simples: escola, templo do lodo, casa da cura, estufa, lavanderia, cápsulas criogênicas no bunker.
- **História por objetos (não só texto):** comboio de evacuação congelado, esqueletos de operador/astrônomo, parquinho, ônibus escolar, memorial com marco 404, contenção da cratera (cerca quebrada, tubulações, barris vazando, cabine), contêineres, torre d'água, mural e vitrines no castelo e **12 relíquias coletáveis** (crachá, fita, ursinho, aliança, mapa, chave; chip da coroa, disquete, frasco de gel, medalha, desenho, primeira esfera) que contam a história ao serem pegas.
- **Fauna nova:** coiote mutante, cobra de areia (emboscada), tartaruga blindada; axolote de lodo, cervo-cogumelo, enguia luminosa. **Ecossistema:** predadores caçam presas (escorpião/coiote/cobra → lagarto/rato/escaravelho), presas fogem, restam carcaças que atraem necrófagos, populações renascem sozinhas; fauna reage a relâmpago, redemoinho, verme, tremor e alarmes; bolhas vão para a festa; morcegos saem da cratera ao entardecer.
- **Rotinas:** crianças vão à escola e brincam; anciãos no templo e na arena; guardas de posto/ronda/treino; banquete real; cidadãs produzem esferas nas lagoas; mercadoras trocam esferas por vida.
- **Clima:** transições suaves, **previsão** com 20 s de aviso (vento sobe antes), reação cruzada entre camadas (chuva ácida → goteiras; sobrecarga → cratera borbulha; festa/sobrecarga → som sobe pela cratera).
- **Eventos novos:** migração de bestas, suprimentos caídos, revoada de morcegos, banquete real, colheita de esferas, treinamento dos guardas (somando aos anteriores).
- **Atividades autônomas:** 3 missões por camada sempre ativas (derrotar, coletar, ler, observar espécies, abrigar-se na tempestade, pescar, dançar, trocar, visitar mirantes/audiência, vencer duelo), geradas e renovadas sozinhas; quadros de missão (E) na superfície e no castelo; audiência com a rainha renova os desafios.
- **Leveza:** partículas de efeitos em 1 draw call, materiais compartilhados, simulação em baixa frequência e ocultação de seres distantes, nível de qualidade ajustável, todos os cenários mesclados.

## Nomes no `.glb`
Grupos `colisao_chao`, `colisao_parede` (proxies; o loader os oculta), `decoracao_visual`, `decoracao_visual_vidro`; meshes `sway_*`, `spin_*`, `lagoas_viscosas`, `muralha_*`, grupos `tanque_n`. Âncoras `ancora_*` com `userData {radius, species, type, eventId}`: `spawn`, `transicao_*`, `agua_n`, `abrigo_n`, `casa_n`, `mirante[_2]`, `fauna_<especie>_<n>`, `coleta_<esfera|sucata|ovo|reliquia>_<n>`, `evento_<nome>` (`type:'evento'` interativa; `'ponto'` referência), `lore_<id>`, `ponto_<pesca|mercado|guarda|arena|brincar|oasis|ronda|vagalume|banquete|treino|escola|templo|cura|estufa|lavanderia>_n`.

Lore: `LORE.md` e `modulos/loreData.js`. Parâmetros: `modulos/regionConfig.reinoGeleca.js`.
