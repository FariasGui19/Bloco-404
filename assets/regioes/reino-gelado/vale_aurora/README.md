# Vale da Aurora (região original de gelo)

## Arquivos
- assets/vale_aurora.glb — 400 x 400 m, 1 un = 1 m, ~148 mil triângulos, 19 draws de cenário, ~8,5 MB, usa KHR_mesh_quantization, fundação fechada até y=-22
- src/regionConfig.valeAurora.js, weatherSystem.js, lifeAndRoutinesSystem.js, sceneLoaderAndMount.js
- src/characterFactory.js (modelos), eventsSystem.js (eventos), ambienceSystem.js (tochas, fumaça, brilhos), embeddedTextures.js (texturas sem URL blob), particles.js
- Copie a pasta src/ inteira. Também usa three/addons/utils/BufferGeometryUtils.js
- index.html + preview.js — preview modular (precisa de servidor: `npx serve .` ou `python3 -m http.server`)
- preview_unico.html — tudo embutido, abre com duplo clique (precisa de internet para o Three.js 0.165)
- tools/gerar_glb.py (numpy + Pillow) e tools/montar_preview.py — regeneram o .glb e os previews

## Como plugar
Requer `three` e `three/addons/` resolvidos por bundler ou import map.

```js
import config from './src/regionConfig.valeAurora.js';
import { mountRegion } from './src/sceneLoaderAndMount.js';

const region = await mountRegion({
  scene, config, playerRef: camera,        // playerRef: Object3D com .position
  glbUrl: './assets/vale_aurora.glb',
  onMessage: (texto) => hud.mostrar(texto),
});
// no SEU loop (a região não cria requestAnimationFrame):
region.collide(posicaoDosPes);             // empurra para fora das paredes (y = altura atual dos pés)
posicaoDosPes.y = region.walkHeight(posicaoDosPes.x, posicaoDosPes.z, posicaoDosPes.y); // dentro do refúgio use y = 0.02
region.update(delta);
// interação
region.life.nearest(camera)?.label;  region.life.interact(camera);
// troca de zona
region.dispose();
```
Atenção: a região altera `scene.fog` e `scene.background` (restaurados no dispose) e adiciona as próprias luzes.
Se o seu jogo já tem sol/hemisférica, desligue-as enquanto a região estiver montada.

## Nomes esperados no .glb
| Nome | Uso | Se faltar |
|---|---|---|
| colisao_chao (extras grade, tamanho) | altura do terreno | raycast; sem o nó, y=0 |
| colisao_parede (filhos cubo) | Box3 de colisão, ocultos | sem colisão |
| decoracao_visual | só visual | nada |
| ancora_spawn | nascimento | config.spawn |
| ancora_agua (raio) | lago | config.agua |
| ancora_abrigo_* (largura, profundidade, altura) | abrigo | config.abrigos |
| ancora_fauna_{lebre,raposa,rena,foca,coruja} | território | origem do mapa |
| ancora_npc_{cama,cozinha,estufa,salao,lenha,pesca,patio,mirante} | rotinas | ponto próximo à origem |
| ancora_interacao_{lareira,sino,telescopio,pesca,cama,diario,colheita} | interações | interação não aparece |
| colisao_piso (extras x0,x1,z0,z1,y0,y1,eixo) | escada e passadiços | só o térreo |
| ancora_tocha_*, ancora_fumaca_*, ancora_cristal_torre | chamas, fumaça, farol | sem o efeito |
| ancora_interacao_{trono,poco,fonte}, ancora_npc_{portao,biblioteca,poco} | extras | sem a interação / ponto padrão |
| ancora_mirante | marcador livre para o seu jogo | — |

## Ajustes (regionConfig)
- Clima: clima.estados (peso, precipitacao 0..1, vento m/s, neblina, temp, nuvem), duracaoHoras, particulas, tufos
- Fauna: fauna.densidade (multiplicador) e especies.*
- Água: agua.nivelBase, agua.variacao
- Vento: clima.estados.*.vento
- Dia: tempo.segundosPorDia (720 = 12 min) ; eventos.intervaloSegundos
- Rotinas e falas: habitantes[]
- As rotas dos habitantes e o interior (|x|<14, |z|<10) estão fixos em lifeAndRoutinesSystem.js e preview.js: mude junto se mover o refúgio.

## Limitações
Interior em um só andar (há escada para a muralha), personagens articulados por peças (sem esqueleto), sombras apenas no desktop (config.graficos.sombras), sem som.

## v3
Módulos novos (copie a pasta src/ inteira): hostileSystem.js, playerStatusSystem.js, audioSystem.js.

No seu loop, depois de region.update(delta):
```js
velocidade *= region.status.speedFactor();
const tp = region.life.takeTeleport();   // passagem secreta: coloque os pés em tp
if (region.status.consumeRespawn()) { /* leve o jogador a region.spawn */ }
region.status.state;                     // vida, calor, nearFire, buff, hurt, inventario
botaoSom.onclick = () => region.audio.start();   // precisa de um clique; liga/desliga
```
Parâmetros em regionConfig: jogadorStatus, hostis (densidade, ativo, especies, zonaSegura), passagens (requer: '', 'noite', 'tempestade'),
audio, habitantes[].falasClima, fauna.especies (novas: casco, pompom, traca).
Os modos musicais ficam em MOODS (audioSystem.js).

Âncoras novas: ancora_passagem_{biblioteca,cofre,gruta,cristais}, ancora_hostil_{espreitador,bruto,estilhaco},
ancora_fauna_{casco,pompom,traca}, ancora_interacao_{flor,reliquia,nucleo}, ancora_abrigo_cofre, ancora_luz_{cofre,cristais}.
Subsolo em y = -16; pisos abaixo de y = -5 em colisao_piso são tratados como subterrâneos.

## v4
Módulos novos: questSystem.js, villainSystem.js, environmentSystem.js, introCinematic.js (copie src/ inteira).

Abertura ao entrar no mapa:
```js
const intro = createIntro({ scene, camera, config, spawn: region.spawn });
// no loop, enquanto intro.active: intro.update(dt); region.update(dt); (não mova o jogador)
// intro.fade e intro.titleAlpha (0..1) servem para seu overlay; intro.skip() pula
```
Portão: region.life.quest (count, isOpen, seals) e region.gate. Chefe: region.life.villain.state.
Colisão do portão e escombros vale apenas via region.collide (chame no jogador).
Parâmetros: vilao, portao.selosNecessarios, abertura, hostis.zonaSegura (agora o acampamento).
Âncoras novas: ancora_portao, ancora_trono, ancora_acampamento, ancora_cama_0..4, ancora_selo_{gruta,lago,mirante},
ancora_interacao_{portao,acampamento,prisioneiro,caldeirao}, ancora_fauna_{boi,garca,esquilo}, ancora_hostil_sentinela,
ancora_luz_{lab,prisao}. Nó móvel: porta_portao (sem ele o bloqueio continua, só sem animação).
Não há salvamento: selos, prisioneiros e chefe reiniciam a cada mountRegion.

## v5 — a jornada
Etapas: pistas → 3 provas/selos → portão → soltar prisioneiros (gruta, à noite) → 3 braseiros → barreira cai → Regente.
HUD: region.life.journey.objetivo e region.life.journey.state (etapa, pistas, ...).
Config: jornada (objetivos, ordemNotas, ordemBraseiros, pistas, interferencias), prisioneiros, lago, vilao, hostis.especies (use projetil para atiradores).
Habilidades do chefe: PHASES e SKILLS em villainSystem.js. Lentidão do anel: region.life.villain.state.frozen > 0.
Módulos novos: journeySystem.js, prisonSystem.js, lakeSystem.js, projectiles.js.
Âncoras novas: ancora_pista_1..7, ancora_nota_{grave,medio,agudo}, ancora_braseiro_{lua,peixe,coroa}, ancora_barreira,
ancora_cela_0..2, ancora_fauna_{castor,morcego}, ancora_hostil_{arqueiro,diabrete,carcereiro}.

### Solução (spoiler)
Cristais da gruta: médio, grave, agudo. Lago: levar um peixe. Mirante: à noite. Braseiros: peixe, lua, coroa.

## v6
Módulos novos: shelterSystem.js (refúgios com lotação) e castleSystem.js (vida e eventos do castelo). Copie src/ inteira.
- Refúgios: âncoras ancora_refugio_<especie>_<n>; lotação em refugios.capacidadePadrao / refugios.especies.<especie>.capacidade.
  Estruturas: REFUGIOS em tools/gerar_glb.py. region.life.refuges.occupancy() mostra a ocupação. Morcegos descansam na própria caverna.
- Castelo: castelo.{eventos,intervaloSegundos,eventosAtivos,danoDesabamento,cristaisOrbitais,provocacoes};
  region.life.castle.trigger(nome, camera); some region.life.castle.getShake() ao tremor da câmera.
- Prisioneiros: prisioneiros[] (nome, falasPreso, noAcampamento, presente | segredo, agradecimento, falasLivre).
  É preciso a 'chave das celas' (derrote o carcereiro).
- Cômodos novos: quartel, forja, viveiro (pátio); salão dos espelhos e arquivo proibido (subsolo); quarta cela.
- Otimização: o cenário vem em setores (setor_castelo, setor_ext_n, setor_ext_s, setor_subsolo); superfície e subsolo
  nunca são desenhados juntos, e materiais parecidos foram fundidos. Cerca de 196 mil triângulos no total.
- Âncoras novas: ancora_interacao_{forja,quartel,viveiro,espelho,arquivo}, ancora_forja, ancora_cela_3, ancora_luz_{espelhos,arquivo}.

## v7
- Salvar progresso (saveSystem.js):
```js
const save = createSave(region);
save.import(dadosGuardados);      // logo após mountRegion
const dados = save.export();      // JSON puro: grave no seu save
```
Guarda selos, portão, prisioneiros e presentes, pistas, braseiros, barreira, vida, calor, inventário, hora e clima.
Não guarda: chefe derrotado, lacaios, animais e eventos em andamento.
- Minimapa opcional (minimap.js): createMinimap({ canvas, region, config }).draw(camera, yaw).
- Sons curtos: region.audio.sfx('aviso' | 'item' | 'dano') (já disparados pelas mensagens).
- Filhotes: fauna.filhotes.<especie>.

## v8 — Som

Tudo é gerado em WebAudio (`src/audioSystem.js`), sem nenhum arquivo de áudio. O loader já atualiza o som sozinho; no seu jogo só falta ligar com um clique:

```js
botao.onclick = () => region.audio.start();        // liga/desliga (o navegador exige um clique)
region.audio.setVolume('master', 0.6);             // 'master' | 'musica' | 'ambiente' | 'efeitos'
region.audio.sfx('sino');                          // dispara um efeito (lista em region.audio.names)
```

- **Clima:** vento e uivo seguem `windStrength`, com rajadas; tormenta soma um ronco grave; degelo ganha chiado de chuva; abrigo abafa tudo.
- **Lugar:** eco maior no subsolo e no salão; goteiras e morcegos embaixo; estalos ou água no lago; fogo perto de fontes de calor; martelo da forja.
- **Passos:** neve, gelo, madeira e pedra.
- **Vida:** vozes de animais por espécie, posicionadas à esquerda/direita e por distância; lobos à noite.
- **Corpo:** coração com vida baixa, respiração e dentes batendo com calor baixo.
- **Música:** 10 climas musicais (dia, noite, aurora, neve, tormenta, degelo, subsolo, castelo, combate, chefe). Ela abaixa nos momentos fortes.
- **Efeitos:** interações, selos, portão, barreira, eventos, habilidades do chefe e os três cristais da gruta, cada um com sua nota.
- **Ajustes:** `config.audio` em `regionConfig.valeAurora.js` (volumes, eco, limite de vozes, frequência e alcance da fauna, limites de vida/calor).

Para integrar, copie a pasta `src/` inteira. `audio.update(dt, { weather, life, status, anchors, player })` é chamado pelo loader.

No preview: **Ligar som**, painel **Mixagem** (4 volumes e a lista **Testar**).

## v9 — História, resistência e novos locais

**O passado do Regente.** Ilvar guardava o farol do vale. A irmã dele, Neva, se perdeu na Grande Nevasca, e a Coroa de Cristal cobrou a memória dele em troca de um mundo onde nada se apaga. Seis ecos contam isso (cabana, navio, memorial, primeiro farol, arquivo, cripta) e cada um enfraquece o Regente.

**Final alternativo (spoiler).** Com os 6 ecos, a lanterna de Neva surge na cripta. Na fase 3 da luta, erga a lanterna: o Regente é redimido de vez, os lacaios somem e o degelo chega.

**Locais novos:** posto e torre da Brasa, tronco oco → Toca da Brasa (subterrâneo), memorial → cripta (só à noite), navio preso, cabana em ruínas, ossada colossal, primeiro farol, três totens de vigia.

**A Brasa (`resistanceSystem.js`):** Veda, Rurik, Mimi e Tobe, com rotina entre toca e superfície, reação a nevasca e degelo, imprevistos (batida, ferido, fogueira, mensageiro) e quatro planos na mesa de guerra.

**Interferências (`interferenceSystem.js`):** olho no céu (abrigue-se; some ao derrubar os totens), granizo, eclipse, sopro do trono, tremor, cortejo de lanternas, canto sob o lago, caçada.

**Fauna nova:** pinguim, mamute, lince, cabra (com filhotes, vozes e refúgios). **Lacaios novos:** golem, cavaleiro, corvo, tecelã (deixa você lento). **Chefe:** estacas em linha e dreno de calor.

**Âncoras novas:** `ancora_eco_0..5`, `ancora_lanterna`, `ancora_totem_0..2`, `ancora_res_(mesa|fogo|oficina|porta|vigia|estrada|trilha|cama_0..3)`, `ancora_passagem_(oco|toca|memorial|cripta)`, `ancora_fauna_(pinguim|mamute|lince|cabra)`, `ancora_hostil_(golem|tecela|cavaleiro|corvo)`, `ancora_luz_(toca|cripta)`.

**Ajustes:** `config.historia`, `config.resistencia`, `config.interferencia` (`ativa`, `intervaloSegundos`, `danoGranizo`, `avisoOlho`).

**Integração:** copie `src/` inteira e o novo `.glb`. `createSave` já guarda ecos, planos, totens e o final. `life.trigger(nome, player)` aceita também os nomes das interferências e `brasa:<imprevisto>`.

**No preview:** "Ir para" tem os locais novos e "Evento" tem as interferências.

## v10 — Confiança, chefe final e mundo vivo

- **Resistência:** senha do tronco oco (anotação no acampamento), 5 tarefas (Tobe, Rurik, Mimi, Veda x2) que dão confiança, e 6 planos que exigem confiança crescente (`missionSystem.js`): Mantimentos, Cegar os Olhos, Memória do Vale, Altares de Vigília (defender chamas), Lança de Brasa, Noite da Brasa.
- **Chefe:** 40 de vida, 4 fases, só leva dano com a Lança de Brasa (véu de gelo). Habilidades novas: inverno (fuja para o círculo dourado), orbes, grilhões.
- **Novos locais:** enfermaria e sala de treino na Toca, bastião do Arauto (mini-chefe com o sinete), 3 altares, marcos, acampamentos e lampiões. 14 anotações de pista pelo mapa (`ancora_diario_N`).
- **Fantasmas (`ghostSystem.js`):** memorial à noite, farol na tempestade, navio no degelo/nublado, Neva sob a aurora.
- **Animais:** pássaros pousam e dobram as asas (sem ficar parados no ar), gestos ociosos, filhotes brincam.
- **Som:** músicas "resistência" e "fantasma", vozes e bigorna na Toca, sons de altar, inverno, orbes etc.
- Save versão 2 (saves antigos são recusados). Copie `src/` inteira e o novo `.glb`.

## v11/v12 — Lapidação (sem habilidades de jogador)

O mapa não define habilidades do jogador: o seu jogo cuida disso. Aqui há só habilidades de NPCs.

- **Lacaios (`hostileSystem.js`):** espreitador (uivo que chama o bando), sentinela e vigia (escudo que bloqueia o próximo golpe), arqueiro (tiro triplo), bruto e golem (pisão), diabrete (piscar para perto de você), cavaleiro e estilhaço (investida), corvo (mergulho), tecelã (teia que deixa lento), Arauto (convoca guardas).
- **Resistência:** habilidades de campo quando um lacaio se aproxima (Veda golpeia, Rurik atordoa, Mimi atira de longe, Tobe cega com pó de brasa) e apoio na luta final (`config.apoioBrasa`).
- **Regente:** novas habilidades geada do chão (deixa lento) e céu de cristal; ataca mais rápido em tempestade e à noite; "hesitar" com 3+ ecos; aura muda quando o primeiro farol é reacendido.
- **Rotinas da Brasa:** enfermaria, despensa, treino, almoço, jantar coletivo, ronda, conversas em dupla, e portas internas da Toca (zonas separadas por portas em x = -29).
- **Locais:** despensa da Toca, navio preso reformado (carga, lanterna, cabine, figura de proa), candelabro de cristal e marcas nas celas no castelo, gaveta atrás do trono.
- **Interações novas:** `res_despensa`, `navio_diario`, `navio_porao` (óleo de farol), `farol` (reacender o primeiro farol enfraquece o Regente e deixa o feixe aceso), `celas_marcas`, `trono_oculto`, `candelabro`. O `config.missoes` tem 28 pistas.
- **Clima/eventos:** novo clima `bruma` (ativa fantasmas), eventos `bruma`, `chuva_de_brasas` e, na Brasa, `ronda` e `sinal` (`brasa:ronda`, `brasa:sinal`).
- **Som:** sons para cada habilidade nova, farol aceso, bruma e chuva de brasas.
- Novas âncoras: `ancora_interacao_(navio_diario|navio_porao|farol|res_despensa|celas_marcas|trono_oculto|candelabro)`, `ancora_res_(enfermaria|treino|despensa)`.

## v13 — Upgrade da base da Brasa

- **8 membros, cada um com jeito próprio:** além de Veda, Rurik, Mimi e Tobe, entram **Pira** (cozinheira idosa), **Juno** (criança mensageira, rápida e pequena), **Bruna** (engenheira de armadilhas) e **Odo** (ex-guarda do Regente, grande, guarda a porta à noite). Cada um tem rotina, velocidade, tamanho, voz e falas por clima/hora (`resistance.personalities`) e uma habilidade de campo (caldo fervente, bola de neve, armadilha de mola, quebra de guarda).
- **Base ampliada:** sala nova a oeste da sala comum (despensa e refeitório, com mesa, prateleiras e lápide), 8 camas, panela e bancos junto ao fogo, quadro de tarefas, e um posto de superfície completo (3 tendas, fogueira, sino, arsenal, quadro, trenó).
- **Rotinas:** panela, posto, despensa, treino, enfermaria; jantar coletivo; bruma manda a equipe para a porta; frio extremo e nevasca recolhem a superfície; sob a aurora quase todos sobem ao posto; evento `brasa:coral` (cantoria).
- **Tarefas novas:** Pira (3 ervas), Bruna (4 fragmentos), Juno (1 fragmento): 8 no total.
- **Interações:** panela da Pira, quadro de tarefas, bancada do Rurik, fogueira e sino do posto (chama uma ronda).
- **Easter eggs:** boneco de neve da Juno, lápide da última sopa do Rurik, cofrinho da Pira (3 batidas dão a receita), escultura de gelo, lenha-armadilha da Bruna.
- **Som:** vozes por tipo (aguda, grave), coral.
- Novas âncoras: `ancora_res_(panela|posto|cama_4..7)`, `ancora_interacao_(res_panela|res_quadro|res_oficina|res_posto_fogo|res_sino|ovo_boneco|ovo_sopa|ovo_cofre|ovo_gelo|ovo_lenha)`, `ancora_luz_despensa`.

## v14 — Vida própria: reações, vínculos e um Regente mais cruel

- **Reação a eventos (Brasa):** `resistance.onEvent(nome)`. Céu (aurora, eclipse, meteorito, cometa, chuva de brasas, farol fantasma) leva todos ao posto; Tobe anota o presságio. Perigos (olho, granizo, caçada, avalanche, ira, tremor, sopro do trono) mandam Juno para debaixo do cobertor, Rurik e Odo para a porta e os demais para o fogo. Alcateia, migração, revoada e mercador põem Mimi na vigia e Odo na estrada.
- **Servos do castelo:** olham o céu no pátio ou correm para o salão, conforme o evento.
- **Vínculos:** Pira–Juno, Odo–Mimi, Rurik–Bruna e Veda–Tobe se viram um para o outro e gesticulam quando estão parados e perto.
- **Fauna:** quando Juno alimenta os animais no posto (manhã, sem tempestade), lebres, pompons, esquilos e cascos num raio de 70 m se aproximam dela.
- **Itens novos:** `res_estoque` (baú, exige confiança ≥25, recarrega em 2 min), `res_livros` (5 textos), `caixa_de_musica` (servos param para ouvir), `quadro_turnos` (mostra o que cada servo faz), `estatua_neva`.
- **Regente:** habilidade `olhar_gelido` (aviso de 1,8 s, dano e congelamento se você ficar parado), **fúria** abaixo de 15% de vida (recarga ×0,75), **aura de frio** nas fases 2–4 a menos de 14 m (o fogo reduz), falas a cada mudança de fase (`vilao.falasFase`). `createVillainSystem` agora aceita `cue`.
- **Som:** `olhar_gelido`, `enfurecer`, `reacao`, `caixa_de_musica`, `res_estoque`.
- Novas âncoras: `ancora_interacao_(res_estoque|res_livros|caixa_de_musica|quadro_turnos|estatua_neva)`.

## v15 — Ciclo do Vale: o mundo segue vivo (com ou sem Regente)

Novo módulo desacoplado `src/worldCycleSystem.js` (`life.cycle`), ligado por `createWorldCycleSystem(...)`.

- **Dias e eras:** contador de dias; era `ocupacao` (Regente ativo), `pos` (derrotado) e `paz` (redimido). Um nível de **ameaça (0–10)** sobe com os dias e cai com abates, moral alta e elites derrubadas.
- **Clima acompanha:** a cada dia, 50% de chance de o clima seguir a ameaça (degelo/limpo quando calmo; nevasca/bruma quando alto).
- **Fauna viva:** cada espécie tem exemplares de reserva; todo dia uma espécie prospera ou míngua (`a.off`); predadores reduzem presas.
- **Novas ameaças:** "Sombras" (elites com o dobro de vida e 30% maiores, até 3 ao mesmo tempo), fendas de geada que soltam bandos, avalanche/alcateia/revoada e **ataques à Brasa**. Na paz, só as elites e os convocados voltam a existir; o resto dos lacaios continua desativado.
- **Resistência muda:** após a queda do Regente, chegam **Nika** (rastreadora), **Gael** (carpinteiro) e **Sela** (ex-prisioneira); com ameaça alta e depois de 3 dias sem mortes, um membro pode morrer (nunca abaixo de 4 vivos).
- **Luto e enterro:** o morto vira um túmulo na sala comum; a Brasa fica em silêncio à noite, o melhor amigo chora junto ao túmulo, a moral cai. Leve **1 erva** ao túmulo para o enterro: cerimônia com todos reunidos, moral e confiança sobem. Sem enterro, Veda enterra no 3º dia (a confiança cai). Túmulos enterrados ficam com um cristal dourado e podem ser honrados (epitáfios).
- **Tradição:** a cada 7 dias há festa na Brasa, ou vigília se houve morte recente.
- **Sub-quests e segredos:** 3 cairns dos Perdidos (amuleto de cairn), gnomo de gelo, garrafa, espantalho de neve, pedra que canta, e o **Livro do Vale** (sala comum) com % de conclusão e conquista final "Guardião do Vale".
- **Save:** `ciclo` entra no JSON (a versão continua 2; saves antigos funcionam).
- **API:** `life.cycle.{state, progresso(), registro(), novoDia(), novaAmeaca(), spawnElite(), morrer(m), enterrar(g), chegar(nome), faunaDia(), snapshot(), restore()}`; `resistance.{kill, recruit, ceremony, all}`.
- **Som:** `luto`, `enterro`, `chegada`, `ameaca`, `registro_vale`, `cairn_a/b/c`, `ovo_gnomo/garrafa/espantalho/pedra`.
- **Âncoras novas:** `ancora_interacao_(cairn_a|cairn_b|cairn_c|ovo_gnomo|ovo_garrafa|ovo_espantalho|ovo_pedra|registro_vale)`.
