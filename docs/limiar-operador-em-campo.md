# O operador em campo

> Registro da revisão anterior. Para as poses atuais de água/ar, contagens e prova de projeção, consulte [Anatomia do operador no nado e no voo](limiar-anatomia-fluida.md).

No [laboratório sem save](setor-limiar-3d.html), clique em **ENTRAR**. Este é o personagem controlado por WASD no Setor Limiar, não o modelo da galeria. A referência para o rosto frontal veio da **braçada de proa da Maré**: a mecha, os óculos e o maxilar acompanham o humano tanto de regata quanto de armadura. Na vista de costas aparece a nuca, não um rosto frontal espelhado.

![No WebGL: respiração frontal, pernas cruzando no passo lateral e voo em três-quartos de costas.](img/operador-percurso.webp)

## O que experimentar

- **Ande de lado com A/D.** Um pé sustenta o peso enquanto o outro passa pelo joelho e prepara o próximo apoio. A cadência acompanha a velocidade do controlador; um desenho atrasado não consome meia passada de uma vez. Solte a tecla: a respiração continua, mas as botas ficam no chão. Gire a câmera para ver a passada de frente ou de costas. Toque **Shift** durante a passada: a arrancada tem ciclo próprio e parte do pé que estava em apoio.
- **Pressione X de frente e de perfil.** No civil há guarda e cruzado em direção à câmera, um direto visto de lado e um golpe visto por trás, com a mão passando à frente do tronco. O contato continua no relógio do golpe do jogo. No ressonador, distância e direção ainda importam.
- **No Núcleo X10**, use **R** para consultar o mostrador e **T** para a transformação. O operador aproxima a mão, pressiona o pulso e a recolhe. O cartucho não muda o corpo só por ter sido selecionado. **F** e **W+D** mostram o voo de três-quartos traseiro; solte a direção para voltar à sustentação.
- **Nos outros três arquétipos**, use **T** para vestir o traje e **X** para comparar o atuador da Bio-Forja, o arco da lâmina do Domínio e as palmas alternadas da Maré. O relógio, os cartuchos e o voo do X10 não foram adicionados a esses kits.

![Uma execução por painel: direto civil, cruzado, consulta ao mostrador, extensão da Forja, corte do Domínio e contragolpe da Maré.](img/operador-gestos.webp)

Os filmes são recortes de quadros **já desenhados no WebGL** depois de entrar pelo botão. A bancada ajusta posição e câmera para repetir o enquadramento; WASD, Shift, X, R, T e F passam pelo controlador. Nos gestos curtos, o ensaio espera o primeiro carregamento da textura e limita o passo de tempo para poder registrar também a recuperação. A reprodução aqui usa cadência fixa para inspeção: **não mede FPS**. Não há sprites sobrepostos às capturas. Veja o visor inteiro no [contato com o ressonador](img/operador-ressonador.webp) e no [voo pelo slot do jogo principal](img/operador-slot.webp).

### Antes e depois

![À esquerda, f7709b1; à direita, esta revisão. No repouso frontal muda o rosto; de perfil, a bota livre passa à frente da de apoio.](img/operador-antes-depois.webp)

As duas versões começaram em `(1, 26)`, com a mesma órbita, zoom, resolução e janela de recorte. A linha superior mostra repouso frontal; a inferior, **D mantido** até o primeiro desenho da faixa de perfil. O fundo pode se deslocar durante a passada. A coluna anterior usa os módulos e PNGs de `f7709b1`, não uma simulação da arte antiga.

## De onde vêm os quadros

A [nova matriz RGBA](../assets/source-art/campo-dimensional/estudos-operador.png) contém **dez poses-chave**: frente, passada lateral, costas, direto, guarda, golpe de cada um dos três trajes, leitura do pulso e voo inclinado. A matriz e a [referência de nado/voo](../assets/source-art/campo-dimensional/estudos-fluidos.png) são fontes de produção; o navegador não as carrega.

No perfil, os dois joelhos e cotovelos têm articulações separadas. Há pintura sob as partes que se encobrem na passada; a sola gira em torno do tornozelo. Na frente e nas costas, a perna livre encurta em perspectiva sem encolher a cabeça. No mostrador, a mão pode cobrir o disco; no golpe do Domínio, lâmina e punho giram juntos. As ações que já tinham boa animação mantêm os desenhos do equipamento: a cabeça é registrada sob a fumaça, o anel, a lâmina ou o pulso quando precisam passar à sua frente. Veloz, Quebra Sistemas e NEXO-04 não receberam cabeças humanas.

| O que está publicado na camada pintada                    | Folhas | Células |
| --------------------------------------------------------- | -----: | ------: |
| Apoio, passada, arrancada e mostrador civis               |      3 |      96 |
| Apoio e locomoção dos três trajes                         |      3 |     168 |
| Golpes dos seis corpos, incluindo as novas vistas humanas |      8 |      80 |
| Voo civil e nado da Maré                                  |      4 |     224 |
| **Total**                                                 | **18** | **568** |

Uma linha contém oito fases, calculadas _offline_; não são 568 ilustrações independentes. Esquerdas podem usar o espelho da direita. No perfil equipado, o jogo conserva a passada nativa de quatro desenhos. O registro terrestre é no pé; o aéreo/aquático, no peito. O golpe extenso recebe compensação de escala para caber na célula sem cortar a extremidade nem diminuir o corpo no mundo.

## Se uma textura faltar

A [biblioteca de poses](../js/dimension/pose-library.js) resolve primeiro o ângulo da câmera, depois a melhor camada disponível. A reserva não aponta para o PNG que acabou de falhar: há amostras independentes em `vetor`/`corrente` e nos sete atlas base. Sem as camadas opcionais, o civil ainda caminha e a Forja ainda golpeia **como Forja**. Sem **nenhum** atlas, o recorte frontal de emergência vem embutido no módulo; é estático, mas não depende de rede nem impede mover, transformar ou sair do setor.

![Reserva nativa com as pinturas, vetor e corrente bloqueados: passada civil e contato da Bio-Forja no próprio cenário.](img/operador-reserva.webp)

As pinturas são carregadas sob demanda; o cache conserva até quatro texturas pintadas prontas por mundo, além das reservas. A matriz 2D, os tempos de contato, a colisão e o formato do save não foram substituídos por esta revisão.

## Reproduzir a verificação

Sirva a raiz do repositório por HTTP. Para conferir a arte, use Python com Pillow, NumPy e SciPy (aqui: Python 3.11.2, Pillow 13.0, NumPy 2.4.6 e SciPy 1.17.1) e mantenha esta ordem (retire `--check` para reconstruir):

```bash
python3 tests/limiar-registro-operador.py
python3 tools/preparar-pranchas-campo.py --check
python3 tools/preparar-atlas-limiar.py --check
python3 tools/preparar-movimento-limiar.py --check
node --test tests/dimension-{campo,field,refino,sprites}.mjs
```

Com `BROWSER_EXECUTABLE` e `PLAYWRIGHT_MODULE` configurados e o jogo servido na porta 8000 (ou `PREVIEW_ORIGIN` definido):

```sh
node tests/dimension-operador-browser.mjs  # poses no jogo; gera os registros locais em .qa/onda/jogo
node tests/dimension-paint-browser.mjs     # células reais e contato dos seis X no ressonador
node tests/dimension-sprites-browser.mjs   # base, mips, órbita e falha total de textura
node tests/dimension-field-browser.mjs     # instrumentos, teclado/toque e Maré sem as opcionais
node tests/dimension-refino-browser.mjs    # percurso da praia, mergulho, voo e seletor
node tests/dimension-browser.mjs           # entrada pelo menu/slot principal, retorno e perda de contexto
```

**Conferido nesta revisão:**

- **320/320 testes Node** na suíte não-browser em série. Um limite de tempo da Praia falhou na primeira execução concorrente com o WebGL; passou isolado e em série, sem alterar o limite.

- Os três empacotadores reproduziram os pixels e os índices. Os dois testes de registro recusam escala, guarda ou apoio incorretos e conferem a ampliação em torno do pé.
- No Chromium/SwiftShader, as **568 células pintadas** têm pelo menos 20 px de margem. A camada base tem **302 preenchidas**, 300 referenciadas e 18 vazias (margem mínima de 16 px). As folhas intermediárias têm 63 (`vetor`) e 64 (`corrente`) células, contabilizadas à parte.
- Os **seis X** acertaram o ressonador no quarto desenho (índice 3). No filme do operador, **D** percorreu 1,52 m e **F + W+D**, 2,32 m entre a primeira e a última amostra. **Shift** entrou na linha de arrancada, e os cinco golpes humanos chegaram ao recolhimento; o ensaio do slot principal entrou pelo menu e voltou ao 2D. Teclado e toque emulado passaram com falha seletiva de textura, e a falha total usou o recorte embutido. Não foram testados Safari, Firefox ou GPU/toque físicos.

Veja também o [percurso da braçada até o mergulho e do impulso até o pouso](limiar-refino-em-jogo.md).
