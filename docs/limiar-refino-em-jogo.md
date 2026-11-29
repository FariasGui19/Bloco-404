# Setor Limiar · nado, voo e leitura de campo

> Registro da revisão anterior. Para as poses atuais de água/ar, contagens e prova de projeção, consulte [Anatomia do operador no nado e no voo](limiar-anatomia-fluida.md).

> Registro da etapa de nado/voo (`f7709b1`). Para as folhas atuais, o rosto do operador e os novos gestos terrestres, veja [O operador em campo](limiar-operador-em-campo.md).

No [laboratório sem save](setor-limiar-3d.html), escolha o arquétipo e clique em **ENTRAR**. A **Galeria 3B.2** continua histórica: não é o renderizador que estas capturas testam.

- **Maré Astral:** vista o traje com **T** e entre na água pela praia ao lado do píer. Andar para o mar agora leva à braçada na superfície. **Ctrl** inicia o mergulho; soltar os comandos deixa o corpo em suspensão; **Espaço** volta à superfície. **WASD** e o olhar compõem a direção. Gire a câmera para comparar frente, perfil e três-quartos de costas.
- **Núcleo X10 civil:** **F** dá o impulso de saída do chão. Sem direção, o operador se sustenta; **D + Shift** acelera de lado. **Espaço/Ctrl** mudam a altitude. Descer até o piso faz pousar; desligar **F** no alto devolve o peso ao personagem. Segurar turbo parado não gasta energia.

![Dois percursos reais, vistos de perfil: o X10 em impulso no ar e a Maré braçando na superfície](img/refino-percurso.webp)

Cada trecho acima contém **12 quadros do próprio WebGL**, amostrados depois de renderizar enquanto as teclas estavam mantidas. Na esquerda o operador se deslocou 7,09 m no eixo X; na direita, 2,65 m. A reprodução tem cadência fixa para inspeção, **não** é um benchmark. Veja também o visor completo no [voo sobre o píer](img/refino-ar-sobre-o-pier.webp) e na [braçada junto ao barco](img/refino-mar-na-superficie.webp).

## O que mudou nos sprites jogáveis

São **dez novos estudos de pose**, cinco para o operador civil e cinco para a Maré, reunidos em [uma matriz de trabalho](../assets/source-art/campo-dimensional/estudos-fluidos.png). O rosto, os óculos e o cabelo têm registros comuns entre vistas; o apoio frontal do civil reaproveita também o corpo do jogo isométrico. A matriz não é carregada pelo navegador.

| Folha publicada | Vistas e frases | Células |
|---|---|---:|
| `voo-vetor` | Perfil e frente: cruzeiro, impulso, sustentação e subida | 64 |
| `voo-lastro` | Costas: propulsão, equilíbrio, freio e subida | 32 |
| `nado-arrasto` | Perfil e frente: braçada, tração, flutuação e mergulho de ponta | 56 |
| `nado-esteira` | Costas e três-quartos traseiro: braçada, tração, flutuação e mergulho | 56 |

**208 células de ar/água** mais **48 dos seis golpes já existentes**: 256 células nas dez [folhas do campo](../assets/sprites/campo-dimensional/). Cada frase usa oito fases. A amostra abaixo lê os PNGs publicados, não substitui as capturas em jogo. Esquerda e direita podem ser espelhos; ângulos vizinhos podem compartilhar um desenho. Não são 256 ilustrações geradas nem oito pinturas independentes por direção.

![Oito frases em loop: sustentação frontal, impulso lateral, cruzeiro e subida, braçada de perfil, frontal, três-quartos e flutuação](img/refino-gestos.webp)

A direção vem do deslocamento resolvido **em relação à câmera final**. Virar, acelerar ou passar da braçada à tração não volta sistematicamente à célula zero. O registro no peito suaviza a entrada e a saída da água sem mover a cápsula de colisão. Na costa, a sustentação dissipa a queda; na profundidade, soltar **Ctrl** não lança a Maré de volta para cima. A câmera atravessa a superfície pela profundidade, não em um salto quando troca o rótulo do HUD.

A lâmina fica parcialmente translúcida perto da câmera: dá para ler a pernada submersa sem desenhar um buraco em volta do ator. A esteira fica no mundo, apenas perto da superfície em deslocamento ou no impulso aéreo. Não há círculo preso ao mergulhador. O contato no piso/píer e o indicador de orientação em órbita têm funções separadas. Em movimento reduzido permanecem os quadros e a direção, sem rastro, balanço, inclinação ou zoom de impulso.

**Ausência de textura:** a [biblioteca](../js/dimension/pose-library.js) decide a vista antes da camada. A Maré tem registros independentes de braçada e flutuação tanto em `corrente.png` quanto no atlas base `mare.png`; ambos reutilizam amostras da pintura durante o *build*, não a URL da folha pintada em tempo de jogo. Uma queda seletiva de rede não troca a pele. O civil conserva também o seu próprio perfil no nado de reserva. As formas Veloz e Quebra Sistemas continuam com seus corpos, escala e ações próprios.

## Identidade, teclas e objetivo

| Corpo em campo | O que o visor mostra | Ações específicas |
|---|---|---|
| X10 civil / Veloz / Quebra Sistemas | Retrato do operador ou da forma ativa; mostrador e encaixe do cartucho | **R** seleciona, **T** transforma/retorna, **F** alterna voo |
| Maré Astral | Sonda de Maré; insígnia em civil, arte do traje quando equipado | **T** veste/recolhe; profundidade com Espaço/Ctrl |
| Motor Bio-Forja | Terminal da Forja e identidade do módulo/traje | **T** veste/recolhe; J/K/L do kit |
| Lâmina do Domínio | Selo do Domínio e identidade do módulo/traje | **T** veste/recolhe; J/K/L do kit |

![Recortes do visor após vestir cada traje com T. A Forja, a Maré e o Domínio identificam seus próprios módulos.](img/refino-reles.webp)

Só o X10 monta a roda e pede as miniaturas dos cartuchos. **Esc** recolhe o seletor aberto e devolve o foco antes de ser uma ordem de saída. Selecionar uma forma não a equipa, não libera a Bruta antes do nível 4 e não transfere para a próxima forma a recarga daquela que acaba de sair. Nos demais kits, **R/F não acionam gesto, aviso, seleção nem voo**. O selo da chegada funciona antes da carga do mundo. A Baía também mostra o relé do módulo sem herdar uma roda X10. As barras indicam vida/energia; a foto não alterna em resposta a elas.

![Três recortes do X10: roda com cartucho selecionado, Quebra Sistemas ativa e retorno da Veloz com recarga de oito segundos](img/refino-encaixe.webp)

**I** identifica o acervo do slot; **P**, o nível/XP e a ferramenta do arquétipo; **M**, a carta do setor e o Diário. Marcar um POI na carta não fixa uma missão. **BALIZA** indica o curso local; **NO VISOR**, um objetivo explicitamente fixado. A legenda de **E** e sua execução consultam a mesma prioridade: desembarque, sinal próximo, âncora ainda instável ou embarque. O golpe do ressonador continua em **X**. Não há segundo save ao repetir **E** numa âncora já estabilizada.

## Chão: comparação no mesmo lugar

A malha e o piso de colisão foram mantidos. A pintura macro de 1024 texels cobre 256 m: amostrá-la com degraus mostrava quadrados grandes até sem a trilha. O terreno agora interpola os centros de texel, calcula a mesma normal nos dois lados da borda do chunk e atenua a textura de detalhe quando ela já não cabe no pixel de tela. A faixa do caminho usa distância longitudinal desde o primeiro segmento e deslocamento de profundidade para não disputar o mesmo plano. As linhas de tela deixaram de atravessar a exploração.

![Recortes antes e depois, sem reescalar: a pedra da trilha e as tábuas do píer permanecem; a grade no entorno e as faixas no campo ficam menos marcadas](img/refino-solo.webp)

Foram repetidas quatro posições com a mesma câmera a 930×630, incluindo a vista do píer como controle. Na origem foram comparados também o terreno sem a faixa da trilha e o material sem a sobreposição de detalhe. A queda na diferença vertical média de luminância entre pixels vizinhos no recorte `(358,416)–(634,530)` foi **2,59 → 0,69** na origem e **1,64 → 0,46** no campo `(-8,16)`. Isso descreve esses recortes; não é medição de FPS nem prova de ausência de cintilação em toda a ilha.

## Verificar

```sh
# Arte offline: Python 3.11.2, Pillow 13.0, NumPy 2.4.6, SciPy 1.17.1.
# Para reconstruir, remover --check e manter a ordem.
python3 tools/preparar-pranchas-campo.py --check
python3 tools/preparar-atlas-limiar.py --check
python3 tools/preparar-movimento-limiar.py --check

node --test tests/dimension-refino.mjs
node --test --test-concurrency=1 $(find tests -maxdepth 1 -name '*.mjs' ! -name '*browser*' | sort)

# Com o jogo servido por HTTP e BROWSER_EXECUTABLE / PLAYWRIGHT_MODULE configurados:
node tests/dimension-refino-browser.mjs
node tests/dimension-paint-browser.mjs
node tests/dimension-field-browser.mjs
```

O [percurso por teclado/toque](../tests/dimension-refino-browser.mjs) entra pelo botão do laboratório. Ele prepara o lugar de partida e o nível do cartucho, não as poses do operador. O [ensaio dos golpes](../tests/dimension-paint-browser.mjs) posiciona cada corpo em relação à bancada e usa **X**. Os seis alcançaram a quarta célula e registraram contato no ressonador. A auditoria conta todos os 256 quadros, com pelo menos 20 px de margem nas folhas publicadas. Os três empacotadores passaram por reconstrução e comparação de pixels/índice.

**Resultados desta revisão**

| Verificação | Resultado |
|---|---|
| Node, suíte não-browser em série | **317/317** (68,4 s), incluindo os sete casos de `dimension-refino`. Dois limites de tempo da Praia falharam numa primeira rodada com renderizadores concorrentes; passaram isolados e na suíte completa, sem mudança nos limites. |
| Arte e ausência de PNG | Maré base **64/64**; até a boia de costas alterna fases com as duas camadas opcionais bloqueadas. Auditoria WebGL dos sete atlas base: **280 células preenchidas**, 274 referenciadas, 16 vazias, margem mínima 17 px. Folhas opcionais `vetor`/`corrente`: **63/64** células preenchidas respectivamente. Essas contagens são separadas das 256 células pintadas. |
| Campo e controles (Chromium/SwiftShader) | `dimension-refino-browser`, `dimension-paint-browser`, `dimension-field-browser`, `dimension-polish-browser`, `dimension-arrival-polish-browser`, `dimension-sprites-browser` e `dimension-port-browser`: entrada, seletores, retratos, teclado, toque emulado, I/P/M, contato, retorno e falha de arte. |
| Integração e ambiente (mesmo navegador) | `dimension-browser`, `dimension-rupture-browser`, `dimension-master-morpher-browser`, `mare-mission-browser`, `mare-upgrade-3d-browser`, `dimension-environment-browser` e `dimension-lote12-browser`: slot/2D, Fenda → Baía → Limiar, criativo isolado, quatro vistas ambientais e efeitos. |

São **14 roteiros de navegador distintos**, não 14 dispositivos. O roteiro do menu principal foi repetido sem concorrência a 1440×900, com a resolução padrão do jogo: passou pelo barco, mergulho da Maré, reentrada e retorno seguro na perda de contexto. No ensaio ambiental, a vista de chão usou 145 chamadas e 20.818 triângulos; a de voo, 217 e 39.446, sem passada de renderização adicional. Não foram medidos FPS em GPU física, conforto em aparelho real, Safari ou Firefox.

A Baía continua em primeira pessoa e a saída continua voltando ao mesmo slot 2D. Não há alteração no formato de save nem destino novo: naquela etapa, Terra de Ooo era apenas o metadado de elegibilidade descrito no [caderno anterior](limiar-caderno-de-campo.md).

O destino jogável posterior está documentado em [Terra de Ooo — carta de expedição](terra-de-ooo.md).
