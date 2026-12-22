# Operador em terra · expedição sem arquivo

**Para jogar:** abra o [BLOCO 404](../index.html) por HTTP e escolha **Expedição: Terra de Ooo** no título ou na seleção de assinaturas. A chegada é na clareira da Casa na Árvore. Use **WASD** para caminhar, **Shift** para correr e **X** para atacar. **E** registra um marco próximo. **Esc** fecha o caderno aberto; fora dele, volta ao menu que iniciou a visita.

![Antes e depois no WebGL de produção: operador civil de frente em repouso, perfil caminhando e contato do soco.](img/operador-terra-antes-depois.webp)

*Recortes do framebuffer no Setor Limiar. Mesma resolução interna (731 × 510), mesmo ponto inicial, órbita, zoom e fase em cada coluna. Os recortes têm o mesmo tamanho; não se ampliou cada corpo pela sua caixa visível. A referência de antes é o jogo em `48c0a35`, não um desenho conceitual.*

Nas oito batidas do direto parado, a caixa visível do civil variava de **203 a 293 px de altura**; agora varia de **224 a 229 px**. O limite inferior projetado passou de **Y 396–443** para **394–397**. Essas são medidas na tela, não da colisão: mostram quanto do antigo “crescimento” vinha do enquadramento. [Ver preparo, contato, recolhimento e guarda no mesmo recorte](img/operador-recuperacao.webp).

## O que mudou no corpo

- **Dez imagens-fonte novas, todas do operador; nenhuma do cenário de Ooo.** Cinco vistas civis, guarda e extensão do direto e uma chave para cada traje: Bio-Forja, Domínio e Maré. As [chaves de produção](../assets/source-art/campo-dimensional/chao/) preservam o cabelo, os óculos, o bigode, as tatuagens, a roupa civil e os materiais de cada traje.
- Onde há uma pose pintada correspondente, a oficina conserva o desenho inteiro: o peito respira sem arrastar os sapatos e o direto passa da guarda à extensão e volta. Nas outras vistas a oficina articula ombro, cotovelo, punho, quadril, joelho e bota; a profundidade resolve as oclusões **antes** de gravar a folha. Esquerda não muda a fase do pé. Não há partes soltas animadas pelo navegador.
- **608 células em dez folhas terrestres**, com oito batidas por linha. Não são 608 gerações de imagem. Cada célula mede 256 × 256, com pivô `(128, 228)` e pelo menos 16 texels transparentes nas bordas. A reconstrução encontrou **uma silhueta conectada por célula**, 3.370–7.267 pixels com alfa ≥ 96 e guarda mínima observada de 20 px. A página da lâmina tem encaixe próprio para caber o gume sem encolher o operador. As oito folhas de campo mantidas (incluindo nado, voo e ataques das formas) somam mais 288 células. Os dez PNGs de jogo ocupam 10.127.208 bytes no disco; o navegador não precisa carregar os dez para desenhar uma pose.
- **2D:** o Canvas usa o mesmo registro para repouso, caminhada, corrida e ataque básico nas vistas disponíveis. Shift + direção corre em terra; Shift + clique continua marcando um caminho. Isso não acelera a Quebra Sistemas nem substitui a propulsão na água. A passada segue os tiles realmente andados; o clique usa o relógio do golpe, sem alterar dano ou antecipar a recarga. **3D:** a faixa de corrida continua depois do impulso inicial de Shift em Ooo. O X não puxa o zoom de mira nem estica o corpo pintado; a mira explícita e a colisão da câmera continuam funcionando.
- **Limites:** a vista traseira de alguns golpes de traje ainda usa a arte direcional anterior. Formas X10, Q/R, transformação, Ultimate, nado e voo conservam seus caminhos especializados. Com movimento reduzido o repouso não pulsa; o gesto acionado pelo jogador continua legível. Se o PNG faltar, estiver errado ou ainda estiver carregando, o jogo usa a reserva compatível em vez de bloquear a simulação. [Ver as fases de perto](limiar-lupa-de-movimento.html).

![Comparação no Canvas do Saguão: antes o civil ficava em pé com um arco dourado nos pés; agora o punho alcança a frente.](img/operador-canvas-no-saguao.webp)

*Mesmo slot de QA e spawn do Saguão `(9,5; 13,5)`, zoom 100%. O marcador amarelo no piso pertence ao cenário. A passada foi capturada após 0,598 e 0,595 tile; o clique, a 41,4% da duração do ataque nos dois casos. Antes o corpo civil ficava de perfil e surgia um arco dourado nos pés; agora é o braço que faz o contato. No quadro de baixo o Canvas leu coluna 3 de `pulso-civil` (contagem a partir de zero). Não houve acerto em inimigo nesse ensaio.*

![Mesmo instante do X nas três armaduras, Bio-Forja, Domínio e Maré, no Limiar.](img/operador-trajes-no-limiar.webp)

*O pé à frente recebe o peso do braço oposto; a Maré recolhe a primeira mão antes da segunda investida. O filete dourado do Domínio é a lâmina. O arco de energia é um efeito separado e não mede a extensão do braço. Nos três X, o limite inferior projetado ficou em Y 394 nas oito batidas. Com as folhas opcionais bloqueadas, a Forja continuou mostrando o seu próprio traje (`base`, células 0, 16, 19 e 21), não o soco civil.*

## Qual ação está acontecendo?

| Situação | Leitura em jogo |
|---|---|
| Básico em roupa civil | O soco usa o corpo civil. Não equipa a lâmina, não dispara uma habilidade e não gasta segundos de uma forma residual. O balanceamento de dano continua sendo o do kit. |
| Traje ou forma em uso | Ataque e efeitos leem o traje **do kit atual**. Preparação, marreta, barra e custo da Quebra Sistemas exigem o X10 na forma Bruta. Na troca de kit/arquivo, a ação, a fila e os avisos antigos não passam ao próximo operador. |
| R no 2D | No Domínio é leitura de frequência; na Maré, corrente; no X10, eco. O link de diagnóstico particular é da Bio-Forja. Os quatro terminais compartilhados de missão continuam respondendo aos kits permitidos. Sem alvo, a HUD mostra a leitura do kit ou sua recarga. Só destaca um sistema quando o R pode realmente abri-lo, inclusive nos terminais compartilhados que não consomem a recarga do poder. |
| E no 3D | Registrar um selo ou usar um objeto não dispara o eco, a seleção de cartucho ou uma pancada. Em repouso há um gesto civil; na água ou em movimento o operador conserva sua postura. **R** seleciona cartuchos apenas no X10; **K** aciona a leitura do kit em campo. |

## Por que a visita não grava

A visita usa o porto `expedicao-livre:ooo`, que só conhece Ooo e o spawn `clareira`. Cada partida recebe um operador Domínio novo, inteiramente em memória: não se copia um slot, não se inventa conclusão da Baía e o runtime não recebe callbacks de gravação. Inventário, traje, energia e selos da visita terminam com ela. O corpo 2D da campanha não é o corpo emprestado. [Captura da clareira com o indicador «Expedição livre / sem save»](img/ooo-chegada-sem-arquivo.webp).

A **viagem pela campanha** continua independente: exige `lamina_dominio_anciao` e `mareMission.completed === true`. O botão pós-Baía abre a carta; antes da liberação, a entrada do arquivo oferece o Limiar. A Fenda não virou um atalho para Ooo. [Carta e controles do continente](terra-de-ooo.md).

## O que foi verificado

- **Menu e persistência:** o botão coube em 390 × 700 no título. Esc, o controle de toque e a perda de contexto devolveram o foco ao botão correto. Foi possível entrar novamente, sem manter os selos da visita anterior. **Zero chamadas de escrita** durante as visitas, com ou sem os três slots existentes; inclusive as diferenças de formatação no JSON foram preservadas. Abrir o arquivo **depois** da visita voltou a habilitar a campanha normalmente.
- **Progressão:** outro ensaio no jogo principal confirmou que um slot bloqueado só via o Limiar e o Domínio pós-Baía podia marcar rumo e embarcar pela carta. Na demonstração do atlas, marcar **Reino Nuvem** levou à clareira **com esse rumo**, sem fabricar o flag da Baía; Esc voltou ao botão **Explorar em 3D**.
- **Prova de limites:** o laboratório alinha a posição e a órbita para comparar poses; o operador responde ao teclado e o framebuffer é lido depois do render. As tomadas de ações curtas admitem passos de simulação menores para não pular a primeira célula durante o decode. Não são uma medida de FPS. No teste de selos, algumas posições são alinhadas pelo ensaio; não se reivindica uma campanha inteira percorrida manualmente. Teclado, toque e perda de contexto foram exercitados em Chromium/SwiftShader, não em aparelho físico.

**Resultado:** 333/333 testes Node em série, sem saltos, e 4/4 regressões Python de anatomia/registro. A reconstrução das dez folhas a partir do RGBA publicado e a partir das chaves magenta produziu os mesmos pixels e índices. No navegador, 15 roteiros distintos passaram durante a revisão: expedição, operador, folhas, Ooo/campanha, perfil do atlas, viagem 2D/3D, ruptura, porto alternativo, Morfador, missão e motor 3D da Baía, instrumentos, refino, sprites e fluidos. Os três de **expedição, operador e folhas** foram repetidos após o último ajuste de corrida/apoio: o Canvas mostrou a faixa de corrida, o WebGL registrou as 18 páginas (896 células), e os seis X de teste chegaram ao contato. Alguns ensaios excederam o tempo sob disputa do rasterizador; a passagem completa de Node foi feita sem Chromium concorrente, sem relaxar o orçamento de montagem da praia.

**Não verificado:** desempenho em celular físico, Safari ou Firefox; também não se percorreu manualmente cada mapa 2D com cada traje e Ultimate. Os testes de lógica e os recortes de movimento não substituem essas sessões.

### Reprodução

- **Armazenamento e foco:** `tests/expedicao-e-operador-browser.mjs` entra pela página inicial do jogo, primeiro sem slots, depois com os arquivos 02, 03 e 04 sem conclusão da Baía. Compara as strings completas e observa `setItem`, `removeItem` e `clear`, inclusive ao acionar o temporizador de autosave e o evento de saída. Verifica saída pelo teclado, pelo toque e por perda de contexto, sem canvas residual; só depois carrega deliberadamente o 02. Confere ainda as células passadas ao `drawImage` no Saguão, a viagem 2D → Limiar → 2D e o **R** físico no painel do metrô.
- **Desenho e contato:** `tests/dimension-operador-browser.mjs` registra o corpo que o WebGL efetivamente exibiu, inclusive T, R, os três trajes e a reserva com as páginas opcionais bloqueadas. `tests/dimension-paint-browser.mjs` decodifica os **arquivos físicos** do índice ativo e confronta o quadro de contato com a resposta do ressonador. `tests/expedicao-e-operador.mjs` cobre os dois portos, os relógios, E e resíduos de forma/diagnóstico. Não é um ensaio em GPU de telefone físico.

```sh
# A partir da raiz. A oficina precisa de Pillow, NumPy e SciPy; o jogo não.
python3 tools/restauro_chao.py --check
node --test --test-concurrency=1 $(find tests -maxdepth 1 -name '*.mjs' ! -name '*browser*' | sort)
# Com o servidor de README.md e Playwright/Chromium configurados:
node tests/expedicao-e-operador-browser.mjs
node tests/dimension-operador-browser.mjs
node tests/dimension-paint-browser.mjs
```

`OPERATOR_EVIDENCE` pode apontar para uma pasta local de capturas nesses dois primeiros ensaios de navegador. Os estudos, logs e capturas de trabalho não são baixados pelo jogo.
