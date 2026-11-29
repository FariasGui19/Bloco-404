# Setor Limiar · Foco 1: fidelidade dos sprites

**Sete folhas atualizadas; nenhuma folha adicional.** O civil, as duas formas do Núcleo, os três trajes e NEXO continuam sendo sprites direcionais no mundo 3D. Este lote trata da imagem, não de colisão, progressão, física ou poderes.

![Comparação do civil, da carcaça da Quebra Sistemas e das garras da Veloz, antes e depois, no mesmo enquadramento do jogo](img/limiar-sprites-foco1.png)

Capturas do [laboratório jogável](setor-limiar-3d.html), não ampliações dos PNGs. Viewport de 1100×760, resolução de 85%, repouso frontal e movimento reduzido. A lente ficou a 4,35 m do alvo (4,70 m para a Bruta). Também foram comparadas as seis aparências jogáveis nesse enquadramento e o civil a 16,10 m nos modos 60% e nativo.

## O que causava os defeitos

- **Perda de detalhe em duas etapas.** O empacotador cortava o alpha em 106/255 e reduzia com vizinho mais próximo. Sobravam só 83 texels de altura no civil frontal. O `NearestFilter` também era usado *na redução* do quad; à distância, um olho, um friso ou uma garra podia ficar entre amostras. Agora o civil frontal tem 174 texels úteis. A redução offline usa Lanczos com cobertura alpha; o material mantém o pixel nítido na ampliação e usa filtragem trilinear na redução. Não há blur de pós-processamento nem ordenação de planos translúcidos: o corte é 96/255 e continua escrevendo profundidade.
- **Partes já vinham do quadro errado.** No Q do X10, a criatura ocupa x=592…977; o corte antigo em 625 mandava **782 pixels do componente principal** para a pose anterior. A divisão uniforme do soco frontal Bio também atravessava corpos. Não era um erro de UV capaz de ser resolvido com mais inset. Nessas fontes, cada componente inteiro agora pertence a uma pose; botas e peças destacadas vão para o corpo mais próximo. A emenda do civil continua em y=580. O preparo volta às fontes dos jatos Bio/Maré e do vórtice quando a ficha intermediária de 320 px já cortava o topo.
- **Nem todo bloco era uma célula vizinha.** Havia painéis desenhados no holograma e bordas retas na água; os pontos do rastro de T/J eram quadrados sem máscara. A limpeza distingue fundo, contorno e efeito: mantém o anel, a corrente, o vapor e as marretas, elimina ilhas de até três texels visíveis e arredonda as partículas no próprio material, sem nova textura. As poses civis de voo são recompostas da arte maior, não ampliadas da miniatura antiga.
- **Proporção e apresentação.** Ajustar o corpo pela extensão de um golpe confundia estatura com tamanho do efeito. Agora uma faixa mantém uma escala e um registro; quando a marreta ou a braçada exige redução para caber, a escala inversa vai no índice e é aplicada ao quad, não ao controlador. No perfil parado da Veloz, o apoio corrige os 13 texels de suspensão da pose de corrida sem aterrar todos os passos. O buffer usa as dimensões do viewport e a densidade física (DPR até 2, orçamento nativo de 2560×1440 pixels de área). A escolha 60/85/100% se aplica a esse orçamento. Só há `image-rendering: pixelated` no canvas jogável quando a ampliação física é inteira nos dois eixos; na fracionária o navegador interpola a apresentação.

## Layout, escala e contagem

RGBA, **256×256 px por célula**, pivô `(128,228)` a partir do alto/esquerda, **guarda transparente de pelo menos 16 px** em todos os lados. Densidade de referência **96 texels/m**; altura do quad = `256/96 × compensação da faixa` em metros, antes da pose. O corpo não mede a altura inteira do quad. A compensação vale inclusive para um clipe que mistura duas faixas. Mips amostrados no máximo até LOD 4: nesse nível ainda sobra um texel transparente por borda e a grade está alinhada. As UVs de cada quad mapeiam a célula inteira, sem deslocar o centro dos texels.

| Folha | Grade | Células com arte | Altura frontal medida¹ | Faixas físicas (quantidades) |
|---|---:|---:|---:|---|
| Civil | 8×5 | 38 | 1,813 m | Vistas 4, passos 4; hover e avanço de frente/costas 4 cada; braçada 2; bracelete, pulso e eco 4 cada. |
| Quebra Sistemas | 8×5 | 36 | 2,351 m | Vistas 4; caminhada e golpe F/D/C 4 por vista; montagem 4 e assinatura 4. |
| Veloz | 8×6 | 44 | 1,510 m | Caminhada F/D/C 4/6/4; golpe F/D/C 6/6/6; salto lateral 6, mudança 2, assinatura 4. A faixa traseira distingue axial e três-quartos. |
| Bio-Forja | 8×6 | 48 | 1,917 m | Vistas 4; caminhada F/D/C 4/4/4, golpe 6/4/4; transformação 4, braçada 2, propulsor/diagnóstico/assinatura 4 cada. |
| Domínio | 8×6 | 42 | 1,875 m | Vistas 4; caminhada e golpe F/D/C 4 por vista; transformação 4, braçada 2, posturas de leitura 4, assinatura 4. |
| Maré | 8×7 | 56 | 1,792 m | Vistas 4; caminhada e golpe F/D/C 4 por vista; transformação 4, braçada 2, sonar/vórtice/impulso/impulso traseiro 4 cada; mergulho 2, avanço submerso 1, traseira ¾ 1+1, sustentação 1. |
| NEXO-04 | 8×1 | 8 | 1,750 m | Vistas 4 e gestos 4. |

¹ Altura da silhueta com `alpha ≥ 96`, medida no primeiro quadro frontal e convertida em metros no plano, sem respiração/compressão. Não é altura de hitbox. **F/D/C** = frente, direita, costas. A esquerda usa a arte própria quando disponível ou o espelho registrado. Uma faixa de *vistas* é uma seleção por ângulo, não uma animação que gira o corpo com o relógio.

O [índice gerado](../js/dimension/sprite-strips.js) é o mapa exato: `[primeira célula, quantidade]` por faixa, em ordem de leitura, podendo cruzar a linha. Por exemplo, o pulso civil `30…33` começa na coluna 6 da linha 3 e termina na coluna 1 da linha 4 (base zero). O [catálogo](../js/dimension/sprite-catalog.js) aponta os índices realmente tocados e seus FPS; não inventa oito direções nem toca poses de referência como se fossem fases do mesmo golpe.

**272 células preenchidas**, das quais **266** referenciadas pelos clipes; as seis restantes têm arte, mas não fazem parte das sequências atuais. Outras **16 posições**, nas caudas das grades, são transparentes e não endereçáveis. Os sete PNGs somam 8,15 MiB em disco. Folha ausente, tamanho incompatível, índice no vazio ou clipe ausente: tenta o idle da forma, depois o clipe/idle civil e, no pior caso, o recorte civil embutido. Não há nova requisição a cada frame.

## Verificação e próximo foco

- `python tools/preparar-atlas-limiar.py --check` (Pillow, NumPy, SciPy) compara as células, as caudas e o índice com a receita **sem gravar folhas**. Sem `--check`, o comando atualiza as sete folhas. As fontes 2D são somente leitura.
- `node --test tests/dimension-{sprites,orbit}.mjs` verifica layout, escala, UVs e espelho, poses independentes, fallback, ações, câmera e travessia. No [teste WebGL](../tests/dimension-sprites-browser.mjs), os PNGs são decodificados por inteiro. A menor margem observada foi **17 px**. O apoio de repouso em todas as vistas fica a até **1,5 cm** da origem do ator. Uma leitura da GPU verifica o miolo e as bordas de uma célula real com pegadas de 0,5, 4, 16 e 1024 texels/pixel, inclusive com limiar de alpha reduzido para denunciar vazamentos.
- Chromium/SwiftShader também verificou os três modos de resolução, ações, mergulho, voo/retorno, câmera junto ao farol e saída com quatro PNGs bloqueados. Os testes do jogo principal e da ruptura cobrem save, perda de contexto e Fenda → Baía → Limiar → 2D. Isso não é uma medição de FPS em GPU física; Safari, Firefox e toque em aparelho real permanecem verificações manuais.

**Próximo foco sugerido:** fluidez *visual* de nado e voo — acrescentar fases de transição e vistas onde há hoje apenas perfil ou traseira. A grade, o apoio e os testes de escala já aceitam novas faixas. Não foi implementado combate/Ult novo, nem alterada a física para disfarçar falta de arte.
