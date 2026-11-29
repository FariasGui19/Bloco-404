# Bloco-404

Jogo de exploração isométrica em pixel art, feito em JavaScript puro + Canvas,
sem build: o navegador roda os módulos ES direto do repositório.

## Rodar

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

## Terra de Ooo — mundo aberto 3D

**Para visitar agora:** no título ou em **Selecione uma assinatura**, escolha **Expedição: Terra de Ooo**. Você chega à clareira como visitante, sem criar, escolher ou alterar um arquivo. Esc ou **Voltar ao menu** encerra a visita.

**Na campanha:** no slot **Lâmina do Domínio Ancião** que já concluiu a missão da Baía, abra **◇ 3D // ESCOLHER DESTINO → Terra de Ooo → Iniciar expedição**. A Fenda continua levando ao Setor Limiar; Ooo é uma viagem opcional. A clareira da Casa na Árvore dá acesso a 12 trilhas, ao arquipélago e ao Reino Nuvem. Em Ooo, **F** alterna o voo e **espaço/Ctrl** controlam altitude ou profundidade sem trocar o kit. Use **M** para marcar um rumo, **E** para registrar a visita e **Esc** para voltar.

[Entrar pelo jogo](index.html) · [Pranchas do operador: antes/depois e verificação](docs/operador-em-terra.md) · [Atlas de demonstração](docs/terra-de-ooo.html) · [Carta dos nove setores, arte e perfil de desempenho](docs/terra-de-ooo.md).

## Evolução dimensional — sandbox 3D opcional

A campanha continua começando no jogo isométrico. Após escolher seu arquétipo, use o botão
**◇ 3D // SETOR LIMIAR** para experimentar a ruptura dimensional e o setor
aberto em Three.js local. **Esc** fecha o instrumento aberto ou, em exploração, retorna ao mesmo ponto do 2D.

O operador, as duas formas do X10, os trajes e NEXO-04 usam **sprites direcionais no mundo 3D**.
Há voo do Núcleo X10 (**F**, espaço/Ctrl, Shift para turbo), órbita navegável acima de 96 m,
mergulho livre da Maré Astral, plataformas, escalada, barco pilotável, farol e Núcleo de Âncora.
O voo civil, a braçada da Maré e o **X** de seis aparências têm pranchas próprias. Experimente o golpe no ressonador da chegada.
Só o X10 tem roda de cartuchos, seleção **R** e leitura de duração/recarga. Os demais kits exibem seu próprio relé e usam **T** para vestir ou recolher o traje. **I/P/M** abrem a maleta, a progressão e o atlas de missões do slot.
[Nado e voo: correção de anatomia e escala](docs/limiar-anatomia-fluida.md) · [Lupa das oito fases nos cinco ângulos](docs/limiar-lupa-de-movimento.html).
[Operador em campo: rosto da braçada de proa, passadas, mostrador, golpes e curva de voo no jogo](docs/limiar-operador-em-campo.md).
[Refino em jogo: guia de nado e voo, quadros em movimento, HUD por kit e comparação do chão](docs/limiar-refino-em-jogo.md).
[Caderno de campo: dez animações, capturas em jogo, contrato para novos setores e testes](docs/limiar-caderno-de-campo.md).
[Como jogar, registrar sprites/formas/habilidades e testar](docs/limiar-entidades-orbita.md) · [Foco 1: antes/depois no jogo e escala das formas](docs/limiar-sprites-foco-1.md).
No [laboratório sem save](docs/setor-limiar-3d.html), **ENTRAR** abre o mundo jogável;
**GALERIA 3B.2** preserva os modelos esculpidos históricos.

Etapas anteriores: [arquitetura, controles e validação](docs/evolucao-dimensional.md).
A [lapidação ambiental 01](docs/limiar-base-ambiental-01.md) traz materiais de
terreno, água e atmosfera reutilizáveis, preservando o relevo e os controles.
O [Passo 2 — estruturas e marcos](docs/limiar-estruturas-02.md) refina os POIs,
acrescenta composição com rotas protegidas e integra bússola/minimapa.
O [Passo 3 — personagem e câmera](docs/limiar-personagem-03.md) acrescenta
poses articuladas e enquadramento suave, com um guia de sprites, texturas e modelos 3D.
A [revisão lvl 1](docs/limiar-identidade-lvl1-03.md) alinha os quatro trajes às sprites,
integra bracelete/formas e ações J/K/T/R, além de vento, lanternas e cristais animados.

A [escultura 3B.1](docs/limiar-escultura-3b1.md) refina proporções e silhuetas dos quatro operadores;
o laboratório inclui galeria com vistas de frente, três-quartos e costas.

A [revisão 3B.2](docs/limiar-identidade-3b2.md) acrescenta atuação facial/corporal,
formas X10 com rigs próprios e prévias de transformação/ações no laboratório.

A [lapidação cirúrgica](docs/limiar-lapidacao-cirurgica.md) refina rosto e cabelo,
espada ancestral, cartucho original X10, transformação em fases e a Quebra Sistemas;
J alterna ações e L oferece uma variação do poder nativo, sem novos desbloqueios.

O [Morfador Mestre 3D](docs/limiar-morfador-mestre.md) permite trocar arquétipos,
trajes e formas ao vivo em uma sessão criativa isolada do save (painel DEV / F8).

## Maré Cromática — Baía de Quarentena

Na Fenda, depois de estabilizar a âncora da incursão, escolha **Examinar o outro lado**. No píer da Baía, siga o cabo da Estrutura Húmida e use **E** no equipamento âmbar. **M** abre a carta do circuito. [Percurso, retomada e retorno ao Limiar](docs/mare-missao-lote13.md).

## Testes

Os testes de lógica são scripts Node, sem dependências (testes opcionais de
navegador exigem Playwright/Chromium e variáveis de ambiente próprias):

```bash
for f in tests/*.mjs; do node --experimental-default-type=module "$f" || break; done
```

`tests/estrutura.mjs` confere que todo import relativo e todo asset citado no
HTML/CSS existem com a caixa certa (import quebrado é a causa clássica de
`Uncaught SyntaxError: Unexpected token '<'`: o servidor devolve HTML no lugar
do `.js`). `tests/boot.mjs` importa `js/main.js` inteiro com um DOM falso para
pegar export faltando antes de abrir o navegador.

## Frequência 66.6 — Cidadela Retro-FPS

Após registrar o sinal na Enseada, examine as três âncoras da Estação 66.6,
estabilize o console com **R** e escolha atravessar no anel com **E**. Na
Cidadela, **WASD** movimenta, **setas ou mouse** miram, **espaço ou clique**
dispara, **T** recarrega, **E** interage, **Q** usa o módulo, **R** abre o
radar e **F** usa a Ultimate quando desbloqueada. **Shift** dá impulso na
direção de movimento, **P** pausa, **L** abre os registros encontrados e
**J** consulta missões, **K** mostra a sintonia local por arquétipo e **M** liga ou desliga os efeitos sonoros opcionais. Marcos únicos desbloqueiam adaptações exclusivas desta dimensão, sem alterar o XP ou o kit global.
Clique na tela para capturar o mouse; Esc libera o cursor e pausa o combate. As setas dispensam
mouse capturado. Três registros abrem as eclusas; a saída fica junto à chegada.
Durante o radar, uma linha indica uma rota pelas eclusas abertas ao próximo
registro e, depois dos três, ao Vigilante no reator. Após a vitória, ela aponta
para a saída **opcional**; os outros objetivos continuam marcados no mapa.
A rota é uma orientação, não impede explorar nem garante segurança.
Três arquivos opcionais, encontrados em terminais e consultáveis com **L**,
contam mais da história e concedem XP uma vez ao completar a coleção. Três
CRTs também registram uma figura misteriosa, sem confirmar sua identidade;
**E** examina e permite rever as transmissões. Após
estabilizar o reator, NEXO-04 oferece missões de exploração e uma simulação
repetível na arena, além de três fendas opcionais com ondas e cofres. A nova Oficina da Vigília abre duas salas no pós-vitória, com circuitos temporizados, uma missão própria e um ensaio repetível sem XP adicional.
A saída e a revisita continuam disponíveis.
Novos **Ecos entre Tempos** convidam a usar **R** e depois **E** para sintonizar três memórias antes ou depois da vitória. Cada nova leitura ancora o sinal temporariamente, reduzindo o eco gerado; ao concluir, o terminal da entrada oferece recuperação limitada de energia e redução de eco.
Os corredores agora contam com células de energia (+EN/+MUN), células de escudo de campo, barris explosivos de estática (sobrecarregáveis via **Q**/**F**), golpe cinético corpo-a-corpo (**V**/**C**, com **parry** de projéteis), sentinelas de elite com vistas direcionais, rajada dupla, investida de choque e colapso próprio, bônus de estabilização por setor, coleta de **Sucata de Código** e **Núcleo de Estática** (com ícones no HUD, Bancada e Códex) e a **Bancada de Síntese** (tecla **E**, receitas **1–5**) para criar recargas táticas e relíquias permanentes reconhecidas na Enseada e Estação 66.6. O **Vigilante** exibe reação de blindagem fechada, contagem regressiva e retículo de abertura do núcleo, **Fase 2** visual e tática com ataque dedicado e rajada tripla abaixo de 50% de vida e colapso animado; o **Sentinela de Elite** possui passos frontais, ataque lateral, queda intermediária e colapso próprios; no pós-vitória, a Arena do Reator e a Oficina da Vigília exibem paredes e pisos texturizados próprios, as gravações conectam a anomalia de 3 segundos, o **Terminal de Varredura** ativa rondas setoriais repetíveis com XP inicial, o **Console de Telemetria** resume a Arena, a **Placa Setor E1M1** e a **Célula de Sobrecarga E1M1** celebram o encontro entre DOOM e Bloco 404, **cada um dos 4 arquétipos** conta com passiva própria, leitura de lore exclusiva, golpe cinético `[V]` e explosão de Ultimate `[F]` dedicados (além de parry duplo e sequência de abates), concluir todos os pilares desbloqueia o selo **100% CIDADELA 404** com troféu no HUD/Diário/Códex, e a primeira saída estável exibe duas cenas de fechamento (`cidadela-retorno-estavel.jpg` e `cidadela-aurora-limiar.jpg`).

A base visual da Cidadela tem quadros de disparo e retorno para os quatro
canhões, emblemas de habilidade, balanço ligado ao deslocamento real e resposta
de dano nas bordas. Imps, orbes e predadores têm poses de dano e início de
queda, além de vistas laterais aproximadas e de costas com quadros de
locomoção ligados ao deslocamento real; avisos, dano e início de queda têm
poses laterais e de costas, com prioridade sobre a locomoção; o colapso
final também acompanha a direção. Preparação e disparo usam poses distintas
sincronizadas com a IA, inclusive nas vistas laterais e de costas. O HUD
destaca ressonância alta a partir de 75%, sem prometer uma invocação imediata. Os três arquivos têm telas
próprias e contexto narrativo opcional, sem confirmar a origem do sinal.
O Vigilante distingue preparação em duas poses, núcleo exposto e dano. A interface é desenhada em resolução maior que o cenário, com pictogramas e rótulos textuais para os
recursos. A recarga tem poses por arquétipo, indicador de progresso e aviso
específico quando bloqueada; T ou uma tentativa de disparo sem munição pode
agendar a recarga até o bloqueio terminar. Ela ainda pode ser cancelada
disparando as balas restantes. Disparos têm dissipação e habilidades têm
quadros intermediários e finais; os CRTs respondem com interferência discreta e novos fragmentos, sem confirmar a origem
do sinal. Impactos em metal e blindagem, suprimentos e interações também
recebem respostas visuais. A travessia dimensional ganha um anel ilustrado;
a opção do sistema de movimento reduzido mantém os sinais importantes sem
animação decorativa.

Veja [a documentação da Cidadela](docs/cidadela-404.md) para regras e limites e o [roadmap vivo da Cidadela](docs/cidadela-roadmap.md) para o checklist completo de conclusão (PR #105 + Lotes #2–#10, 99 artes e 144 testes automatizados).

## Organização

| Pasta | Conteúdo |
| --- | --- |
| `js/engine` | renderer, câmera, input, sprites, superfície de praia |
| `js/game` | estado, save, jogador, combate, RPG, missões, habilidades, mundo |
| `js/data` | mapas, balanceamento, árvores, definições de conteúdo |
| `js/ui` | HUD, diário, menus, diálogos, roda do Núcleo |
| `assets` | sprites finais e arte de origem (`source-art`) |
| `tools` | scripts de preparação de arte (Pillow/numpy) |
| `docs` | direção de arte, roteiro e sistemas |

## Sistemas em destaque

- **Quatro arquétipos** com ataque básico, Q e R próprios.
- **Duas formas do Núcleo 10X** (tecla `T`): *Forma Veloz* (corrida, 1,8× de
  velocidade) e *Quebra Sistemas* (ferro denso, 40% mais lenta, cada marretada
  consome a barra de forma). Ambas com folhas próprias nas quatro direções,
  ataque básico animado, metamorfose desenhada com a própria arte e **execução
  de Ultimate em quatro quadros** por forma. Na Quebra, `Q` sobe e desce a
  marreta (dano à frente, empurrão, tremor de câmera) e a Ultimate
  `DEVORADOR DE TECTÔNICA` abre uma fenda **que fica no mapa** (e no save);
  na Veloz, o `F` (`VELOCIDADE TEMPORAL`) dispara em relâmpago com riscos de
  velocidade. A barra da forma mostra o tempo restante e, na Quebra, quantas
  marretadas ainda cabem.
- **Dano por arquétipo**: dano, golpes, recarga, alcance e crítico em
  [`js/data/combat-balance.js`](js/data/combat-balance.js).
- **Maestria por uso** (sem pontos): ataque, fluxo, eco e locomoção sobem
  conforme você golpeia, usa habilidades, conclui missões e percorre o mapa.
- **Vida** com dano, invulnerabilidade, regeneração e retorno seguro ao morrer.
- **Códex (`J`)** com abas de missões, progressão, inventário e atributos, cada
  uma com sua cor (âmbar, violeta, laranja e rosa) para não cansar a vista.
- **Ultimate (`F`)** em duas camadas: a base de cada arquétipo e a sobrecarga da
  ferramenta instalada (corte, impacto, onda, avanço, guarda ou sintonia), com
  custo alto de energia e recarga longa.
- **Praia 11.0 — arquipélago com relevo** (falésias altas com topo de musgo,
  cascatas com poço, arco de pedra, pilares, ilhotas e rochas com espuma), mar
  turquesa com cáusticas e três linhas de espuma que escurece até o azul
  profundo. Tudo é objeto de mapa dimensionado por `larguraPx`
  ([`js/data/relevo-praia.js`](js/data/relevo-praia.js)); a grade aprovada da
  praia não mudou.
- **Piso 0 — Aeroporto Central 2.5D** em side-view profundo (estilo sci-fi
  anos 90): 4 camadas de parallax com deriva suave pelo mouse, escala por
  profundidade (o personagem encolhe perto dos janelões), naves geradas por
  IA cruzando o espaço com rastro de plasma, planetas anelado e vermelho,
  pórticos com vórtice animado tingido pela cor de cada doca, piso espelhado
  em tempo real, painel de LED com o estado real da Área de Carga e dois NPCs
  ambientais (a Viajante cruzando o concourse e a Unidade L-9 em patrulha).
  Detalhes e o plano multi-gênero em
  [`docs/plano-aeroporto-e-perspectivas.md`](docs/plano-aeroporto-e-perspectivas.md).
- **Árvore de nado em 5 degraus** — MEDO DA ÁGUA → BOIAR → FÔLEGO → TRAVESSIA →
  MARÉ PLENA. Começa-se com medo do mar e aprende-se na Poça da Cascata; cada
  degrau abre mais mar, mais ar e mais fundura
  ([`js/game/nado-arvore.js`](js/game/nado-arvore.js)). `ESPAÇO` (segurar)
  mergulha, `SHIFT` arranca. O limite de cada degrau é um cordão de boias, e o
  corpo nada deitado, com folha própria por traje
  ([`js/engine/nado-desenho.js`](js/engine/nado-desenho.js)). Detalhes em
  [`docs/praia-11.0-plano.md`](docs/praia-11.0-plano.md).
- **Caminho 0–5** por arquétipo no Códex, com liberação por nível: Q/R no nível 1,
  ferramenta no 2, Ultimate no 3.
- **HUD em coluna única** (mapa, módulo, vitais, habilidades e missão), sem
  cartões sobrepostos; a Ultimate tem carga de 0,42 s antes da soltura.
- Detalhes em [`docs/sistemas-rpg-dano-xp-missoes.md`](docs/sistemas-rpg-dano-xp-missoes.md).

## Futuro

Dimensões com gêneros próprios, viagem de nave e procurados estão mapeados em
[`docs/manifesto-multiverso.md`](docs/manifesto-multiverso.md) — direção, não
promessa.

## Estado atual

Protótipo jogável em construção: vida, dano e progressão já funcionam contra
alvos de treino e zonas de eco; inimigos agressivos e balanceamento final ainda
não existem. Cada etapa concluída e cada
pendência estão registradas em [`docs/roteiro-proximas-etapas.md`](docs/roteiro-proximas-etapas.md).

### Afinidade aquática

Na praia, todos podem aprender a boiar, atravessar na superfície e colocar a
cabeça na água. Por enquanto, descer até o fundo exige Maré Astral e o degrau
de travessia; a prova final também depende disso. Equipamentos, veículos e
formas aquáticas do Núcleo ainda não estão disponíveis: a capacidade explícita
`mergulhoLivre` em `atualizarNado` é o ponto de integração para eles.
Segure ESPAÇO para descer e use SHIFT para a arrancada quando liberada. O Maré
ganha velocidade com os degraus e o respeito do mar, adquirido no fundo e em
socorros; cardumes se assustam menos com um Maré experiente, mas reagem à
arrancada. O novo quadro de impulso complementa a animação existente.

Na Travessia, o Maré também pode tocar **Z** para manter o mergulho sem
segurar uma tecla; toque novamente para subir. A falta de ar cancela o
mergulho sustentado e força a subida. ESPAÇO continua servindo para mergulhos
momentâneos e para o treino inicial. No fundo, o jogo troca a superfície por
uma camada de leito marinho, preservando os mesmos controles, colisões,
fragmentos e fauna. A câmera continua isométrica para manter a orientação e
a leitura das margens; não é uma câmera em primeira pessoa nem um mundo 3D.

Na Praia Inicial, o Maré já mergulhado pode atravessar **sob** as pontes que
possuem água mapeada abaixo delas. O deque e suas travas continuam sólidos na
superfície; estacas e relevo continuam sólidos no fundo. Ao subir sob um deque,
o personagem retorna à superfície dele. A batimetria, a transparência da
passarela e a ordenação do personagem só mudam durante o mergulho profundo.
No fundo, **Q** aplica a propulsão aquática (respeitando energia e recargas),
e **R** detecta fragmentos não coletados e animais aquáticos próximos; **E**
continua sendo o socorro. Em terra, Q e R preservam suas funções anteriores.
O zoom de mergulho é temporário e não altera o zoom escolhido pelo jogador.
