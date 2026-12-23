# Reino de Fogo — região 3D para o Bloco 404

Uma cidadela de basalto negro sobre rios de lava, com vilas, forja, gruta de cristais, vulcão, clima dinâmico, fauna viva e habitantes com rotina.
Tudo é **procedural e exportável**: o jogo só precisa dos 2 GLBs e dos 4 módulos.

## Conteúdo do pacote
| Arquivo | Função |
|---|---|
| `reino_fogo.glb` | Região completa, 850 × 220 × 850 m, 1 unidade = 1 m, Y para cima, chão em y = 0, fundação fechada. Só vertex colors, zero texturas. |
| `reino_fogo_lod_externo.glb` | LOD ultra-leve (2 materiais), mesma origem, para ver o reino de longe. |
| `modulos/regionConfig.reinoFogo.js` | Toda a configuração (clima, água, vento, dia/noite, fauna, habitantes, eventos, fallbacks). |
| `modulos/weatherSystem.js` | Ciclo dia/noite de 5 min, 5 climas, partículas, névoa/luz, lava, vento, molhado/exposição, abrigo. |
| `modulos/lifeAndRoutinesSystem.js` | Fauna 3D que foge, habitantes com rotina, eventos fixos e aleatórios, tecla `E`. |
| `modulos/sceneLoaderAndMount.js` | `mountRegion(...)`: carrega o GLB, cataloga âncoras e liga tudo. |
| `exemplo-main.js` | Exemplo mínimo de integração. |

## Como usar
Sirva a pasta por HTTP (ES modules e `fetch` não funcionam em `file://`), por exemplo `npx serve .`.
Seu projeto precisa de `three` (testado com **0.170**) e do mapa de importação `three/addons/`.

```js
import { mountRegion } from './modulos/sceneLoaderAndMount.js';
const region = await mountRegion({ scene, glbUrl: './reino_fogo.glb', config, playerRef, lights });
// por frame
region.update(dt);
// ao sair do mapa
region.dispose();
```

`mountRegion` é **assíncrona** e devolve `{ anchors, weather, life, update(dt), dispose() }` mais extras:

- `anchors`: `Map` nome → `{ name, position(mundo), radius, data(userData), object }`.
- `colliders`: meshes de `colisao_chao` + `colisao_parede` para raycast. **O `colisao_chao` é o piso visível**; `colisao_parede` fica invisível, mas continua raycastável.
- `groundAt(x, z)` e `isLava(x, z)`: consultas baratas, sem raycast (usadas pela fauna).
- `spawn`, `mirante`, `respawn()`, `showLod(bool)`, `anchorsBy(prefixo)`.
- `on(evento, fn)`: eventos `weather`, `phase`, `lightning`, `eruption`, `interact`, `event`, `event-end`, `toast`, `shake`, `camera`, `sfx`.

`playerRef` é qualquer objeto com `.position` (`THREE.Vector3`). `lights` é opcional (`{ sun, hemi }`): sem ele o clima cria as próprias luzes e controla névoa e céu.

## Grupos e âncoras do GLB
Grupos: `colisao_chao`, `colisao_parede`, `decoracao_visual`, `decoracao_visual_vidro`, `ancoras`.

| Âncora | `userData` principal |
|---|---|
| `ancora_spawn` | ponto de entrada (0, 0.05, 398) |
| `ancora_agua_N` | `type:'lava'`, `radius` ou `linha`, `lavaId`, `nome` (a lava sobe/desce com o clima) |
| `ancora_abrigo_N` | `type:'abrigo'`, `radius` ou `shape:'box'` (+`hx`,`hz`), `nome` |
| `ancora_mirante` | `type:'mirante'` |
| `ancora_fauna_<especie>_<n>` | `species`, `radius` (lagarto_brasa, ave_cinza, escaravelho_forja, faisca_noturna) |
| `ancora_fauna_comida_<n>` | ponto de comida da fauna |
| `ancora_evento_<nome>` | `eventId`, `radius`, `nome` |

**Extras além do pedido:** `ancora_rota_<id>` (nós do grafo de caminhada dos habitantes, com `userData.links`) e o mapa de alturas em `root.userData.alturas`.
Os 5 materiais são `mat_basalto`, `mat_brasa`, `mat_vidro`, `mat_lava` e `mat_proxy`. As malhas de lava ficam em `decoracao_visual_vidro`, nomeadas `lava_<id>`.

## Clima e sistemas
- **Climas:** `calor_radiante`, `brisa_cinzas`, `ceu_fumaca`, `chuva_brasas`, `tempestade_vulcanica`. Controle por `region.weather.setWeather(id)`, `nextWeather()`, `toggleDayNight()`, `setTime(h)`, `triggerEruption(seg)`.
- **Estado para a UI** (`region.weather.state`): `clock`, `weatherName`, `wet` (molhado %), `exposure` + `effectKind`, `sheltered` + `shelterName`, `lavaPct`, `isNight`, `erupting`.
- **Abrigo:** o jogador está abrigado dentro de uma `ancora_abrigo_*` **e** com teto sobre a cabeça (raycast para cima contra `colisao_parede`).
- **Balanço ao vento:** objetos com `userData.sway` (bandeiras, lanternas) são registrados sozinhos; para os seus, use `weather.registerSway(obj, { amp, axis, freq })`.
- **Tecla `E`:** interage com o evento, criatura ou habitante mais próximo. `life.simulateInteract()` simula o `E` (ótimo para testes). `life.triggerEvent(id)` e `life.startRandomEvent(id)` disparam eventos à mão.
- **Callbacks** em `config.callbacks`: `onInteract`, `onEventTrigger`, `onWeatherChange`, `onToast`.

## Preview
Abra `reino-fogo-3d.html` servido por HTTP. Ele gera o reino, exporta o GLB, carrega o GLB exportado (o mesmo caminho do jogo) e oferece o botão **Exportar GLB + módulos**, que baixa `reino-fogo-pacote.zip` com os arquivos acima.
Requer internet para carregar three.js e JSZip pelos CDNs.

## Nota sobre o castelo
A cidadela é um **design original** ("Cidadela Basáltica"): basalto vulcânico, torres e agulhas em chamas, portões largos, pátio acessível com escadas e rampas amplas. Não reproduz fielmente o castelo de nenhuma obra protegida.
