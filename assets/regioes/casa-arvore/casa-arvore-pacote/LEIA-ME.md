# Bloco 404 — Casa na Árvore e Terras Gramadas (pacote v4)
Escala 1u = 1 m · Y para cima · piso da campina ≈ y 0 (colina suave sob a casa, ~+2,6 m) · fundação fechada · região ≈ 700 × 180 × 700 m. Frente da casa = +X.

## Conteúdo do pacote
| Arquivo | Função |
|---|---|
| casa_arvore.glb | região completa (vertexColors, sem texturas) |
| casa_arvore_lod_externo.glb | silhueta ultra-leve (árvore + colinas), mesma origem (0,0,0) |
| modulos/sceneLoaderAndMount.js | `mountRegion(...)` -> `{ anchors, weather, life, audio, update(dt), dispose(), ... }` |
| modulos/weatherSystem.js | dia/noite, clima, enchente, chuva, relâmpagos, nuvens, céu, aurora, poças, folhas |
| modulos/lifeAndRoutinesSystem.js | fauna, rotinas, eventos aleatórios, easter eggs, luzes da casa |
| modulos/audioSystem.js | som 100% procedural (WebAudio, zero arquivos) |
| modulos/regionConfig.casaArvore.js | TODA a configuração (clima, água, enchente, fauna, eventos, áudio, fallbacks) |
| modulos/index.js | re-exporta tudo |
| exemplo-main.js | exemplo mínimo de integração |

## Integração em 4 passos
1. `renderer.shadowMap.enabled = true`; crie `sun` (DirectionalLight com `castShadow`) e `hemi`; adicione `sun.target` à cena.
2. `const region = await mountRegion({ scene, glbUrl | glbData, config, playerRef, lights:{sun,hemi}, onInteract, onEventTrigger, onRandomEvent, audioContext? })`
3. No loop: `region.update(dt)`. Libere o áudio com `region.audio.resume()` num gesto do usuário.
4. Ao sair da região: `region.dispose()` (geometrias, materiais, luzes, listeners e áudio).

## Grupos e âncoras no GLB (o loader percorre por nome)
- `colisao_chao`, `colisao_parede` (oculto ao montar, serve de raycast), `decoracao_visual`, `decoracao_visual_vidro` (janelas acendem; `agua`, `alagamento`, `poca_*` são tratadas à parte).
- Âncoras (Object3D + `userData`): `ancora_spawn`; `ancora_agua_n`; `ancora_abrigo_n`; `ancora_mirante`; `ancora_copa`; `ancora_chamine`;
  `ancora_fauna_<especie>_<n>` (coelho, passaro, sapo, vagalume, borboleta, peixe, coruja, geleia, pato, libelula, tartaruga) e `ancora_fauna_comida_n`;
  `ancora_evento_<nome>` (fogueira, pique_nique, ruina_antiga, luneta, ninho, lampada, poco, antena, oco, tanque, banco, sino);
  `ancora_luz_<nome>` (PointLights da casa: color/intensity/distance/flicker); `ancora_refugio_alto_n` (terreno alto onde a fauna se refugia na enchente); `ancora_ponto_*` (teleportes de teste).
- Âncoras ausentes usam `config.fallbacks`.

## Clima, região e casa
- Estados: Ensolarado, Brisa, Ventania, Nublado, Névoa, Garoa, Chuva de Verão, Tempestade (`config.weather.states`, `pick`, `order`).
- **Enchente:** chuva forte sustentada (`weather.flood.thresh`) sobe `weather.floodY` (de -14 m a +5,5 m). Vales enchem primeiro; no máximo só o deck, os pods, a copa e os telhados mais altos ficam fora d'água. A malha `alagamento` sobe sozinha; a água baixa devagar depois.
  Use `region.weather.floodY`, `region.weather.flood` (0..1) e `region.waterDepthAt(x,z)` no seu controlador (vadear/nadar/afogar).
- Umidade do ambiente (`weather.envWet`) escurece terreno e telhados, cria poças e goteiras na copa. Relâmpagos visíveis, nuvens, estrelas, aurora, arco-íris, folhas ao vento, nível do lago, ondinhas.
- Casa: janelas e PointLights acendem à noite/tempestade/chuva forte; fumaça da chaminé segue o vento; copa e pods balançam (`registerSway`).
- `weather.setState(k)`, `.next()`, `.toggleDayNight()`, `.advance(horas)`, `.boost` (multiplica a velocidade da enchente).

## Fauna e rotinas (`lifeAndRoutinesSystem`)
Coelhos (pastam, fogem), pássaros (voam/pousam/revoada), sapos (cantam na chuva), vagalumes (noite), borboletas (somem na chuva/vento), peixes (pulam), coruja (acorda à noite), geleias (curiosas), patos (nadam no laguinho), libélulas, tartaruga (recolhe a cabeça).
Tempestade: todos buscam `ancora_abrigo_*`. Enchente: animais terrestres nadam até `ancora_refugio_alto_*`. Trovão assusta. `E` interage (`onInteract`) ou dispara eventos (`onEventTrigger`).
Eventos aleatórios (`config.randomEvents`): revoada, estrela cadente, cometa verde, peixe dourado, festa das geleias, enxame de vagalumes, chuva de pétalas, vagalume dourado (raro), tempestade súbita, névoa misteriosa, chuva torrencial (alagamento!), banda dos sapos. `life.triggerRandom(id?)`, `life.event`.

## Som
`region.audio` (ou `createAudio` direto): vento, chuva (abafada quando abrigado), água, fogueira, enchente, trovão atrasado, pássaros, grilos, sapos, coruja, sino de vento, goteiras, passos e sons de interação. `play(nome)`, `setMuted`, `setVolume`, `resume`. Desligue com `config.audio.enabled=false` e use seu próprio sistema com os mesmos gatilhos (`weather`, `life.agents`, `life.event`).

## Performance
Geometria estática mesclada por material; ~8 materiais; 6 PointLights só à noite; sombras num frustum de 170 m que segue o jogador (`sun.target`).

## Novidades v5
- Apenas a Casa na Árvore e terras gramadas (sem placas/outros reinos). Riacho nasce no laguinho e atravessa o terreno (`riacho`).
- **Interior (v1):** 4 andares (23,6 · 33,5 · 40,4 · 45,2 m) com tronco central, galhos, lâmpadas, mobília e os 3 pods mobiliados. Âncoras `ancora_interior_*` e `ancora_luz_int_*` para você preencher/ligar. Ventilador de teto gira (`giro_*`, `config.spin`).
- **Lago:** objetos flutuantes `flutua_*` (pato de borracha, caixote, barril, boia, garrafa, tronco, barquinho, vitórias-régias) sobem/descem com o nível, jogam com a chuva e o vento e se espalham na enchente. Doca de madeira.
- **Clima:** Calor Intenso (grama seca, lago baixa, cigarras), rajadas de vento, mini nuvem que chove nos barris (`ancora_minichuva`), balde, sino e nuvem balançam (`sway_*`).
- **Eventos aleatórios novos:** eclipse, ventania repentina, chuva de meteoros, migração de aves, chuva de sapinhos.
- **Fauna nova:** veado, morcego, abelha, caracol, gato; patas animadas em todos os bichos de chão.

## Novidades v6
- **Colisão:** `region.moveXZ(pos, dx, dz, {radius})` move o personagem deslizando em `colisao_parede` (raios em 3 alturas + empurrão anti-encaixe). `region.groundAtAny(x,z,y)` devolve o chão (raycast dentro da região, `world.heightAt` fora). Árvores, pedras, cerca, banco, poço, mobília e guarda-corpos agora têm proxies; as malhas de colisão são divididas em baldes de 48 m para o raycast ficar rápido.
- **Mundo distante (`modulos/worldSystem.js`):** terreno em 6 anéis (16 m → 512 m, até ~20 km) gerado por funções determinísticas, com props instanciados, mar, trilhas e o INÍCIO dos biomas, em escala `config.world.scale` (m por km do lore; padrão 100). Bússola: N=-X, L=-Z, S=+X, O=+Z. `region.world.heightAt/zoneAt/describe`, âncoras `ancora_transicao_<bioma>` (userData: rotulo, distanciaKm, centro) onde você carrega os outros mapas.
- **Clima por zona:** perto do Reino Gelado chove neve e esfria; Fogo/Deserto = calor, cinzas/poeira; Reino Doce = confete e céu rosa; Floresta do Mal = névoa e penumbra; Costa = vento/ondas. `weather.zone` expõe os pesos.
- **Preview:** F = voo livre (teste de distâncias), teclas 1–5 = velocidade ×1/5/20/100/400; menu "Ir para…" inclui as transições.
- Câmera: use `near≈0.3` e `far≈40000` (ou log depth) para enxergar as montanhas distantes.
