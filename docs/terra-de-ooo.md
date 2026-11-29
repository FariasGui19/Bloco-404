# Terra de Ooo · carta de expedição 01

**Primeiro mundo aberto oficial do módulo 3D.** O Setor Limiar continua sendo o campo de testes. Ooo é um continente percorrível em terceira pessoa, não uma imagem usada como chão. [Abrir o jogo](../index.html) · [Atlas de demonstração](terra-de-ooo.html) (sirva a raiz por HTTP, como no README).

![Voo sobre as Terras Gramadas no renderer do jogo, com lago, Casa, Reino Doce, gelo e terraços de nuvem visíveis.](img/terra-de-ooo-em-voo.webp)

_Captura de verificação no jogo, não a ilustração do seletor. O operador está em voo, olhando do sul para o norte._

## Entrada, controles e retorno

**Visita livre:** na tela inicial ou na seleção de assinaturas, escolha **Expedição: Terra de Ooo**. A rota abre a mesma clareira com um operador Domínio civil em memória. Não é um quinto arquivo: a maleta e os selos são da visita e são descartados ao voltar. A demonstração do atlas usa esse mesmo porto.

**Viagem da campanha:** use um slot `lamina_dominio_anciao` com **`mareMission.completed === true`**. Depois de voltar ao 2D, abra **◇ 3D // ESCOLHER DESTINO**. O fólio oferece Ooo e o treinamento no Limiar. Pode-se escolher um marco na carta antes de partir; o rumo muda, o ponto de chegada não. Antes da liberação, o botão de um clique continua abrindo só o sandbox. A rota também verifica a elegibilidade no registro, independentemente do botão.

- **WASD** caminha, **Shift** corre, **espaço** pula. Arraste para orbitar; a roda ajusta a distância. **Q** acompanha o rumo marcado.
- Na água, **Ctrl** mergulha e **espaço** sobe. **F** inicia/encerra o voo; subir/descer também funciona parado. Descer até o terraço das nuvens pousa o operador. São recursos de travessia **do setor**: não vestem traje, não liberam cartuchos X10 e não mudam as capacidades no Limiar.
- **M** mostra a carta batimétrica/topográfica e seus 13 marcos. **E** registra um selo por proximidade em três dimensões: passar debaixo da nuvem ou nadar por cima do recife não basta. Os selos são **desta visita**, sem novas chaves de save. **I/P** leem a maleta e a progressão da sessão atual; não leem arquivos na visita livre.
- **Esc** recolhe o painel aberto; em exploração, volta ao botão de onde saiu (visita livre) ou ao mesmo ponto 2D (campanha). Não há viagem automática para Ooo. A sequência Fenda → Baía → ruptura narrativa → Limiar continua separada. A rota da campanha e o formato dos arquivos não mudaram. [Ver o restauro do operador e a prova de isolamento](operador-em-terra.md).

## O mapa e as conexões

Norte = `−Z`, leste = `+X`, mar = `Y 0`. O contorno principal mede **296 × 256 m (1,156:1)**, sem contar oito ilhas periféricas. O domínio navegável tem 378 m de lado; a malha cobre 384 m, e a água visual continua até o horizonte. A chegada fica em **(5; 6,20; 40)**, em terra firme, voltada para a Casa. Os cortes em `X ±48` e `Z ±43,2 m` formam nove setores; suas células externas incluem também a faixa marítima.

| Setor  | Leitura em jogo e ligação                                                                                                                                                                                                                                                                    |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NO     | **Floresta Negra**: raízes bifurcadas, copas escuras e enseadas recortadas. A trilha que sai do pomar contorna a costa e termina na clareira do bosque.                                                                                                                                      |
| N      | **Reino Doce**, muralha oval com portas sul e norte, torres de açúcar e algodoeiros rosados. Pelo pátio chega-se à estrada em zigue-zague do **Reino Gelado**. O solo sobe de cerca de 4 m no pátio a 39 m no colo do castelo; neve, língua de gelo, pinheiros e agulhas marcam a transição. |
| NE     | **Passo do Glaciar**: a estrada contorna as encostas, cruza a faixa de coníferas e desce para a rota de arenito. Liga o norte ao leste sem obrigar a voltar à Casa.                                                                                                                          |
| O      | **Reino Fruta Silvestre**, pomar e casas com cúpulas de amoras. A estrada ocidental liga Casa, bosque, pomar e cais. Na borda sul desta célula começa o **Pântano**, que se prolonga para SO.                                                                                                |
| Centro | **Terras Gramadas**: colinas, Casa na Árvore com dois abrigos, varanda, horta e escada. Do entroncamento partem as trilhas para os quatro lados; o lago a leste tem uma bacia mergulhável de até 8 m.                                                                                        |
| L      | **Terras Baldias / Condado Limão**: mesas estratificadas, cactos e torres amarelas. A estrada da margem do lago chega à praça; a estrada leste contorna as mesas até a gruta de SE.                                                                                                          |
| SO     | **Pântano → Reino de Fogo**: poças verde-escuras, taboas e ilhas de chão seco cedem a basalto, três cones com crateras, fluxos de magma e cidadela de fogo. A trilha passa entre as poças e alcança o pátio sem precisar voar. O magma é um marco ambiental, não uma nova mecânica de dano.  |
| S      | **Enseada sul**: um ramal da estrada costeira atravessa colinas baixas até o abrigo das velas e a praia. O tronco principal segue para SE; a baía separa visualmente a península de fogo da costa oriental.                                                                                  |
| SE     | **Cidade dos Ladrões**, praça de toldos e casas escalonadas. A estrada da cidade encontra a estrada das Baldias na boca do **Reino Geleca**. A galeria tem teto, laterais, cristais e piso transitável: entra-se pelo sul e sai-se pelo norte.                                               |

**Duas camadas adicionais.** Acima do oeste, o **Reino Nuvem** tem terraço principal a **65 m**, dois patamares menores e palácio com cúpulas. É possível andar no terraço e, nas mesmas coordenadas X/Z, explorar o chão sem ser puxado para cima. No mar ocidental, velas, boias e ilhotes orientam a travessia do cais ao **Arco do Recife**; o selo está a **12,4 m de profundidade**. O veleiro é um marco de navegação, não um segundo sistema de pilotagem.

As 12 polilinhas terrestres somam **1.076,9 m** em projeção horizontal. As duas referências orientaram o recorte da costa, a hierarquia Casa → reino murado → gelo e a oposição fogo/terras secas. A inspiração náutica de _Pirates of the Enchiridion_ aparece na aproximação dos lugares pela água e nas silhuetas vistas de longe. Não há letreiros da ilustração espalhados pelo terreno.

## Arte do continente

As quatro imagens abaixo são da entrega pós-Baía (`48c0a35`). A visita pelo menu reutiliza todas elas; as dez imagens do restauro posterior são do operador, não do cenário.

| Arquivo em `assets/sprites/terra-de-ooo/` |  Dimensões | Uso                                                                                                                                              |
| ----------------------------------------- | ---------: | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `carta-de-chegada.jpg`                    | 1264 × 848 | Prancha ambiental de apresentação: Casa, lago, Doce e gelo. Só no fólio, não na GPU da paisagem.                                                 |
| `casca-da-casa.png`                       |  256 × 256 | Casca pintada que envolve tronco, raízes e galhos da Casa, legível ao contorná-la.                                                               |
| `grama-de-ooo.png`                        |  256 × 256 | Modulação de valor repetível dos prados e bordas vegetadas. A máscara do bioma a retira da neve, lava, rocha e fundo do mar.                     |
| `flores-da-trilha.png`                    |  128 × 128 | Um tufo isolado com base no solo. Pares de planos cruzados e instanciados nos prados; recorte `alphaTest: 0.5`, sem fileira de sprites vizinhos. |

**398.780 bytes** no total, dos quais **75.733 bytes** são as três texturas do ambiente 3D. Ampliação por `NearestFilter`, redução com mipmaps. Os demais biomas, castelos, cristais, ilhas, velas e recifes são volumes coloridos, sem folhas adicionais. Espuma, profundidade, névoa e céu são calculados, não imagens. Ícones da interface e carta vetorial são desenho de navegação; a carta usa as coordenadas do próprio mapa.

## Implementação e custo

- `js/dimension/sectors/ooo.js` é o adaptador lazy. `ooo/geography.js` contém costa, relevo, rotas e marcos. **25.921 amostras** (161², passo 2,4 m) são calculadas uma vez. Colisão, água, carta e terreno de perto concordam sobre a diagonal de cada célula. As consultas do controlador não recalculam a costa ou as funções de relevo.
- `ooo/landmarks.js` e `nature.js` descrevem a maquete em metros; `space.js` indexa **277 sólidos** em células de 12 m. Altura dos pés diferencia apoios sobrepostos. A câmera usa proxies estáticos, não raycasts contra as folhagens detalhadas.
- `scenery.js`, `terrain.js` e `scene.js` agrupam volumes por material e setor. A luz fixa é gravada na cor dos vértices dos volumes; juncos, pedras e gramas pequenos só são submetidos perto do observador. As **6.500 peças de autoria não são 6.500 chamadas de desenho**. Bosques têm versões distantes com histerese; o terreno alterna índices mantendo toda a borda entre quadrantes. A água profunda usa blocos coplanares, mas as margens conservam a grade fina. A névoa vai de 104 a 360 m no ar e de 3 a 42 m debaixo d’água. Não há sombras dinâmicas por peça, pós-processamento obrigatório nem dependência de CDN.

### Fluidez medida no continente (`48c0a35`)

Chromium headless / WebGL2, ANGLE Vulkan **SwiftShader (CPU)**, janela 960 × 600, DPR 1, animações ativas. Duas execuções **em série**, sem outras suítes em paralelo. Por estado: 10 quadros de aquecimento, depois 48 intervalos reais de `requestAnimationFrame` com a cena sendo desenhada (240 por resolução). Os pontos de partida foram preparados para isolar os meios; os movimentos usaram o controlador. O teste de câmera gira ao redor do operador parado, não move o operador. FPS = quadros / tempo decorrido; p95 é intervalo de quadro, não latência de rede nem tempo exclusivo de GPU.

| Estado             | FPS médio a 85% (816 × 510) | p50 / p95 a 85% (ms) | Draws / mil triângulos a 85% | FPS médio a 60% (576 × 360) |
| ------------------ | --------------------------: | -------------------: | ---------------------------: | --------------------------: |
| Corrida em terra   |                       12,05 |         83,3 / 183,3 |            37–47 / 75,8–88,1 |                       15,65 |
| Nado na superfície |                       12,41 |         66,7 / 216,6 |            23–26 / 48,6–58,8 |                       14,77 |
| Mergulho           |                       15,16 |         66,7 / 116,6 |            20–21 / 57,1–57,6 |                       20,00 |
| Voo livre          |                       19,07 |         50,1 / 116,7 |            18–23 / 57,6–62,2 |                       23,23 |
| Órbita de câmera   |                       12,41 |         99,9 / 116,7 |            30–37 / 64,4–84,8 |                       15,91 |

**Leitura:** os cinco estados funcionaram durante as amostras. O voo teve o maior FPS médio; a superfície da água teve o pior p95 a 85%. Reduzir a resolução ajudou o FPS médio em todos os casos, mas **não houve 30 FPS sustentados em software**. Não é uma certificação de fluidez em GPU física, Safari, Firefox ou telefone real. A escala de resolução continua ajustável no cabeçalho, sem alterar a física ou a distância das rotas.

## Validação reproduzível

Este é o registro da entrega original do continente. Para a revisão do operador e da entrada sem slot, veja a [prova no jogo atual](operador-em-terra.md).

- **329/329 testes Node**, em série, zero falhas ou saltos. Os oito testes específicos de Ooo verificam o portão de progressão, a malha/altura, a rede conectada a partir do spawn, a posição dos reinos na matriz, as **24 travessias terrestres** (12 caminhos, ida e volta), corrida/salto, interior da gruta, cais → recife → praia, voo completo desde a clareira até o pouso e selos sem escrita no progresso. **4/4 testes Python** de anatomia e registro do operador também passaram.
- **No navegador, com o menu e o armazenamento reais do jogo:** dois slots de QA, um bloqueado e um elegível. O primeiro não carrega o setor. O segundo abre o seletor, muda a página do guia/carta, embarca com rumo marcado, caminha, pula, gira e aproxima a câmera, usa I/P/M e registra os selos subaquático e aéreo. O teste aciona **F pelo botão de toque emulado**. Confere o mapa, as coordenadas, referências e inventário após Esc; volta ao Limiar sem os recursos de travessia de Ooo; reentra em Ooo e força perda de contexto WebGL para verificar o retorno 2D.
- Nesse teste WebGL, a margem do recife e a aproximação final do terraço foram **posicionadas para inspeção**, não cronometradas como uma viagem contínua. A travessia e o pouso sem reposicionar ficam nos testes do controlador de produção. Os resultados de FPS acima vêm de um teste separado, sem relógio de simulação acelerado.
- **Regressões WebGL verificadas:** entrada pelo jogo e recuperação de contexto (`dimension-browser`), Fenda → Baía → Limiar (`dimension-rupture-browser`), missão e motor 3D da Baía (`mare-mission-browser`, `mare-upgrade-3d-browser`), isolamento do Morfador/X10 (`dimension-master-morpher-browser`), setor alternativo sem as extensões opcionais (`dimension-port-browser`), instrumentos I/P/M e toque com texturas opcionais bloqueadas (`dimension-field-browser`) e as 704 projeções de nado/voo do operador do Limiar (`dimension-fluidos-browser`). Ao todo, **10 scripts de navegador distintos passaram**: os oito de regressão, o do slot de Ooo e o de perfil (executado nas duas resoluções). Não se extrapolou este ensaio para todos os mapas 2D ou navegadores móveis.

Para repetir, sirva a raiz do repositório e use Chromium com `BROWSER_EXECUTABLE` definido e `playwright-core` instalado (ou indique seu módulo em `PLAYWRIGHT_MODULE`). `PREVIEW_ORIGIN` é opcional e aponta para a **raiz do jogo**, não para a página de demonstração.

```sh
node --test tests/dimension-ooo.mjs
node --test --test-concurrency=1 $(find tests -maxdepth 1 -name '*.mjs' ! -name '*browser*' | sort)
node tests/dimension-ooo-browser.mjs
OOO_QUALITY=0.85 node tests/dimension-ooo-performance-browser.mjs
OOO_QUALITY=0.6 node tests/dimension-ooo-performance-browser.mjs
```

O perfil escreve `.qa/ooo/perfil-85.json` e `perfil-60.json` localmente. Fotos e logs de ensaio não são dependências do jogo.
