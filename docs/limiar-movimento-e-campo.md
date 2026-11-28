# Setor Limiar — movimento, golpe básico e instrumentos de campo

> Registro da etapa das duas folhas `vetor` e `corrente`. Para a arte, o bracelete e as telas atuais, veja o [Caderno de campo](limiar-caderno-de-campo.md).

**Para experimentar:** abra o [laboratório sem save](setor-limiar-3d.html) por HTTP e clique em **ENTRAR**. Na chegada, caminhe até o anel âmbar à direita do operador, vire-se para ele e aperte **X**. No jogo principal, a mesma instrumentação abre sobre o estado do seu slot.

## Voo e nado

| Meio | Controle | O que mudou na tela |
|---|---|---|
| Ar e órbita · X10 | **F** alterna voo; **WASD** desloca, **Espaço/Ctrl** sobe/desce, **Shift** dá turbo. | Sustentação, subida, descida, cruzeiro e aceleração selecionam sequências do corpo atual. No perfil civil, cabeça, tronco, braço guia e joelho se articulam a partir da pose **em pé**, não de um quadro de nado deitado. A Veloz recolhe as garras e a Bruta recolhe os pistões sem perder a marreta. |
| Água · todos os corpos | Entre na água e use **WASD**. A Maré também controla profundidade com **Espaço/Ctrl**; **Shift** impulsiona. | Sustentação na água, braçada, mergulho e impulso. Há quatro tempos de perfil e alternância de braços ou apoios nas vistas axiais. A Maré mantém a vista traseira em três-quartos. O tronco é registrado por faixa: a mão que avança não puxa o corpo inteiro para o centro da célula. |

A direção vem do deslocamento **resolvido**; a inclinação projeta a velocidade lateral e vertical em relação à câmera **depois** da colisão da lente. Voo e nado não achatam nem esticam o quad em função da velocidade. A cadência varia sem reiniciar o relógio a cada giro da câmera. Sustentação/subida/descida e cruzeiro/turbo compartilham faixas com fraseados diferentes; não são oito direções inéditas por estado. No X10, os quadros de sustentação também servem para boiar, com o centro ajustado à linha d’água.

Ondas de superfície expandem onde nasceram, bolhas sobem e a propulsão deixa um rastro no mundo. São **até quatro anéis em um draw instanciado**, além do buffer reaproveitado de até 56 partículas. Em movimento reduzido, somem banco, balanço, anéis e partículas; a ação continua legível pelo quadro. Não houve mudança em flutuabilidade, velocidades, colisão, energia de turbo ou limiares de órbita do controlador.

[Voo do civil sobre o píer](img/limiar-campo-voo.webp) · [Mergulho da Maré junto ao casco do barco](img/limiar-campo-nado.webp). As duas capturas são do laboratório jogável a 1080×780, com o buffer em 85%.

### Folhas desta rodada

Exatamente **dois PNGs novos** em `assets/sprites/limiar-entidades/`. Nenhum dos sete atlas do [Foco 1](limiar-sprites-foco-1.md) foi regravado. As duas páginas são derivações articuladas da arte do próprio personagem, não novos modelos ou trajes.

| Página opcional | Conteúdo | Células preenchidas | Tamanho |
|---|---|---:|---:|
| `vetor.png` | Sustentação e cruzeiro de civil, Veloz e Bruta (54); preparação/contato do básico civil em três vistas (9). | 63/64 | 1.837.804 bytes |
| `corrente.png` | Braçadas/apoios dos seis corpos jogáveis (48), sustentação dos três trajes (12), três-quartos da Maré (4). | 64/64 | 1.441.020 bytes |

Ambas: **RGBA 2048×2048**, oito colunas de 256×256, pivô `(128,228)`, referência de **96 texels/m** e compensação constante por faixa. Guarda contratada de 16 px; **mínimo medido de 18 px** nas duas páginas. O slot restante é transparente. O sampler continua nearest na ampliação e trilinear na redução, com mips protegidos. O preparo offline é reproduzível com `tools/preparar-movimento-limiar.py --check`.

A página só é pedida quando um clipe precisa dela. Enquanto carrega, ou se falhar, o ator usa o **clipe disponível da mesma pele** no Foco 1. Se o atlas base também falhar, permanecem as defesas de idle, civil e recorte embutido. Nenhuma dessas falhas impede andar, usar os instrumentos ou voltar ao 2D.

## Ataque básico

**X** no teclado ou **X · GOLPE** no toque. É independente de J/K/L e não consome energia. Funciona em terra, nado e voo, mas não durante outra execução nem ao pilotar o barco. O setor não zera a velocidade para mostrar o golpe.

- O civil golpeia com o braço; os trajes e formas recompõem preparação, contato e recolhimento com seus próprios quadros direcionais. Pulso do X10, garra da Veloz, marreta da Bruta, atuador Bio, corte do Domínio e gesto duplo da Maré usam o perfil nativo. Golpear sem traje não equipa nem transforma o civil.
- Dano, crítico, número de impactos, alcance, recarga e penalidade de sequência vêm de `getDerivedStats` e `rollBasicAttack`. A janela visual comum é de **0,32 s**; a marreta tem **0,65 s**, contato mais tardio e o custo nativo de **3 s de forma**. A última carga ainda conclui o golpe antes do retorno automático.
- O **ressonador de treino** em `(3,4; 21,5)` no plano X/Z responde no instante do impacto, não ao apertar a tecla. Verifica alcance, altura, cone frontal e caminho livre. O golpe no vazio produz o gesto; o acerto confirma com resposta do anel, valor medido e outro som se **ÁUDIO** estiver ligado. Os dois impactos da Maré entram na mesma leitura. Esgotar as 36 unidades do ressonador o põe em recalibração por 1,4 s. O treino não dá XP, itens ou crédito de missão, nem atinge inimigos de outros mapas.

![Golpe X de perfil: ressonador confirma impacto 5 e carga restante 31/36](img/limiar-campo-golpe.webp)

O quadro foi congelado **depois** de a tecla X produzir um contato no laboratório (vista direita, célula 62 da `vetor`). A pose, o arco, o cristal e a leitura de carga são do mesmo frame; a carga do alvo não é a energia do jogador.

## Instrumentos e HUD

| Atalho ou botão | Como usar |
|---|---|
| **I · Inventário** — Porão de ecos | Selecione um volume para inspecionar nome, ícone, tipo e descrição do item do seu inventário. Há estados explícitos para porão vazio e item antigo sem ficha. Não consome nem duplica o item. |
| **P · Progressão** — Circuito de sintonia | Consulte nível/XP do arquétipo, próximo marco, ramos, projetos e trilhas de maestria. Abra um ramo para ver seus nós. Em **Instalação**, escolha uma ferramenta liberada: usa `selectTool` e salva a escolha no slot normal. No Morfador Mestre a mudança fica na cópia temporária. Não há pontos fictícios nem desbloqueio de Ultimate no 3D. |
| **M · Missões** — Mesa de rotas | Consulte pilares, núcleo, minimapa e marcos locais, além da missão principal, objetivos contáveis e registros concluídos. Selecione um registro ativo e **Fixar no visor** para trocar a linha de objetivo durante esta visita. Não inicia, completa ou recompensa missões ao abrir. |

**Esc**, **×** ou o mesmo atalho recolhe o instrumento; outro atalho troca de estação. Com a mesa aberta, movimento, golpe e temporizadores de jogo pausam. Ao fechar, o foco volta ao controle de origem e teclas seguradas não ficam presas. **Esc fora da mesa** continua retornando ao 2D.

![Mesa de rotas no laboratório: trilha do Limiar, missões recebidas e carta local](img/limiar-campo-mesa.webp)

No HUD de exploração ficaram vida/energia, nível e estado, forma/habilidade, **um** objetivo e três atalhos. Saíram da vista permanente o texto de introdução, o rodapé longo, a lista de cinco marcos, o mapa e a telemetria. Mapa/trilha estão em **M**; altitude, profundidade, velocidade, FPS e controles ficam em **? Guia**; os cartões grandes do X10 são recolhíveis. Avisos de ação são temporários e o prompt só aparece em contexto.

## Validação

- **302/302 testes Node não-browser**, em série (sete casos novos em `dimension-field.mjs`). O recorte de movimento/campo, sprites e órbita passou **16/16**.
- **14 roteiros de navegador** do Limiar e da Maré passaram nesta rodada em Chromium/SwiftShader: `dimension-{field,sprites,environment,lote12,arrival-polish,living,sculpt,polish,surgery,master-morpher,rupture}-browser`, `dimension-browser`, `mare-mission-browser` e `mare-upgrade-3d-browser`.
- O novo teste de campo decodificou **127 células**; exercitou teclas e toque, áudio desligado/ligado, golpe andando, movimento nos dois meios, painéis, bloqueio por nível e fixação. Num mundo novo bloqueou **só as duas folhas opcionais** e verificou a pele base e a saída. O teste do jogo abriu o inventário do slot real, instalou uma ferramenta no nível 2 e conferiu `progress.tools` no save. Âncora, barco, reentrada, perda de contexto e **Fenda → Baía → Limiar → 2D** também passaram.
- Foi corrigida **uma medição de teste**, não o ambiente: a fixture ambiental cobrava os sprites, adereços e pinturas dos lotes 10–12 no teto antigo da estrutura, problema já [registrado no lote 11](limiar-operador-lote11.md). Nas mesmas quatro vistas completas, sem ocultar objetos, agora separa as chamadas decorativas e os handles GPU das pinturas. Mantém **≤145 chamadas estruturais**, **≤6 texturas de base**, **<42 mil triângulos** e verifica zero passes offscreen. A cena inteira também tem teto: **220 chamadas/40 texturas**. Máximos medidos: **140** chamadas estruturais, **4** texturas de base; **217** chamadas totais, **34** texturas totais e **39.446** triângulos. Esta fixture não inclui operador ou HUD.

Reprodução na raiz, com servidor estático e Pillow, NumPy e SciPy disponíveis:

```sh
python3 tools/preparar-movimento-limiar.py --check
node --test tests/dimension-{field,sprites,orbit}.mjs
node --test --test-concurrency=1 $(ls tests/*.mjs | grep -v browser)
BROWSER_EXECUTABLE=/caminho/chromium PLAYWRIGHT_MODULE=/caminho/playwright-core/index.mjs \
  PREVIEW_ORIGIN=http://127.0.0.1:8000 node tests/dimension-field-browser.mjs
```

O toque foi **emulado** a 390×844. A [captura do telefone](img/limiar-campo-toque.webp) mostra o HUD e a **Maré no atlas base** com as duas páginas extras bloqueadas; não é um exemplo da braçada nova. O teste também confere que vida e energia cabem inteiras no cartão. Essas verificações não medem conforto em aparelho físico, FPS em GPU dedicada, Safari/Firefox ou mixagem em alto-falantes. Não há alteração no formato do save, no `DimensionManager`, na ponte `rupture.js`, na missão da Baía nem nas fontes de gameplay 2D.
