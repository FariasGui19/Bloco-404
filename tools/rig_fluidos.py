"""Natação e voo do humano, oficina offline. Um corpo em texels físicos,
cinco azimutes desenhados (mais três espelhos), oito tempos por frase. A
perspectiva vem da oclusão/atitude dos ossos, nunca de um fit em X ou Y.
"""

import math
from functools import lru_cache
from hashlib import sha256

import numpy as np
from PIL import Image
from scipy import ndimage
from volume_fluido import CELL, FIT, Cell, unit

# Ordem local estável, oito células por entrada. Os três meios de publicação
# (pintura, intermediário e nativo) procuram a VISTA, não inferem pelo nome.
PAGES = {
    "voo-vetor": [
        ("right", "cruise", "flight"),
        ("right", "drive", "boostFlight"),
        ("front", "cruise", "flight"),
        ("front", "drive", "boostFlight"),
        ("right", "balance", "hover descent"),
        ("right", "lift", "ascent"),
        ("front", "balance", "hover ascent descent"),
        ("frontRight", "balance", "hover ascent descent"),
    ],
    "voo-lastro": [
        ("back", "cruise", "flight"),
        ("back", "drive", "boostFlight"),
        ("back", "balance", "hover ascent descent"),
        ("backRight", "balance", "hover ascent descent"),
        ("backRight", "cruise", "flight"),
        ("backRight", "drive", "boostFlight"),
        ("frontRight", "cruise", "flight"),
        ("frontRight", "drive", "boostFlight"),
    ],
    "nado-arrasto": [
        ("right", "crawl", "swim"),
        ("right", "pull", "dive surge"),
        ("front", "crawl", "swim dive surge"),
        ("frontRight", "crawl", "swim dive surge"),
        ("front", "scull", "tread swimRise"),
        ("right", "sound", "swimDown"),
        ("frontRight", "scull", "tread swimRise"),
        ("right", "scull", "tread swimRise"),
    ],
    "nado-esteira": [
        ("back", "crawl", "swim dive surge"),
        ("back", "sound", "swimDown"),
        ("backRight", "crawl", "swim dive surge"),
        ("backRight", "sound", "swimDown"),
        ("back", "scull", "tread swimRise"),
        ("backRight", "scull", "tread swimRise"),
        ("front", "sound", "swimDown"),
        ("frontRight", "sound", "swimDown"),
    ],
}
VIEWS = {
    "front": (0, "F"),
    "frontRight": (45, "Q"),
    "right": (90, "R"),
    "backRight": (135, "D"),
    "back": (180, "B"),
}
# A mecha, lentes, bigode e queixo descoberto são a própria matriz do chão.
# Coroa→queixo ~18% de 175 px. Nem a luva na proa nem o pé na esteira crescem.
HEAD = 31.0
ARM, FOREARM, HAND = 26.0, 23.0, 11.0
THIGH, SHIN, SHOE = 37.0, 34.0, 14.0
BODY_SCALE = {"civil": 1.0, "mare": 1.0, "bio_forja": 186 / 175, "dominio": 182 / 175}


def tilt(deg):
    c, s = np.cos(np.deg2rad(deg)), np.sin(np.deg2rad(deg))
    return np.array([[1.0, 0, 0], [0, c, s], [0, -s, c]])


def turn(deg):
    c, s = np.cos(np.deg2rad(deg)), np.sin(np.deg2rad(deg))
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def direction(angle, spread):
    a = np.deg2rad(angle)
    return unit(np.array([spread, np.cos(a), np.sin(a)]))


def attitude(phrase, t):
    # Inclinação do CORPO a partir da vertical, e rolagem dos ombros durante
    # a troca de braçada. É idêntica nos cinco azimutes de uma mesma batida.
    s, c = math.sin(t), math.cos(t)
    return {
        "crawl": (65 + 2 * c, 16 * s),
        "pull": (73 + 2 * c, 12 * s),
        "sound": (124 + 3 * c, 10 * s),
        "scull": (-8 + 3 * s, 5 * c),
        "balance": (9 + 2 * s, -3 + 4 * c),
        "lift": (19 + 2 * c, -5 + 4 * s),
        "cruise": (59 + 2 * s, -9 + 4 * c),
        "drive": (71 + 1.6 * c, -14 + 4 * s),
    }[phrase]


def skeleton(phrase, i, side):
    """Ombro/cotovelo/punho/ponta e quadril/joelho/tornozelo/ponta da bota.
    Poses autorais de captura, puxada, saída e recuperação; perna contrária em
    contrafase. Cada distância 3D é constante, até quando some atrás do tórax.
    """
    j = (i + (4 if side > 0 else 0)) % 8
    t = math.tau * j / 8
    s, c = math.sin(t), math.cos(t)
    lead = side > 0
    if phrase in ("crawl", "pull", "sound"):
        # Ângulo medido desde a axila para cima/à frente: o cotovelo sai
        # primeiro da água, a mão relaxa e passa por fora da orelha.
        a = (18, 39, 72, 112, 157, 207, 259, 311)[j]
        b = (25, 28, 35, 57, 114, 151, 194, 254)[j]
        if phrase == "sound":
            a, b = a * 0.82 + 12, b * 0.84 + 15
        if phrase == "pull":
            b -= 11
        au, av = 180 - a, 180 - b
        ax = 0.21 + 0.23 * s * s
        bx = 0.085 + 0.13 * s * s
        hu, kv = 14 + 22 * s, -13 + 22 * s - 12 * c
        toe = kv + 15
    elif phrase in ("cruise", "drive"):
        fast = phrase == "drive"
        au = (161 if fast else 145) + 6 * s if lead else 9 + 8 * c
        av = (165 if fast else 141) + 5 * c if lead else 99 + 10 * s
        ax, bx = (0.13, -0.04) if lead else (0.37, -0.17)
        hu = (11 if fast else 7) + 5 * s if lead else 47 + 7 * c
        kv = (-11 if fast else -17) + 4 * c if lead else -39 + 6 * s
        toe = kv + 18
    else:
        scull = phrase == "scull"
        lift = phrase == "lift"
        au = (16 if scull else (-15 if lift else -7)) + 9 * c
        av = (61 if scull else (28 if lift else 40)) + 13 * s
        ax = (0.79 if scull else 0.57) + 0.1 * s
        bx = (0.84 if scull else 0.49) - 0.18 * c
        hu = (31 if scull or not lead else 7) + 11 * s
        kv = -21 - 9 * c
        toe = kv + (40 if scull else 56)
    shoulder = np.array([side * 17.0, -13.0, 0.2])
    hip = np.array([side * 9.2, 32.0, -1.5])
    upper = direction(au, side * ax)
    lower = direction(av, side * bx)
    elbow = shoulder + upper * ARM
    wrist = elbow + lower * FOREARM
    palm = unit(lower + np.array([-0.10 * side, 0, 0.09]))
    tip = wrist + HAND * palm
    thigh = direction(hu, side * (0.17 if phrase == "scull" else 0.085))
    shin = direction(kv, side * 0.065)
    knee = hip + thigh * THIGH
    ankle = knee + shin * SHIN
    return np.array([shoulder, elbow, wrist, tip]), np.array(
        [hip, knee, ankle, ankle + SHOE * direction(toe, side * 0.055)]
    )


def stations(chain, ts):
    # Abscissa em ossos, não fração da bbox. Pequena calota antes da junta.
    idx = np.clip(np.floor(ts).astype(int), 0, len(chain) - 2)
    return chain[idx] + (np.array(ts) - idx)[:, None] * (chain[idx + 1] - chain[idx])


# Estações ao longo de cada membro: posição, semilargura, semiespessura,
# altura da tinta na folha em repouso. Dedos/sola fecham no MESMO volume.
ARM_LOFT = [
    (-0.22, 0.3, 0.3, 0.26),
    (-0.17, 4.6, 4.4, 0.265),
    (-0.03, 7.2, 7.5, 0.28),
    (0.18, 7.5, 7.4, 0.308),
    (0.48, 6.5, 6.1, 0.346),
    (0.76, 5.7, 5.4, 0.385),
    (1, 4.8, 5.1, 0.416),
    (1.24, 5.8, 5.4, 0.452),
    (1.52, 4.9, 4.5, 0.498),
    (1.86, 3.5, 3.6, 0.543),
    (2, 3.2, 3.3, 0.555),
    (2.26, 4.2, 3.4, 0.577),
    (2.55, 4.5, 3.1, 0.60),
    (2.82, 3.8, 2.65, 0.615),
    (3, 0.6, 0.6, 0.624),
]
LEG_LOFT = [
    (-0.12, 0.5, 0.5, 0.536),
    (-0.07, 7.5, 7.9, 0.55),
    (0.12, 10.4, 10.0, 0.587),
    (0.37, 9.8, 9.2, 0.63),
    (0.71, 7.8, 7.5, 0.699),
    (1, 6.3, 6.7, 0.752),
    (1.24, 7.2, 7.7, 0.786),
    (1.43, 7.7, 7.6, 0.815),
    (1.7, 5.8, 6.3, 0.86),
    (1.92, 4.7, 5.0, 0.895),
    (2, 5.0, 5.5, 0.915),
    (2.24, 5.3, 5.2, 0.936),
    (2.60, 5.4, 4.6, 0.956),
    (2.84, 5.0, 3.2, 0.978),
    (3, 2.1, 1.35, 0.986),
    (3.04, 0.1, 0.1, 0.988),
]
# eixo Y do esterno, profundidade, semilargura, espessura, tecido.
TORSO = [
    (-24, 1.6, 5.0, 4.7, 0.235),
    (-21, 1.4, 6.6, 5.9, 0.246),
    (-17.5, 0.5, 13.7, 7.8, 0.258),
    (-13, 0, 18.7, 9.3, 0.278),
    (-6, 0.2, 20.2, 10.1, 0.319),
    (1, 0.6, 18.9, 10.2, 0.36),
    (9, 0, 16.3, 9.2, 0.407),
    (17, -0.5, 14.3, 8.3, 0.466),
    (22, -0.9, 14.5, 8.8, 0.503),
    (27, -1.4, 16.4, 10.0, 0.535),
    (32, -1.7, 16.9, 10.4, 0.562),
    (36, -1.7, 14.1, 8.8, 0.588),
    (39, -1.6, 7.3, 5.5, 0.604),
    (40, -1.6, 0.5, 0.5, 0.613),
]


def draw(skin, view, phrase, i):
    az, face = VIEWS[view]
    t = math.tau * i / 8
    pitch, roll = attitude(phrase, t)
    # Ligeira perspectiva de ilustração ao longo do curso: vê-se o peito na
    # proa e a parte de cima das costas na esteira. A lente não muda de escala.
    looking = math.cos(math.radians(az))
    elev = -18 * looking if phrase in ("crawl", "pull", "cruise", "drive") else 9
    matrix = tilt(elev) @ turn(az) @ tilt(pitch) @ turn(roll)
    size = BODY_SCALE[skin]
    cell = Cell(skin, matrix * size)
    y, z, rx, rz, tex = np.array(TORSO).T
    cell.loft(1, "body", 0, np.c_[y * 0, y, z], np.c_[rx, rz], tex)
    for side in (-1, 1):
        arm, leg = skeleton(phrase, i, side)
        for chain, table, owner, part in [
            (arm, ARM_LOFT, 2, "arm"),
            (leg, LEG_LOFT, 4, "leg"),
        ]:
            pos, rx, rz, ty = np.array(table).T
            kit = 1 if skin == "civil" else 1.09
            cell.loft(
                owner + int(side > 0),
                part,
                side,
                stations(chain, pos),
                np.c_[rx, rz] * kit,
                ty,
            )
    # A inclinação do pescoço acompanha só parte da do esterno. A cabeça
    # inteira roda em torno da nuca, inclusive no mergulho de perfil.
    bank = math.radians(
        (pitch * 0.36 + (1.6 * math.sin(t))) * math.sin(math.radians(az))
    )
    if phrase == "sound":
        spine = matrix @ np.array([0.0, -1.0, 0.0])
        bank = math.atan2(spine[0], -spine[1])
    cell.face(face, np.array([0.0, -23.0, 2.0]), bank, HEAD)
    return cell


@lru_cache(maxsize=40)
def fluid_cell(skin, view, phrase, i):
    cell = draw(skin, view, phrase, i).finish()
    a = np.asarray(cell.getchannel("A"))
    ink = a >= 96
    box = cell.getbbox()
    if min(*box[:2], CELL - box[2], CELL - box[3]) < 16 or ink.sum() <= 2400:
        raise ValueError((skin, view, phrase, i, "guarda/corpo", box, ink.sum()))
    labels, n = ndimage.label(ink, np.ones((3, 3)))
    if n > 1:
        # A ponta da mecha frontal pode sobreviver à redução como UM texel
        # isolado. Nunca esconder mão/bota solta sob uma limpeza por área.
        areas = np.bincount(labels.ravel())[1:]
        other = ink & (labels != 1 + areas.argmax())
        if other.sum() > 2:
            raise ValueError((skin, view, phrase, i, "peça desconectada", areas))
        a = np.array(cell)
        a[ndimage.binary_dilation(other) & ~((labels > 0) & ~other)] = 0
        cell = Image.fromarray(a)
    return cell


def pixel_stamp(atlas):
    """Mesma tinta, mesma URL, independente da compressão do PNG."""
    return sha256(atlas.tobytes()).hexdigest()[:12]


def fluid_atlas(name, skin, medium, view):
    atlas = Image.new("RGBA", (8 * CELL, len(PAGES[name]) * CELL))
    tracks = []
    silhouettes = set()
    for row, (angle, phrase, clips) in enumerate(PAGES[name]):
        tracks.append({"row": row, "views": [angle], "clips": clips.split()})
        for i in range(8):
            tile = fluid_cell(skin, angle, phrase, i)
            silhouettes.add(tile.getchannel("A").tobytes())
            atlas.paste(tile, (i * CELL, row * CELL))
    assert len(silhouettes) == 8 * len(tracks), (name, "fase repetida")
    centre = 1.23 if medium == "air" else 0.44
    return atlas, {
        "skin": skin,
        "medium": medium,
        "view": view,
        "views": [view],
        "tracks": tracks,
        "rows": len(tracks),
        "stamp": pixel_stamp(atlas),
        "fit": round(FIT, 6),
        "dy": round(centre - (228 - 128) * FIT / 96, 5),
    }
