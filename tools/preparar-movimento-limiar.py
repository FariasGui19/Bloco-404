"""Duas pranchas opcionais do Limiar. Rig de recorte em coordenadas de peito;
nenhuma pose do Foco 1 ou do 2D é sobrescrita. --check não grava arquivos.
"""

import argparse
import json
import math
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image
from reserva_fluidos import air, mare, samples, water_skin
from rig_fluidos import pixel_stamp
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'assets/sprites/limiar-entidades'
INDEX = ROOT / 'js/dimension/motion-strips.js'
BASE = json.loads(
    (ROOT / 'js/dimension/sprite-strips.js').read_text().split('STRIPS = ')[1].replace(',\n};', '\n}')
)
CELL, FOOT, GUARD, PPM = 256, 228, 16, 96
C = 240  # peito/centro de massa do recorte antes do registro
BIC, LAN = Image.Resampling.BICUBIC, Image.Resampling.LANCZOS
X10 = ('civil', 'forma_veloz', 'forma_bruta')
SUITS = ('bio_forja', 'dominio', 'mare')
VIEWS = ('front', 'back', 'right')


def blank():
    return Image.new('RGBA', (C * 2, C * 2))


def place(im, point, origin=(C, C)):
    out = blank()
    out.alpha_composite(im, tuple(round(a - b) for a, b in zip(origin, point)))
    return out


@lru_cache(None)
def sheet(skin):
    return Image.open(DEST / f'{skin}.png').convert('RGBA')


def source(skin, strip, i):
    start, length = BASE[skin]['strips'][strip]
    assert 0 <= i < length
    x, y = (start + i) % 8 * CELL, (start + i) // 8 * CELL
    im = sheet(skin).crop((x, y, x + CELL, y + CELL))
    # Reconstruir a unidade física, não normalizar a altura pela bbox da pose.
    k = BASE[skin]['fit'].get(strip, 1)
    im = im.crop(im.getbbox())
    return im.resize(tuple(round(v * k) for v in im.size), LAN) if k != 1 else im


def rotate(layer, point, angle):
    return layer.rotate(angle, resample=BIC, center=point)


def warp(im, grid):
    """Malha inversa bicúbica. Cabeça e tórax não acompanham a flexão do joelho."""
    mesh = []
    for j in range(len(grid) - 1):
        for i in range(len(grid[0]) - 1):
            pts = [grid[y][x] for x, y in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))]
            mesh.append(((pts[0][0], pts[0][1], pts[2][0], pts[2][1]), tuple(v for p in pts for v in p[2:])))
    return im.transform(im.size, Image.Transform.MESH, mesh, resample=BIC)


def piston(im, action, beat, cat):
    # Garras, cauda e marreta se sobrepõem ao corpo. Aqui o contorno tem
    # topologia contínua: dobrar a malha sem recortar nem duplicar a arma.
    w, h = im.size
    layer = place(im, (0.5 * w, 0.38 * h))
    reach, lift, tuck = {
        'hover': (0.055, 0.07, 0.08),
        'cruise': (0.13, 0.16, 0.20),
        'pull': (0.19, 0.22, 0.31),
    }[action]
    mesh = []
    for v in (-2, 0, 0.25, 0.42, 0.60, 0.79, 1, 1.4, 2):
        y = round(C + (v - 0.38) * h) if abs(v) < 2 else (0 if v < 0 else 2 * C)
        line = []
        for u in (-2, -0.66, -0.41, -0.24, 0, 0.24, 0.41, 0.66, 2):
            x = round(C + u * w) if abs(u) < 2 else (0 if u < 0 else 2 * C)
            f = min(1, max(0, (v - 0.35) * 2.2)) if abs(v) < 2 and abs(u) < 2 else 0
            side = min(1, abs(u) * 2.05)
            sign = -1 if u < 0 else 1
            dx = f * sign * side * (reach + beat * sign * 0.052) * w
            dy = f * (lift * side + (1 - side) * tuck + beat * sign * side * (0.09 if cat else 0.065)) * h
            line.append((x, y, x - dx, y + dy))
        mesh.append(line)
    return warp(layer, mesh)


def axial(skin, view, action, beat):
    idx = int(view == 'back') * 2 + int(view == 'right')
    im = source(
        skin, 'walk-' + view if skin == 'forma_veloz' else 'views', 0 if skin == 'forma_veloz' else idx
    )
    assert skin in X10[1:]
    if view == 'right':
        im = source(skin, 'bound' if skin == 'forma_veloz' else 'walk-right', 1)
    return piston(im, action, beat, skin == 'forma_veloz')


def beast_side(skin, action, i):
    cat = skin == 'forma_veloz'
    # Uma atitude por meio, não um loop de caminhada no ar. Garras remam;
    # pistões recolhem os joelhos.
    im = source(skin, 'bound' if cat else 'walk-right', (2 if action == 'water' else 0) if cat else 1)
    w, h = im.size
    layer = place(im, (0.52 * w, 0.49 * h))
    beat = (-1, 0, 1, -0.4)[i]
    mesh = []
    for q in (-2, -0.48, -0.13, 0.12, 0.38, 0.57, 2):
        y = round(C + q * h) if abs(q) < 2 else (0 if q < 0 else 2 * C)
        line = []
        for f in (-2, -0.37, 0, 0.32, 2):
            x = round(C + f * w) if abs(f) < 2 else (0 if f < 0 else 2 * C)
            weight = max(0, min(1, (q + 0.07) * 2.4)) if abs(q) < 2 and abs(f) < 2 else 0
            sign = 1 if f > 0 else -1
            dx = weight * (sign * beat * 0.14 + (0.03 if cat else -0.10)) * w
            dy = weight * (-0.10 + sign * beat * 0.07) * h
            line.append((x, y, x - dx, y - dy))
        mesh.append(line)
    angle = (-14 if cat else -29) if action == 'water' else (-6 if cat else -18)
    return rotate(warp(layer, mesh), (C, C), angle + beat * 3)


def strip(images):
    boxes = [im.getbbox() for im in images]
    assert all(boxes)
    base = max(b[3] for b in boxes)
    # Um pivô e uma escala para toda a sequência, compensados em metros.
    # Sem recentrar quadro a quadro, inclusive no golpe.
    k = min(
        1,
        (CELL / 2 - GUARD - 2) / max(max(C - b[0], b[2] - C) for b in boxes),
        (FOOT - GUARD - 2) / (base - min(b[1] for b in boxes)),
    )
    cells = []
    for im, b in zip(images, boxes):
        part = im.crop(b)
        part = part.resize(tuple(max(1, round(v * k)) for v in part.size), LAN)
        tile = Image.new('RGBA', (CELL, CELL))
        tile.paste(part, (round(128 + (b[0] - C) * k), round(FOOT + (b[1] - base) * k)))
        rgba = np.array(tile)
        a = rgba[:, :, 3]
        labels, _ = ndimage.label(a >= 96, np.ones((3, 3)))
        valid = np.bincount(labels.ravel()) >= 4
        valid[0] = False
        visible = valid[labels]
        rgba[
            (~ndimage.binary_dilation(visible, np.ones((3, 3)), iterations=2))
            | ((labels > 0) & ~visible)
            | (a < 8)
        ] = 0
        tile = Image.fromarray(rgba)
        x, y, r, b = tile.getbbox()
        assert min(x, y, CELL - r, CELL - b) >= GUARD
        cells.append(tile)
    return cells, round(1 / k, 6), round((C - base) / PPM, 5)


def build(name):
    cells = []
    actors = {}

    def add(skin, key, poses):
        assert key not in actors.setdefault(skin, {})
        line, fit, y = strip(poses)
        actors[skin][key] = [len(cells), len(line), fit, y]
        cells.extend(line)

    def reserve(skin, key, pair, dy):
        line, fit = pair
        actors.setdefault(skin, {})[key] = [len(cells), len(line), fit, round(dy * fit, 5)]
        cells.extend(line)

    if name == 'vetor':
        for skin in X10:
            for view in VIEWS:
                for action in ('hover', 'cruise'):
                    if skin == 'civil':
                        reserve(
                            skin,
                            action + '-' + view,
                            air('hover' if action == 'hover' else 'flight', view, [0, 3, 6]),
                            -(FOOT - 128) / PPM,
                        )
                        continue
                    if action == 'cruise' and view == 'right':
                        poses = [beast_side(skin, action, i) for i in range(3)]
                    else:
                        poses = [axial(skin, view, action, b) for b in (-1, 0, 1)]
                    add(skin, action + '-' + view, poses)
        for view in VIEWS:
            reserve('civil', 'jab-' + view, samples('pulso-civil', 'basic', view, [0, 2, 3]), 0)
    else:
        for skin in X10 + SUITS:
            if skin == 'mare':
                for view, beat in [
                    ('front', [0, 4]),
                    ('back', [1, 5]),
                    ('right', [0, 2, 4, 6]),
                    ('backRight', [1, 5]),
                ]:
                    reserve(skin, 'pull-' + view, mare('swim', view, beat), -(FOOT - 128) / PPM)
                for view in VIEWS:
                    reserve(skin, 'scull-' + view, mare('tread', view, [1, 5]), -(FOOT - 128) / PPM)
            elif skin in X10[1:]:
                for view in ('front', 'back'):
                    add(skin, 'pull-' + view, [axial(skin, view, 'pull', b) for b in (-1, 1)])
                add(skin, 'pull-right', [beast_side(skin, 'water', i) for i in range(4)])
            else:
                # As duas boias equipadas estão na base, já residente. Estes
                # quatro lugares passam a servir azimutes, não braços recortados.
                angles = VIEWS + (('frontRight', 'backRight') if skin == 'civil' else ('backRight',))
                for view in angles:
                    beats = [0, 2, 4, 6] if view == 'right' else [0, 4]
                    reserve(skin, 'pull-' + view, water_skin(skin, view, beats), -(FOOT - 128) / PPM)
    rows = math.ceil(len(cells) / 8)
    assert rows <= 8
    atlas = Image.new('RGBA', (CELL * 8, CELL * rows))
    for i, c in enumerate(cells):
        atlas.paste(c, (CELL * (i % 8), CELL * (i // 8)))
    return atlas, {'rows': rows, 'count': len(cells), 'actors': actors, 'stamp': pixel_stamp(atlas)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    check = parser.parse_args().check
    pages = {}
    for name in ('vetor', 'corrente'):
        im, pages[name] = build(name)
        file = DEST / (name + '.png')
        if check:
            assert Image.open(file).mode == 'RGBA' and np.array_equal(
                np.asarray(im), np.asarray(Image.open(file))
            ), file
        else:
            im.save(file, optimize=True)
        print(f'{name}: {pages[name]["count"]} células RGBA · {im.width}×{im.height}')
    js = (
        '// Gerado por tools/preparar-movimento-limiar.py: [início, quadros, fit, deslocamento em metros].\nexport const MOTION_STRIPS = '
        + json.dumps(pages, separators=(',', ':'))
        + ';\n'
    )
    if check:
        assert INDEX.read_text() == js
    else:
        INDEX.write_text(js)


if __name__ == '__main__':
    main()
