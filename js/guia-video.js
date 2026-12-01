// GUIA DE ENQUADRAMENTO 9:16 — ferramenta interna para gravação de vídeos
// verticais (celular em tela cheia) com o jogo rodando no monitor
// widescreen. Overlay PURAMENTE HTML/CSS: zero objeto por frame, zero
// interferência em câmera/colisão/render — só um <div> que o browser
// posiciona sozinho (calc em vh: acompanha o resize sem JS no loop).
//
// LIGA/DESLIGA: tecla F9 (ou window.__guia916.ligar() / .desligar() no
// console). Ajuste: window.__guia916.params (linhas, escurecer, cor,
// larguraLinha) — mutação aplica na hora.
//
// ===== PARÂMETROS (ajuste aqui ou via console) =====
export const PARAMS_GUIA = {
  linhas: 0.55, // opacidade das linhas de corte (0–1)
  escurecer: 0.28, // escurecimento lateral fora do recorte (0 = nada)
  cor: "#ffffff", // cor das linhas
  larguraLinha: 2, // px
  proporcao: 9 / 16, // largura/altura do recorte (9:16 celular)
};

let criado = false;
let el = null;

function criar() {
  if (criado) return;
  criado = true;
  el = document.createElement("div");
  el.id = "guia-video-916";
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = [
    "position:fixed",
    "inset:0",
    "pointer-events:none",
    "z-index:9998",
    "display:none",
    "transition:opacity .15s",
  ].join(";");
  const montar = () => {
    const p = PARAMS_GUIA;
    // Recorte central: largura = alturaDaJanela × proporção. calc em vh —
    // o browser refaz no resize sem um único byte de JS por frame.
    const w = `(100vh * ${p.proporcao})`;
    const lateral = `calc((100% - ${w}) / 2)`;
    el.innerHTML = `
      <div style="position:absolute;inset:0;background:rgba(0,0,0,${p.escurecer});clip-path:inset(0 ${lateral} 0 ${lateral})"></div>
      <div style="position:absolute;inset:0;box-shadow:inset 0 0 0 ${p.larguraLinha}px ${p.cor}${Math.round(p.linhas * 255).toString(16).padStart(2, "0")};clip-path:inset(0 ${lateral} 0 ${lateral})"></div>`;
  };
  montar();
  document.body.appendChild(el);
  // Recalcula só quando os parâmetros mudam; o RESIZE do navegador refaz o
  // layout sozinho (CSS), sem listener pesado.
  window.addEventListener("resize", () => {
    if (el.style.display !== "none") montar();
  });
}

function ligar() {
  criar();
  el.style.display = "block";
}
function desligar() {
  if (el) el.style.display = "none";
}
function alternar() {
  criar();
  el.style.display = el.style.display === "none" ? "block" : "none";
}

export function initGuiaVideo() {
  // F9 é livre no jogo (sem binding conflitante); listener global passivo.
  // CAPTURE no window: o runtime da dimensão também escuta keydown em
  // capture e faz stopImmediatePropagation das teclas "dele" — registrando
  // primeiro e em capture, a guia recebe F9 antes e nunca é engolida.
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.code === "F9") {
        e.preventDefault();
        e.stopImmediatePropagation();
        alternar();
      }
    },
    { capture: true },
  );
  // Console/debug: window.__guia916.ligar() / .desligar() / .alternar() e
  // .params.linhas = 0.8 etc. (aplicação imediata ao re-render).
  window.__guia916 = {
    ligar,
    desligar,
    alternar,
    params: PARAMS_GUIA,
  };
}
