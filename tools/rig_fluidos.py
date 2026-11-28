"""Dez estudos de figura, uma matriz de produção. Cada linha é uma frase de oito tempos.
Os ângulos são relativos à anatomia da pintura; o registro comum é o esterno.
"""

import math
from functools import lru_cache

import numpy as np
from PIL import Image, ImageChops, ImageDraw
from rig_campo import Skin
from scipy import ndimage

# nome, (tronco; cadeias ombro/quadril → junta → extremidade), esterno, largura/altura
# em texels físicos. Escalas axiais são próprias: não mostrar o dorso de pé ao nadar.
STUDIES = {
    "nado-arrasto": (
        [(73, 27), (72, 42), (65, 51), (52, 55), (43, 60)],
        [
            [(61, 47), (56, 10), (70, 7)],
            [(64, 53), (82, 53), (96, 50)],
            [(43, 59), (26, 63), (5, 38)],
            [(44, 65), (36, 84), (13, 93)],
        ],
        (55, 54),
        (195, 97),
    ),
    "nado-esteira": (
        [(52, 14), (53, 29), (52, 46), (49, 60)],
        [
            [(70, 31), (85, 20), (82, 3)],
            [(33, 31), (9, 41), (32, 49)],
            [(40, 61), (35, 78), (35, 96)],
            [(63, 61), (73, 69), (64, 82)],
        ],
        (51, 39),
        (94, 110),
    ),
    "nado-proa": (
        [(47, 20), (49, 37), (49, 49), (56, 52)],
        [[(31, 44), (20, 59), (19, 90)], [(65, 36), (83, 19), (94, 46)]],
        (52, 45),
        (101, 106),
    ),
    "nado-boia": (
        [(49, 7), (50, 26), (49, 46), (46, 55)],
        [
            [(34, 27), (19, 39), (7, 58)],
            [(62, 29), (76, 43), (96, 53)],
            [(46, 54), (44, 70), (39, 96)],
            [(54, 55), (76, 68), (91, 96)],
        ],
        (49, 35),
        (100, 156),
    ),
    "nado-quilha": (
        [(55, 14), (50, 29), (46, 46), (38, 61)],
        [
            [(65, 33), (83, 22), (92, 3)],
            [(33, 31), (12, 42), (30, 46)],
            [(34, 62), (24, 78), (7, 97)],
            [(47, 63), (55, 66), (26, 81)],
        ],
        (47, 41),
        (97, 131),
    ),
    "voo-vetor": (
        [(68, 9), (64, 20), (56, 32), (44, 48), (38, 56)],
        [
            [(61, 25), (76, 32), (95, 13)],
            [(50, 27), (40, 38), (34, 51)],
            [(43, 55), (60, 65), (39, 81)],
            [(37, 57), (24, 75), (4, 94)],
        ],
        (46, 44),
        (157, 126),
    ),
    "voo-lastro": (
        [(50, 7), (50, 23), (49, 41), (49, 53)],
        [
            [(38, 28), (24, 38), (4, 45)],
            [(62, 28), (76, 37), (96, 46)],
            [(53, 52), (64, 50), (60, 72)],
            [(42, 54), (40, 72), (40, 96)],
        ],
        (50, 36),
        (123, 119),
    ),
    "voo-frente": (
        [(50, 13), (51, 33), (51, 51), (51, 69)],
        [
            [(32, 40), (19, 46), (11, 29)],
            [(72, 40), (87, 45), (95, 67)],
            [(46, 71), (40, 78), (44, 91)],
            [(57, 70), (62, 90), (55, 96)],
        ],
        (48, 52),
        (120, 117),
    ),
    "voo-sustenta": (
        [(71, 11), (67, 24), (55, 36), (47, 50), (39, 55)],
        [
            [(62, 30), (66, 46), (93, 38)],
            [(42, 57), (61, 67), (39, 81)],
            [(36, 57), (26, 73), (4, 95)],
        ],
        (45, 46),
        (131, 133),
    ),
    "voo-freio": (
        [(50, 7), (49, 25), (50, 41), (50, 57)],
        [
            [(37, 27), (25, 37), (3, 45)],
            [(62, 27), (75, 37), (96, 45)],
            [(45, 57), (41, 75), (46, 97)],
            [(57, 56), (59, 76), (56, 97)],
        ],
        (50, 37),
        (135, 153),
    ),
}
# (estudo, frase, vistas, clips). Três quartos traseiros da Maré têm desenho próprio.
PAGES = {
    "nado-arrasto": [
        ("nado-arrasto", "crawl", "right", "swim"),
        ("nado-arrasto", "pull", "right", "dive surge"),
        ("nado-proa", "crawl", "front frontRight", "swim"),
        ("nado-proa", "pull", "front frontRight", "dive surge"),
        ("nado-boia", "scull", "front frontRight right", "tread swimRise"),
        ("nado-arrasto", "sound", "right", "swimDown"),
        ("nado-proa", "sound", "front frontRight", "swimDown"),
    ],
    "nado-esteira": [
        ("nado-esteira", "crawl", "back", "swim"),
        ("nado-esteira", "pull", "back", "dive surge"),
        ("nado-quilha", "crawl", "backRight", "swim"),
        ("nado-quilha", "pull", "backRight", "dive surge"),
        ("nado-esteira", "scull", "back backRight", "tread swimRise"),
        ("nado-esteira", "sound", "back", "swimDown"),
        ("nado-quilha", "sound", "backRight", "swimDown"),
    ],
    "voo-vetor": [
        ("voo-vetor", "cruise", "right", "flight"),
        ("voo-vetor", "drive", "right", "boostFlight"),
        ("voo-frente", "cruise", "front frontRight", "flight"),
        ("voo-frente", "drive", "front frontRight", "boostFlight"),
        ("voo-sustenta", "balance", "right", "hover descent"),
        ("voo-sustenta", "lift", "right", "ascent"),
        ("civil-frontal", "balance", "front frontRight", "hover descent"),
        ("civil-frontal", "lift", "front frontRight", "ascent"),
    ],
    "voo-lastro": [
        ("voo-lastro", "cruise", "back backRight", "flight"),
        ("voo-lastro", "drive", "back backRight", "boostFlight"),
        ("voo-freio", "balance", "back backRight", "hover descent"),
        ("voo-freio", "lift", "back backRight", "ascent"),
    ],
}


@lru_cache(maxsize=1)
def master(src):
    return Image.open(src / "estudos-fluidos.png").convert("RGBA")


def civil_frontal(src):
    # Combinação de material existente, não uma 11ª ilustração: a base frontal
    # civil do 2D recebe o rosto do mesmo estudo que vem na direção da lente.
    path = src.parents[1] / "sprites/player/player-sheet.png"
    im = Image.open(path).convert("RGBA").crop((0, 0, 362, 580))
    a = np.array(im)
    r, g, b = a[:, :, :3].astype(int).transpose(2, 0, 1)
    shadow = (
        (np.arange(im.height)[:, None] > 480)
        & (g >= 55)
        & (g <= 99)
        & (g <= r + 1)
        & (g <= b)
        & (np.maximum(r, b) - np.minimum(r, g) < 12)
    )
    a[(a[:, :, 3] < 26) | shadow] = 0
    a[:176] = 0
    im = Image.fromarray(a)
    head = master(src).crop((960, 480, 1440, 960))
    head = head.crop(head.getbbox())
    mask = Image.new("L", head.size)
    shape = [
        (28, 0),
        (72, 0),
        (70, 24),
        (66, 33),
        (66, 43),
        (61, 53),
        (55, 59),
        (46, 59),
        (36, 51),
        (34, 37),
        (30, 24),
    ]
    ImageDraw.Draw(mask).polygon(
        [(x * head.width / 100, y * head.height / 100) for x, y in shape], fill=255
    )
    head.putalpha(ImageChops.multiply(mask, head.getchannel("A")))
    head = head.crop(head.getbbox()).resize((81, 99), Image.Resampling.LANCZOS)
    im.alpha_composite(head, (134, 83))
    im = im.crop(im.getbbox())
    core = [[(50, 8), (50, 30), (50, 51), (50, 57)]]
    limbs = [
        [(24, 28), (14, 44), (10, 63)],
        [(76, 28), (86, 44), (90, 63)],
        [(39, 58), (34, 76), (31, 95)],
        [(61, 58), (65, 76), (68, 95)],
    ]
    rig = Skin(im, "civil-frontal", (core, limbs))
    # Nesta vista os punhos encostam nas calças. A geodésica sozinha leva
    # tecido branco para o punho e abre o quadril em leque. Separar o contorno
    # da pele por material + lado abaixo da junta, conservando o apoio no ombro.
    a = np.array(im)
    rgb = a[:, :, :3].astype(int)
    h, w = a.shape[:2]
    y, x = np.ogrid[:h, :w]
    warm = (rgb[:, :, 0] - rgb[:, :, 1] > 12) & (rgb[:, :, 0] - rgb[:, :, 2] > 20)
    for j in range(2):
        inner = np.interp(
            y / h,
            [0.20, 0.26, 0.32, 0.41, 0.49, 0.61, 0.7],
            [0.27, 0.33, 0.31, 0.24, 0.215, 0.21, 0.18],
        )
        flank = x / w < inner if j == 0 else x / w > 1 - inner
        ink = (a[:, :, 3] > 16) & flank & (y / h > 0.20) & (y / h < 0.69)
        cloth = (rgb.min(2) > 68) & (rgb.max(2) - rgb.min(2) < 38) & (y / h > 0.48)
        arm = ink & (
            (y / h < 0.48)
            | (
                ndimage.distance_transform_edt(~(warm & ink))
                <= ndimage.distance_transform_edt(~cloth)
            )
        )
        lower = rig.y > h * 0.31
        muscle = arm[rig.y, rig.x] & lower
        pair = rig.weights[1 + 2 * j : 3 + 2 * j].copy()
        rig.weights[1 + 2 * j : 3 + 2 * j, lower] = 0
        rig.weights[:, muscle] = 0
        rig.weights[1 + 2 * j : 3 + 2 * j, muscle] = pair[:, muscle] / pair[
            :, muscle
        ].sum(axis=0)
    rig.weights /= rig.weights.sum(axis=0)
    rig.order = (rig.weights.argmax(axis=0) + 1) // 2
    return rig, im.size, (50, 35), (86, 166)


@lru_cache(maxsize=1)
def puppet(src, key):
    if key == "civil-frontal":
        return civil_frontal(src)
    i = list(STUDIES).index(key)
    x, y = 480 * (i % 5), 480 * (i // 5)
    im = master(src).crop((x, y, x + 480, y + 480))
    im = im.crop(im.getbbox())
    core, limbs, anchor, size = STUDIES[key]
    return Skin(im, key, ([core], limbs)), im.size, anchor, size


def fluid_rows(src, name):
    raw, tracks = [], []
    for row, (key, phrase, views, clips) in enumerate(PAGES[name]):
        rig, (w, h), anchor, (ww, hh) = puppet(src, key)
        tracks.append({"row": row, "views": views.split(), "clips": clips.split()})
        pivot = (512, 512)
        origin = (512 - w * anchor[0] / 100, 512 - h * anchor[1] / 100)
        for i in range(8):
            t = math.tau * i / 8
            s, c = math.sin(t), math.cos(t)
            roll = 0
            sy = 1
            if key.startswith("nado"):
                if phrase == "scull":
                    angles = [
                        (6 * c, -10 * s),
                        (-7 * c, 9 * s),
                        (5 * s, -6 * c),
                        (-5 * s, 7 * c),
                    ]
                    sy = 1.22 if key == "nado-esteira" else 1
                    roll = 1.5 * s
                    if key == "nado-esteira":
                        angles[0] = (-64 + 5 * c, -16 * s)
                else:
                    amp = 1.14 if phrase == "pull" else 1
                    angles = [
                        ((22 * c - 12) * amp, -21 * s),
                        ((-27 * c - 9) * amp, 16 * s),
                        (13 * s, -17 * c),
                        (-15 * s, 13 * c),
                    ]
                    roll = (2.5 * c if phrase == "crawl" else -3 + 3 * s) + (
                        -17 if key == "nado-quilha" else 0
                    )
                    if phrase == "sound":
                        roll += -33 if key in ("nado-arrasto", "nado-quilha") else 0
                        sy = 0.84
                    if key == "nado-proa":
                        tuck = (
                            13 if phrase == "pull" else -8 if phrase == "sound" else 0
                        )
                        angles = [
                            (10 * c + tuck, -8 * s - tuck),
                            (-17 * c - tuck, 15 * s),
                        ]
            else:
                drive = phrase == "drive"
                lift = phrase == "lift"
                quiet = phrase == "balance"
                angles = [
                    (5 * s + (12 if lift else -7 if drive else 0), -6 * c),
                    (-7 * s, -4 * c),
                    (7 * c, -9 * s),
                    (-6 * c, 7 * s),
                ]
                if key == "voo-sustenta":
                    angles = [
                        (-18 + 7 * c, 10 * s),
                        (11 + 5 * s, -9 * c),
                        (-7 - 5 * s, 5 * c),
                    ]
                    roll = 26 if lift else 20
                elif key == "civil-frontal":
                    span = 20 if lift else 12
                    angles = [
                        (-span + 4 * s, -4 * c),
                        (span - 4 * s, 4 * c),
                        (-4 + 4 * c, -5 * s),
                        (6 - 4 * c, 4 * s),
                    ]
                elif key == "voo-vetor":
                    roll = -33 if drive else -27
                elif key == "voo-lastro":
                    sy = 0.81 if drive else 0.87
                roll += (1.5 if quiet else 2.3) * s
            out = rig.paint(angles, origin, 1024)
            if roll:
                out = out.rotate(roll, Image.Resampling.BICUBIC, center=pivot)
            # Registro único no peito: recentrar a caixa faria o corpo deslizar a cada apoio.
            sx = 2 * ww / w
            sy *= 2 * hh / h
            out = out.transform(
                (512, 512),
                Image.Transform.AFFINE,
                (1 / sx, 0, 512 - 256 / sx, 0, 1 / sy, 512 - 256 / sy),
                Image.Resampling.BICUBIC,
            )
            if key == "civil-frontal":
                p = np.array(out)
                mask = p[:, :, 3] > 36
                # Não conservar fiapos da junção palma/bolso fora do recorte.
                core = ndimage.binary_erosion(mask, np.ones((5, 5)))
                edge = ndimage.binary_dilation(core, np.ones((7, 7)))
                p[~edge] = 0
                out = Image.fromarray(p)
            raw.append(out)
    return raw, tracks
