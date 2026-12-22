"""Pranchas de campo do Limiar. Matrizes dos golpes e estudos de voo/nado
e poses do operador → articulações, registro em metros e páginas RGBA.
Reprodução: python3 tools/preparar-pranchas-campo.py [--check].
"""

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw
from rig_campo import Skin
from rig_fluidos import PAGES as FLUID_PAGES
from rig_fluidos import fluid_atlas
from rig_operador import PAGES as HUMAN_PAGES
from rig_operador import ground_rows
from rosto_operador import replace_head
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets/source-art/campo-dimensional"
DEST = ROOT / "assets/sprites/campo-dimensional"
INDEX = ROOT / "js/dimension/painted-strips.js"
CELL, FOOT, PPM, EDGE = 256, 228, 96, 18
SIZE, O = 1024, 512
BIC, LAN = Image.Resampling.BICUBIC, Image.Resampling.LANCZOS


# Cada máscara acompanha o desenho, não uma divisão retangular da célula.
# (pivô, polígono da peça, raio da junta, cotovelo/joelho, máscara distal).
def part(joint, polygon, radius=4, hinge=None, distal=None):
    return joint, polygon, radius, hinge, distal


RIG = {
    "pistao-bruta": [
        part(
            (43, 33),
            [
                (36, 26),
                (44, 23),
                (51, 27),
                (54, 35),
                (51, 40),
                (40, 47),
                (36, 54),
                (33, 64),
                (31, 72),
                (40, 64),
                (47, 60),
                (49, 63),
                (42, 69),
                (31, 78),
                (26, 83),
                (29, 90),
                (24, 97),
                (17, 100),
                (8, 96),
                (0, 88),
                (0, 79),
                (5, 76),
                (15, 78),
                (17, 73),
                (16, 66),
                (19, 52),
                (23, 44),
                (31, 40),
            ],
            5,
        )
    ],
    "gume-dominio": [
        # A lâmina cruza o dorso: recortar lâmina + punho como peça rígida e
        # recompor apenas o corredor encoberto na armadura (heal abaixo).
        part(
            (68, 26),
            [
                (64, 22),
                (74, 19),
                (83, 14),
                (84, 11),
                (101, 4),
                (102, 10),
                (92, 16),
                (99, 29),
                (96, 39),
                (74, 39),
                (65, 33),
                (62, 32),
                (26, 51),
                (19, 53),
                (22, 46),
                (63, 23),
            ],
            4,
            (91, 33),
            [
                (18, 52),
                (21, 45),
                (81, 13),
                (82, 10),
                (101, 3),
                (101, 10),
                (92, 17),
                (99, 30),
                (96, 36),
                (87, 36),
                (83, 20),
                (26, 52),
            ],
        ),
    ],
}
# Origem anatômica (x,y) e altura da matriz em texels físicos. Voo/nado giram
# no peito; no básico, o apoio fica em (128,228) mesmo quando o punho se estende.
META = {
    "voo-vetor": ("civil", "air", "right"),
    "voo-lastro": ("civil", "air", "back"),
    "nado-arrasto": ("mare", "water", "right"),
    "nado-esteira": ("mare", "water", "back"),
    "pulso-civil": ("civil", "strike", "right"),
    "atuador-bio": ("bio_forja", "strike", "backRight", (43, 98), 164),
    "duplo-mare": ("mare", "strike", "frontRight"),
    "pistao-bruta": ("forma_bruta", "strike", "right", (63, 100), 211),
    "garra-veloz": ("forma_veloz", "strike", "right", (49, 105), 136),
    "gume-dominio": ("dominio", "strike", "back", (47, 99), 171),
}
for page, (skin, phrases) in HUMAN_PAGES.items():
    META.setdefault(
        page,
        (
            skin,
            "strike" if "basic" in phrases[0][3].split() else "ground",
            phrases[0][2].split()[0],
        ),
    )
# Vistas vizinhas cobertas pelo mesmo gesto, sem fabricar outra vista axial.
COVERAGE = {
    "atuador-bio": ["backRight", "back"],
    "gume-dominio": ["back", "backRight"],
}
# Ângulos de ombro/cotovelo no tempo: antecipação → carga → saída → contato
# → atravessamento → recolhimento → apoio. O contato cai no índice 3/8.
SWINGS = {
    "atuador-bio": [
        ([-27, -42, -14, 0, 4, -5, -18, -27], [67, 90, 48, 0, -3, 12, 55, 67])
    ],
    "pistao-bruta": [([-18, -42, -19, 112, 132, 64, 18, -12], None)],
    "garra-veloz": [
        ([-17, -32, 8, 78, 92, 63, 12, -12], [-15, -25, -9, 42, 34, 12, -18, -15]),
        ([0, -9, -12, -4, 9, 12, 6, 0], None),
    ],
    "gume-dominio": [
        ([0, 10, 7, -21, -36, -25, -12, 0], [0, -15, -50, -128, -150, -100, -44, 0])
    ],
}
HEAL = {
    "gume-dominio": [
        (25, 33),
        (36, 22),
        (48, 18),
        (61, 21),
        (69, 28),
        (59, 45),
        (53, 54),
        (22, 55),
    ],
}


class Puppet:
    def __init__(self, name):
        art = Image.open(SRC / (name + ".png")).convert("RGBA")
        if name in ("atuador-bio", "gume-dominio"):
            box = (171, 0, 90, 96) if name == "atuador-bio" else (97, 0, 94, 92)
            art = replace_head(art, box, "D")
        self.w, self.h = art.size
        self.x0, self.y0 = O - self.w // 2, O - self.h // 2
        self.skin = Skin(art, name) if name not in RIG else None
        if self.skin:
            return
        self.core = Image.new("RGBA", (SIZE, SIZE))
        self.core.alpha_composite(art, (self.x0, self.y0))
        self.parts = []
        original = self.core.copy()
        for joint, polygon, rad, hinge, distal in RIG[name]:
            mask = self.mask(polygon)
            layer = self.core.copy()
            layer.putalpha(ImageChops.multiply(layer.getchannel("A"), mask))
            j = self.pos(joint)
            r = round(min(art.size) * rad / 100)
            ImageDraw.Draw(mask).ellipse(
                (j[0] - r, j[1] - r, j[0] + r, j[1] + r), fill=0
            )
            self.core.paste((0, 0, 0, 0), (0, 0, SIZE, SIZE), mask)
            far = None
            h = None
            if hinge:
                h = self.pos(hinge)
                sub = self.mask(distal)
                far = layer.copy()
                far.putalpha(ImageChops.multiply(far.getchannel("A"), sub))
                rr = max(3, r - 1)
                ImageDraw.Draw(sub).ellipse(
                    (h[0] - rr, h[1] - rr, h[0] + rr, h[1] + rr), fill=0
                )
                layer.paste((0, 0, 0, 0), (0, 0, SIZE, SIZE), sub)
            self.parts.append((j, layer, h, far))
        if name in HEAL:
            m = np.array(self.mask(HEAL[name])) > 0
            c = np.array(self.core)
            a = c[:, :, 3] > 40
            fill = m & ~a & (np.array(original)[:, :, 3] > 128)
            ix = ndimage.distance_transform_edt(
                ~a, return_distances=False, return_indices=True
            )
            c[fill] = c[ix[0][fill], ix[1][fill]]
            self.core = Image.fromarray(c)

    def pos(self, p):
        return (
            round(self.x0 + self.w * p[0] / 100),
            round(self.y0 + self.h * p[1] / 100),
        )

    def mask(self, poly):
        im = Image.new("L", (SIZE, SIZE))
        ImageDraw.Draw(im).polygon([self.pos(p) for p in poly], fill=255)
        return im

    def frame(self, angles, lean, roll, pivot):
        out = (
            self.skin.paint(angles, (self.x0, self.y0), SIZE)
            if self.skin
            else self.core.copy()
        )
        for (j, layer, h, far), (a, b) in (
            [] if self.skin else zip(self.parts, angles, strict=True)
        ):
            arm = layer.copy()
            if far:
                arm.alpha_composite(far.rotate(b, BIC, center=h))
            out.alpha_composite(arm.rotate(a, BIC, center=j))
        # Cisalhamento em torno dos pés, em vez de deslizar o apoio no chão.
        if lean:
            out = out.transform(
                out.size,
                Image.Transform.AFFINE,
                (1, lean, -lean * pivot[1], 0, 1, 0),
                BIC,
            )
        return out.rotate(roll, BIC, center=pivot) if roll else out


def build(name):
    skin, medium, view, *ground_ref = META[name]
    if name in FLUID_PAGES:
        return fluid_atlas(name, skin, medium, view)
    tracks = None
    if name in HUMAN_PAGES:
        raw, tracks = ground_rows(name)
        pivot, scale = (384, 480), 0.5
    elif medium == "strike":
        if skin in ("bio_forja", "dominio"):
            tracks = [{"row": 0, "views": COVERAGE[name], "clips": ["basic", "hit"]}]
        origin, px = ground_ref
        p = Puppet(name)
        pivot = p.pos(origin)
        raw = [
            p.frame(
                [(a[i], b[i] if b else 0) for a, b in SWINGS[name]],
                (-0.035, -0.09, 0.01, 0.095, 0.11, 0.065, 0.01, -0.027)[i],
                0,
                pivot,
            )
            for i in range(8)
        ]
        scale = px / p.h
    else:
        raise ValueError((name, medium))
    rows = len(raw) // 8
    bounds = [im.getbbox() for im in raw]
    ground = medium in ("strike", "ground")
    base = FOOT if ground else 128
    if ground:
        pivot = (pivot[0], max(box[3] for box in bounds))
    down = max(box[3] - pivot[1] for box in bounds)
    up = max(pivot[1] - box[1] for box in bounds)
    half = max(max(pivot[0] - box[0], box[2] - pivot[0]) for box in bounds)
    k = min(
        scale,
        (128 - EDGE - 2) / max(1, half),
        (base - EDGE - 2) / max(1, up),
        (CELL - base - EDGE - 2) / max(1, down),
    )
    fit = scale / k
    atlas = Image.new("RGBA", (8 * CELL, rows * CELL))
    masks = set()
    if max(atlas.size) > 2048:
        raise ValueError(f"{name}: excede WebGL2 de entrada")
    for i, im in enumerate(raw):
        box = bounds[i]
        tile = Image.new("RGBA", (CELL, CELL))
        sprite = im.crop(box).resize(
            (
                max(1, round((box[2] - box[0]) * k)),
                max(1, round((box[3] - box[1]) * k)),
            ),
            LAN,
        )
        a = np.array(sprite)
        visible = a[:, :, 3] >= 96
        label, _n = ndimage.label(visible, np.ones((3, 3)))
        sizes = np.bincount(label.ravel())
        if name in HUMAN_PAGES:
            # Nunca "limpar" uma cabeça, mão ou bota desconectada como poeira.
            bodies = sorted(sizes[1:], reverse=True)
            assert len(bodies) == 1 or bodies[1] < bodies[0] * 0.025, (
                name,
                i,
                "membro solto",
                bodies[:2],
            )
        tiny = (label != 0) & (label != np.argmax(sizes[1:]) + 1)
        a[ndimage.binary_dilation(tiny) & ~((label > 0) & ~tiny)] = 0
        a[a[:, :, 3] < 28] = 0
        ink = Image.fromarray(a)
        base_y = (
            FOOT - ink.getbbox()[3] if ground else round(base + (box[1] - pivot[1]) * k)
        )
        tile.alpha_composite(
            ink,
            (
                round(128 + (box[0] - pivot[0]) * k),
                base_y,
            ),
        )
        x, y, r, b = tile.getbbox()
        assert min(x, y, CELL - r, CELL - b) >= 16, (name, i, tile.getbbox())
        alpha = np.asarray(tile.getchannel("A"))
        assert np.count_nonzero(alpha >= 96) > 2400, (name, i, "silhueta vazia")
        assert ndimage.label(alpha >= 96, np.ones((3, 3)))[1] == 1, (
            name,
            i,
            "ilha solta",
        )
        assert not ground or b == FOOT, (name, i, "apoio fora do registro")
        masks.add(alpha.tobytes())
        atlas.paste(tile, (i % 8 * CELL, i // 8 * CELL))
    assert len(masks) == rows * 8, (name, "fase duplicada")
    centre = 1.23 if medium == "air" else 0.44
    return atlas, {
        "skin": skin,
        "medium": medium,
        "view": view,
        "views": COVERAGE.get(name, [view]),
        **({"tracks": tracks} if tracks else {}),
        "rows": rows,
        "fit": round(fit, 6),
        "dy": 0 if ground else round(centre - (FOOT - base) * fit / PPM, 5),
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--check", action="store_true")
    ap.add_argument(
        "--fluidos", action="store_true", help="somente as quatro folhas de ar/água"
    )
    args = ap.parse_args()
    check = args.check
    if not check:
        DEST.mkdir(exist_ok=True, parents=True)
    index = (
        json.loads(INDEX.read_text().split("STRIPS = ")[1].strip().rstrip(";"))
        if args.fluidos
        else {}
    )
    for name in FLUID_PAGES if args.fluidos else META:
        atlas, index[name] = build(name)
        path = DEST / (name + ".png")
        if check:
            with Image.open(path) as old:
                assert (
                    old.mode == "RGBA"
                    and old.size == atlas.size
                    and old.tobytes() == atlas.tobytes()
                ), path
        else:
            atlas.save(path, optimize=True)
        print(f"{name}: {8 * index[name]['rows']} células")
    code = (
        "// Gerado por tools/preparar-pranchas-campo.py. Cada linha contém 8 fases.\nexport const PAINTED_STRIPS = "
        + json.dumps(index, ensure_ascii=False, indent=2)
        + ";\n"
    )
    if check:
        assert INDEX.read_text() == code
    else:
        INDEX.write_text(code)


if __name__ == "__main__":
    main()
