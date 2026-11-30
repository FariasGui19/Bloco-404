"""Prepara as folhas de arte da Casa na Árvore / Terras Gramadas.

Entradas: .qa/ooo-casa-raw/*.png (pranchas geradas, 1024², fundo magenta nas
de recorte). Saídas: assets/sprites/terra-de-ooo/*.png com NearestFilter em
mente — tamanhos potência de dois, alfa limpo (eroção de 1 px + desmelindre),
bordas tratadas para o RepeatWrapping das texturas cheias.

Uso: /tmp/venv/bin/python tools/preparar-ooo-casa.py
"""
from pathlib import Path

from PIL import Image, ImageFilter

RAW = Path(".qa/ooo-casa-raw")
OUT = Path("assets/sprites/terra-de-ooo")

# (arquivo bruto, saída, lado, tipo)
PLAN = [
    ("casca.png", "casca-da-casa.png", 512, "tile"),
    ("telhado.png", "telhado-do-fort.png", 256, "tile"),
    ("pranchas.png", "pranchas-do-fort.png", 256, "tile"),
    ("folhagem.png", "folhagem-da-copa.png", 256, "tile"),
    ("cortina.png", "cortina-da-copa.png", 256, "cut"),
    ("lirios.png", "lirios-da-poca.png", 256, "cut"),
    ("tufos.png", "flores-da-trilha.png", 256, "cut"),
    ("fumaca.png", "fumaca-da-chamine.png", 128, "cut"),
]


def blend_edge(im, band=24):
    """Espelha uma faixa da borda oposta por cima, com alfa linear, para
    reduzir a emenda do RepeatWrapping sem matar as formas planas."""
    w, h = im.size
    out = im.convert("RGB")
    strip = out.crop((0, 0, band, h)).transpose(Image.FLIP_LEFT_RIGHT)
    out.paste(strip, (w - band, 0))
    strip = out.crop((w - band, 0, w, h)).transpose(Image.FLIP_LEFT_RIGHT)
    out.paste(strip, (0, 0))
    strip = out.crop((0, 0, w, band)).transpose(Image.FLIP_TOP_BOTTOM)
    out.paste(strip, (0, h - band))
    strip = out.crop((0, h - band, w, h)).transpose(Image.FLIP_TOP_BOTTOM)
    out.paste(strip, (0, 0))
    # Re-mistura suave para as emendas não ficarem duras.
    return Image.blend(im.convert("RGB"), out, 0.6)


def tile(src, side):
    im = Image.open(src).convert("RGB").resize((side, side), Image.LANCZOS)
    im = blend_edge(im, max(8, side // 16))
    return im.convert("RGB")


def cut(src, side):
    im = Image.open(src).convert("RGB").resize((side, side), Image.LANCZOS)
    px = im.load()
    alpha = Image.new("L", im.size, 0)
    ap = alpha.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            ap[x, y] = 0 if (r > 140 and b > 140 and g < 120) else 255
    # Erosão de 1 px para matar a franja, depois desmelindre magenta.
    alpha = alpha.filter(ImageFilter.MinFilter(3))
    alpha = alpha.filter(ImageFilter.GaussianBlur(0.6))
    out = im.convert("RGBA")
    op = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, _ = op[x, y]
            a = ap[x, y]
            if a:
                # Desmelindre: puxa R e B para G onde a franja magenta tingiu.
                if r > g and b > g:
                    m = min(r, b) - g
                    r, b = r - m, b - m
            op[x, y] = (r, g, b, a)
    return out


for raw, name, side, kind in PLAN:
    src = RAW / raw
    im = tile(src, side) if kind == "tile" else cut(src, side)
    dest = OUT / name
    im.save(dest, optimize=True)
    print(f"{name}: {im.size} {dest.stat().st_size} bytes")
