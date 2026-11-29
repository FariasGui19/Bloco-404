"""Reservas leves do 3D. Reusar amostras registradas, não o rosto antigo do traje.
Ordem offline: preparar-pranchas-campo → preparar-atlas-limiar → preparar-movimento-limiar.
Os três níveis continuam sendo PNGs independentes em tempo de jogo.
"""

import json
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

ROOT = Path(__file__).resolve().parents[1]


@lru_cache(maxsize=1)
def pages():
    return json.loads(
        (ROOT / "js/dimension/painted-strips.js")
        .read_text()
        .split("STRIPS = ")[1]
        .strip()
        .rstrip(";")
    )


@lru_cache(maxsize=2)
def sheet(name):
    return Image.open(
        ROOT / "assets/sprites/campo-dimensional" / (name + ".png")
    ).convert("RGBA")


def samples(page, clip, view, beats):
    """Recortes registrados independentes na rede: a física do pivô vem da prancha.
    A vista explícita autoriza a pose, não o nome do arquivo.
    """
    spec = pages()[page]
    row = next(
        t["row"] for t in spec["tracks"] if clip in t["clips"] and view in t["views"]
    )
    return [
        sheet(page).crop((i * 256, row * 256, (i + 1) * 256, (row + 1) * 256))
        for i in beats
    ], spec["fit"]


def mare(clip, view, beats):
    return samples(
        "nado-esteira" if view.startswith("back") else "nado-arrasto", clip, view, beats
    )


def air(clip, view, beats):
    return samples(
        "voo-lastro" if view.startswith("back") else "voo-vetor", clip, view, beats
    )


@lru_cache(maxsize=1)
def bare_head():
    # Estudo lateral civil (primeiro da segunda faixa). Isolar o perfil pela
    # nuca e por baixo da mandíbula; não colar camiseta ou uma placa quadrada.
    im = Image.open(
        ROOT / "assets/source-art/campo-dimensional/estudos-fluidos.png"
    ).crop((0, 480, 480, 960))
    im = im.crop(im.getbbox())
    mask = Image.new("L", im.size)
    ImageDraw.Draw(mask).polygon(
        [
            (261, 0),
            (380, 0),
            (380, 78),
            (361, 80),
            (354, 96),
            (342, 98),
            (327, 91),
            (315, 88),
            (311, 76),
            (299, 72),
            (285, 67),
            (275, 53),
            (261, 47),
        ],
        fill=255,
    )
    im.putalpha(ImageChops.multiply(im.getchannel("A"), mask))
    return im.crop(im.getbbox())


def civil_swimmer(im, col):
    # Fotos convencionais de 340×120: mão estendida e ombros ficam intactos.
    x, y = ((208, 12), (208, 18))[col]
    mask = Image.new("L", im.size)
    ImageDraw.Draw(mask).polygon(
        [
            (x - 1, y),
            (x + 49, y),
            (x + 49, y + 37),
            (x + 42, y + 40),
            (x + 39, y + 49),
            (x + 31, y + 50),
            (x + 22, y + 45),
            (x + 16, y + 43),
            (x + 13, y + 32),
            (x + 2, y + 28),
        ],
        fill=255,
    )
    out = im.copy()
    out.paste((0, 0, 0, 0), (0, 0), mask)
    out.alpha_composite(
        bare_head().resize((49, 50), Image.Resampling.LANCZOS), (x - 1, y)
    )
    return out
