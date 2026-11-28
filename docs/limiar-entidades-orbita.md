# Setor Limiar · sprites no mundo 3D

No jogo, entre por **◇ 3D // SETOR LIMIAR** ou pela ruptura normal. Para testar sem save: sirva o repositório por HTTP e abra [`setor-limiar-3d.html`](setor-limiar-3d.html) → **ENTRAR**. **GALERIA 3B.2** continua sendo a inspeção histórica das esculturas, não o renderizador jogável. Esc recolhe o instrumento aberto; em exploração, devolve o controle ao 2D.

**Contrato de arte vigente:** [Foco 1 — comparação no jogo, contagens e estatura de cada forma](limiar-sprites-foco-1.md).

**No jogo atual:** [dez pranchas, bracelete, Códex e contrato dos setores](limiar-caderno-de-campo.md). As [folhas de movimento anteriores](limiar-movimento-e-campo.md) continuam disponíveis para a mesma pele.

## O que experimentar

- Arraste a câmera em volta do operador parado; depois ande para longe, de lado e em direção à câmera. O sprite consulta a **posição final** da lente depois da colisão. O civil tem frente, costas e perfis; a Veloz também tem traseira em três-quartos. No voo civil, a sustentação e o avanço têm poses próprias, inclusive de frente e costas. Só são escolhidas vistas que a faixa contém. A zona morta angular evita piscar na divisa entre duas vistas. O contato acompanha o terreno ou a plataforma (inclusive o píer).
- **R/T** seleciona/ativa e retorna conforme o kit existente. A sequência do X10 começa no bracelete e termina na criatura ou nas placas da Quebra Sistemas; a volta percorre o caminho inverso, inclusive no fim do temporizador. **J** faz o golpe/impulso, **K** a leitura, **L** a variação especial do mesmo poder; não é um desbloqueio de ultimate. Custos, recargas, variações e nível 4 da Bruta continuam nativos. Ligue **ÁUDIO** para ouvir montagem e retorno. Não há dano simulado a inimigos do 2D.
- Na água, a Maré controla três eixos, mantém profundidade sem comando e volta à superfície com **Espaço**. **Ctrl** mergulha; os demais arquétipos continuam restritos à superfície. Com o X10, **F** alterna voo; **Espaço/Ctrl** regulam altitude e **Shift** consome energia para turbo. Além de **96 m** entra-se na órbita; abaixo de **82 m** retorna-se ao voo atmosférico. Há duas espirais de estrelas atravessáveis em coordenadas fixas; não há viagem a outros mapas/galáxias persistentes. Teto: 320 m. O modo orbital abre até ±380 m nos eixos horizontais sem teleportar o jogador de volta à ilha.
- A roda ajusta o braço orbital. O enquadramento aproxima na ação e no mergulho, abre no voo/órbita, mantém o corpo como referência e recolhe contra a arquitetura. Em movimento reduzido continuam a direção e as fases essenciais; somem a inclinação, a deformação, as partículas de impulso, o clarão e a variação de FOV.

## Como acrescentar conteúdo

| Local | Responsabilidade |
|---|---|
| `assets/sprites/limiar-entidades/*.png` | Sete atlas RGBA **de base**: `civil`, `forma_veloz`, `forma_bruta`, `bio_forja`, `dominio`, `mare`, `nexo`. Células de 256 px, guarda de 16 px e apoio em (128,228). O runtime não carrega modelos externos nem as folhas de referência grandes. |
| `tools/preparar-pranchas-campo.py` / `js/dimension/pose-library.js` | Dez páginas pintadas para ângulos específicos. Registro por pele/clipe/vista; os ângulos restantes usam o catálogo de movimento ou a base. |
| `js/dimension/sector-registry.js` / `js/dimension/sectors/limiar.js` | Motivo de viagem → setor e origem. O descritor injeta terreno, cena, estações, Diário e biblioteca visual. Não inicializa missões ao consultar elegibilidade. |
| `tools/preparar-movimento-limiar.py` / `js/dimension/motion-catalog.js` | Duas páginas opcionais (`vetor.png`, `corrente.png`), índices locais à página e fallback no atlas base da mesma identidade. `--check` verifica pixels e registro. |
| `tools/preparar-atlas-limiar.py` | Receita offline (Python + Pillow, NumPy e SciPy). Lê as fichas do jogador/NEXO e as fontes de Bruta, Veloz, Bio e Maré em `assets/source-art/`. Gera os sete PNGs e `js/dimension/sprite-strips.js`. Use `--check` para verificar sem gravar. |
| `js/dimension/sprite-catalog.js` | Registro `SPRITE_CATALOG`: URL, grade, contagem válida, compensação de escala por faixa, âncora, offset, FPS, vistas e células por clipe. `ABILITY_ART[idNativo]` escolhe as duas variantes J, o L e a resposta 3D. O kit e os gates continuam em `js/data/` e `js/dimension/operator-actions.js`. |
| `js/dimension/sprite-entity.js` | `createSpriteEntity({catalog,store,base,groundAt})`: pode receber um catálogo próprio para outro NPC/inimigo. Adicione `entity.root` à cena e chame `entity.update({x,y,z,yaw}, camera, {skin,clip,seconds,medium})` **após** posicionar a câmera. Para uma ação temporizada, passe `phase` entre 0 e 1. Libere a entidade no despawn; o dono da cena libera o `createAtlasStore()` compartilhado ao sair. |
| `js/dimension/sprite-operator.js` / `sprite-effects.js` | Adaptador do estado real e efeitos no espaço. NEXO-04 é um segundo consumidor independente do mesmo renderizador. Para uma forma nativa nova, registre o atlas sob o ID de `NUCLEO_FORMS` ou do traje de `TRANSFORM_SHEETS`; para um novo poder, associe o ID autorizado a clipes e, se necessário, adicione seu efeito. Não use o registro visual para conceder poderes. |
| `js/dimension/camera-motion.js`, `orbit-camera.js`, `orbit-zone.js` | Perfis de enquadramento, resolução da lente e limites/destinos do volume orbital, respectivamente. |

Um ator adicional pode usar uma folha própria, sem passar pelo empacotador. Exemplo de **entrada de catálogo** para um PNG de 4 colunas × 2 linhas (célula 0 no canto superior esquerdo):

```js
const batedor = {
  url: new URL('../../assets/sprites/limiar-entidades/batedor.png', import.meta.url).href,
  cols: 4, rows: 2, count: 8, cellSize: 256, gutter: 16,
  scale: 256 / 96, anchor: [.5, 228 / 256], offset: [0, 0],
  clips: {
    idle: { fps: 1, views: { front: { frames: [0] }, back: { frames: [1] } } },
    walk: { fps: 7, views: { right: { frames: [4, 5, 6, 7] }, left: { frames: [4, 5, 6, 7], flip: true } } },
  },
};
```

O exemplo requer uma imagem de 1024×512 com uma guarda transparente de 16 px em cada célula. Para uma folha externa sem essa garantia, omita `gutter`: o material não acessará os mips menores e usará um inset de meio texel. `count` limita o último índice utilizável. A escala é a altura da **célula**, não da caixa recortada do corpo. Escala, âncora e offset podem variar por clipe; o FPS e o offset também podem variar por vista (por exemplo, para alinhar o nado de perfil ao peito). UVs e relógio são individuais; a textura é compartilhada. Falta de clipe/célula → idle da forma; falha da folha → clipe/idle civil; falha total → recorte civil embutido síncrono. Nenhum desses casos bloqueia a simulação ou a saída. As folhas sem todos os ângulos (alguns golpes e nados de perfil) não fingem ter oito vistas.

## Verificação reproduzível

```sh
node --test tests/dimension-{sprites,orbit}.mjs
# Com servidor local ativo e Chromium/Playwright configurados:
BROWSER_EXECUTABLE=/caminho/chromium PLAYWRIGHT_MODULE=/caminho/playwright-core/index.mjs \
  node tests/dimension-sprites-browser.mjs
```

O teste WebGL decodifica todas as células (inclusive as caudas transparentes), verifica apoio em metros, guarda e amostragem na GPU, orbita com o mouse, aciona T, verifica osciladores com/sem áudio, executa J/K/L, nada com o teclado e percorre a órbita acelerando ticks do controlador real. Bloqueia também os PNGs para testar movimento e saída sem rede de arte. As capturas ficam em `.qa/` (não versionadas). `dimension-browser.mjs` cobre a entrada pelo jogo, o slot, a âncora, a reentrada e a perda de contexto; `dimension-rupture-browser.mjs` cobre o caminho da missão. Desempenho em GPU física, conforto com toque, Safari/Firefox e mixagem em alto-falantes exigem teste manual.
