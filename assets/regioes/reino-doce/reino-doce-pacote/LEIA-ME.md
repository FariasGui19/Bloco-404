# Reino Doce: pacote para o seu jogo (Three.js)

## Arquivos
- `reino_doce.glb` (gerado pelo botão "Exportar GLB + módulos" do preview)
- `modulos/regionConfig.reinoDoce.js`: parâmetros da região (tudo ajustável aqui)
- `modulos/weatherSystem.js`: hora do dia, clima, chuva, vento, lago, umidade/abrigo
- `modulos/lifeAndRoutinesSystem.js`: fauna (coelho, caracol, pássaro, borboleta, abelha, sapo, peixe) com rotinas
- `modulos/crowdSystem.js`: habitantes doces (14 tipos) com rotina por hora, colisão, chuva, pânico e diálogo
- `modulos/vegetationSystem.js`: árvores doces variadas (6 tipos) com balanço ao vento
- `modulos/worldEventsSystem.js`: fogos, estrela cadente, fantasma, balões, carrinho de sorvete, confete, sinos, névoa/fogos-fátuos do cemitério
- `modulos/transportSystem.js`: vagonetes no tubo e trem da estação (horário)
- `modulos/lawSystem.js`: soldados (turnos dia/noite), prisões, calabouço e Noite dos Zumbis de Bala
- `modulos/interiorSystem.js`: interiores pequenos como mapas à parte (Padaria, Sorveteria, Laboratório da cidade)
- `modulos/loreSystem.js` + `modulos/loreData.reinoDoce.js`: códice, murais e falas por situação (história, facções, rivalidades, segredos, 17 personagens nomeados)
- `modulos/audioSystem.js`: áudio procedural (ambientes, música generativa por clima/hora/sala, efeitos espacializados, passos por superfície)
- `modulos/socialEventsSystem.js`: protesto dos Azedos, rito de Hortelã, Concurso do Bolo Real
- `modulos/interiorsData.reinoDoce.js`: dados de 9 interiores (Padaria, Sorveteria, Laboratório, Taverna, Hospital, Museu, Chocolateria, Quartel, Calabouço)
- `modulos/eventsSystem.js`: eventos aleatórios dos laboratórios (castelo e praça) e easter eggs
- `modulos/gateSystem.js`: portão animado + transição (fade e troca de mapa)
- `modulos/giantsSystem.js`: Guardiões de Goma animados
- `modulos/sceneLoaderAndMount.js`: `mountRegion(...)`, `mountFromRoot(...)`, `createBus()`
- `exemplo-main.js`: uso mínimo (importmap: `three` e `three/addons/`)

## Mapa à parte (carrega só ao entrar)
Veja `exemplo-main.js`: o mapa principal contém só o portão (`createGateSystem`); o reino é montado em `hooks.swap('inside')` com `mountRegion` e descartado com `region.dispose()` em `swap('outside')`. Durante a troca, `gate.state.fade` e `gate.state.phase === 'swap'` guiam o seu fade/tela de carregamento; `gate.setProgress(p)` alimenta a barra.

## Como plugar
```js
const region = await mountRegion({ scene, glbUrl, config: regionConfig, playerRef, lights: { sun, hemi },
  hooks: { swap: async (to) => { /* 'inside' | 'outside': carregue/descarte o mapa e posicione o jogador */ } } });
// loop: region.update(dt);     // seu overlay de fade: region.gate.state.fade (0..1)
// E perto do portão: if (region.gate.state.near) region.gate.interact();
// saiu do mapa: region.setActive(false);  // pausa fauna/habitantes/eventos;  region.dispose() libera tudo
```
Mapa à parte: monte só o portão no mapa principal com `config.systems = { gate: true, crowd:false, events:false, giants:false }`
(ou use `createGateSystem` direto) e chame `mountRegion` dentro de `hooks.swap('inside')`.

## Eventos dos laboratórios (interferem no reino todo)
Laboratório da Princesa Jujuba (castelo): bolhas, fumaça, **explosão**, **alarme**, **queda de energia**, **névoa verde**, **experimento arco-íris**. Laboratório da cidade (praça): vapor colorido, chuva de doces, gosma que escapa, explosão, queda de energia. Efeitos: avisos na tela (`announce`), habitantes se abrigam ou fogem, guardas correm ao laboratório, bichos fogem, tinta no céu, luzes apagam (`events.state.blackout`). Teste com `region.events.trigger('castelo'|'praca', tipo)`.

## Lore e códice
`region.lore`: `state.count/total`, `list()` (agrupado por categoria), `talk(ctx)`, `unlock(id)`, `serialize()/restore(obj)` para o seu save. Segredos só liberam quando os pré-requisitos já foram descobertos. Edite tudo em `loreData.reinoDoce.js` (formato documentado no topo). Eventos `lore_found` no barramento.

## Áudio
`region.audio.start()` após um clique; `setVolume('master'|'music'|'sfx'|'amb', v)`, `setMusic(on)`, `step(superfície)` (grass, stone, wood, candy, snow, carpet), `play(tipo,{x,z})`. A música muda por clima, hora, alarme e interior.

## Interiores
Porta: `ancora_porta_<id>`. `region.interior.state.nearDoor` indica quando oferecer "Entrar"; `region.interior.enter(id)` faz fade, monta a sala (x = 4000+), e `exit()` descarta tudo. Use `state.fade` no seu overlay e `hooks.interior.onEnter/onExit` para trocar câmera/controles.

## Eventos do barramento (`region.bus.on(nome, fn)`)
`announce {text,kind}`, `shelter_all {dur}`, `alarm_on {x,z,dur}`, `hazard {x,z,r}`, `blackout {dur}`, `tint {hex,amt,dur}`, `sfx {kind}`, `shake {amp,dur}`, `lab_event {lab,kind}`, `lab_explosion {x,z,r}`, `alarm`, `gate_open`, `easter {id,count}`, `easter_all`.

## Nomes esperados no .glb (prefixos; se faltar, usa `config.fallback` e avisa no console)
| Nome | Uso | userData |
|---|---|---|
| `colisao_chao` | terreno visível, fundação fechada abaixo de y=0 | `radius` |
| `colisao_parede` | proxies de colisão (escondidos ao montar) | `circles: [[x,z,r],...]` |
| `decoracao_visual` | cenário mesclado por material | |
| `ancora_spawn` / `ancora_spawn_fora` | início dentro / fora do portão | |
| `ancora_portao` | portão (o módulo cria a malha) | `width`, `height`, `openAngle`, `yaw` |
| `ancora_gigante_esq/dir` | gigantes da entrada | `yaw` |
| `ancora_agua_*` | lagos/fontes | `radius`, `surface:false` |
| `ancora_abrigo_*` | telhados/beirais (Y = telhado); `casa_*` = casas, o resto = lojas | `radius` |
| `ancora_praca` | centro de passeio dos habitantes | `radius` |
| `ancora_patrulha_*` | pontos de ronda dos guardas | |
| `ancora_lab_castelo` / `ancora_lab_praca` | janela/cúpula dos laboratórios (Y = centro) | `yaw` |
| `ancora_easter_*` | segredos | `id`, `text` |
| `ancora_fauna_<especie>_<n>` / `ancora_fauna_comida_<n>` | zonas de fauna / comida | `species`,`radius` / `type:'food'` |
| `ancora_mirante` | ponto alto | |
| `ancora_tubo_inicio/fim` | extremidades do tubo (Y = centro) | |
| `ancora_trilho_inicio/fim` | trilhos (início = estação) | |
| `ancora_vegetacao_*` | zonas de árvores | `radius`, `count`, `types` (ex.: `cotton,gumdrop`) |
| `ancora_trilha_*` | trilha (árvores evitam; carrinho de sorvete segue) | |
| `ancora_cemiterio` | centro do cemitério (névoa, fantasma) | `radius` |
| `ancora_castelo_topo` | origem dos fogos de artifício | |
| `ancora_posto_guarda_*` | postos dos guardas de dia | `yaw` |
| `ancora_easter_*` (efeito) | `userData.effect`: `confete`, `fantasma`, `balloons`, `carrinho`, `doces`, `estrela`, `fogos`, `feira` (mundo) ou `boom`, `blackout`, `fog`, `rainbow`, `slime` (laboratórios) | |
| `ancora_quartel` / `ancora_calabouco` / `ancora_rota_soldados_*` | quartel, porta do calabouço e rota dos soldados | `radius` (quartel) |
| `ancora_porta_<id>` | porta de interior (`userData.interior`, `name`) | |
| `ancora_mural_<id>` | murais de avisos (`userData.board`: praca, quartel, castelo, cemiterio, estacao) | `board` |
| `ancora_beco` | Beco Azedo (Liga dos Azedos à noite) | |
| `ancora_taverna` | taverna (povo vai à noite) | `radius` |

## Ajustes rápidos (`regionConfig.reinoDoce.js`)
- Clima: `weather.states` agora inclui `snow` (neve de algodão doce); entardecer/amanhecer coloridos automáticos
- `intensity`: `events` (0 pausa), `rain`, `wind`, multiplicadores em tempo real (altere `regionConfig.intensity.*`)
- `law`: `soldiers`, `jailSec`, `shifts`, cooldowns de ladrão/briga/sonâmbulo/zumbis
- `interiors`: dados das salas (itens, bloqueios, pontos de interação); `region.interior.enter(id)` / `activate(hotspot)`
- `systems`: liga/desliga crowd, events, gate, giants, vegetation, world, transport
- `transport`: `cartEverySec`, `cartSpeed`, `trainHours`, `trainSpeed`, `dwellSec`
- `vegetation`: `density`, `types`, `sway`, `trailClear`
- `world.events.*.cooldown`, `world.bells`
- `crowd`: `count`, `guards`, `kids`, `schedule` (acordar, trabalho, almoço, volta, social, casa), `speed`
- `events.labs.*.cooldown` (segundos entre eventos), `nightBoost`
- `gate`: `autoOpen`, `openSec`, `closeDelaySec`, `triggerRadius`, `fadeSec`
- `giants`: `lookRadius`, `waveRadius`
- Clima/água/vento/fauna: veja `weather.*` e `fauna.*`
