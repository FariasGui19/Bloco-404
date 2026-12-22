# Setor Limiar — anatomia do operador no nado e no voo

**O corpo deixou de mudar de escala com a direção.** A mão que se aproxima pode esconder parte do ombro, mas não cresce até ficar do tamanho do rosto. A cabeça, as duas mãos e as duas botas pertencem ao mesmo operador nas vistas frontal, diagonal, lateral e traseira.

**[Conferir as oito fases na lupa](limiar-lupa-de-movimento.html)** · **[Jogar no laboratório sem save](setor-limiar-3d.html)**. A lupa lê as próprias folhas do jogo, no mesmo tamanho e sem recortar pela silhueta. No laboratório, use **ENTRAR**: com o X10 civil, **F**, WASD, Shift, espaço e Ctrl; com a Maré equipada, atravesse a praia, alterne a braçada com a boia e mergulhe. Orbite a câmera durante o movimento. A galeria de esculturas não é o operador jogável.

## Orçamento: dez folhas modificadas

Nenhuma imagem-fonte nova, nenhuma folha compartilhada com o 2D e nenhum ataque terrestre repintado. Contagem por arquivo de produção, **incluindo as reservas**:

| Meio / camada | PNGs alterados | O que mudou |
|---|---:|---|
| Água — `nado-arrasto`, `nado-esteira` | 2 | 128 células da Maré. Braçada alternada, puxada submersa e impulso lateral, palmateio para boiar/subir e entrada de cabeça para descer. |
| Ar — `voo-vetor`, `voo-lastro` | 2 | 128 células civis. Cruzeiro, extensão no turbo, compensação de braços e pernas na sustentação, subida e freio. |
| Intermediárias — `vetor`, `corrente` | 2 | 18 células aéreas civis e 48 aquáticas humanas corrigidas. As formas não humanas conservam os próprios desenhos. |
| Bases — `civil`, `mare`, `bio_forja`, `dominio` | 4 | 27 amostras de água/ar no civil; 16 de água em cada um dos três trajes. As faixas de chão e de habilidades conservaram seus pixels. |
| **Total** | **10** | **256** células principais; as **141** amostras das reservas contam nas respectivas folhas, não como poses-chave adicionais. |

São cinco azimutes de origem e três espelhos por movimento. Gestos próximos partilham linhas: por exemplo, a boia e a subida na água usam palmateio; nos ângulos axiais, o freio e a sustentação no ar partilham a postura. **704 apresentações testadas não significam 704 desenhos inéditos.** Se uma folha não chegar, a reserva pode ter menos fases ou uma vista vizinha. Não se anuncia um frontal como perfil. Se até a folha civil de último recurso falhar, resta a ficha civil estática embutida.

## Causa e correção

- **Cabeça, luvas e escala.** Antes, cada estudo tinha largura e altura de destino independentes; havia ainda fatores só em Y na boia, descida e voo de costas. Em jogo, viajar na direção da câmera voltava a reduzir só Y, até 25% na água e 12% no ar. Agora há um esqueleto em unidades físicas: ombro–cotovelo 26, cotovelo–punho 23, punho–ponta 11, coxa 37 e canela 34 texels de referência. Osso nenhum muda de comprimento durante a braçada. A caixa visível **pode** encurtar quando a perna aponta para a lente: é oclusão e projeção da postura, não um redimensionamento da pessoa.
- **Membro fantasma.** O problema já se lia na tinta da proa anterior: havia uma extremidade saindo acima do cabelo, sem uma cadeia de perna nessa matriz; a luva em primeiro plano dominava a figura. Na reserva, os braços destacados por máscara eram sobrepostos a um recorte do corpo, com tinta comum na articulação. A oficina nova não desloca membros sobre uma cópia inteira do ator. Desenha um tronco, **dois** volumes contínuos ombro–mão, **dois** quadril–bota e uma cabeça. A profundidade decide qual superfície aparece em cada texel **antes** de gravar o PNG. Um braço atrás do tórax desaparece; ele não deixa outra mão na posição antiga. Não foi necessário atribuir o defeito a vazamento de UV.
- **Identidade.** Frente, ¾ frontal, perfil, ¾ traseiro e nuca vêm dos recortes aprovados do operador em terra. Conservam mechas onduladas, armação e, onde o rosto é visível, **apenas o bigode**, com queixo e mandíbula sem barba. Cada cabeça recebe escala uniforme: 31 texels de coroa a queixo antes do encaixe na folha, contra 175 de altura de referência do civil. Braços não deformam olhos ou lentes. Tatuagem, regata e calça civil, assim como placas, luvas e botas dos trajes, usam os materiais das vistas de repouso.
- **Plano e registro.** Célula **256 × 256**, pivô público **(128, 228)**, 96 texels físicos por metro. Todos os recortes humanos suspensos usam o mesmo encaixe uniforme **9/8**. O esterno em **(128, 128)** é o centro de rotação compensado: fica a 0,44 m na água ou 1,23 m no ar em relação ao controlador depois da transição. Essa altura agora é aplicada **no mundo**, não no eixo local que inclina com a câmera. O único plano da figura encara a câmera e só gira em seu próprio plano. Nem um golpe no ar ativa o alongamento terrestre; a compressão de aterrissagem continua em terra.
- **Seleção e cache.** Uma apresentação vincula uma textura e uma única célula; o espelho troca U apenas dentro dela. Ampliação com `NearestFilter`, corte de alfa **96/255**, guarda contratual de 16 px e proteção das mips foram mantidos. A vista exata da própria roupa tem prioridade entre as camadas disponíveis. O índice das dez folhas leva uma assinatura dos pixels na URL: uma folha antiga de **mesmas dimensões** não satisfaz o novo endereço por mero acerto do cache HTTP.

## Verificação

| Folha principal | Células | Menor guarda encontrada | Texels visíveis por célula (alfa ≥ 96) |
|---|---:|---:|---:|
| `nado-arrasto` | 64 | 25 px | 2.769–4.659 |
| `nado-esteira` | 64 | 32 px | 2.684–4.461 |
| `voo-vetor` | 64 | 28 px | 2.431–4.454 |
| `voo-lastro` | 64 | 27 px | 2.903–4.542 |

- **Anatomia offline:** a prova verifica os comprimentos das cadeias, a escala da cabeça antes da oclusão e os seis donos anatômicos por pose. Depois da embalagem, cada uma das 256 silhuetas tem uma única componente no corte do material. Só verificar componentes não detectaria um terceiro braço colado ao peito; por isso há as duas verificações.
- **Readback WebGL2:** no operador criado pelo **ENTRAR**, o relógio percorreu 11 clipes × 8 azimutes × 8 fases. Uma lente ortográfica de prova cobriu exatamente uma célula; a câmera variou de inclinação e a fase não foi imposta. Em **704 draws**, um único desenho do ator por apresentação e **zero pixels de diferença na máscara** em relação à célula esperada, inclusive à esquerda. Desvio máximo do esterno: **0,000005 m** (arredondamento dos índices). É uma prova de geometria/amostragem, não uma medição de FPS.
- **Regressão:** **321/321 testes Node** em série, **4/4 testes Python** de anatomia e registro, e os três empacotadores reproduzindo pixels e índices (`--check`). O controlador, o `DimensionManager`, `rupture.js`, a missão Maré Cromática e o formato de save não foram alterados. Não houve avanço da Terra de Ooo.

**Chromium/SwiftShader: 11/11 roteiros.** Passaram a prova de fases e espelhos, o percurso praia → mergulho → boia → terra, o voo até o pouso, as reservas com 404, os seis contatos de X no ressonador, a roda do X10 e os menus I/P/M. O slot principal preservou o retorno, a reentrada e o rollback após perda de contexto. Também passaram o Morfador, a Fenda → Baía → Limiar → 2D e os dois ensaios da missão Maré Cromática (circuito, retirada e retomada).

A inspeção decodificou as **600 células das 18 folhas principais**, incluindo as 256 corrigidas aqui. Nas sete bases há 334 células preenchidas, 332 referenciadas e dez vazias; as duas intermediárias têm 63 e 64 células. As verificações de rede e de mips incluíram as pegadas 0,5, 4, 16 e 1.024. Não foram testados Safari, Firefox ou GPU/toque físicos.

### Reproduzir

```sh
# Python com Pillow, NumPy e SciPy. --check não escreve arte.
python3 tests/limiar-anatomia-fluida.py
python3 tests/limiar-registro-operador.py
python3 tools/preparar-pranchas-campo.py --check
python3 tools/preparar-atlas-limiar.py --check
python3 tools/preparar-movimento-limiar.py --check
node --test --test-concurrency=1 $(find tests -maxdepth 1 -name '*.mjs' ! -name '*browser*' | sort)
```

Com o jogo servido por HTTP e Chromium/Playwright configurados, `node tests/dimension-fluidos-browser.mjs` executa a prova exaustiva e confere a lupa. `dimension-refino-browser.mjs` cobre o percurso em perspectiva com teclas de verdade, da praia ao mergulho e da decolagem ao pouso. `dimension-sprites-browser.mjs` testa o corte/mips e a falha de rede; `dimension-browser.mjs`, o slot e a volta ao 2D. A oficina não é carregada pelo navegador.
