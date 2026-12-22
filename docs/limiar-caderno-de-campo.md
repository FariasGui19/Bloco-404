# Caderno de campo · arte e instrumentos do mundo 3D

> Registro da etapa `405bf90` (112 células). Para os sprites atuais, o relé de cada kit e o comparativo do terreno, veja [Refino em jogo](limiar-refino-em-jogo.md).

**Para jogar sem tocar no save:** sirva o repositório por HTTP, abra o [laboratório do Setor Limiar](setor-limiar-3d.html) e clique em **ENTRAR**, não em *Galeria*. Com o X10 civil, aperte **F** e voe de lado usando **D + Shift**. Depois escolha **Maré Astral**, vista o traje com **T** e entre na água junto ao píer. **Ctrl** mergulha; arrastar a câmera revela a diferença entre perfil e costas. Para experimentar o básico, aproxime-se do anel âmbar na chegada, vire-se para ele e pressione **X**.

## Onde entraram as dez ilustrações

Foram dez gerações de imagem: uma matriz de personagem para cada linha abaixo. Elas foram recortadas, articuladas e registradas em **112 células jogáveis**. Não são dez imagens de menu, nem 112 gerações. Esta prancha de inspeção animada lê os pixels dos mesmos PNGs que o jogo carrega; cada janela tem escala própria. As capturas seguintes mostram o tamanho no mundo.

![As dez animações, do voo civil ao corte do Domínio. Cada janela mantém seu enquadramento enquanto o gesto percorre as fases.](img/caderno-pranchas.webp)

| Página | Aparência, gesto e vista principal | Células | Menor margem transparente |
|---|---|---:|---:|
| `voo-vetor` | Civil X10 · braço guia e joelho recolhido, perfil | 16 | 21 px |
| `voo-lastro` | Civil X10 · abertura dos braços e propulsão, costas | 16 | 30 px |
| `nado-arrasto` | Maré equipada · entrada e tração da braçada, perfil | 16 | 20 px |
| `nado-esteira` | Maré equipada · alternância de mãos e pernada, costas | 16 | 55 px |
| `pulso-civil` | Civil · carga e extensão da palma, perfil | 8 | 28 px |
| `atuador-bio` | Bio-Forja · avanço do atuador, três-quartos traseiro | 8 | 23 px |
| `duplo-mare` | Maré · gesto das duas mãos, três-quartos frontal | 8 | 28 px |
| `pistao-bruta` | Quebra Sistemas · arco da marreta, perfil | 8 | 20 px |
| `garra-veloz` | Forma Veloz · bote e garra, perfil | 8 | 20 px |
| `gume-dominio` | Domínio Ancião · punho e lâmina, costas | 8 | 20 px |

**No ar e na água:** cada folha tem duas frases de oito fases. Cruzeiro e impulso não reiniciam a passada ao girar a câmera. A velocidade resolvida governa a cadência; o corpo inclina ao subir, mergulhar ou fazer curva em relação à lente final. De frente para o deslocamento há encurtamento da silhueta. A articulação das pranchas ocorre em torno do peito, sem arrastar o ator físico. Em movimento reduzido permanecem direção e fases, sem inclinação dinâmica, encurtamento, balanço ou rastro.

| Impulso sobre o píer · `voo-vetor` | Nado de superfície · `nado-arrasto` |
|---|---|
| ![Civil inclinado sobre o píer, com os anéis de propulsão atrás do corpo](img/caderno-impulso.webp) | ![Traje Maré em braçada lateral junto à margem e ao barco](img/caderno-bracada.webp) |

**No golpe:** a preparação, o contato e o retorno seguem o relógio de `operator-actions`, não um temporizador de apresentação. O contato cai na quarta célula (índice **3**). No ensaio com **X**, as seis aparências chegaram a essa célula e o ressonador respondeu às seis. A bancada foi deixada recalibrar entre as tentativas. Dano, alcance, número de impactos, tempo de forma e recarga continuam nativos; errar o alvo não cria crédito de missão, dano no 2D ou recompensa.

| Palma do civil | Marreta da Quebra Sistemas |
|---|---|
| ![Contato da palma com o ressonador e leitura de impacto no HUD](img/caderno-pulso-civil.webp) | ![Contato da marreta de perfil, com a forma e o tempo restantes no bracelete](img/caderno-pistao-bruta.webp) |

As capturas são do laboratório **jogável** a 1000×720, qualidade 85%. O teste posiciona operador e câmera e usa o Morfador para comparar as peles. Só congela a imagem **depois** do contato. Não são renderizações da galeria.

### Registro, ângulos e ausência de arte

- As [dez matrizes RGBA](../assets/source-art/campo-dimensional/) ocupam **1.318.908 bytes**. O navegador não as requisita. As [dez folhas publicadas](../assets/sprites/campo-dimensional/) somam **2.178.501 bytes**, com oito colunas de 256 px. A escala de referência é 96 texels/m; há compensação fixa por folha, não zoom por quadro. Nos 48 quadros de golpe, a borda inferior da tinta está na linha de apoio 228.
- O [rig offline](../tools/rig_campo.py) distribui os pesos de oito matrizes por distância dentro da silhueta. Marreta e lâmina usam peças rígidas e pivôs próprios. O [empacotador](../tools/preparar-pranchas-campo.py) rejeita fase duplicada na folha, margem menor que 16 px, pé fora do registro e ilha solta no recorte. No corte usado pelo material (alfa ≥ 96), foram **2.751 a 9.138 texels** e um componente conectado por célula.
- A [biblioteca de poses](../js/dimension/pose-library.js) escolhe a direção entre as vistas declaradas, com histerese. Há espelhos e alguns três-quartos aproveitam a vista vizinha; **não** foram pintadas oito vistas novas por gesto. Ângulos e corpos não contemplados continuam usando o movimento e a arte anteriores. A galeria histórica e os sete atlas base não foram regravados.
- A textura pintada só é solicitada quando a pele, a ação e o ângulo a pedem. Durante a carga, em erro ou com a grade errada, a sequência é: vista disponível nas folhas `vetor`/`corrente` ou no atlas da **mesma pele** → repouso da pele → civil → recorte embutido. Uma vista exata da pele tem precedência sobre uma vista de outro ângulo. Falhar um PNG não impede **X**, os painéis ou **Esc**.

## O que o operador lê no bracelete

O mostrador acompanha o kit desde a [chegada](img/caderno-chegada.webp). O selo da transição é vetorial e embutido; não depende de um retrato ainda em trânsito. No campo, o bracelete separa **cartucho selecionado**, **forma ativa**, **segundos de duração/recarga** e **energia**. **R** seleciona no X10 e **T** ativa ou retorna. Outro arquétipo recebe um relé do traje, não as transformações do X10. A Bruta continua condicionada ao desbloqueio nativo no nível 4.

| Após ativar a Veloz | Após retornar |
|---|---|
| ![Bracelete verde com Veloz ativa e 30 s de duração](img/caderno-pulso-ativo.webp) | ![O mesmo bracelete em âmbar com recarga de 8 s](img/caderno-pulso-recarga.webp) |

**I · Maleta de ecos.** Os encaixes mostram os itens efetivamente recolhidos; selecionar um abre a ficha ilustrada. A maleta identifica também quem está em campo. **P · Trama de sintonia.** Nível, XP, próximo marco, ramos, projetos, maestrias e instalação vêm do arquétipo do slot. Consultar não escreve nada. *Instalar* usa `selectTool` apenas para ferramenta liberada; no Morfador altera somente a cópia temporária.

| Maleta · amostra de coral | Trama · ramo da Forma Veloz |
|---|---|
| ![Item de coral selecionado; ficha com arte e descrição do inventário](img/caderno-maleta.webp) | ![Progressão com XP, próximo nível, ramos e técnicas do X10](img/caderno-trama.webp) |

**M · Atlas de campo.** A carta de 288×288 deriva do relevo do setor e mostra curvas de nível, rotas, balizas e posição. Clicar num marco muda **a mira da carta**. Fixar uma missão muda **a linha de objetivo do visor**, só nessa visita. Um registro externo não inventa um ponto no Limiar. O Diário inclui o arquivo de concluídas e, quando já existe progresso H-03, lê os sistemas da Baía sem iniciar a missão de novo.

![Atlas mostrando o Diário, a rota dos pilares e a mira na Âncora](img/caderno-atlas.webp)

O mundo não avança nem é redesenhado sob o diálogo. Outro atalho troca de página; **×**, o mesmo atalho ou **Esc** recolhe o caderno e devolve o foco. **Esc** em exploração volta ao 2D. No telefone os atalhos também são botões. A [captura de toque](img/caderno-toque.webp) mostra um ensaio com **ambas as camadas opcionais bloqueadas**: o nadador nela é o fallback da Maré, não a prancha de braçada acima.

## Um motor de campo, setores diferentes

O [registro de setores](../js/dimension/sector-registry.js) resolve um motivo de entrada para **ID + origem nomeada**. `sandbox` e `rupture-event` apontam para `setor_limiar:entry`; a ruptura narrativa, para `setor_limiar:rupture`. O save não fornece URL de módulo. Colisão, plano do mar, extensão, limites verticais e origens são dados do setor. Use `sea: null` para um volume seco; o piso pode ficar abaixo da origem sem disparar nado. Câmera, operador, ações, instrumentos, pausa e retorno são compartilhados.

**Como portar:** forneça um descritor com `id`, `name`, `code`, `track`, `spawns`, `space`, `library`, `createScene`, `navigation` e `stations`. `createScene` entrega cena, `layout.pois` e `update`; a navegação entrega progresso, objetivo, registro do Diário e atualização. `stations` decide o que **E** faz e o texto contextual. Órbita, alvo de treino, guia, ambiente, rotas desenhadas e chunks são opcionais. Registre um `load` local e a rota para a origem. O exemplo mínimo executável é o [piso seco de teste](../tests/fixtures/sector-port.html): origem a −4 m, Bio-Forja, uma fita e um POI próprio, sem ilha, água, ressonador, guia ou pranchas extras. **Não é um destino adicionado ao jogo.**

No [descritor do Limiar](../js/dimension/sectors/limiar.js) ficam a trilha, a Âncora, o barco, a bancada e o guia. Pilares e adereços religam suas marcas ao progresso correto quando se entra ou sai do Morfador; um caixote aberto no modo criativo não passa a constar no slot.

**A Baía continua sendo uma missão em primeira pessoa.** O visor reaproveita o desenho do bracelete para indicar kit, grau do circuito e recarga de **Q**. **M** continua abrindo sua carta de serviço; não abre o caderno por cima dela. A captura mostra o sensor sintonizado e o gerador como próximo destino. A Fenda, a retirada por tempo e a passagem pela Âncora continuam usando o mesmo `DimensionManager` e a mesma ponte de ruptura.

![Baía em primeira pessoa após sintonizar o sensor, com relé Maré e indicação do gerador](img/caderno-baia.webp)

**Naquela etapa, Terra de Ooo era apenas uma regra para trabalho futuro:** `lamina_dominio_anciao` **e** `mareMission.completed === true`. Mesmo elegível, não havia rota, carregador, cena, botão ou mudança no save nesta etapa. Concluir a Baía não desvia o jogador do Limiar nesta versão.

## Verificação e reprodução

- **310/310 testes Node** não-browser, em série; **24/24** no recorte de campo, sprites e órbita. Os dois testes de tempo de montagem da Praia também passaram isolados, sem alterar os limites. O `--check` reconstruiu as 112 células e comparou pixels e índice sem regravar os arquivos.
- Em Chromium com WebGL2/SwiftShader: `dimension-paint-browser` decodificou as dez folhas, inspecionou **todas** as células e exibiu as dez páginas no operador via teclado. `dimension-field-browser` verificou consulta sem escrita, seleção, instalação, pin, foco, áudio opcional, movimento reduzido e fallback com toque. `dimension-port-browser` montou outro setor e verificou a chegada, o relé, a suspensão em I/P/M, os botões em **740×360** e a saída sem flags do Limiar.
- No menu principal, `dimension-browser` usou um slot de teste para verificar voo/órbita, Âncora, barco, instalação, reentrada, perda de contexto e WebGL indisponível. `dimension-rupture-browser` confirmou **Fenda → Baía → Limiar → 2D**, fases e conteúdo salvo; o roteiro posiciona o operador junto aos equipamentos para testar o encadeamento. Os testes próprios da Baía exercitaram E/toque, mapa, retomada, retirada e fallback Canvas; a linha do relé não cobre o objetivo no telefone em pé ou deitado.
- `dimension-polish-browser`, `dimension-master-morpher-browser` e `dimension-sprites-browser` cobriram ativação/retorno, recarga, formas bloqueadas, troca de kit, isolamento do criativo, ângulos e texturas anteriores. `dimension-lote12-browser` verificou poeira, texturas e orçamento da sua vista de teste. Foram **11 roteiros de navegador distintos** nesta etapa. Não há alegação de FPS em GPU dedicada, conforto em aparelho físico ou compatibilidade verificada em Safari/Firefox. Toque, incluindo o telefone de **390×844**, foi emulado.

```sh
# Arte offline: Python 3.11, Pillow, NumPy e SciPy
python3 tools/preparar-pranchas-campo.py --check
node --test tests/dimension-{campo,field,sprites,orbit}.mjs
node --test --test-concurrency=1 $(find tests -maxdepth 1 -name '*.mjs' ! -name '*browser*' | sort)

# Com o repositório servido por HTTP e Chromium/Playwright disponíveis:
BROWSER_EXECUTABLE=/caminho/chromium PLAYWRIGHT_MODULE=/caminho/playwright-core/index.mjs \
  PREVIEW_ORIGIN=http://127.0.0.1:8000 node tests/dimension-paint-browser.mjs
```

[Etapa anterior: movimento e instrumentos](limiar-movimento-e-campo.md) · [Contrato dos atlas de base](limiar-sprites-foco-1.md) · [Circuito H-03 e retorno](mare-missao-lote13.md)

O destino jogável posterior está documentado em [Terra de Ooo — carta de expedição](terra-de-ooo.md).
