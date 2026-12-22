// Seletor pós-Baía e sua demonstração usam o mesmo fólio. Só se importa ao
// consultá-lo; abrir o livro não cria um renderer nem lê/escreve um slot.
const ART = new URL(
  "../../assets/sprites/terra-de-ooo/carta-de-chegada.jpg",
  import.meta.url,
).href;
const css = new URL("../../css/ooo-folio.css", import.meta.url).href;
if (!document.querySelector("link[data-ooo-folio]")) {
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = css;
  l.dataset.oooFolio = "";
  document.head.append(l);
}
const svg = (paths, box = "0 0 24 24") =>
  `<svg viewBox="${box}" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const compass = svg(
  '<circle cx="24" cy="24" r="18.5"/><circle cx="24" cy="24" r="15.5" opacity=".45"/><path d="m24 1 3.4 16.7L41 7l-10 14 16 3-16 3.2L41 41l-14-10-3 16-3.1-16L7 41l9.8-14L1 24l16-3L7 7l13.8 10.6z" fill="var(--paper,#f7f4e8)"/><path d="m24 4 0 20-4-5zm20 20H24l6-3zm-20 20V24l4 6zM4 24h20l-6 4z" fill="currentColor"/><circle cx="24" cy="24" r="2" fill="currentColor"/>',
  "0 0 48 48",
);
const glyph = {
  book: svg(
    '<path d="M3 4c4-1 6.6-.2 9 2 2.5-2.2 5-3 9-2v15c-3.9-.9-6.7-.3-9 1.8-2.8-2.1-5.4-2.7-9-1.8zM12 6v14"/>',
  ),
  map: svg(
    '<path d="m2.5 6 6.3-3 6.4 3 6.3-3v15l-6.3 3-6.4-3-6.3 3zM8.8 3v15m6.4-12v15"/>',
  ),
  arrow: svg('<path d="M3 12h17m-6-6 6 6-6 6"/>'),
  go: svg('<path d="m20.6 3.4-6 17.1-3.5-7.6-7.6-3.5z"/>'),
  pin: svg(
    '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0z"/><circle cx="12" cy="10" r="2.4"/>',
  ),
  grid: svg(
    '<rect x="3" y="3" width="18" height="18" rx="1.5"/><path d="M9 3v18m6-18v18M3 9h18M3 15h18"/>',
  ),
  layers: svg(
    '<path d="m12 3 10 5-10 5L2 8zm-9 9 9 4.5 9-4.5m-18 4.5 9 4.5 9-4.5"/>',
  ),
  up: svg('<path d="M5 19 19 5M7 5h12v12"/>'),
};
const drawings = {
  terra: svg(
    '<path d="m5 44 27-33 11 16 8-11 32 28z" fill="#cbd3a5"/><path d="m22 24 10-13 9 13-8-3-4 5-2-4z" fill="#f4edce"/><path d="m43 27 8-11 8 10-7-2-3 3-2-3m-24 21 11-14m-6 14 7-8m21-2 5 7m-1-12 8 13M3 48h80M11 52h18m7 0h29"/><circle cx="66" cy="14" r="4" fill="#e3b460"/>',
    "0 0 88 58",
  ),
  mar: svg(
    '<circle cx="65" cy="13" r="4" fill="#e3b460"/><path d="M43 8v32M40 12 27 32l13 2z" fill="#e1e6cf"/><path d="m46 11 16 23-16-1z" fill="#faf0ce"/><path d="m21 38 44-1-9 9H31z" fill="#9db8a9"/><path d="M6 46q5.5-4 11 0t11 0m26 0q5-4 10 0t11 0M10 51q5-4 10 0t10 0 10 0 10 0 10 0 10 0M19 23q3-3 6 0m37 0q4-3 7 0"/>',
    "0 0 88 58",
  ),
  ceu: svg(
    '<path d="M9 39q-1-6 6-7 1-8 10-6 6-9 14 0 8-2 9 6 9-1 9 7z" fill="#ece7d9"/><path d="M36 41q0-6 6-7 1-6 9-6 2-9 12-5 8-5 10 4 10 0 10 9 5 5-3 6z" fill="#f9edcf"/><path d="m42 26 1-10h10l1 11m-14-11 8-8 8 8zm7-9V3l7 2-7 2M19 46h50m-42 5h16m5 0h12m7-38 2-2 3 1"/>',
    "0 0 88 58",
  ),
};
const trips = [
  [
    "terra",
    "01",
    "Caminhos de açúcar",
    "A pé",
    "ooo.doce",
    "Da Casa na Árvore às muralhas do Reino Doce.",
  ],
  [
    "mar",
    "02",
    "Enseada dos recifes",
    "Mergulho",
    "ooo.recife",
    "Siga as velas a oeste e procure o arco submerso.",
  ],
  [
    "ceu",
    "03",
    "Acima das nuvens",
    "Voo livre",
    "ooo.nuvem",
    "Suba do vale até o terraço do reino suspenso.",
  ],
];
export function createTravelFolio(
  host,
  { travel, limiar, close, demo = false },
) {
  host.classList.add("ooo-folio");
  let current = "expedition",
    chosen = null,
    chartModule;
  host.innerHTML = `<div class="folio-bar"><div class="folio-bar-inner"><span class="folio-logo">${compass}</span><b>Atlas de Campo</b><span class="folio-division">BLOCO 404</span><span class="folio-signal"><i></i> Sinal estável</span>${close ? '<button class="folio-close" aria-label="Fechar seletor">×</button>' : ""}</div></div><div class="folio-wrap"><header class="folio-tools"><span>${glyph.book} Biblioteca de mundos <em>/</em> <strong>Volume I</strong></span><nav aria-label="Páginas do atlas"><button data-tab="expedition">Expedição</button><button data-tab="chart">Carta local</button><button data-tab="guide">Controles</button></nav></header><main class="folio-content"></main><footer class="folio-end"><span><b>✧</b> B404 &nbsp;/&nbsp; CARTOGRAFIA DIMENSIONAL</span><button class="training">Setor Limiar · treinamento ${glyph.up}</button><span>FOLHA &nbsp;001</span></footer></div>`;
  const main = host.querySelector(".folio-content");
  function switchPage(id) {
    current = id;
    host
      .querySelectorAll("[data-tab]")
      .forEach((b) =>
        b.setAttribute("aria-current", b.dataset.tab === id ? "page" : "false"),
      );
    render();
  }
  function launch(event) {
    return travel(chosen, event.currentTarget);
  }
  function hero() {
    main.innerHTML = `<section class="folio-hero"><div class="hero-copy"><div class="folio-eyebrow"><i></i> ATLAS DIMENSIONAL <span>/</span> EXP. 001</div><h1>Terra de <em>Ooo</em></h1><p class="folio-subtitle">Um continente, muitos reinos.</p><p class="folio-intro">Siga as trilhas além da Casa na Árvore. Explore reinos de açúcar e gelo, mergulhe entre ilhas e descubra o que flutua acima das colinas.</p><div class="folio-facts"><span>${glyph.grid}<b>9</b> setores</span><span>${glyph.pin}<b>13</b> marcos</span><span>${glyph.layers}Mundo aberto</span></div><div class="folio-cta"><button class="atlas-launch">${glyph.go} Iniciar expedição ${glyph.arrow}</button><button class="atlas-chart">${glyph.map} Ver carta</button></div><small class="folio-launch-note"><i></i>${demo ? "Prévia jogável · sessão sem save" : "Rota pós-Maré · slot habilitado"}</small></div><figure class="folio-plate"><div class="plate-img"><img src="${ART}" alt="A Casa na Árvore, o lago e a trilha que leva ao castelo cor-de-rosa e às montanhas de gelo."><span class="plate-id">PAISAGEM &nbsp;Nº 01</span><span class="plate-cross">✣</span></div><figcaption><span><b>Fig. 01</b> &nbsp; Terras Gramadas</span><small>ESTUDO DE PAISAGEM</small></figcaption></figure></section><section class="folio-trips"><div class="folio-sectionline"><span class="folio-eyebrow"><i></i> CADERNO DO VIAJANTE</span><small>03 ROTEIROS</small></div><h2>Rotas de exploração</h2><div class="trip-grid">${trips.map(([key, n, title, type, id]) => `<button class="trip-card" data-trip="${id}"><span class="trip-art ${key}">${drawings[key]}</span><span><small>ROTA ${n} <em>/</em> ${type}</small><b>${title}</b></span><i>${glyph.up}</i></button>`).join("")}</div></section>`;
    main.querySelector(".atlas-launch").onclick = launch;
    main.querySelector(".atlas-chart").onclick = () => switchPage("chart");
    main.querySelectorAll("[data-trip]").forEach(
      (b) =>
        (b.onclick = () => {
          chosen = b.dataset.trip;
          switchPage("chart");
        }),
    );
  }
  async function chart() {
    main.innerHTML =
      '<div class="folio-chart-page"><div class="folio-eyebrow"><i></i> CARTOGRAFIA / FOLHA 001</div><h2>Carta de Ooo</h2><p>Escolha um marco para levar o rumo ao visor. A chegada é sempre nas Terras Gramadas.</p><div class="folio-atlas-grid"><div class="paper-map"></div><div class="paper-index"></div></div></div>';
    chartModule ??= import("./sectors/ooo/geography.js");
    const {
      POIS,
      SHORE,
      ROUTES,
      ISLANDS,
      HABITATS,
      LAGOON,
      PLAN = 1,
    } = await chartModule;
    if (current !== "chart") return;
    // A carta de papel continua na planta 384 × 320; o mundo 3D é PLAN× maior.
    const k = 1 / PLAN,
      at = ([x, z]) => [+(x * k).toFixed(2), +(z * k).toFixed(2)],
      pts = (p) => p.map((v) => at(v).join(",")).join(" "),
      paper = (list) =>
        list.map(([a, b, c, d, ...rest]) =>
          typeof a === "string"
            ? [a, b * k, c * k, d * k, rest[0] * k]
            : [a * k, b * k, c * k, d * k, ...rest],
        ),
      sea = LAGOON
        ? [LAGOON.x * k, LAGOON.z * k, LAGOON.rx * k, LAGOON.rz * k]
        : [27, 12, 13.5, 8.7],
      inks = [
        "#a2b78b",
        "#809881",
        "#8a9c77",
        "#b98367",
        "#d8b479",
        "#a9b185",
        "#92b69b",
        "#dcacb8",
        "#dce9df",
      ];
    const shore = pts(SHORE),
      land = `<polygon points="${shore}"/>`;
    main.querySelector(".paper-map").innerHTML =
      `<svg aria-label="Carta dos treze marcos, norte para cima" viewBox="-192 -159 384 320" role="img"><defs><clipPath id="ooo-land">${land}</clipPath><pattern id="ooo-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M 24 0 H 0 V 24" fill="none" stroke="#537770" stroke-width=".38" opacity=".38"/></pattern></defs><rect x="-192" y="-159" width="384" height="320" fill="#a4c8bb"/><polygon points="${shore}" fill="#bbca8c" stroke="#eee4bf" stroke-width="4"/><g clip-path="url(#ooo-land)">${paper(
        HABITATS,
      )
        .map(
          ([, x, z, rx, rz], i) =>
            `<ellipse cx="${x}" cy="${z}" rx="${rx}" ry="${rz}" fill="${inks[i]}"/>`,
        )
        .join("")}</g>${paper(ISLANDS)
        .map(
          ([x, z, rx, rz]) =>
            `<ellipse cx="${x}" cy="${z}" rx="${rx}" ry="${rz}" fill="#cbd196" stroke="#f1e6c3"/>`,
        )
        .join(
          "",
        )}<rect x="-192" y="-159" width="384" height="320" fill="url(#ooo-grid)"/><ellipse cx="${sea[0]}" cy="${sea[1]}" rx="${sea[2]}" ry="${sea[3]}" fill="#88b8aa"/>${ROUTES.map((r) => `<polyline points="${pts(r.points)}" fill="none" stroke="${r.mode === "walk" ? "#846f47" : "#5e7e87"}" stroke-width="1.6" stroke-dasharray="${r.mode === "walk" ? "3 1" : "2 3"}"/>`).join("")}${POIS.map((p) => `<g data-pin="${p.id}"><circle cx="${p.x * k}" cy="${p.z * k}" r="7.3"/><text x="${p.x * k}" y="${p.z * k + 2.4}">${p.code}</text></g>`).join("")}<text x="-179" y="-142" font-size="8" fill="#38574e">N ↑</text></svg>`;
    const index = main.querySelector(".paper-index");
    index.innerHTML = `<small class="folio-eyebrow">ÍNDICE DE MARCOS</small><div>${POIS.map((p) => `<button data-site="${p.id}"><small>${p.code}</small> ${p.name}</button>`).join("")}</div><p class="folio-reading" aria-live="polite"></p><button class="atlas-launch">${glyph.go} Explorar em 3D ${glyph.arrow}</button>`;
    function highlight() {
      const mark = POIS.find((p) => p.id === chosen);
      main
        .querySelectorAll("[data-pin]")
        .forEach((g) => g.classList.toggle("marked", g.dataset.pin === chosen));
      index
        .querySelectorAll("[data-site]")
        .forEach((b) =>
          b.setAttribute("aria-pressed", String(b.dataset.site === chosen)),
        );
      index.querySelector(".folio-reading").textContent = mark
        ? `${mark.code} / ${mark.note}`
        : "Viagem livre · nenhum rumo marcado";
    }
    highlight();
    for (const b of main.querySelectorAll("[data-site],[data-pin]"))
      b.onclick = () => {
        const id = b.dataset.site ?? b.dataset.pin;
        chosen = chosen === id ? null : id;
        highlight();
      };
    index.querySelector(".atlas-launch").onclick = launch;
  }
  function guide() {
    main.innerHTML = `<div class="folio-guide"><div class="folio-eyebrow"><i></i> MANUAL DE TRAVESSIA</div><h2>Guia de campo</h2><p>Seu equipamento de expedição funciona em Ooo, sem trocar o traje do slot.</p><div class="guide-grid">${[
      [
        "terra",
        "01 / EM TERRA",
        "Pés na trilha",
        "WASD move; Shift corre e espaço pula. Use E perto de um marco para registrar o selo da viagem.",
      ],
      [
        "mar",
        "02 / NA ÁGUA",
        "Sob a superfície",
        "Entre pela margem. Ctrl mergulha, espaço sobe; Shift acelera. Procure a boia a oeste para encontrar o recife.",
      ],
      [
        "ceu",
        "03 / NO AR",
        "Vento de altitude",
        "F liga ou desliga o voo. Espaço sobe e Ctrl desce. Ao tocar no terraço do Reino Nuvem, você pousa.",
      ],
    ]
      .map(
        ([k, n, title, note]) =>
          `<article><span class="trip-art ${k}">${drawings[k]}</span><small>${n}</small><h3>${title}</h3><p>${note}</p></article>`,
      )
      .join(
        "",
      )}</div><p class="guide-keys"><b>Arraste</b> orbita a câmera · <b>Roda</b> ajusta o zoom · <b>I / P / M</b> abre o caderno · <b>Esc</b> fecha o painel ou retorna. No toque, use as setas e os controles na tela.</p><button class="atlas-launch">${glyph.go} Iniciar expedição ${glyph.arrow}</button></div>`;
    main.querySelector(".atlas-launch").onclick = launch;
  }
  function render() {
    if (current === "chart") void chart();
    else if (current === "guide") guide();
    else hero();
  }
  host.querySelector(".training").onclick = limiar;
  if (close) host.querySelector(".folio-close").onclick = close;
  host
    .querySelectorAll("[data-tab]")
    .forEach((b) => (b.onclick = () => switchPage(b.dataset.tab)));
  switchPage("expedition");
}
