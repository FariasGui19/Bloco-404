"""Oficina offline: dez chaves pictóricas → dez pranchas de chão. Nenhum recorte
por membro no jogo. Sem parâmetros, recompõe a partir das chaves RGBA de produção.
--check compara a reconstrução, os pixels publicados e o índice. Para repetir o
chroma key também, --fontes DIRETORIO aceita as dez fontes magenta originais.
"""

import argparse
import json
import math
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image
from rig_fluidos import (
    ARM_LOFT,
    LEG_LOFT,
    TORSO,
    VIEWS,
    direction,
    pixel_stamp,
    stations,
    tilt,
    turn,
)
from rosto_operador import standing
from scipy import ndimage as nd
from volume_fluido import Cell

ROOT = Path(__file__).resolve().parents[1]
KEY_DIR = ROOT / "assets/source-art/campo-dimensional/chao"
DEST = ROOT / "assets/sprites/campo-dimensional"
INDEX = ROOT / "js/data/operator-ground-strips.js"
SOURCES = None
# Índice de vistas. A esquerda é um espelho da mesma fase, não da fase oposta.
F, Q, R, D, B = VIEWS
GAIT = ["idle", "walk", "boost"]


def views(v):
    return [(v, p) for p in GAIT]


PAGES = {
    "civil-eixo": ("civil", views(F) + views(B) + [(Q, "idle"), (D, "idle")]),
    "civil-perfil": (
        "civil",
        views(R) + [(v, p) for v in (Q, D) for p in ("walk", "boost")],
    ),
    "pulso-civil": ("civil", [(v, "basic") for v in (R, F, B, Q, D)]),
    "civil-mostrador": (
        "civil",
        [(v, "bracelet") for v in (F, B, R, Q, D)]
        + [(v, "interact") for v in (F, B, R)],
    ),
}
for skin, base, hit in [
    ("bio_forja", "forja-apoio", "punho-forja"),
    ("dominio", "dominio-apoio", "fio-dominio"),
    ("mare", "mare-apoio", "duplo-mare"),
]:
    PAGES[base] = (skin, views(F) + views(B) + [(R, "idle"), (R, "walk")])
    # Fio e pistão têm pranchas de dorso próprias (gume-dominio, atuador-bio).
    PAGES[hit] = (
        skin,
        [(v, "basic") for v in ((Q, F, R, B, D) if skin == "mare" else (F, Q, R))]
        + [(R, "boost"), (Q, "walk"), (D, "walk")]
        + ([] if skin == "mare" else [(Q, "idle"), (D, "idle")]),
    )

KEYS = dict(
    zip((F, Q, R, D, B), ("frente", "tres-quartos", "perfil", "dorso", "costas"))
)
SIZE = {"civil": 1, "bio_forja": 1.063, "dominio": 1.04, "mare": 1}


@lru_cache(maxsize=12)
def key(name):
    if not SOURCES:
        return Image.open(KEY_DIR / (name + ".png")).convert("RGBA")
    im = Image.open(SOURCES / (name + ".png")).convert("RGB")
    a = np.array(im).astype(int)
    r, g, b = a.transpose(2, 0, 1)
    mat = (r > g + 35) & (b > g + 35) & (b > 0.52 * r)
    lab, _ = nd.label(~mat)
    mask = lab == np.argmax(np.bincount(lab.ravel())[1:]) + 1
    im.putalpha(Image.fromarray(mask.astype("uint8") * 255))
    im = im.crop(im.getbbox())
    im.thumbnail((530, 530), Image.Resampling.LANCZOS)
    if name == "tres-quartos":
        im = im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    return im


@lru_cache(maxsize=8)
def surface(skin, rear):
    if rear and skin != "civil":
        im = standing(skin, "back")
    else:
        im = key(
            "costas"
            if rear
            else {
                "civil": "frente",
                "bio_forja": "forja",
                "mare": "mare",
                "dominio": "dominio",
            }[skin]
        )
    a = np.asarray(im)
    mask = a[:, :, 3] >= 128
    idx = nd.distance_transform_edt(~mask, return_distances=False, return_indices=True)
    return a[idx[0], idx[1], :3], mask


@lru_cache(maxsize=12)
def face(view, attack=None):
    name = attack or KEYS[view]
    im = key(name)
    # Só coroa→queixo/nuca. Cortar abaixo do queixo importa a camiseta dupla.
    bottom = {
        "frente": 0.21,
        "tres-quartos": 0.21,
        "perfil": 0.197,
        "dorso": 0.197,
        "costas": 0.186,
        "contato": 0.19,
        "guarda": 0.202,
    }[name]
    top = im.crop((0, 0, im.width, round(im.height * bottom)))
    if attack:  # o punho de contato pode cruzar a altura do queixo
        top = top.copy()
        lab, _n = nd.label(np.asarray(top)[:, :, 3] > 70)
        arr = np.array(top)
        arr[lab != np.bincount(lab.ravel())[1:].argmax() + 1] = 0
        top = Image.fromarray(arr)
    return top.crop(top.getbbox())


# Fases 0→7: apoio, transferência, passagem, elevação, apoio contrário.
# Ângulos em espaço do corpo; comprimentos NÃO dependem do azimute/fase.
@lru_cache(maxsize=48)
def shoe(skin, view, side):
    if skin == "civil":
        im = key(KEYS[view])
        onset = 0.915 if view == R else 0.918
    elif view in (F, Q):
        im = key({"mare": "mare", "dominio": "dominio", "bio_forja": "forja"}[skin])
        onset = 0.908
    else:
        im = standing(skin, "right" if view == R else "back")
        onset = 0.902
    part = im.crop((0, round(im.height * onset), im.width, im.height))
    a = np.array(part)
    labels, _n = nd.label(a[:, :, 3] > 70, np.ones((3, 3)))
    sizes = np.bincount(labels.ravel())[1:]
    ids = np.flatnonzero(sizes > max(5, max(sizes) * 0.2)) + 1
    ids = sorted(ids, key=lambda id: np.nonzero(labels == id)[1].mean())
    near = ids[-1] if (side > 0) != (view in (B, D)) else ids[0]
    a[~nd.binary_dilation(labels == near)] = 0
    part = Image.fromarray(a)
    return part.crop(part.getbbox())


def angles(phrase, i, side, skin):
    j = (i + (4 if side > 0 else 0)) % 8
    t = j * math.tau / 8
    s, c = math.sin(t), math.cos(t)
    ax, bx = 0.15, -0.03
    lx = 0.075
    if phrase == "idle":
        au, av = 2 + 5 * side + 2 * s, 12 + 4 * side + 3 * c
        hu, kv = 2 - 6 * side + 1.3 * c, -5 - 6 * side + 0.9 * s
        toe = 79 + 2 * s
    elif phrase in ("walk", "boost"):
        fast = phrase == "boost"
        k = 1.38 if fast else 1
        hu = k * [26, 17, 3, -15, -24, -13, 13, 31][j]
        kv = k * [10, 1, -7, -25, -45, -54, -39, -9][j]
        toe = [89, 87, 84, 75, 57, 34, 58, 79][j] - (7 if fast else 0)
        au = -k * 30 * c
        av = (59 if fast else 30) - k * 35 * c + 8 * s
        ax = 0.17
        bx = -0.09
    elif phrase == "interact":
        # Estende mão aberta até o marco; nada de bracelete, Q ou punho de ataque.
        e = [0.03, 0.25, 0.63, 0.91, 1, 0.78, 0.37, 0.09][i]
        au = 3 + 43 * e if side < 0 else -3
        av = 14 + 51 * e if side < 0 else 10
        hu = 6 - side * 5
        kv = -8 + e
        toe = 82
    elif phrase == "bracelet":
        e = [0.04, 0.15, 0.46, 0.76, 0.94, 1, 0.75, 0.33][i]
        au = 5 + 28 * e
        av = 10 + (90 if side < 0 else 108) * e
        ax = 0.21
        bx = -0.05 - 0.76 * e
        hu = 8 * side
        kv = -8
        toe = 82
    else:
        # Guarda e extensão desenhadas: punho recolhido → contato no tempo 3.
        reach = [0.16, 0, 0.43, 1, 0.93, 0.61, 0.30, 0.10][i]
        if side < 0:
            au = 2 + 86 * reach
            av = 126 - 37 * reach
            ax = 0.23
            bx = -0.43 * (1 - reach)
        else:
            au = 16 - 27 * reach
            av = 118 - 47 * reach
            ax = 0.24
            bx = -0.30
        # Apoio contralateral: na vista ¾ a perna adiantada não desaparece
        # atrás da outra. O joelho recebe o peso quando o punho chega.
        hu = (27 + 11 * reach) if side > 0 else -17 - 11 * reach
        kv = (-8 + 13 * reach) if side > 0 else -31 - 6 * reach
        toe = 82 if side > 0 else 67 - 16 * reach
        lx = 0.18
        if skin == "mare" and side > 0:
            au += 44 * (1 - reach)
            av += 8
        mix = [0.46, 0.96, 1, 1, 1, 0.95, 0.69, 0.28][i]
        au, av, hu, kv, toe = (
            base + (x - base) * mix
            for x, base in zip((au, av, hu, kv, toe), (2, 14, 2, -5, 82))
        )
        load = (0.28, 0.77, 1, 1, 1, 0.90, 0.57, 0.16)[i]
        hu += (14 if side > 0 else 4) * load
        kv -= (8 if side > 0 else 7) * load
        if skin == "mare" and side > 0:
            # A segunda mão sai quando a primeira começa a recolher.
            second = (0, 0, 0, 0, 0.35, 1, 0.58, 0.12)[i]
            au += 58 * second
            av -= 34 * second
    return au, av, ax, bx, hu, kv, toe, lx


@lru_cache(maxsize=10)
def premultiplied(name):
    a = np.asarray(key(name)).astype(np.float32)
    a[:, :, :3] *= a[:, :, 3:] / 255
    return a


def sample(src, y, x):
    coords = [y, x]
    return np.stack(
        [
            nd.map_coordinates(
                src[:, :, j], coords, order=1, mode="constant", prefilter=False
            )
            for j in range(4)
        ],
        axis=-1,
    )


def painted_key(skin, view, idle, i):
    """Conservar a tinta integral onde há desenho da vista/ação. Sem crossfade:
    uma só silhueta por batida. Recorte e amostragem não existem no runtime.
    """
    t = i * math.tau / 8
    reach = (0.09, 0, 0.42, 1, 0.96, 0.62, 0.24, 0.13)[i]
    if idle:
        name = (
            KEYS[view]
            if skin == "civil"
            else {"bio_forja": "forja", "dominio": "dominio", "mare": "mare"}[skin]
        )
    else:
        name = "contato" if reach >= 0.4 else "guarda"
    src = premultiplied(name)
    h, w = src.shape[:2]
    # Registro pela pelve, não pelo centro da bbox que inclui o punho.
    center = w * 0.5 if idle else 124 if name == "contato" else 108
    scale = 164 * SIZE[skin] / h
    yy, xx = np.mgrid[:512, :512].astype(np.float32)
    x = center + ((xx + 0.5) / 2 - 128) / scale
    y = h + ((yy + 0.5) / 2 - 228) / scale
    still = None
    if idle:
        upper = np.clip((0.92 - y / h) / 0.62, 0, 1)
        chest = np.exp(-(((y / h - 0.36) / 0.17) ** 2))
        x -= 1.12 * math.sin(t) * upper + 0.017 * math.cos(t) * chest * (x - center)
        y += 2.1 * math.sin(t + 0.35) * upper
    elif name == "guarda":
        coil = {0: 0.42, 1: 1, 6: 0.18, 7: 0}[i]
        upper = np.clip((0.93 - y / h) / 0.55, 0, 1)
        x += 10 * coil * upper
        y -= 9 * coil * upper
        # Puxar a guarda ao rosto, sem mover tronco ou pés com a mão.
        raised = np.clip((x - 154) / 59, 0, 1) * np.clip((224 - y) / 64, 0, 1)
        y += (3 + 12 * coil) * raised
        x += 5 * coil * raised
    else:
        # Soltura e recolhimento do direto. Antebraço gira no cotovelo e o
        # braço no ombro; o cabelo e a segunda mão não acompanham o punho.
        flex = 1 - reach
        upper = np.clip((0.94 - y / h) / 0.58, 0, 1)
        x += 14 * flex * upper
        y += 3 * flex * upper
        # Marcar a tinta de origem do braço, não uma janela no destino. Sem
        # isso a transformação pode amostrar o cabelo/rosto duas vezes.
        sy, sx = np.mgrid[:h, :w]
        arm = (
            np.clip((sx - 147) / 22, 0, 1) * (sy > 105 - 12 * (sx > 202)) * (sy < 164)
        )[:, :, None]
        still = sample(src * (1 - arm), y, x)
        src = src * arm
        for ax, ay, angle, extent in [(150, 129, -0.9, 35), (224, 128, 1.6, 29)]:
            angle = angle * flex * np.clip((x - ax) / extent, 0, 1)
            dx, dy = x - ax, y - ay
            x, y = (
                ax + np.cos(angle) * dx - np.sin(angle) * dy,
                ay + np.sin(angle) * dx + np.cos(angle) * dy,
            )
    a = sample(src, y, x)
    if still is not None:
        a += still
    a[:, :, :3] *= 255 / np.maximum(1, a[:, :, 3:])
    sp = Image.fromarray(np.clip(a, 0, 255).astype("uint8")).resize(
        (256, 256), Image.Resampling.LANCZOS
    )
    return register(sp, 0)


def register(sprite, left):
    a = np.array(sprite)
    a[a[:, :, 3] < 28] = 0
    labels, _ = nd.label(a[:, :, 3] >= 96, np.ones((3, 3)))
    sizes = np.bincount(labels.ravel())[1:]
    other = (labels > 0) & (labels != 1 + sizes.argmax())
    if other.sum() > 5:
        raise ValueError(("ilha de tinta", sizes))
    a[nd.binary_dilation(other) & ~((labels > 0) & ~other)] = 0
    sprite = Image.fromarray(a)
    out = Image.new("RGBA", (256, 256))
    out.paste(sprite, (left, 228 - sprite.getbbox()[3]))
    return out


def cell(skin, view, phrase, i, fit=1):
    if phrase == "idle" and (skin == "civil" or view == F):
        return painted_key(skin, view, True, i)
    if phrase == "basic" and skin == "civil" and view == R:
        return painted_key(skin, view, False, i)
    az, head = VIEWS[view]
    t = i * math.tau / 8
    s, c = math.sin(t), math.cos(t)
    attack = phrase == "basic"
    fast = phrase == "boost"
    gait = fast or phrase == "walk"
    e = [0.12, 0, 0.47, 1, 0.92, 0.63, 0.32, 0.08][i] if attack else 0
    lean = 2 + (9 if fast else 3 if gait else 0) + (10 * e if attack else 0)
    twist = -14 + 35 * e if attack else (8 if gait else 1.7) * c
    # Lente elevada só 7°: ver o pé livre passar pelo apoio em frente/costas.
    camera = tilt(7) @ turn(az)
    size = SIZE[skin]
    art = Cell(skin, camera * size, surface)
    shoulder = turn(twist) @ tilt(lean)
    hips = turn((-6 * c if gait else 0) - 6 * e)
    shift = np.array(
        [
            (1.8 if gait else 0.7) * s,
            -(1.5 if gait else 0.85) * math.cos(2 * t if gait else t),
            7 * e,
        ]
    )
    stern = np.array([0, -2, -1])

    def torso(p):
        return (np.asarray(p) - stern) @ shoulder.T + stern + shift

    def pelvis(p):
        return np.asarray(p) @ hips.T + shift

    y, z, rx, rz, ty = np.asarray(TORSO).T
    art.loft(1, "body", 0, torso(np.c_[0 * y, y - 32, z]), np.c_[rx * 1.075, rz], ty)
    for side in (-1, 1):
        au, av, ax, bx, hu, kv, toe, lx = angles(phrase, i, side, skin)
        sh = torso([side * 18.7, -45, 0])
        elbow = sh + shoulder @ direction(au, side * ax) * 25
        wrist = elbow + shoulder @ direction(av, side * bx) * 22
        hand = wrist + shoulder @ direction(av + 3, side * bx) * (7.4 if attack else 10)
        hip = pelvis([side * 9.2, 0, -1.5])
        knee = hip + hips @ direction(hu, side * lx) * 38
        ankle = knee + hips @ direction(kv, side * 0.065) * 35
        boot = ankle + hips @ direction(toe, side * 0.08) * 15
        for ch, tab, ident, part in [
            ([sh, elbow, wrist, hand], ARM_LOFT, 2, "arm"),
            ([hip, knee, ankle, boot], LEG_LOFT, 4, "leg"),
        ]:
            u, rx, rz, v = np.asarray(tab).T
            if part == "leg":
                # O sapato é uma peça rígida completa, não a ponta de um tubo afilado.
                use = u <= 2
                u, rx, rz, v = u[use], rx[use], rz[use], v[use]
            radii = np.c_[rx, rz] * (1 if skin == "civil" else 1.095)
            if part == "arm" and attack:
                radii[u >= 2.20] *= 1.14
            art.loft(
                ident + int(side > 0), part, side, stations(np.array(ch), u), radii, v
            )
        foot = shoe(skin, view, side)
        tr = math.sin(math.radians(az))
        pivot = (0.48 - 0.21 * tr, 0.30)
        art.stamp(
            foot,
            ankle,
            math.radians((82 - toe) * tr),
            13.5 if skin == "civil" else 16,
            pivot,
            8,
        )
        if attack and skin == "dominio" and side < 0:
            # Lâmina facetada na mesma mão/mesma profundidade, não uma faixa de FX no rosto.
            edge = turn(24 + 28 * (1 - e)) @ direction(149 - 63 * e, -0.16)
            start = (wrist + hand) * 0.5
            for dist, width in [
                ([-4, 1, 5, 6], [1.2, 1.9, 5, 1.8]),
                ([5.6, 10, 35, 48], [2.4, 3.4, 2.3, 0.2]),
            ]:
                metal = np.c_[width, np.asarray(width) * 0.46]
                art.loft(
                    7,
                    "body",
                    0,
                    start + np.array(dist)[:, None] * edge,
                    metal,
                    [0.295] * len(dist),
                )
            art.rgb[art.owner == 7] = np.clip(
                art.rgb[art.owner == 7] * 0.43 + np.array([150, 110, 48]), 0, 255
            )
    # Separar o tecido do membro mais distante sem inventar uma borda interna.
    far = np.isin(art.owner, (3, 5))
    shade = 1 - 0.16 * math.sin(math.radians(az))
    art.rgb[far] = (art.rgb[far] * shade).astype("uint8")
    # Cabeça rígida (óculos nunca interpolados entre perfis). Inclinação acompanha só o pescoço.
    ref = (
        ("contato" if i in (2, 3, 4, 5) else "guarda") if attack and view == R else None
    )
    neck = torso([0, -55, 1.4])
    art.face(
        head,
        neck,
        math.radians((lean * 0.19 - 1) * math.sin(math.radians(az))),
        30.5,
        face(view, ref),
    )
    im = art.finish()
    box = im.getbbox()
    # O volume foi construído ao redor da pelve. Um único fator para TODOS os
    # tempos/vistas; só registrar a sola em Y, jamais redimensionar uma bbox.
    k = 1.125 / fit
    w, h = (round((box[j + 2] - box[j]) * k) for j in (0, 1))
    sprite = im.crop(box).resize((w, h), Image.Resampling.LANCZOS)
    return register(sprite, round(128 + (box[0] - 128) * k))


def audit(im, rows):
    assert im.mode == "RGBA" and im.size == (2048, rows * 256) and rows <= 8
    for r in range(rows):
        seen = set()
        for i in range(8):
            tile = im.crop((i * 256, r * 256, i * 256 + 256, r * 256 + 256))
            l, t, h, b = tile.getbbox()
            a = np.asarray(tile)[:, :, 3]
            m = a >= 96
            assert (
                min(l, t, 256 - h, 256 - b) >= 16
                and b == 228
                and m.sum() > 2200
                and nd.label(m, np.ones((3, 3)))[1] == 1
            ), (r, i, tile.getbbox(), m.sum())
            seen.add(a.tobytes())
        assert len(seen) == 8, (r, "fase repetida")


def main():
    global SOURCES
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--fontes", type=Path)
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    SOURCES = args.fontes
    meta = {}
    for name, (skin, tracks) in PAGES.items():
        fit = 1.12 if name == "fio-dominio" else 1
        f = "restauro-" + name + ".png"
        path = DEST / f
        im = Image.new("RGBA", (2048, 256 * len(tracks)))
        for r, (v, p) in enumerate(tracks):
            for i in range(8):
                im.paste(cell(skin, v, p, i, fit), (256 * i, 256 * r))
        audit(im, len(tracks))
        stamp = pixel_stamp(im)
        if not args.check:
            im.save(path, compress_level=9)
        else:
            assert stamp == pixel_stamp(Image.open(path))
        meta[name] = {
            "skin": skin,
            "file": f,
            "stamp": stamp,
            "fit": round(fit * 1.073, 5),
            "lines": tracks,
        }
        print(name, stamp, flush=True)
    text = (
        "// Gerado por tools/restauro_chao.py; oito fases por linha.\nexport const GROUND_STRIPS = "
        + json.dumps(meta, ensure_ascii=False, indent=2)
        + ";\n"
    )
    if args.check:
        assert INDEX.read_text() == text
    else:
        INDEX.write_text(text)


if __name__ == "__main__":
    main()
