"""Frases do operador em terra. A matriz fornece poses-chave; os oito tempos
de cada frase são construídos aqui, com ombros, cotovelos, quadris,
joelhos e registro do pé/peito próprios de cada pose e vista.
"""

import math
from functools import lru_cache

import numpy as np
from PIL import Image
from scipy import ndimage
from recorte_operador import profile_frame, rear_gesture
from rig_campo import Skin
from rosto_operador import standing, study

# (núcleo, cadeias ombro/quadril → junta → extremidade, centro de apoio X, altura física em texels)
POSES = {
    "civil-direto": (
        [(50, 8), (48, 22), (43, 38), (39, 55)],
        [
            [(55, 26), (76, 28), (97, 27)],
            [(31, 27), (23, 45), (40, 45)],
            [(41, 55), (65, 65), (62, 97)],
            [(35, 57), (24, 77), (4, 94)],
        ],
        40,
        154,
    ),
    "civil-guarda": (
        [(55, 10), (56, 24), (54, 38), (49, 55)],
        [
            [(23, 21), (10, 29), (20, 37)],
            [(75, 32), (92, 42), (85, 23)],
            [(44, 58), (28, 75), (10, 95)],
            [(53, 57), (72, 70), (78, 94)],
        ],
        50,
        151,
    ),
    "civil-pulso": (
        [(51, 11), (48, 30), (47, 44), (47, 59)],
        [
            [(15, 29), (9, 46), (54, 37)],
            [(77, 33), (89, 45), (57, 47)],
            [(38, 60), (32, 78), (23, 95)],
            [(60, 61), (63, 78), (75, 94)],
        ],
        48,
        175,
    ),
    "forja-atuador": (
        [(44, 10), (40, 25), (33, 40), (31, 54)],
        [
            [(54, 24), (73, 29), (96, 30)],
            [(24, 24), (12, 37), (29, 46)],
            [(34, 53), (56, 63), (56, 92)],
            [(29, 54), (18, 72), (7, 96)],
        ],
        36,
        157,
    ),
    "dominio-corte": (
        [(27, 9), (27, 24), (26, 39), (26, 52)],
        [
            [(36, 22), (46, 25), (61, 26), (97, 26)],
            [(16, 22), (8, 25), (7, 32)],
            [(30, 53), (41, 70), (50, 95)],
            [(22, 52), (11, 70), (6, 96)],
        ],
        33,
        176,
    ),
    "mare-refluxo": (
        [(52, 9), (52, 26), (49, 41), (45, 55)],
        [
            [(65, 25), (79, 31), (94, 22)],
            [(30, 27), (16, 38), (32, 47)],
            [(48, 54), (74, 68), (85, 96)],
            [(39, 54), (28, 71), (5, 94)],
        ],
        46,
        164,
    ),
}
HEIGHT = {"civil": 175, "bio_forja": 186, "dominio": 182, "mare": 175}
FPS = {"rest": 3.4, "step": 9, "run": 13.5}
PAGES = {
    "civil-eixo": (
        "civil",
        [
            (v, p, v, c)
            for v in ("front", "back")
            for p, c in [("rest", "idle"), ("step", "walk"), ("run", "boost")]
        ],
    ),
    "civil-perfil": (
        "civil",
        [
            ("right", "rest", "right", "idle"),
            ("civil-passo", "step", "right", "walk"),
            ("civil-passo", "run", "right", "boost"),
        ],
    ),
    "pulso-civil": (
        "civil",
        [
            ("civil-direto", "straight", "right", "basic"),
            ("civil-guarda", "cross", "front frontRight", "basic"),
            ("back", "away", "back backRight", "basic"),
        ],
    ),
    "civil-mostrador": (
        "civil",
        [
            ("civil-pulso", "dial", "front frontRight", "select bracelet"),
            ("back", "dialBack", "back backRight", "select bracelet"),
            ("right", "dialSide", "right", "select bracelet"),
        ],
    ),
    "punho-forja": (
        "bio_forja",
        [("forja-atuador", "piston", "front frontRight", "basic hit")],
    ),
    "fio-dominio": (
        "dominio",
        [("dominio-corte", "blade", "front frontRight", "basic hit")],
    ),
    "duplo-mare": (
        "mare",
        [("mare-refluxo", "return", "front frontRight", "basic hit")],
    ),
}
for page, skin in [
    ("forja-apoio", "bio_forja"),
    ("dominio-apoio", "dominio"),
    ("mare-apoio", "mare"),
]:
    # No perfil equipado já há quatro desenhos diferentes de passada (reservas nativas).
    # Preservar a troca verdadeira de pernas em vez de recortar uma única bota de lado.
    PAGES[page] = (
        skin,
        [
            (v, p, v, c)
            for v in ("front", "back", "right")
            for p, c in (
                [("rest", "idle")]
                if v == "right"
                else [("rest", "idle"), ("step", "walk"), ("run", "boost")]
            )
        ],
    )


def upright(view):
    if view == "right":
        return (
            [(57, 9), (57, 24), (59, 39), (49, 54)],
            [
                [(46, 29), (29, 46), (48, 63)],
                [(68, 30), (75, 43), (70, 48)],
                [(44, 55), (37, 74), (33, 94)],
                [(61, 55), (66, 72), (75, 91)],
            ],
        )
    return (
        [(50, 7), (50, 24), (50, 39), (50, 55)],
        [
            [(25, 28), (15, 44), (10, 60)],
            [(75, 28), (85, 44), (90, 60)],
            [(37, 56), (31, 75), (28, 95)],
            [(62, 56), (70, 75), (75, 95)],
        ],
    )


@lru_cache(maxsize=5)
def puppet(skin, key):
    if key in POSES:
        im = study(key)
        core, limbs, pivot, px = POSES[key]
    else:
        im = standing(skin, key)
        core, limbs = upright(key)
        pivot, px = 50, HEIGHT[skin]
    rig = Skin(im, key, ([core], limbs))
    # Um cotovelo em guarda não arrasta os óculos/queixo; a cabeça é uma peça.
    h, w = im.height, im.width
    centre = core[0][0]
    radius = {
        "civil-guarda": 16,
        "civil-passo": 15,
        "civil-direto": 10,
        "civil-pulso": 17,
        "dominio-corte": 8,
    }.get(key, 14 if key in POSES else 27)
    fixed = (abs(100 * rig.x / w - centre) < radius) & (
        100 * rig.y / h < core[1][1] - 1
    )
    rig.weights[:, fixed] = 0
    rig.weights[0, fixed] = 1
    if skin == "civil" and key in ("front", "back"):
        # A tinta da calça próxima ao punho não pertence à mão.
        rgb = np.asarray(im)[:, :, :3].astype(int)
        v = rig.y / h
        warm = (rgb[:, :, 0] - rgb[:, :, 1] > 14) & (rgb[:, :, 0] - rgb[:, :, 2] > 23)
        at_skin = ndimage.distance_transform_edt(~warm)[rig.y, rig.x] < 3
        for j, side in enumerate((rig.x / w, 1 - rig.x / w)):
            lower = (v > 0.355) & (v < 0.69)
            limb = (
                lower
                & (
                    side
                    < np.interp(
                        v,
                        [0.35, 0.43, 0.49, 0.62, 0.69],
                        [0.28, 0.22, 0.205, 0.20, 0.17],
                    )
                )
                & ((v < 0.46) | at_skin | (side < 0.128))
            )
            pieces = rig.weights[1 + 2 * j : 3 + 2 * j, limb].copy()
            rig.weights[1 + 2 * j : 3 + 2 * j, lower] = 0
            rig.weights[:, limb] = 0
            rig.weights[1 + 2 * j : 3 + 2 * j, limb] = pieces / pieces.sum(axis=0)
        rig.weights /= rig.weights.sum(axis=0)
    rig.order = (rig.weights.argmax(axis=0) + 1) // 2
    return rig, w, h, pivot, px


def timing(phrase, i):
    # A carga precede o quadro 3; a recuperação não é a preparação ao contrário.
    t = math.tau * i / 8
    s, c = math.sin(t), math.cos(t)
    ext = (-0.17, -0.31, 0.19, 1, 1.04, 0.54, 0.04, -0.09)[i]
    depth = [1.0] * 4
    lean = 0
    height = 1
    if phrase == "rest":
        angles = [
            (-1.8 + 1.7 * s, 1.6 * c),
            (1.8 - 1.9 * s, -1.6 * c),
            (0.6 * s, 0),
            (-0.6 * s, 0),
        ]
        depth = [1 + 0.012 * c, 1 + 0.012 * c, 1, 1]
        lean = 0.005 * s
        height = 1 + 0.008 * c
    elif phrase in ("step", "run"):
        fast = phrase == "run"
        swing = 1.27 if fast else 1
        angles = [
            ((-3 + 6 * c) * swing, 7 * s),
            ((3 + 6 * c) * swing, -7 * s),
            ((1.5 - 3 * c) * swing, 3 * s),
            ((-1.5 - 3 * c) * swing, -3 * s),
        ]
        depth = [
            1 - 0.19 * (1 - c) / 2,
            1 - 0.19 * (1 + c) / 2,
            1 - (0.26 if fast else 0.18) * (1 + c) / 2,
            1 - (0.26 if fast else 0.18) * (1 - c) / 2,
        ]
        height = 1 - 0.019 * abs(s)
        lean = 0.023 * s
    elif phrase in ("straight", "piston"):
        angles = [
            (-31 + 32 * ext, (92 if phrase == "straight" else 77) * (1 - ext)),
            (5 - 11 * ext, -6 * ext),
            (-1.7 * ext, 2.4 * ext),
            (1.2 * ext, -1.7 * ext),
        ]
        lean = -0.037 + 0.10 * ext
        height = 0.99 + 0.012 * ext
    elif phrase == "cross":
        angles = [
            (-10 + 11 * ext, 16 - 18 * ext),
            (9 - 8 * ext, -13 + 9 * ext),
            (-2 + 2 * ext, 0),
            (1 - 3 * ext, 1.6 * ext),
        ]
        depth = [0.86 + 0.16 * ext, 0.94, 1, 1 - 0.028 * ext]
        lean = -0.03 + 0.064 * ext
        height = 0.97 + 0.03 * ext
    elif phrase == "blade":
        # Lâmina inteira solidária ao punho; passe do ombro e contra-rotação do cotovelo.
        arc = (-0.3, -0.48, 0.1, 1, 1.28, 0.77, 0.12, -0.22)[i]
        angles = [
            (19 - 24 * arc, 26 - 29 * arc),
            (-6 + 18 * arc, 8 - 12 * arc),
            (-4 * ext, 3 * ext),
            (2 * ext, -2 * ext),
        ]
        lean = -0.035 + 0.09 * arc
        height = 0.98 + 0.015 * ext
    elif phrase == "return":
        # A segunda palma toma a frente no retorno da primeira.
        reply = (0.12, 0, 0.14, 0.27, 0.54, 1, 0.61, 0.19)[i]
        angles = [
            (-21 + 22 * ext, 56 * (1 - ext)),
            (4 + 62 * reply, 6 - 17 * reply),
            (2 * ext, -2 * ext),
            (-3 * ext, 4 * ext),
        ]
        depth = [1, 1 - 0.22 * reply, 1, 1]
        lean = -0.012 + 0.07 * ext - 0.045 * reply
    elif phrase == "dial":
        press = (0, 0.16, 0.42, 0.75, 1, 0.7, 0.39, 0.11)[i]
        angles = [
            (4 - 5 * press, 12 - 16 * press),
            (-5 + 4 * press, 4 - 6 * press),
            (1, 0),
            (-1, 0),
        ]
        lean = 0.012 * press
        height = 1 - 0.009 * press
    else:
        raise ValueError(phrase)
    return angles, depth, lean, height


def ground_rows(name):
    skin, phrases = PAGES[name]
    raw = []
    tracks = []
    for row, (key, phrase, views, clips) in enumerate(phrases):
        tracks.append(
            {
                "row": row,
                "views": views.split(),
                "clips": clips.split(),
                **({"fps": FPS[phrase]} if phrase in FPS else {}),
            }
        )
        if skin == "civil" and key in ("civil-passo", "right"):
            raw.extend(profile_frame(phrase, i) for i in range(8))
            continue
        if phrase in ("away", "dialBack"):
            raw.extend(rear_gesture(phrase, i) for i in range(8))
            continue
        rig, w, h, px0, px = puppet(skin, key)
        for i in range(8):
            angles, depth, lean, height = timing(phrase, i)
            # Densidade física ANTES de medir a guarda: o Domínio não encolhe ao abrir o gume.
            origin = (512 - px0 * w / 100, 690 - h)
            im = rig.paint(angles, origin, 1024, depth=depth)
            k = 2 * px / h
            inv = 1 / (k * height)
            im = im.transform(
                (768, 640),
                Image.Transform.AFFINE,
                (
                    1 / k,
                    lean * inv,
                    512 - 384 / k - 480 * lean * inv,
                    0,
                    inv,
                    690 - 480 * inv,
                ),
                Image.Resampling.BICUBIC,
            )
            raw.append(im)
    return raw, tracks
