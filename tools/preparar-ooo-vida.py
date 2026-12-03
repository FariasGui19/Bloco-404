"""Atlas de vida da Terra de Ooo (lapidação 03): quadros de animação por espécie.

Fontes (fora do repositório):
  .qa/ooo-raw/   dez ilustrações da lapidação 02 (quadro A de cada espécie);
  .qa/ooo-raw2/  dez imagens novas: oito quadros B gerados a partir do quadro A
                 (mesmo personagem em outra pose) + os dois quadros do cidadão
                 doce, espécie nova que perambula pelo Reino Doce.
Todas são personagens isolados sobre magenta #FF00FF.

O script remove o fundo por "magentice" (min(R,B) - G), neutraliza o halo
rosado contra o contorno escuro, recorta pelo conteúdo e reduz cada quadro.
Os dois quadros de uma espécie dividem a MESMA caixa (largura, altura, pés na
mesma linha), então trocar de quadro no shader não faz a figura saltar. A
escala do quadro B segue uma medida de referência do quadro A (altura ou
largura) com uma razão autoral: a geleca achatada fica mais larga, o caracol
esticado fica mais comprido. Alfa binário (alphaTest 0.5 + NearestFilter) e
1 px de margem transparente em volta de cada recorte: nada sangra do vizinho.

Saídas:
  assets/sprites/terra-de-ooo/vida-de-ooo.png   folha 1280x1024 (5x4 células)
  js/dimension/sectors/ooo/life-atlas.js        tabela de UVs gerada

Uso: python tools/preparar-ooo-vida.py
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

RAW, RAW2 = Path(".qa/ooo-raw"), Path(".qa/ooo-raw2")
OUT = Path("assets/sprites/terra-de-ooo/vida-de-ooo.png")
TABLE = Path("js/dimension/sectors/ooo/life-atlas.js")
CELL, COLS, ROWS, PAD = 256, 5, 4, 6
INK = np.array([52, 34, 46], np.float32)
# espécie: (quadro A, quadro B | None, medida de referência, razão B/A, ancoragem)
SPECIES = {
    "doces": ("01-doces", None, "h", 1, "pe"),
    "cogumelos": ("10-cogumelos", None, "h", 1, "pe"),
    "gomadinho": ("02-gomadinho", "02b-gomadinho", "h", 0.96, "pe"),
    "caracol": ("03-caracol", "03b-caracol", "w", 1.06, "pe"),
    "pinguim": ("04-pinguim", "04b-pinguim", "h", 1.0, "pe"),
    "assombro": ("05-assombro", "05b-assombro", "h", 1.06, "meio"),
    "chama": ("06-chama", "06b-chama", "h", 1.04, "pe"),
    "peixe": ("07-peixe", "07b-peixe", "w", 1.0, "meio"),
    "passaro": ("08-passaro", "08b-passaro", "w", 1.0, "meio"),
    "geleca": ("09-geleca", "09b-geleca", "w", 1.12, "pe"),
    "cidadao": ("11a-cidadao", "11b-cidadao", "h", 1.0, "pe"),
}


def source(stem):
    for folder in (RAW, RAW2):
        path = folder / f"{stem}.png"
        if path.exists():
            return path
    raise FileNotFoundError(stem)


def cutout(path):
    rgb = np.asarray(Image.open(path).convert("RGB")).astype(np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    magenta = np.minimum(r, b) - g
    keep = magenta < 105
    # Ilhas soltas de ruído no fundo (compressão) não podem virar pixels.
    spill = np.clip((magenta - 35) / 70, 0, 1)[..., None] * keep[..., None]
    rgb = rgb * (1 - spill) + INK * spill
    alpha = keep.astype(np.float32) * 255
    ys, xs = np.nonzero(keep)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    img = np.dstack([rgb, alpha])[y0:y1, x0:x1]
    img[..., :3] *= img[..., 3:4] / 255  # pré-multiplica para a redução
    return Image.fromarray(img.clip(0, 255).astype(np.uint8), "RGBA")


def binarize(im):
    a = np.asarray(im).astype(np.float32)
    alpha = a[..., 3:4]
    rgb = np.where(alpha > 0, a[..., :3] * 255 / np.maximum(alpha, 1), 0)
    solid = (alpha[..., 0] >= 128).astype(np.uint8) * 255
    return Image.fromarray(
        np.dstack([rgb.clip(0, 255).astype(np.uint8), solid]), "RGBA"
    )


def main():
    atlas = Image.new("RGBA", (CELL * COLS, CELL * ROWS), (0, 0, 0, 0))
    W, H = atlas.size
    table, slot = {}, 0
    for name, (a_stem, b_stem, ref, ratio, anchor) in SPECIES.items():
        frames = [cutout(source(a_stem))]
        if b_stem:
            frames.append(cutout(source(b_stem)))
        a = frames[0]
        sizes = [a.size]
        if b_stem:
            b = frames[1]
            k = (a.height * ratio / b.height) if ref == "h" else (
                a.width * ratio / b.width
            )
            sizes.append((b.width * k, b.height * k))
        box_w = max(s[0] for s in sizes)
        box_h = max(s[1] for s in sizes)
        fit = (CELL - 2 * PAD) / max(box_w, box_h)
        bw, bh = round(box_w * fit), round(box_h * fit)
        rects = []
        for im, (sw, sh) in zip(frames, sizes):
            w, h = max(1, round(sw * fit)), max(1, round(sh * fit))
            im = binarize(im.resize((w, h), Image.LANCZOS))
            cx, cy = (slot % COLS) * CELL, (slot // COLS) * CELL
            bx, by = cx + (CELL - bw) // 2, cy + CELL - PAD - bh
            ox = bx + (bw - w) // 2
            oy = by + bh - h if anchor == "pe" else by + (bh - h) // 2
            atlas.paste(im, (ox, oy))
            rects.append([round(bx / W, 5), round(1 - (by + bh) / H, 5)])
            slot += 1
        table[name] = {
            "size": [round(bw / W, 5), round(bh / H, 5)],
            "aspect": round(bw / bh, 4),
            "frames": rects,
        }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    # Paleta de 255 cores + transparência: folha leve sem perder o traço.
    q = atlas.quantize(colors=255, method=Image.Quantize.FASTOCTREE, dither=0)
    q.save(OUT, optimize=True)
    TABLE.write_text(
        "// Gerado por tools/preparar-ooo-vida.py — não editar à mão.\n"
        "// Por espécie: tamanho comum do recorte (UV), aspecto e a origem UV\n"
        "// (canto inferior esquerdo) de cada quadro de animação.\n"
        "export const LIFE_SHEET = Object.freeze({ width: %d, height: %d });\n"
        "export const LIFE_FRAMES = Object.freeze(%s);\n"
        % (W, H, json.dumps(table, indent=2)),
        encoding="utf-8",
    )
    print(OUT, OUT.stat().st_size, "bytes;", slot, "quadros")


if __name__ == "__main__":
    main()
