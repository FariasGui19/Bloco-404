"""Atlas de vida da Terra de Ooo: dez recortes gerados -> uma folha 1024x768.

Fontes (fora do repositório, em .qa/ooo-raw/): dez ilustrações isoladas sobre
magenta #FF00FF. O script remove o fundo por "magentice" (min(R,B) - G),
neutraliza o halo rosado da borda contra o contorno escuro, recorta pelo
conteúdo, reduz cada peça para uma célula de 256 px e grava alfa binário
(compatível com alphaTest 0.5 + NearestFilter). A tabela impressa ao final é a
mesma de js/dimension/sectors/ooo/life-atlas.js.

Uso: python tools/preparar-ooo-vida.py [.qa/ooo-raw]
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else ".qa/ooo-raw")
OUT = Path("assets/sprites/terra-de-ooo/vida-de-ooo.png")
NAMES = [
    "doces", "gomadinho", "caracol", "pinguim", "assombro",
    "chama", "peixe", "passaro", "geleca", "cogumelos",
]
CELL, COLS, ROWS, PAD = 256, 4, 3, 6
INK = np.array([52, 34, 46], np.float32)


def cutout(path):
    rgb = np.asarray(Image.open(path).convert("RGB")).astype(np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    magenta = np.minimum(r, b) - g
    keep = magenta < 105
    # Halo antisserrilhado: mistura de contorno com magenta. Puxa para a tinta.
    spill = np.clip((magenta - 35) / 70, 0, 1)[..., None] * keep[..., None]
    rgb = rgb * (1 - spill) + INK * spill
    alpha = keep.astype(np.float32) * 255
    ys, xs = np.nonzero(keep)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    img = np.dstack([rgb, alpha])[y0:y1, x0:x1]
    # Pré-multiplica para a redução não arrastar cor de fundo para dentro.
    img[..., :3] *= img[..., 3:4] / 255
    return Image.fromarray(img.clip(0, 255).astype(np.uint8), "RGBA")


def main():
    atlas = Image.new("RGBA", (CELL * COLS, CELL * ROWS), (0, 0, 0, 0))
    table = {}
    for i, name in enumerate(NAMES):
        src = next(SRC.glob(f"{i + 1:02d}-*.png"))
        im = cutout(src)
        k = (CELL - 2 * PAD) / max(im.size)
        w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
        im = im.resize((w, h), Image.LANCZOS)
        a = np.asarray(im).astype(np.float32)
        alpha = a[..., 3:4]
        rgb = np.where(alpha > 0, a[..., :3] * 255 / np.maximum(alpha, 1), 0)
        solid = (alpha[..., 0] >= 128).astype(np.uint8) * 255
        im = Image.fromarray(
            np.dstack([rgb.clip(0, 255).astype(np.uint8), solid]), "RGBA"
        )
        cx, cy = (i % COLS) * CELL, (i // COLS) * CELL
        ox, oy = cx + (CELL - w) // 2, cy + CELL - PAD - h  # pés na base
        atlas.paste(im, (ox, oy))
        W, H = atlas.size
        table[name] = [
            round(ox / W, 5), round(1 - (oy + h) / H, 5),
            round(w / W, 5), round(h / H, 5), round(w / h, 4),
        ]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    # Paleta de 255 cores + transparência: folha leve sem perder o traço.
    q = atlas.quantize(colors=255, method=Image.Quantize.FASTOCTREE, dither=0)
    q.save(OUT, optimize=True)
    print(json.dumps(table, indent=1))
    print(OUT, OUT.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
