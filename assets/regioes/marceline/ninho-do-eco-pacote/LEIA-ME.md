# Ninho do Eco — região para Bloco 404

Casa-estúdio octogonal autoral numa caverna sombria. 1 unidade = 1 m, Y para cima, origem (0,0,0), cerca de 650 × 160 × 650 m.

## Arquivos
- `ninho_do_eco.glb` — região completa
- `ninho_do_eco_lod_externo.glb` — silhueta leve para longe (mesma origem)
- `modulos/` — configuração, clima, vida, montagem, vilã, eventos, som, atmosfera e `colisor.js` (colisão opcional)
- `exemplo-main.js` — integração mínima

## Uso
```js
const region = await mountRegion({ scene, glbUrl, playerRef, lights: { sun, hemi, ambient } });
region.update(dt);   // a cada frame
region.dispose();    // ao descarregar
```
`mountRegion` é assíncrona (o GLB precisa carregar). `lights` é opcional; luzes recebidas são restauradas no `dispose`.
Requer importmap com `three` e `three/addons/` (testado contra a API r160, ver observações da entrega).

## Estrutura do GLB
- `colisao_chao`, `colisao_parede` — ficam invisíveis ao montar; disponíveis em `region.colliders`
- `decoracao_visual` — uma malha por material (cores por vértice, sem texturas)
- `decoracao_visual_vidro` — janelas e cristais que acendem à noite
- `balanco_lanterna_N` — lanternas que balançam (`userData.sway`)
- `ancora_*` — dados em `userData` (`radius`, `species`, `type`, `eventId`)
- `ancora_luz_N` — extras: posições das luzes pontuais

## API
- `region.weather`: `setState(nome)`, `cycle()`, `toggleDayNight()`, `setHour(h)`, `registerSway(obj,{amp,axis,freq})`, `wet`, `sheltered`, `waterLevel`, `hour`, `label`
- `region.life`: `interact()`, `nearby`, `onInteract`, `onEventTrigger`. A tecla `E` já é ouvida pelo módulo.
- Para desligar o clima automático: `config.weather.pick.auto = false`.

## Vilã, eventos, som e segredos
- `region.villain`: `state`, `courage`, `aggression` (0 desliga), `attack(nome?)`, `stun()`, `repel()`, `shineLight(origem, direcao, dt)`.
- O módulo não move o jogador: o jogo aplica `hooks.onAttack({ type, damage, knockback, slow, shake })`.
- Fraquezas: lanterna apontada nela, baixo amplificado, palco. Ela evita sol fora da caverna e respeita a área do spawn.
- Ataques com anel no chão podem ser desviados. Ajuste tudo em `config.villain`.
- `region.director`: `trigger(nome?)`, `tapes`, `totalTapes`. Pesos em `config.director`.
- `region.audio`: `unlock()` (exige gesto do usuário), `setMuted(v)`, `play(nome)`.
- Novas âncoras: `ancora_zona_*`, `ancora_vilao_ninho`, `ancora_fita_*`, `ancora_show`, `ancora_facho_*`, `ancora_evento_{palco,porta_404,jukebox,sapo_roqueiro,runa_N}`.
- Sombras: ative `renderer.shadowMap.enabled`; ajuste em `config.graphics`.
- Spoilers: 7 fitas escondidas; ordem das runas em `config.easter.runeOrder`; digite `ROCK`.

## Limites conhecidos
- Criaturas não usam pathfinding: ao buscar abrigo vão em linha reta via boca da caverna.
- A colisão de parede é horizontal; o chão vem de `colisao_chao`.

## Lore, rotina e influências (v3)
- `region.lore`: `found`, `total`, `nearby`, `interact()`. Âncoras `ancora_pista_N` (`userData.loreId`). Textos em `config.lore`. Hooks: `onLore`, `onLoreComplete`.
- Ao ler as 10 pistas a vilã faz uma trégua (`villain.truce`).
- Rotina da vilã (`config.routine`, pela hora): dorme no caixão (6–17h), ensaia no palco (17–20h), caça (20–4h), vigia o lago ao amanhecer. `villain.mood` informa o estado; `E` perto dela dá falas.
- Clima: chuva a faz recuar para a caverna e a deixa lenta lá fora; tempestade a energiza (trovão dá impulso); névoa aumenta a visão dela; lua de sangue a empodera; dia claro fora da caverna a repele.
- Fauna foge da vilã e se abriga com chuva moderada; vagalumes somem na chuva. Chuva fora vira goteiras e névoa dentro.
- Provocações: pegar fita a irrita; jukebox a atrai sem hostilidade; palco/baixo a afastam.

## v4
- Loader do preview: tenta módulos por blob e depois data-URL; mostra o erro real se o navegador bloquear.
- Clima novo: Aurora Fantasma (cristais cantam, mariposas e vilã melancólica) e Granizo.
- Vilã: novos ataques (raio na tempestade, bote sombrio, riff em linha, névoa sombria) com condições `when`; fica quase invisível na noite (a lanterna a revela); dorme no caixão da casa quando chove (`ancora_caixao_casa`) e no ninho quando está seco.
- Fauna nova: peixe luminoso (nos lagos, sobe com a chuva), mariposa lunar (atraída por luzes e pelo show), lesma de cristal. Morcegos e fantasminhas vão ao palco durante shows.
- Casa: mesa de mixagem, relógio de pêndulo, carrinho de chá, mural de fotos, caixão, morcegos pendurados e estante secreta (`ancora_evento_estante_secreta`).
- 17 pistas (`config.lore.entries`); a 17ª só aparece na estante secreta.
- Trovão dentro da caverna faz cair poeira; água alta deixa o jogador mais lento.

## v5
- O preview roda como scripts clássicos (Three.js r147 via UMD), sem módulos blob/data, para funcionar em visualizadores restritos. Os módulos do pacote exportado continuam ES (para o seu jogo com three moderno).
- Alagamento: chuva forte faz a água subir nos túneis (`weather.floodLevel`, `inFlood`); a casa (piso 1,2 m) fica acima do nível. Água alta atrasa o jogador e muda o som dos passos.
- Novos: Névoa Rubra (empodera a vilã), coruja cinzenta, rato cantor, chá da vilã ao meio-dia na casa, pistas extras (18 no total), eventos (inundação, dica, vulto na janela), sons posicionais (estéreo), batimento cardíaco na perseguição e caixa de música no amanhecer.

## v6 (desempenho e imersão)
- Blocos de dentro/fora: `decoracao_visual` é dividido em malhas `_int_`/`_ext_` por célula de 130 m (culling por frustum). O loader esconde o exterior quando o jogador está fundo na caverna e o interior quando está longe da boca (uma tampa escura, `plug`, fecha a boca). Se o seu GLB não tiver esses nomes, nada é escondido.
- Menos peso: malha da montanha mais leve, chuva 1700 gotas, 6 luzes pontuais, botão de qualidade (pixel ratio e sombras), áudio pausa com a aba oculta.
- Chuva forte não atravessa mais o teto: a chuva some dentro da caverna e entram goteiras, enxurrada pela boca, ruído de chuva no teto e poças que crescem a partir das goteiras até virar alagamento.
- Corrigido: lâmpadas, gaiolas, estandartes e fachos agora vão até o teto; cristais e grafites ficam colados nas paredes.
- Novos: gato (segue o jogador, `E` para carinho), esquilo planador, Tempestade Seca, ataque "choque na água" quando alagado, vilã ensaia na casa quando alaga, 19 pistas com dicas de jogo.

## v7 (vilã, colisão, vida na casa, som)
- Vilã redesenhada: silhueta esguia, casaco longo, cabelo volumoso com franja e mechas, orelhas com brincos, baixo a tiracolo e capa-asa de morcego (mesmos nomes de materiais e animações).
- Colisão da fauna: `mountRegion` agora cria o colisor e o expõe em `region.collider` (`groundAt`, `move`, `pushOut`). A fauna usa o mesmo colisor: andantes colam no chão e não atravessam paredes; voadores ficam entre chão e teto. As paredes da caverna sobem até 60 m. No seu jogo use `region.collider` em vez de criar outro.
- Casa: arandelas com velas, vasos brilhantes, guirlanda de luzes, discos de ouro na parede, disco girando na vitrola (`sways[].spin`), luz do fogão e 4 interações: `ancora_evento_fogao` (seca a roupa), `_vitrola` (lofi, acalma a vilã), `_cha` (coragem; chama `hooks.onRestore({courage:1})`), `_telescopio` (mensagem muda com o céu).
- Eventos aleatórios novos: sinos sem vento, luzes em código, violão fantasma, estrela cadente e vulto real na janela.
- Fauna nova: caranguejo de pedra, fogo-fátuo guia (leva até a pista mais próxima ainda não achada), vagalumes visíveis dentro da caverna mesmo de dia, rato e fantasminha dentro da casa. Cada bicho tem voz posicional (`config`-independente, via `audio.playAt`).
- Som: grilos à noite, zumbido da vilã por humor/distância, lareira e tique-taque na casa, lofi da vitrola, sinos, violão, chirp/pio/miau/guincho.
