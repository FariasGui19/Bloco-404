# Terra de Ooo · carta de expedição 01

**Primeiro mundo aberto oficial do módulo 3D.** O Setor Limiar continua sendo o campo de testes. Ooo é um continente percorrível em terceira pessoa, não uma imagem usada como chão. [Abrir o jogo](../index.html) · [Atlas de demonstração](terra-de-ooo.html) (sirva a raiz por HTTP, como no README).

![Voo sobre as Terras Gramadas depois da lapidação: Casa na Árvore, lago, riacho, Reino Doce, Cordilheira Gelada e Floresta Negra ao fundo.](img/terra-de-ooo-lapidada.webp)

_Captura de verificação no jogo (SwiftShader), não a ilustração do seletor. O operador está em voo, olhando do sul para o norte; os flocos vêm do clima do bioma. A captura da entrega original continua em [`img/terra-de-ooo-em-voo.webp`](img/terra-de-ooo-em-voo.webp)._

## Etapa Casa na Árvore: fort monumental e Terras Gramadas à escala de jornada

- **Mundo 3×.** `PLAN = 3`: o continente mede agora **888 × 768 m** (1,156:1). Sobrevoar tudo virou um passeio longo — e cruzar as Terras Gramadas a pé é uma caminhada de verdade. Pico da Cordilheira Gelada a **84,6 m** (abaixo do teto de pouso das nuvens, 85 m); portão da muralha do Doce proporcional ao mundo.
- **Fort da Árvore fiel às referências** (Tree Fort do desenho): tronco colossal **torneado em perfil único** (LatheGeometry sinuosa, ~15 m na base, afinando para o alto; perfil **fechado no topo** — nada de céu por dentro) com **casca texturizada contínua**, **raízes-butress** em dois segmentos grossos que mergulham no gramado, **escada frontal de 11 degraus entre longarunas desembocando na porta**, **copa em bulbo contínuo ~2,3× o tronco** (domo torneado com lábio caído + três lobos fundidos, perfis fechados em cima e embaixo — sem "cumbuca oca") e **borda orgânica de moitas-recorte** (planos com alfa da folha 2×2 pingando do lábio), chaminé curva emergindo da coroa com **fumaça leve** animada, bandeirinha, **varanda leste com toldo de telhas** (postes verticais, sem mãos francesas), **cabana principal** sobre a varanda, **cabana alta num braço oeste**, **torre secundária** a sudeste com mirante e **ponte pênsil** entre elas, **oficina de base sobre alicerce de pedra** na margem da poça e **varal de lanternas** pendurado na barriga da copa. Seis acessos `E`: tronco, escada (teleporta à varanda), cabana, oficina, descida e (nas Terras) a trilha normal; os **faróis de acesso são esferas** suaves pairando baixo (sem losangos girando) e as **portas abrem para fora do vão**.
- **Terras Gramadas vivas**: **caminhos de pedras redondas** (chegada → escada do fort → oficina na margem sudoeste da poça), **poça dos lírios afastada 8–14 m da base** com pedras de passo, lírios deitados na água, juncos e **píer reto rente à lâmina** (deck 0,12 m, mourões afundando — nada flutuando sobre a água), **poço de pedra** com roldana na margem leste, **horta com abóboras e espantalho** (a paliçada antiga cortava a água e saiu), **cerca baixa** só em terreno seco, **anel de tufos altos assentando a base do fort** e a vista de chegada preservada (Casa → Doce → gelo na primeira olhada).
- **Arte (8 folhas, dentro do orçamento de 10)**: `casca-da-casa.png` (512², casca vertical com placas onduladas e nós — remapeia o tronco torneado sem costura), `telhado-do-fort.png` (256², telhas azul-ardósia) e `pranchas-do-fort.png` (256², tábuas quentes — o prisma dos telhados tem UV de duas águas), `folhagem-da-copa.png` (512², massas de folhagem com lóbulos caídos — mapeia o bulbo), **`moitas-da-copa.png`** (256², quatro moitas-recorte 2×2 com lóbulos pendurados — a borda orgânica da copa), `lirios-da-poca.png` (256², lírios/juncos com alfa limpo), `fumaca-da-chamine.png` (128²) e `flores-da-trilha.png` com **4 variantes** na mesma folha (2×2, uma chamada de desenho). Todas com `NearestFilter`, `alphaTest` limpo e fallback de cor sólida; a antiga folha de cortinas foi aposentada junto com as cortinas.
- **Custo domado no mundo 3×**: oceano agora tem **mescla dupla** (blocos 8×8 no mar profundo, 4×4 no gradiente, grade fina só na espuma), trilhas com seção de 3 vértices, leques do terreno em blocos 8×8 (erro ≤ 2 m) que somem a 450 m, silhuetas de bosque até 240 m, contagens de flora ~área^1,2 e raio de detalhe mais curto (terreno 34–40 m, flores 22–25 m, copas 33–37 m). Perfis abaixo.

### Fluidez na etapa Casa na Árvore

Mesmo protocolo (SwiftShader, DPR 1, 10 + 48 quadros por estado, em série), mundo 3× com o fort monumental e as folhas novas, qualidade 85% (816 × 510):

| Estado             | FPS médio | p50 / p95 (ms) | Draws / mil triângulos |
| ------------------ | --------: | -------------: | ---------------------- |
| Corrida em terra   |     12,36 |   99,9 / 166,6 | 69–75 / 185,6–224,4    |
| Nado na superfície |     14,85 |   66,6 / 149,9 | 39–41 / 107,6–108,6    |
| Mergulho           |     20,00 |   16,7 / 133,3 | 27–28 / 118,3–119,3    |
| Voo livre          |     17,46 |   66,6 / 133,4 | 41–45 / 143,5–144,1    |
| Órbita de câmera   |     13,33 |   83,3 / 133,3 | 52–68 / 111,3–172,5    | 13,03 | 83,3 / 133,4 | 53–67 / 111,1–171,9 |

Dentro dos tetos (**< 110 chamadas, < 225 mil triângulos**) com FPS médio **superior à etapa anterior em todos os modos**, apesar do mundo 33% maior em cada eixo.

## Evolução: continente vivo (escala 2,25×, portas, rotinas e clima)

- **Escala e jornada.** A planta passa por `P(x, z)` com `PLAN = 2,25`: o continente mede **666 × 576 m** (1,156:1, a mesma matriz 3×3). As 12 trilhas terrestres somam **2.423 m**; cruzar a pé da Casa ao Reino Doce leva da ordem de um minuto de caminhada — o mundo não se atravessa em segundos. Pico da Cordilheira Gelada a **79,1 m**; **1.028 sólidos** e **21.369 peças** de autoria; **14 ilhas** periféricas; **14 rotas** (a pé, água, ar) com pontes de lava automáticas onde a trilha cruza o magma.
- **Sem fendas.** O leque distante do terreno conserva todos os vértices de borda (blocos até 6×6 com erro ≤ 1,2 m), e a resolução cheia fica só no quadrante da câmera (45–52 m de histerese) — encostas e montanhas não abrem buracos. Onde a trilha cruza o fosso de lava do Fogo, o leito fica em nível (`routeDistance` achata a vala) e o tabuleiro da ponte assenta nesse chão firme, com guarda-corpos. Vaus e pontes dos riachos continuam secos para a física.
- **Acessos interativos.** `landmarks.js` define **15 entradas** (`porta`, `arco`, `escada`, `caverna`, `portal`) com fachada construída: vão escuro, batentes, degrau e farol losango flutuante. `doors.js` desenha folhas e faróis em **duas malhas instanciadas** (2 draw calls para o mundo inteiro); a folha abre suavemente a até 5 m e o farol cresce quando o operador se aproxima. `E` interage: escadas teletransportam ao outro patamar (varanda da Casa), portas e portais respondem com o aviso do lugar. A escadaria de glacê do castelo Doce tem degraus ≤ 0,1 m e a soleira nasce desbloqueada.
- **Vida com rotina.** O atlas `vida-de-ooo.png` cresceu para **1280 × 1024** com **11 espécies** — entra o **cidadão do Reino Doce** — e quadros A/B por criatura. Cada indivíduo tem tom próprio e rotina no estado: `prop` (doces, cogumelos), `wander` com coleira territorial (cidadão, gomadinho…), `patrol` em anel (geleca, chama), `hover`, `swim` e `fly`. As reações leem a posição do **operador** (não a da câmera): curioso aproxima, tímido recua, caracol se esconde, pássaro se espalha e levanta voo, geleca e chama perseguem dentro do território. Censo **509** figuras em 3 lotes de GPU.
- **Clima perceptível sem cegar.** Os **13 climas** (entram `rocha` e `brilho`) agora tingem também o **zênite do céu**, o horizonte e a **luz**: Floresta Negra escurece de verdade (luz ×0,7), o Fogo esquenta, o Gelado esfria. Névoas continuam com luminância contida e partículas ≤ 0,8 de opacidade; com movimento reduzido, partículas ficam paradas e mais discretas.
- **Custo controlado.** Oceano dividido em **9 malhas por quadrante** (mais horizonte separado) e rede de trilhas em 9 malhas: o frustum culling descarta o que está fora da vista. Copas 6×4, troncos 9 lados, mares mesclados abaixo de −1,15 m, grama com contagem ~área^1,5 e 1 lâmina por tufo. Perfis abaixo.

### Fluidez depois da evolução

Mesmo protocolo (SwiftShader, DPR 1, 10 + 48 quadros por estado, em série), mundo 2,25× com portas, rotinas e clima ativos, qualidade 85% (816 × 510):

| Estado             | FPS médio | p50 / p95 (ms) | Draws / mil triângulos |
| ------------------ | --------: | -------------: | ---------------------- |
| Corrida em terra   |     11,66 |   66,7 / 216,6 | 82–91 / 175,4–206,5    |
| Nado na superfície |     13,33 |   66,7 / 200,0 | 50–53 / 100,2–101,9    |
| Mergulho           |     18,23 |   16,7 / 199,9 | 30–31 / 112,9–113,7    |
| Voo livre          |     15,32 |   66,7 / 166,7 | 56–59 / 141,3–143,0    |
| Órbita de câmera   |     12,47 |   83,3 / 116,7 | 60–71 / 108,6–158,1    |

Dentro dos tetos do teste (**< 110 chamadas, < 225 mil triângulos**) com o mundo 2,25× mais rico; os pontos de amostragem passaram a ser da planta × 2,25.

## Lapidação 02: escala, relevo, vida e clima

- **Escala 1,5×.** Toda a planta de autoria (costa, relevo, rotas, reinos, marcos) passa por `P(x, z)` com `PLAN = 1,5` em `geography.js`. O contorno principal mede agora **444 × 384 m**, com a mesma proporção 1,156:1. A malha cobre 576 m (241² = **58.081 amostras**, passo 2,4 m) e o domínio navegável chega a ±285 m. As 12 trilhas terrestres somam **1.615,3 m**. A carta de papel continua desenhada na planta 384 × 320 e reduz as coordenadas por `1/PLAN`, então pinos e rumos coincidem com o mundo.
- **Relevo.** A **Cordilheira Gelada** domina o norte, com picos de até **69,6 m** e o colo do castelo a **53 m**. Acima de 28 m, as encostas ganham estratos de rocha e neve. Os três cones de fogo sobem a 24, 21 e 12 m. A chegada é **(7,5; 6,77; 60)**; o ombro da colina em volta dela foi limpo para que a primeira vista seja Casa → Doce → gelo.
- **Riachos.** Três riachos, com **401 m** de leito, descem do gelo e das colinas para o lago e o mar. O leito é raso e cruzado por vaus e pontes: nenhuma trilha a pé entra em modo de nado. A fita d’água animada é só visual.
- **Reinos e ilhas.** Os marcos foram redimensionados junto com o mapa; a Casa na Árvore cresceu 1,4× e ganhou quintal. São **571 sólidos** de colisão e **13.490 peças** de autoria. Há **dez ilhas** periféricas, entre elas duas novas de alto-mar: a **Ilha do Templo** (pirâmide com rotunda) e a **Ilha do Vapor**, com fumarola. A muralha de basalto do fogo agora é um arco ao norte, aberto para a trilha do sul.
- **Vida.** `ooo/life.js` espalha **301** figuras do novo atlas `vida-de-ooo.png`: doces, cogumelos, gomadinhos, caracóis, pinguins, gelecas, assombros, chamas, peixes e pássaros. Cada espécie aparece no seu meio (peixes no mar, pinguins no gelo, chamas no fogo). As figuras são billboards instanciados que giram só no eixo Y. Os vulcões e a Ilha do Vapor soltam plumas. Toda a vida custa **3 lotes de GPU**.
- **Clima.** São 11 climas: campo, doce, gelo, bosque, brejo, fogo, baldio, geleca, nuvem, mar e fundo. `climateAt(x, y, z)` escolhe o clima pela região, pela altitude e pelo mergulho. Cada clima define cor e alcance da névoa (de 45–260 m no brejo a 140–560 m nas nuvens; 3–42 m debaixo d’água), além de céu e partículas: pólen, açúcar, neve, vaga-lumes, brasas, poeira, esporos de geleca ou bolhas. A troca é gradual em terra e instantânea ao cruzar a superfície da água. O movimento das 760 partículas é integrado na CPU para não dar saltos; com movimento reduzido, as partículas ficam paradas.
- **Voo.** Parado no ar, o operador balança suavemente no plano da tela; em cruzeiro, o balanço diminui. O esterno continua preso ao centro físico, e cápsula e câmera não mudam.

![Ilha do Templo em alto-mar, vista em voo.](img/terra-de-ooo-templo.webp)

O que segue é o registro da entrega original, na planta 1× (multiplique distâncias e coordenadas por 1,5 para o mundo atual), com o perfil de fluidez atualizado abaixo.

## Casa da Árvore esculpida: o fort em GLB

O fort monumental passou do procedural para o **modelo 3D exportado pelo artista** (`assets/models/cenario.glb`, diorama Sketchfab de 92 MB com 177,8 mil tris em 691 primitivas). O otimizador `tools/otimizar-cenario-glb.mjs` converte o diorama em geometria de jogo:

- **Escala épica.** Do chão das Gramadas, o horizonte FECHA: (1) **cortina de morros** no relevo (anel a 150–210 m do fort, ±15 m com módulo angular — vales para as rotas atravessarem, `smooth(routeDistance, 24, 64)` alarga o corredor); (2) **névoa por altura** (`PARAMS_NEOUA` em geography.js): chão 0,34×/0,47× do alcance do clima (só silhuetas fantasma de reinos distantes), mirante 1,0×/1,2× (marcos despontam); (3) **silhuetas distantes** (`PARAMS_HORIZONTE` em ambiente.js): castelo de gelo, castelo doce, vulcão e balcão norte como cones Lambert a 880–940 m desde a rodada 8 (atrás dos reinos reais: Doce 287 m, Gelo 562 m, Templo 954 m, Vapor 1080 m) — fog de graça, sem malhas carregadas. Tudo sem colisão nem update por frame.
- **Terras Gramadas ~260 m.** No desenho, Finn e Jake não enxergam outros reinos da clareira — o horizonte é todo grama. O platô é uma elipse de 96 m + falloff de 36 m (~260 m de clareira contínua), com a lagoa do jogo preservada na franja (batimetria intacta). As estradas de terra do continente **não pintam dentro do platô** (o disco do GLB tem as próprias pedras); a malha do jogo funde para o tom do disco (#839644) — sem recorte circular. A fauna animada (10 folhas instanciadas: grama/flores ao vento, pássaros pousados e em voo, borboletas, coelhos, caracóis, peixes saltando na lagoa, folhas caindo e vagalumes) só submete os draws com o operador no raio de vida (172 m desde a rodada 8) da âncora de cada bando.
- **Diagnóstico e escala.** O export usa nós com escala 0,01 do Sketchfab e mede ~1,6 u de altura por ~1,15 u de folhagem; com **1 unidade = 34 m** (`SCALE = 34`) o fort crava as metas acordadas: **altura total 54,4 m** (faixa 45–60), **copa 39,1 m** (30–40) e **tronco na base ~12,7 m** (10–15). A base assenta num **platô do relevo** (`FORT_PAD` em `geography.js`: elipse de 40 m a 6,2 m com falloff de 16 m, aplicado no `HEIGHTS` — malha, colisão e mar enxergam o mesmo chão), e `terrainHeight()` conforma o gramado exportado a esse platô; as raízes/saia mergulham **2,2×** (`SKIRT`) sob o gramado — sem fresta sob a copa, sem raiz cortando o solo.
- **Otimização.** 177,8 mil → **74.001 tris** (simplificação meshopt por classe de material, alvos maiores para tronco/rampa/copa), **691 → 28 buckets de desenho** (uma chamada por material texturizado + bucket de vertex colors), **21 texturas** reempacotadas (`.qa/glb-tex/`), GLB final **3,93 MB**. Superfícies-fio quebradas do export são descartadas; meshes 16-bit são promovidos a Uint32 antes do simplificador; imagens embutidas carregam `mimeType` explícito (sem ele o GLTFLoader assume PNG e JPEGs não decodificam).
- **Colisão e acessos.** Só estruturas sólidas: casca do tronco (elipse de 12,7 m até a copa), **80 células-degrau de 1,1 m** rasterizando a rampa espiral (subida com **E**, degraus ≤ 2 m), **20 pontes nos vãos do anel da rampa** (arestas faltando no export — o operador não anda no ar) e corpos de parede para a **máquina/caldeira a sudeste** e o **galpão a oeste**. O pé da rampa é eleito junto ao tronco (≤ 8 m do eixo) — prateleiras de raiz distantes não disputam a base. Folhagem e props não têm corpos. Acessos `E` refitados ao GLB: **porta do tronco** no chão (leste), **escada da rampa** (teleporta ao alto, 32,7 m), **mirante da copa**, **descida** de volta ao quintal e **oficina** a oeste — 16 acessos no continente, teste garante ≥ 15 livres e acionáveis.
- **Carga e descarte.** `treefort-glb.js` carrega o GLB **assíncrono com cache de Promise** (reentrada sem re-parse), `matrixAutoUpdate=false` em todas as sub-meshes, anisotropia 4 contra cintilação, falha logada no console **sem derrubar a dimensão** (jogo segue sem o visual) e `dispose` completo (geometrias, materiais, texturas) ao sair. Nenhuma alocação por frame; a URL do modelo resolve por `import.meta.url`, então páginas na raiz e em `/docs/` carregam o mesmo arquivo.
- **Lagoa de verdade.** A lagoa é um corpo d'água real: o gramado e a mancha verde do export são **abertos** na elipse (o fundo é o terreno do jogo), o `HEIGHTS` escava uma **bacia de 2,2 m** com bancos suaves e a lâmina nativa (shader do oceano com paleta própria, disco cheio) cobre o espelho a 1 cm acima do gramado — margem, praia e fundo, com espuma, vitórias-régias ondulando, peixes e respingos. Uniformes `uTime`/`mist`/`sub` **compartilhados por referência** com o mar (um único update por frame).
- **Spawn e trilha.** A chegada da expedição é a **clareira oeste, defronte à porta do tronco** (−37,29; −6,75 — vista aberta da fachada depois da remoção da ponte-deck), e a trilha “casa” faz um laço pelo portão sul antes de voltar ao fort. A fumaça sai do **bocal real da chaminé** (medido do GLB: −36,0; 45,0; −9,8), nunca solta na copa. O “mirante da copa” é chegada aberta (sem folha de porta flutuante). No litoral oeste, a faixa de areia do desembarque virou trilha ligada à rede (as portas de flora mantêm a praia livre de troncos).
- **Custo.** O fort em GLB acrescenta 74 mil tris e 28 chamadas ao quadro mais pesado: o teto de submissão do perfil sobe de 225 mil para **300 mil tris**, com o teto de **chamadas (110) intacto** (amostrado em 102). O antigo fort procedural submetia ~4 mil tris; o herói visual da dimensão agora é o modelo do artista, custo incompressível sem esvaziar o fort. Em GPU física o acréscimo não move o FPS; os números abaixo continuam do protocolo SwiftShader.

### Rodada 8 — o mapa ampliado (PLAN 5,42)

A planta cresce de 3 para **5,42 m por unidade** (fator 1,81): o vizinho mais
próximo do fort (Ilha do Gelo) fica a **557 m** — exatamente a distância que
antes separava a casa do Templo. Viagem virou jornada: voo de cruzeiro
7,5 m/s (boost 17 m/s, −17 de energia/s), boat 8/13, nado 3/5,5; atravessar o
continente de boost leva ~3,5 min. O grid do terreno vai a ±841 m (433 linhas,
célula 3,89 m — mesma contagem de triângulos), o mar funde blocos só fora das
bacias interiores (fim das facetas triangulares sobre a lagoa, malha dela
refinada para 16×40), a poça dos lírios é re-escavada DEPOIS do platô do fort
(em (−90,25), longe de cabana/galpão/rampa — o GLB é re-conformado pelo
otimizador) e o complexo do recife (arco, corais, boias, trapiche) foi
re-ancorado dentro do limite jogável, com SPAWN derivado bit a bit da trilha
"casa". Horizontes distantes vão para 880–940 m, névoa dos billboards para
271/940, climas e raios de simulação escalam por `PLAN/3` (nevasca, pólen,
criaturas — nada encolhe no mundo grande). Fauna: billboards **cilíndricos**
(de cima os sprites ficam de pé em vez de virar cartaz deitado; nuvens
esféricas e aquáticas top-down com modo próprio), **8 quadros** nas folhas
dos animais terrestres (coelhos, sapo, esquilo, porquinho) e espuma
**ondulada** (dois senos defasados) no oceano e na lagoa. O raio de vida
sobe para 172 m e acende POR BANDO (âncora da região no load): patos ligam
perto da poça, peixes perto da lagoa — e a câmera distante não paga nada.

### Rodada 9 — o ecossistema vivo (clima ↔ lago ↔ rotina)

O fort deixa de ser um diorama: **clima, água e fauna passam a conversar**.
Dois módulos novos, sem alocação no loop de renderização:

- **`ecossistema.js` — a máquina de climas.** Uma cadeia de Markov com quatro
  estados (limpo → garoa 0,32 → chuva 0,62 → tempestade 1,0) transiciona a
  cada 25–60 s por probabilidades fixas; a intensidade persegue o alvo a
  0,22/s (transições suaves, sem "cut" de céu) e o vento acompanha até 1,6.
  A chuva é `THREE.Points` (420 gotas, caixa de 27 m que segue a câmera,
  queda+vento resolvidos na GPU por `mod(uTime)`) e só fica visível acima de
  14% de intensidade. O nível do lago é um acumulador: enche ~6 min de
  tempestade, evapora ~40 min de céu limpo, com `NIVEL_AGUA={value}`
  exportado por referência para as 5 folhas aquáticas de `anim.js` —
  a lâmina anda dentro de limites seguros (**nunca acima da linha d'água
  original do GLB**: `nivelM = (nivel−1)·0,59`, lâmina 5,75–6,34 m), então
  enchente não transborda nem quebra margem. O mesmo estado alimenta o
  shader de água (`uChuva`/`uVento`: termo `gotas` na espuma do oceano e da
  lagoa), a névoa (×0,38 na tempestade) e o céu (lerp para `COR_CHUVA`).
- **`fauna-rotina.js` — três espécies com rotina real.** Coelho (forrageia
  no gramado, **corre para a copa da árvore na tempestade**), sapo (inverte:
  chuva é festa — forrageia 75% do tempo; tempestade o manda para a margem),
  pato (vive na lâmina; na tempestade desacelera 45% e se encosta na margem
  a sotavento). Cada agente escolhe ações por pesos que dependem do bucket
  de clima (<0,5 limpo / <0,85 chuva / ≥0,85 tempestade), caminha até o alvo
  com chegada proporcional, salto sincronizado pela própria taxa de animação
  (`mod(time·rate)`) e sombra-projeção compartilhada. Estado em **SOA plano**
  (12 floats × agente), IA em passo controlado de 0,2 s, alvos pré-computados
  no load (30 margens da lagoa/poça, 9 abrigos na copa, 22 pontos de água) —
  zero objetos ou vetores criados por frame.
- **Regionalização.** `habitatAt` (geography.js) resolve o perfil climático
  da câmera a cada tick: Gramadas/Doce/Fruta/Gelo/Rocha recebem chuva ×1,0,
  Madeira ×1,15 (mais úmida), Brejo ×1,35 (alagado), Limiares ×0,9,
  Deserto ×0,45, **Gelo 0 (neve própria)** e Brasa 0,12 (fagulhas). Viagens
  entre reinos atravessam climas diferentes de verdade.

**Custo medido:** +2 draws na tempestade (chuva + agentes), desempenho
127 draw calls / 258 mil triângulos no pior modo (terra) — teto de 138/287k
preservado. Suíte nova `tests/dimension-ooo-ecossistema.mjs` (5/5): gira o
clima 14 min simulados, força tempestade e confere lago subindo junto com
fauna/lâmina (e secando ao sol), valida o perfil regional por habitat,
exige coelho na copa <22 m e sapo fora de forrageio na tempestade, e
cronometra eco (1000 ticks <800 ms) e rotina (6000 frames <1200 ms).

**Parâmetros (runtime-editáveis):** `PARAMS_ECOS` em `ecossistema.js` —
`transicoes` (matriz de Markov), `resposta` 0,22/s, `alcanceNivel` 0,59,
`entradaCheia` 1/360, `evaporacao` 0,0004, `nivelInicial` 0,62, `gotas` 420,
`tick` 0,25 s, `perfisChuva` por habitat. `PARAMS_ROTINA` em
`fauna-rotina.js` — `tick` 0,2 s, `chegada` 0,75, `raioVida` 172 e o def de
cada espécie (velocidade, janela/salto do pulo, faixas de quadro por ação,
pesos de ação por bucket de clima).

### Rodada 10 — tempo do dia, anomalia do Operador Nulo e clima no player

A lapidação do mundo externo começa por dar **hora do dia, noite viva e
consequência física** ao clima — paletas ancoradas nas artes de direção
(`arte/direcao/gramadas-tarde-9x16.png` e
`arte/direcao/gramadas-noite-anomalia.png`). Três módulos novos, todos sem
alocação por frame:

- **`tempo.js` — ciclo dia/tarde/noite (10 min/dia).** Um relógio de fase
  (0..1) funde duas janelas com `smoothstep` (tarde a partir de 50% do
  ciclo, noite a partir de 68%, alvorada no wrap 1→0) e dirige: cores do
  céu (zênite/meio/vala por fase — tarde âmbar/lilás, noite índigo), névoa,
  luz ambiente (hemi ×0,84 na tarde, ×0,48 na noite), **sol em arco**
  (uniformes novos `uSolDir`/`uSolInt` no shader do céu — o disco nasce a
  leste e se põe a oeste) e **estrelas + lua crescente** (1 draw de Points
  com PRNG próprio seed 4040909 + sprite procedural de canvas, opacidade 0
  de dia). Ordem da mistura de cor no `setCamera`: bioma → tarde/noite →
  cinza de chuva. O clock nunca congela (reduced-motion não para o tempo).
- **`anomalia.js` — o Operador Nulo olha o fort.** À noite (noiteM > 0,85),
  com chance baixa (~0,68 evento por noite) e cooldown entre eventos, um
  **quadro de glitch abre no céu NNE**: estática de blocos RGB re-rolando
  em duas velocidades, linha de varredura rasgada e a silhueta do NEXO-04
  flutuando dentro (sprite procedural, bob senoidal). Fade suave de força;
  amanhecer corta o evento. Fora do evento `visible=false` — zero draw.
  QA: `window.__anomalia.forcar(60)` + `__tempo.forcarFase("noite")`.
- **`clima-player.js` — o clima aperta de verdade.** Injetado DEPOIS do
  step do controlador (camada do setor): com chuva perceptível, vento
  empurra em voo/áreas altas abertas (até ~1,25 m/s² · vento · chuva, com
  direção que gira devagar), rajada leve no chão aberto acima de 40% de
  chuva, e piso encharcado aplica arrasto viscoso leve acima de 50% (a lama
  custa ~5% de velocidade — sentida, sem travar). **Sob a copa (24 m do
  tronco) nada disso existe** — abrigo é sistêmico. Trilhas/testes que
  rodam o SpatialController sozinho ficam bit a bit idênticos.
- **`audio.js` ganhou a camada de chuva:** fonte de ruído sempre presente
  com ganho seguindo `ECOS.chuvaReg`; sob abrigo o filtro passa-baixa fecha
  de 1500 Hz para 460 Hz e o ganho cai a 32% (a chuva fica "lá fora");
  vento ganha corpo com a chuva; **pássaros dormem à noite e se calam na
  tempestade** (sistema, não aleatório).

**Custo medido:** 126–129 draw calls no pior modo (teto 138 preservado —
estrelas/lua/anomalia somam ≤2 draws visíveis só de noite); 3000 frames de
tempo+anomalia+vento em <400 ms no node. Suíte nova
`tests/dimension-ooo-tempo.mjs` (5/5): ciclo com transições suaves e wrap
do amanhecer, cores/sol reagindo por fase, anomalia que não abre de dia e
some ao amanhecer, vento empurrando aberto/alto com a copa cancelando tudo,
lama freando sem travar, e custo.

**Parâmetros (runtime-editáveis):** `PARAMS_TEMPO` em `tempo.js` — `ciclo`
(600 s), janelas `diaFim`/`tardeFim`/`amanhecer`, `transicao`, `paleta`
(dia/tarde/noite: zen/mid/fog/luz), `lux` (0,16/0,52), `estrelas` (380),
`solElevMax`. `PARAMS_ANOMALIA` em `anomalia.js` — `pos` (quadro NNE),
`w`/`h`, `chancePorSeg` (1/300), duração 45–80 s, `bob`. 
`PARAMS_CLIMA_PLAYER` em `clima-player.js` — `ventoVoo` 1,25, `ventoChao`
0,34, `molhado` 0,55, `chuvaMin` 0,05. `PARAMS_AUDIO` — `chuva` 0,2,
`chuvaFiltro`/`abrigoFiltro` (1500/460 Hz), `abrigoMul` 0,32.

### Rodada 11 — cadeia alimentar, áudio posicional e auditoria anti-flutuante

A fauna ganha **predador de verdade** e o mundo ganha **auditoria constante
de ancoragem** (a flutuação que aparecia no gramado era rastreada até a
causa-raiz e virou suíte permanente):

- **Auditoria anti-flutuante (análise constante).** Dois varredores novos
  rodam em toda rodada: `tests/dimension-ooo-flutuantes.mjs` compara cada
  instância instanciada (732) com o terreno do relevo — âncora raiz
  canônica (`H+0,52·s−0,05`), lâmina da lagoa, bandas de céu (órbitas/véus)
  e faixa de recusa (`place` devolveu null) — e
  `tests/dimension-ooo-flutuantes-browser.mjs` percorre as malhas renderizadas
  no mundo vivo (`window.__oooScene`), incluindo as sombras-projeção e os
  agentes da rotina. A primeira rodada **pegou 4 espécies afundadas de
  verdade**: porquinho/ovelha/gatinho/lagarto devolviam `y=0` sem `raiz:1`
  (6 m sob o gramado após o replane) — corrigidos com a âncora canônica. A
  segunda **pegou sapos meio enterrados no ombro da poça**: o chão dos
  agentes era re-amostrado só no tick de 5 Hz; agora é por frame (fim do
  afundamento em encosta). Restaram 0 violações nas duas suítes.
- **Coruja caçadora (cadeia alimentar nascendo).** De dia dorme no anel de
  ramos (órbita quase parada na copa); à noite, com céu aberto, caça em
  órbita baixa (~9 m) e **MERGULHA** a cada 40 s (5 s a 4,5 m do chão) — o
  barramento `ECOS.predadorM/X/Z` acende e a rotina **espanta coelhos num
  raio de 18 m para a copa** (predação interrompe a rotina normal). Na
  tempestade a coruja volta ao galho (sistema, não script). Uniformes
  `uMovA/uMovB` escritos por referência — 2 `.set` por frame, zero alocação.
- **Áudio posicional da cadeia e da anomalia.** Três vozes novas no
  `audio.js` procedural: pio duplo da coruja (só noite limpa), coaxada
  tripla do sapo (perto da margem, noite ou chuva) e o **zumbido
  desafinado** do quadro de glitch (duas serras 55/57,3 Hz filtradas, ganho
  ×força da anomalia — o Operador Nulo agora se anuncia pelo ouvido antes
  de ser visto).
- **Fix de qualidade de vida:** `anomalia.forca()` expõe a força sem criar
  objeto por frame; folhas com prefixo duplicado no `name`
  (`anim-anim-*`) documentadas nos varredores (cosmético, sem custo).

**Custo medido:** perf 129 draw calls / 258 mil triângulos no pior modo
(teto 138/287k preservado); 6000 quadros de fauna+rotina+caçada <1200 ms
no node; varredura completa do browser é um passeio `traverse` único (só
em QA, nunca no jogo). Suítes: flutuantes 4/4 node + 1/1 browser,
cadeia 3/3, regressão node 19/19, browser completa OK, trilhas 13/13.

**Parâmetros (runtime-editáveis):** `PARAMS_ANIM` — bloco `coruja*`
(dorme/caça/mergulho: raios 6,5/17/15 m, alturas 25/9/4,5 m, omegas,
`corujaCiclo` 40 s, `corujaMergulhoS` 5 s, `corujaPavor` 18 m).
`PARAMS_ROTINA.corujaPavor` (18 m, casado com anim.js). `PARAMS_AUDIO` —
`coruja` 0,06, `sapo` 0,09, `anomalia` 0,12.

### Rodada 12 — noite sistêmica (a casa acende), Bolt 3D e âncora medida

A lapidação da fase anterior (fim dos flutuantes DE VERDADE) e a inversão
da leitura noturna que o operador pediu: **à noite o mundo dorme e o fort
acorda**. Referência: `arte/direcao/noite-fort-janelas.png`.

- **Âncora pela base de contato MEDIDA (fim dos flutuantes).** As 41 folhas
  de sprite foram medidas por imagem (linha mais baixa de pixels opacos,
  pior quadro — `BASE_FOLHA` em `anim.js`): a arte ocupa 87–98% do quadro
  (a regra antiga `+0,52·s` assumia 48% de vazio — flutuava grama 0,7 m,
  capim-alto 1,0 m, girassol 1,7 m, tudo com o pé no ar). A âncora nova
  `H − (1−base)·s` ENTERRA o vazio e assenta a arte no chão exato;
  coelhos (galope com quadros aéreos 0,69–0,98) ancoram pelo quadro de
  contato. Caranguejo vira `raiz`. Os agentes da rotina recebem a mesma
  fórmula com a escala real de cada um. Varredura viva: **0 violações em
  732 instâncias** — e a auditoria node/browser valida a fórmula nova.
- **Noite sistêmica — o mundo flat escurece junto.** O chão/vegetação/
  estradas são `Basic+vertexColors` (não recebem luz — por isso o mundo
  ficava claro com a noite). `TEMPO.luzMundo` (dia 1,0 → tarde 0,90 →
  noite **0,26**; tempestade ×0,35 extra) é escrito por frame nos materiais
  flat coletados uma única vez no load (inclui os do GLB, que resolvem
  depois) e nos shaders (`uDiaLuz` em sprites/rotina/ambiente/água —
  vagalumes têm luz própria e brilham). Descoberta do QA: a água precisa
  de piso próprio (`uAguaLuz = luzM²`, 0,07 à noite) porque a conversão de
  colorspace realça escuros e a lagoa "brilhava"; e o fort texturizado é
  `MeshStandardMaterial` — entra no piso do "lar aceso" (0,45, mais claro
  que o mundo 0,26).
- **Casa acesa + lampião.** Três planos quentes nas janelas (2 da cabana,
  1 da casa do tronco, +0,25 proud do vidro assado) acendem com a noite
  (opacidade = noiteM, `visible=false` de dia — zero draw) + 2 PointLights
  quentes que banham as paredes. A leitura noturna invertida: mundo índigo,
  janelas douradas, lagoa quase preta refletindo.
- **BOLT 3D (Prioridade 5 — primeiro contato do companheiro).** Identidade
  do 2D confirmada nos arquivos (`companions.js`: "o cachorro do criador";
  sprite `companions/bolt.png`: border collie **blue merle**). Nasce 3D de
  verdade em `companheiro.js`: corpo mesclado em UMA geometria com cores
  por vértice (Lambert — escurece com a noite e recebe a luz da casa) +
  4 pernas animadas (trote diagonal) + orelhas eretas + coleira teal +
  sombra-projeção. Sistêmico: dorme enrolado na clareira (spawn −46,5,−9,5),
  o operador a <8 m o acorda, ele SEGUE (passo 5,4 m/s, sprint 8,6), SENTA
  a <3 m, TREME na tempestade (não abandona) e na ANOMALIA encara o quadro
  de glitch e **late** (áudio procedural, voz quadrada 540/420 Hz). Alças:
  `window.__bolt.estado()` e `__bolt.late()`.
- **Custo:** perf 136 calls de dia / 258k tris (teto 138 preservado —
  janelas sem draw fora da noite); 6000 quadros do Bolt <400 ms. Suítes:
  noite/Bolt 3/3, flutuantes 4/4 + browser 1/1, regressão node 29/29,
  browser completa OK, trilhas 13/13.

**Parâmetros (runtime-editáveis):** `BASE_FOLHA` em `anim.js` (medido da
arte — não editar à mão sem re-medir); `PARAMS_TEMPO.lux` dirige
`luzMundo` (fatores 0,6/1,42 no cálculo); `PARAMS_COMPANHEIRO` em
`companheiro.js` (spawn, distâncias acorda/senta/corre, velocidades,
paleta merle); água: `uAguaLuz = luzM²` no `scene.js` (piso noturno).

### Rodada 13 — relógio em tempo real, casa realmente acesa, Bolt pixel art

Três correções diretas do operador (mais as 10 artes do filhote):

- **Relógio do dia em TEMPO REAL.** O `dt` do render é clampado a 50 ms
  (runtime) — em fps baixo o ciclo andava em câmera lenta e "parava no
  entardecer" após 7 min. O tempo do dia agora mede wall-clock (cap 2 s
  para troca de aba): **+0,031 do ciclo em 15 s reais, medido no jogo**.
  Ciclo reduzido para **480 s** (8 min em tempo real; noite ~5,4 min).
  Gameplay segue o dt da simulação como antes.
- **Casa realmente acesa.** O piso do "lar aceso" subiu de 0,45 → **0,74**
  (o fort é o ponto MAIS claro da noite) e as PointLights subiram para
  42/34 com raios 38/30 m — as janelas douradas e a luz quente agora leem
  de longe (validado no jogo: fachada da cabana banhada de âmbar contra o
  mundo índigo). Janela nova na fachada oeste da cabana (visível na volta
  ao redor do tronco).
- **BOLT em PIXEL ART, igual ao operador.** Folha nova
  `bolt-filhote.png` (8 quadros 64×64, mesma convenção da fauna): trote
  [0..3], sentado (rabo baixo/alto) [4,5], dormindo enrolado [6] e
  latindo [7] — gerada das artes do filhote desta rodada (chroma-key do
  magenta, fatia, normalização 64×64 **alinhada pelo pé**, base de
  contato medida 0,984). Mesmo pipeline dos billboards (cilíndrico,
  espelhamento pelo rumo relativo à câmera, `uDiaLuz` compartilhado, fog,
  sombra-projeção). O cérebro é o mesmo: dorme → acorda a <8 m → segue
  (5,4/8,6 m/s) → senta a <3 m → treme na tempestade → encara a anomalia
  e late. Filhote compacto (escala 1,3 — ~0,75 m na arte).

**Custo:** perf 130 calls de dia (teto 138 ✓); varredura viva 733
instâncias, 0 violações; node 29/29 (noite/Bolt com faixas de sheet e
espelhamento testados); browser completa OK (um flake do SwiftShader no
segmento de nado — verde na re-rodada); trilhas 13/13.

**Parâmetros (runtime-editáveis):** `PARAMS_TEMPO.ciclo` (480 s);
`PARAMS_COMPANHEIRO` (spawn/velocidades/escala 1,3/rate 2,8/base 0,984);
lar aceso: `lf` piso 0,74 e intensidades 42/34 no `scene.js`.

### Rodada 14 — Bolt sólido, lampiões nas portas, primeiro lote 3D da fauna

Três correções diretas do operador (mais as 10 artes da fauna 3D):

- **Bolt NÃO pisca mais e NÃO fica eternamente deitado.** Causa raiz
  encontrada em código: os `InstancedBufferAttribute` do sprite
  (`aOffset`/`aEstado`) nunca recebiam `.needsUpdate = true` — o estado
  visual e a posição congelavam no quadro inicial (ele NASCIA dormindo e
  nunca mais subia para a GPU). Agora os buffers são
  `DynamicDrawUsage` com upload **por frame**. O "some e aparece" era a
  âncora enterrada 2 cm no terreno: o pé agora fica no chão exato
  (+0,03 m). E o espelhamento (`uVira`) ganhou **histerese ±0,25** —
  sem ela, o rumo oscilando em torno da câmera espelhava todo frame
  (piscar). Validado NO JOGO: FSM completa 0 dorme → acorda → segue →
  **senta (dist 2,4)** → late visual na anomalia (`aEstado` atinge 3);
  histerese: 0 flips em caminhada reta E em oscilação fina de órbita
  (antes: flip por frame).
- **Lampiões de ferro nas PORTAS de verdade** (entrances do GLB:
  tronco e cabana) — poste + braço + lanterna de vidro EMISSIVO (cinza
  de dia, `#ffd9a0` à noite). As duas PointLights da cena foram
  RE-ANCORADAS nas lanternas (y 7,46): poça de luz quente na porta e no
  caminho, não mais no meio da fachada. As janelas douradas da r13
  continuam. Validado no jogo: 2 vidros quentes + 2 luzes >25 à noite,
  screenshot da entrada da cabana banhada de âmbar.
- **PRIMEIRO LOTE 3D DA FAUNA: coelhos com VOLUME real**
  (`coelhos3d.js`) — fim do billboard "avulso que acompanha a câmera"
  para a espécie mais visível. Corpo low-poly instanciado
  (tronco/barriga/cabeça/focinho/2 orelhas/cauda mesclados em UMA
  geometria com cores por vértice, MeshLambert — escurece com a noite)
  + **4 pernas animadas** (InstancedMesh por perna, pivô no quadril,
  trote diagonal) + **salto de coelho** (janela de impulso 2,4 s dentro
  do ciclo, corpo inteiro no ar, sincronizado com a fase que anda junto
  com o passo) + sombra-projeção + **rumo do MOVIMENTO no mundo**
  (não da câmera). O cérebro sistêmico inteiro migrou da rotina:
  habitat com regra de inclinação, fome/sede nas margens secas, abrigo
  na chuva, fuga da coruja, tempestade — em SOA Float32Array (12
  floats/agente), IA 5 Hz, zero alocação por frame, **6 draws** para os
  9 agentes. Sapo/pato seguem no próximo lote (mesma fórmula).
  **Artes de referência da rodada:** coelho-3d-referencia,
  coelho-ciclo-salto (AGACHA→ESTICA→AR→POUSA), sapo/pato/esquilo/
  ovelha/porquinho-3d-referencia, billboard-vs-3d, fauna-3d-alvo e
  lanternas-portas (em `arte/direcao/`).

**Custo r14:** orçamento de submissão 138 → **148** (coelhos +6 sempre;
lampiões culled); medido no jogo: 131–141 < 148 ✓, tris 259 k < 300 k ✓;
varredura anti-flutuante estendida ao lote 3D (matrizes de instância
auditadas contra o terreno) — 0 violações; suítes migradas
(coelho-sprite → coelhos3d em cadeia/ecossistema/flutuantes) — **node
391/399** (as 8 falhas restantes são débito pré-existente: 4 suites de
browser sem `BROWSER_EXECUTABLE`, 2 testes de geografia congelados no
mundo PLAN=3 e 2 de órbita/nado do ambiente antigo); QA browser r14
dedicado: FSM + histerese + lampiões + orçamento, exit 0; suíte Ooo
principal e perfil a 85% passam.

**Parâmetros (runtime-editáveis):** `PARAMS_COELHO` em `coelhos3d.js`
(n 9, velocidade 4,2, janela 2,4, salto 0,22, cores); histerese do
`uVira` (±0,25) e âncora do pé (+0,03) no `companheiro.js`; lampiões:
`FRENTE`/lanterna no `scene.js`.

### Checklist de verificação no navegador

1. **Chegada:** embarcar na Expedição: Terra de Ooo — o operador nasce na clareira a leste do fort, com a árvore inteira em quadra (54 m; câmera `far` cobre o topo) e a porta do tronco sinalizada pelo farol.
2. **Ambiente vivo + fauna (40 folhas, encaixe por zona).** O clock do mundo **nunca congela**: `reduced-motion` abafa transições de câmera, mas o `uTime` da atmosfera segue (vento, água e fauna são parte do lugar — verificado com diff de pixels entre frames no QA). Tufos/arbustos/flores **ancoram pela base no chão** (`H(x,z) − 0,52·escala`) e só nascem em terreno plano livre de colisão (`blocked` + regra de inclinação > 0,8 m — fim dos matos flutuantes). Lote 4: **sapos** (pulinhos perto da água), **patos nadando** e **tartarugas** na lagoa, **libélulas** rente à água, **beija-flores** pairando, **abelhas** zumbindo, **esquilos** no anel de sombra do tronco, **capim-alto** e **arbustos** com florzinhas, **bandeirinhas tremulando** nos corrimãos da rampa; lote 5 ENCAIXADO POR ZONA (sem poluir): **coruja** dormindo no alto da copa, **pica-pau** martelando o tronco, **porquinhos** no campo do desembarque (setor oeste), **ovelhas** pastando ao sul, **gatinho** junto à cabana, **lagarto** tomando sol nas pedras do poço, **caranguejos** na margem arenosa da lagoa, **pererecas** entre os juncos, **girassóis-gigantes** do campo sul e **pedras-dormindo**. Toda fauna terrestre tem **SOMBRA-PROJEÇÃO** (um único InstancedMesh de discos — "planta" o bicho na grama, fim da leitura 2D flutuante) e os coelhos foram redesenhados com volume (flanco sombreado + barriga clara). **Som ambiente procedural** (`audio.js`, WebAudio sem arquivos): vento contínuo com rajada audível, água crescente junto à margem e frases de pássaros (2–4 notas em pool de 4 vozes, a cada ~2,6 s) — nasce no primeiro gesto (política de autoplay), volume desvanece com a distância ao fort. Balanço mais expressivo (`ventoFreq` 1,5, rajada com contraste 0,3–1,0, capim-alto 0,85) e copa com deslocamento maior (0,38/0,27 m). Grama/flores/tufos **balançam por vento no shader** (dobra de topo preso ao chão, rajada global compartilhada com a copa do GLB — o bucket `fort-vc:green` balança por deslocamento de vértices 13→36 m); pássaros em **órbita por shader** em volta da copa e pousados nos corrimãos da rampa; borboletas **vagando por shader**; peixes e respingos na lagoa (com glint girando); cogumelos pulsando sob a copa; **fumaça contínua em THREE.Points** só na chaminé real (−36,0; 45,0; −9,8; o sprite antigo do bocal saiu); **pólen dourado iluminado** e **folhas caindo** (Points com ciclo por `mod(uTime)` na GPU, texturas procedurais sem canvas); vitórias-régias flutuando (bob + tilt); respiração de luz ±3,5% (período 13 s); nuvens em banda alta (72–94 m). Tudo escondido além do `RAIO_VIDA` (95 m → 172 m na rodada 8, com âncora por bando).
   - **Parâmetros (runtime-editáveis):** `PARAMS_ANIM` em `anim.js` — `ventoFreq` (Hz do balanço; 1,35), `rajadaFreq`/`rajadaWob` (0,31/0,13), `orbitaOmega`/`orbitaRaio`/`orbitaY` (0,2 rad/s, 34 m, 34 m), `vooErrante`/`vooAmp` (0,55 Hz, 1,4 m), `nuvensVel`/`nuvensJanela` (1,6 m/s, 360 m). `PARAMS` em `ambiente.js` — `folhas` (n 90, queda 0,55 m/s), `polen` (n 150, subida 0,16 m/s, opacidade 0,8), `fumaca` (n 46, altura 13 m, opacidade 0,34, vento 0,9), `lirios` (flutuação 4,5 cm a 1,15 Hz), `luz` (amplitude 3,5%, período 13 s).
3. **Escala ao lado do player:** encostar no tronco — a casca passa de 12,7 m de diâmetro; o operador (1,75–1,80 m) fica do tamanho das raízes-butress, que mergulham no gramado sem fresta nem vão escuro sob a árvore.
3. **Subida:** andar até a rampa espiral e subir com **E** (ou escada, que teleporta ao alto, 32,7 m) — degraus de 1,1 m sem espremer nem atravessar; do alto, o mirante da copa olha o mar dos dois lados.
4. **Portas:** abrir a porta do tronco e a oficina (folhas deslizam para fora do vão); faróis bobam perto.
5. **Câmera:** orbitar em volta do fort — a câmera não atravessa tronco, rampa nem cabanas (`cameraSolids` do GLB).
6. **Luz:** sombra da copa não gera breu — hemisfério + sol mantêm o gramado legível sob a copa.
7. **Console:** sem erros de carregamento (modelo e 21 texturas); ao sair da dimensão, tudo descartado (sem vazamento em reentrada).
8. **Lagoa:** espelho raso com espuma na margem, vitórias-régias flutuando e juncos na borda — sem borda dura contra o gramado; atravessar a lagoa não afunda (lâmina 5 cm acima do gramado).
9. **FPS:** com o fort em quadra, `dimension-ooo-performance-browser` mantém chamadas ≤ 110 (101) e tris ≤ 300 mil (295 mil) na pior amostra.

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

| Arquivo em `assets/sprites/terra-de-ooo/` |   Dimensões | Uso                                                                                                                                                                                                                 |
| ----------------------------------------- | ----------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `carta-de-chegada.jpg`                    |  1264 × 848 | Prancha ambiental de apresentação: Casa, lago, Doce e gelo. Só no fólio, não na GPU da paisagem.                                                                                                                    |
| `casca-da-casa.png`                       |   256 × 256 | Casca pintada que envolve tronco, raízes e galhos da Casa, legível ao contorná-la.                                                                                                                                  |
| `grama-de-ooo.png`                        |   256 × 256 | Modulação de valor repetível dos prados e bordas vegetadas. A máscara do bioma a retira da neve, lava, rocha e fundo do mar.                                                                                        |
| `flores-da-trilha.png`                    |   128 × 128 | Um tufo isolado com base no solo. Pares de planos cruzados e instanciados nos prados; recorte `alphaTest: 0.5`, sem fileira de sprites vizinhos.                                                                    |
| `vida-de-ooo.png` (evolução)              | 1280 × 1024 | Atlas com **11 espécies** de fauna, mobs, doces e cidadão (214.166 bytes), montado por `tools/preparar-ooo-vida.py` a partir de dez pranchas geradas. Fundo removido, contorno limpo, quadros A/B em `LIFE_FRAMES`. |

**398.780 bytes** no total, dos quais **75.733 bytes** são as três texturas do ambiente 3D. Ampliação por `NearestFilter`, redução com mipmaps. Os demais biomas, castelos, cristais, ilhas, velas e recifes são volumes coloridos, sem folhas adicionais. Espuma, profundidade, névoa e céu são calculados, não imagens. Ícones da interface e carta vetorial são desenho de navegação; a carta usa as coordenadas do próprio mapa.

## Implementação e custo

- `js/dimension/sectors/ooo.js` é o adaptador lazy. `ooo/geography.js` contém costa, relevo, rotas e marcos. **25.921 amostras** (161², passo 2,4 m) são calculadas uma vez. Colisão, água, carta e terreno de perto concordam sobre a diagonal de cada célula. As consultas do controlador não recalculam a costa ou as funções de relevo.
- `ooo/landmarks.js` e `nature.js` descrevem a maquete em metros; `space.js` indexa **277 sólidos** em células de 12 m. Altura dos pés diferencia apoios sobrepostos. A câmera usa proxies estáticos, não raycasts contra as folhagens detalhadas.
- `scenery.js`, `terrain.js` e `scene.js` agrupam volumes por material e setor. A luz fixa é gravada na cor dos vértices dos volumes; juncos, pedras e gramas pequenos só são submetidos perto do observador. As **6.500 peças de autoria não são 6.500 chamadas de desenho**. Bosques têm versões distantes com histerese; o terreno alterna índices mantendo toda a borda entre quadrantes. A água profunda usa blocos coplanares, mas as margens conservam a grade fina. A névoa vai de 104 a 360 m no ar e de 3 a 42 m debaixo d’água. Não há sombras dinâmicas por peça, pós-processamento obrigatório nem dependência de CDN.

### Fluidez depois da lapidação 02

Mesmo teste e mesmas condições da tabela seguinte (SwiftShader, DPR 1, 10 + 48 quadros por estado, execução em série), com o mundo 1,5×, a vida e o clima ativos.

| Estado             | FPS a 85% (816 × 510) | p50 / p95 a 85% (ms) | Draws / mil triângulos a 85% | FPS a 60% (576 × 360) |
| ------------------ | --------------------: | -------------------: | ---------------------------: | --------------------: |
| Corrida em terra   |                 13,09 |         83,3 / 166,6 |          51–62 / 126,4–145,4 |                 15,82 |
| Nado na superfície |                 14,47 |         66,6 / 133,4 |            31–35 / 76,2–93,7 |                 15,74 |
| Mergulho           |                 17,46 |         50,0 / 166,7 |            20–23 / 97,4–99,2 |                 25,26 |
| Voo livre          |                 17,89 |         33,4 / 133,4 |          37–41 / 115,4–117,8 |                 22,50 |
| Órbita de câmera   |                 13,03 |         83,3 / 150,0 |           36–45 / 91,0–123,4 |                 18,00 |

O mundo maior desenha mais triângulos e mais chamadas, mas fica dentro do teto do teste (menos de 110 chamadas e 225 mil triângulos). O FPS médio a 85% igualou ou superou a entrega anterior em terra, nado, mergulho e órbita; o voo caiu de 19,07 para 17,89 FPS. Continua sem 30 FPS sustentados em renderização por software.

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

## r16 — Mundo 2500×2500 m: a cidadela ganha península própria e fachada LOD

O encaixe r15 (sítio a 280 m da clareira, dentro do continente antigo de
1682 m) virou **sobreposição na prática**: o continente era pequeno demais
para um reino de 645 m de pegada. A r16 reconstrói a escala do mundo aberto:

- **Terreno 2500×2500 m** (HALF 1250, GRID 640 — célula mantida em 3,9 m).
  A Casa na Árvore e a área inicial ficam intactas no sul/central; a
  Cordilheira Gelada emagrece e ganha uma **península nordeste** no SHORE,
  onde a cidadela é reconstruída em escala **0,72** (muros de 609 m,
  proporções internas do GLB intactas). Centro em (444, −856): **974 m da
  Casa, 533 m de folga sem sobreposição** — console imprime o checklist
  `[Reino Doce r16] Casa (…) · Portão (…) · distância Casa→centro 974 m ·
  sobreposição: NENHUMA (folga 533 m) · fachada 664 tris` a cada entrada.
- **Estrada real do doce**: nova rota "doce" parte do nó histórico do gelo
  (21,−74), sobe o istmo e cruza o arco pelo centro do vão; a casa voltou a
  terminar em (22,−48) e o "passo" religou o loop leste de r14. Uma **faixa
  densa de ~320 árvores** (mesmos lotes instanciados — zero draw calls
  extras) ladeia a estrada e fecha a visão da base do mapa.
- **FACHADA EXTERNA LEVE** (`reino-doce-fachada.js`, **664 tris**): no mundo
  aberto o GLB (106 mil tris) não existe — o reino é representado por
  muralha alta com ameias, arco do portão com portada, **dois guardiões
  gigantes** flanqueando a entrada e a silhueta do castelo por cima de
  tudo, em unidades de MODELO sobre o MESMO transform do GLB (troca sem
  desalinhamento). Matrizes congeladas, sem sombras.
- **Troca invisível**: por terra, o interior só aparece ao cruzar a linha
  dos muros (clarão 0,4 s dispara na travessia do portão); **voando**, o
  pre-swap liga a 80 m da pegada — antes do topo da muralha, escondido
  pelo muro e pelas copas do istmo. Saindo, fachada volta e o mundo aberto
  é restaurado.
- **Descarregamento real**: a > 880 m do centro o GLB é disposto e as
  7.651 caixas de colisão **saem dos bins** (`limparSolidosDoce`) — na
  Casa na Árvore o custo do reino é literalmente zero; `carregaEm` re-baixa
  ao voltar a aproximar. Bug r16 corrigido: o decaimento da paleta doce
  agora roda mesmo sem GLB (o `return` antigo prendia o fator).
- **Spawn "portaoDoce"** no pátio externo (14 m fora do arco, sobre o
  colisao_chao) como segundo spawn do setor.
- Teste de proporção continental atualizado (0,85 — a península estica o
  norte); habitat candy e censos acompanham a encosta do portão;
  "ilhas de alto-mar" volta a passar (ilhote que virou terra da península
  removido).

**10 artes de direção** (`arte/direcao/reino-doce-*.png`, r16): istmo com a
estrada, guardiões do portão, península, mundo 2500 m, fachada à distância,
voo sobre os muros, praia selvagem, portão aberto por dentro, lado selvagem
da muralha e a fronteira dos dois mundos.

## r15 — Reino Doce em GLB (substituição completa)

O bioma candy procedural (muros de bolo, torres pirulita, doces espalhados a
mão) foi **removido** e substituído pelo modelo autoral `reino_doce.glb`
(914 × 164 × 925 m, cores por vértice, sem texturas). O encaixe usa escala
uniforme **0,42** (1:1 não cabe no continente sem destruir 6 reinos —
varredura com `terrainHeight` real), centro **(120, −240)** e raiz y = 10;
a pegada de 384 m é conformada ao terreno com banda suave de 45 m, como o
platô do fort. As proporções internas do GLB ficam intactas.

- **Grupos vinculados** (validados no console ao carregar): `colisao_chao`
  (1 malha, 6.512 tris — invisível, só solo), `colisao_parede` (1, 1.532 —
  invisível, só colisão horizontal), `decoracao_visual` (36 malhas,
  97.394 tris — frustum culled, matrizes congeladas, **sem castShadow**),
  `decoracao_visual_vidro` (1, 1.120 — transparente 0,45, depthWrite off).
- **Geografia compartilhada**: o extrator (`tools/otimizar-reino-doce-glb.mjs`)
  rasteriza o `colisao_chao` numa grade 128² (FLOOR), derrete os sólidos em
  7.651 caixas de colisão 2 m e localiza o portão por varredura radial —
  tudo em `reino-doce-data.js`. `terrainHeight()` passa a devolver o chão do
  GLB dentro da pegada: malha, colisão e trilhas leem a mesma fonte.
- **Streaming de duas camadas**: o download é lazy (≤ 640 m); a **silhueta**
  (muros/castelo) revela a 40 m da pegada — o spawn da clareira, a 45 m, não
  vê nada — e o estado **DENTRO** (paleta doce, clarão, teto de câmera) só
  liga na borda real, com histerese de 30 m na saída. O GLB fica oculto e
  fora do frustum no mundo aberto; nenhum frame mantém os 106 mil tris
  ativos fora do reino.
- **Transição estilizada leve (~0,4 s)**: ao cruzar a linha dos muros, um
  clarão DOM dispara e `scene.js` sobrescreve névoa/céu/câmera **depois** da
  mistura padrão do ambiente (o reino não troca objetos de fog/camera — a
  camada de ambiente é a dona deles): cor `#f7cfe0`, near 40, far → 230 e
  `camera.far` → 460 dentro dos muros, tudo interpolado por um fator 0..1
  suavizado. Saindo, o mundo aberto é restaurado pelo mesmo caminho.
- **Custo**: sem castShadow em nenhuma malha; colisões invisíveis; à noite os
  emissivos (regex de material) acendem com o mundo — a vila acesa.
- **Vida**: nenhum doce, gomadinho ou cidadão nasce dentro dos muros
  (rejeição determinística com desistência honesta — ponto dentro não nasce);
  a corte de boas-vindas e os gomadinhos recebem na **aproximação do portão**
  (32 m fora da muralha). As trilhas casa→doce e doce→gelo foram religadas ao
  portão e o "passo" contorna o canto sul da pegada.
- **Rotas**: o waypoint do "passo" ganhou blindagem anti-NaN em
  `routeDistance` (segmento degenerado não contamina mais o mapa inteiro).

**10 artes de direção** (`arte/direcao/reino-doce-*.png`): portão, castelo,
praça, vila, lago de chocolate, noite acesa, clarão de transição, vidro de
açúcar, muro à distância e selo de mapa.

**Validação r15**: 404 testes Node (396 passing; as 8 falhas são as mesmas
pré-existentes de r14 — 3 de browser legado, órbita/nado do Limiar, mundo
vivo, continente e ilhas — nenhuma regressão do reino). Suíte nova
`tests/dimension-ooo-reino-doce.mjs` (6 testes: sítio/escala/portão/POI,
terreno conformado com 0 NaN, colisão do castelo, rotas livres, streaming/
âncoras, censo da vida) e QA browser dedicado
`tests/dimension-ooo-reino-doce-browser.mjs` (GLB baixa, duas camadas,
paleta `#f7cfe0`, teto 460, console dos 4 grupos, custo de tris).

## Validação reproduzível

Este é o registro da entrega original do continente. Para a revisão do operador e da entrada sem slot, veja a [prova no jogo atual](operador-em-terra.md).

- **329/329 testes Node**, em série, zero falhas ou saltos. Os oito testes específicos de Ooo verificam o portão de progressão, a malha/altura, a rede conectada a partir do spawn, a posição dos reinos na matriz, as **24 travessias terrestres** (12 caminhos, ida e volta), corrida/salto, interior da gruta, cais → recife → praia, voo completo desde a clareira até o pouso e selos sem escrita no progresso. **4/4 testes Python** de anatomia e registro do operador também passaram.
- **No navegador, com o menu e o armazenamento reais do jogo:** dois slots de QA, um bloqueado e um elegível. O primeiro não carrega o setor. O segundo abre o seletor, muda a página do guia/carta, embarca com rumo marcado, caminha, pula, gira e aproxima a câmera, usa I/P/M e registra os selos subaquático e aéreo. O teste aciona **F pelo botão de toque emulado**. Confere o mapa, as coordenadas, referências e inventário após Esc; volta ao Limiar sem os recursos de travessia de Ooo; reentra em Ooo e força perda de contexto WebGL para verificar o retorno 2D.
- Nesse teste WebGL, a margem do recife e a aproximação final do terraço foram **posicionadas para inspeção**, não cronometradas como uma viagem contínua. A travessia e o pouso sem reposicionar ficam nos testes do controlador de produção. Os resultados de FPS acima vêm de um teste separado, sem relógio de simulação acelerado.
- **Regressões WebGL verificadas:** entrada pelo jogo e recuperação de contexto (`dimension-browser`), Fenda → Baía → Limiar (`dimension-rupture-browser`), missão e motor 3D da Baía (`mare-mission-browser`, `mare-upgrade-3d-browser`), isolamento do Morfador/X10 (`dimension-master-morpher-browser`), setor alternativo sem as extensões opcionais (`dimension-port-browser`), instrumentos I/P/M e toque com texturas opcionais bloqueadas (`dimension-field-browser`) e as 704 projeções de nado/voo do operador do Limiar (`dimension-fluidos-browser`). Ao todo, **10 scripts de navegador distintos passaram**: os oito de regressão, o do slot de Ooo e o de perfil (executado nas duas resoluções). Não se extrapolou este ensaio para todos os mapas 2D ou navegadores móveis.

Para repetir, sirva a raiz do repositório e use Chromium com `BROWSER_EXECUTABLE` definido e `playwright-core` instalado (ou indique seu módulo em `PLAYWRIGHT_MODULE`). `PREVIEW_ORIGIN` é opcional e aponta para a **raiz do jogo**, não para a página de demonstração.

```sh
node --test tests/dimension-ooo.mjs tests/dimension-ooo-vida.mjs
node --test --test-concurrency=1 $(find tests -maxdepth 1 -name '*.mjs' ! -name '*browser*' | sort)
node tests/dimension-ooo-browser.mjs
OOO_QUALITY=0.85 node tests/dimension-ooo-performance-browser.mjs
OOO_QUALITY=0.6 node tests/dimension-ooo-performance-browser.mjs
```

O perfil escreve `.qa/ooo/perfil-85.json` e `perfil-60.json` localmente. Fotos e logs de ensaio não são dependências do jogo.
