"""Reservas leves do 3D. Reusar amostras registradas, não o rosto antigo do traje.
Ordem offline: preparar-pranchas-campo → preparar-atlas-limiar → preparar-movimento-limiar.
Os três níveis continuam sendo PNGs independentes em tempo de jogo.
"""

import json
from functools import lru_cache
from pathlib import Path

from PIL import Image
from rig_fluidos import FIT, fluid_cell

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


def fluid_samples(medium, clip, view, beats):
    page = next(
        name
        for name, spec in pages().items()
        if spec["medium"] == medium
        and any(clip in t["clips"] and view in t["views"] for t in spec["tracks"])
    )
    return samples(page, clip, view, beats)


def mare(clip, view, beats):
    return fluid_samples("water", clip, view, beats)


def air(clip, view, beats):
    return fluid_samples("air", clip, view, beats)


def water_skin(skin, view, beats, phrase="crawl"):
    return [fluid_cell(skin, view, phrase, i) for i in beats], FIT
