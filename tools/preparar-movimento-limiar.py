"""Duas pranchas opcionais do Limiar. Rig de recorte em coordenadas de peito;
nenhuma pose do Foco 1 ou do 2D é sobrescrita. --check não grava arquivos.
"""

import argparse
import json
import math
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw
from reserva_fluidos import civil_swimmer, mare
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


def kick(layer, length, beat, reach=1):
    # Eixo horizontal: tornozelo, joelho, quadril, ombro. A mão também muda
    # de altura na entrada na água; o tórax não gira com a ponta do pé.
    grid = []
    for y in (0, C - 22, C, C + 22, 2 * C):
        line = []
        for f, bend in ((-2, 0), (-0.63, 1), (-0.33, 0.38), (-0.02, 0), (0.38, 0), (0.70, 0.48), (2, 0)):
            x = round(C + f * length) if abs(f) < 2 else (0 if f < 0 else 2 * C)
            dy = beat * bend * length * 0.12 * reach
            line.append((x, y, x + abs(beat) * bend * length * 0.023, y - dy))
        grid.append(line)
    return warp(layer, grid)


def swimmer(skin, i):
    k = {'civil': 'civil', 'bio_forja': 'bio', 'dominio': 'dominio', 'mare': 'mare'}[skin]
    im = Image.open(ROOT / f'assets/sprites/player/nado-{k}.png').convert('RGBA')
    # Entrada, apoio, tração e recuperação.
    phase = int(i >= 2)
    im = im.crop((340 * phase, 0, 340 * (phase + 1), 120))
    if skin == 'civil':
        im = civil_swimmer(im, phase)
    scale = BASE[skin]['bodyPx'] * 0.92 / 216
    layer = place(im.resize((round(340 * scale), round(120 * scale)), LAN), (140 * scale, 67 * scale))
    beat = (-1, 0.45, 1, -0.4)[i]
    return rotate(kick(layer, 216 * scale, beat), (C, C), (3, 0, -3, 0)[i])


# Frações anatômicas (não retângulos de frame): pescoço/ombro, punho, quadril,
# borda interna da mão. As duas formas não herdam as articulações do humano.
RIG = {
    'civil': (0.24, 0.65, 0.56, 0.19),
    'bio_forja': (0.25, 0.64, 0.56, 0.21),
    'dominio': (0.27, 0.64, 0.57, 0.18),
    'mare': (0.26, 0.64, 0.57, 0.19),
}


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
    if skin in X10[1:]:
        if view == 'right':
            im = source(skin, 'bound' if skin == 'forma_veloz' else 'walk-right', 1)
        return piston(im, action, beat, skin == 'forma_veloz')
    w, h = im.size
    shoulder, wrist, hip, inner = RIG[skin]
    side = view == 'right'
    # De perfil o punho do braço próximo está à frente da cintura; preservar
    # parte do ombro no tronco cobre a junta quando o braço roda.
    cx, cy = 0.50 * w, shoulder * h
    legs = blank()
    core = im.copy()
    arms = []
    for hand in (1,) if side else (-1, 1):
        if side:
            # O braço civil de perfil termina no meio da coxa, não na borda da ficha.
            assert skin == 'civil'
            poly = [
                (0.09, 0.32),
                (0.24, 0.292),
                (0.47, 0.296),
                (0.585, 0.32),
                (0.59, 0.366),
                (0.48, 0.46),
                (0.437, 0.50),
                (0.49, 0.57),
                (0.51, 0.59),
                (0.635, 0.615),
                (0.638, 0.658),
                (0.57, 0.678),
                (0.39, 0.683),
                (0.35, 0.65),
                (0.34, 0.62),
                (0.22, 0.553),
                (0.15, 0.493),
                (0.12, 0.436),
            ]
            joint = (0.345 * w, 0.325 * h)

        else:
            poly = [
                (-0.08, shoulder + 0.03),
                (0.26, shoulder - 0.025),
                (0.32, shoulder + 0.035),
                (0.26, shoulder + 0.16),
                (inner, wrist - 0.12),
                (inner + 0.012, wrist - 0.045),
                (inner, wrist + 0.012),
                (-0.08, wrist + 0.04),
            ]
            if hand == 1:
                poly = [(1 - x, y) for x, y in poly]
            joint = ((0.26 if hand == -1 else 0.74) * w, (shoulder + 0.025) * h)
        mask = Image.new('L', im.size)
        ImageDraw.Draw(mask).polygon([(round(x * w), round(y * h)) for x, y in poly], fill=255)
        # A parte externa da máscara cruza o quadril. Não carregar tecido da
        # calça junto com a mão; separar a ilha do braço antes de movê-lo.
        rgba = np.asarray(im)
        area = (np.asarray(mask) > 0) & (rgba[:, :, 3] > 4)
        yy, xx = np.ogrid[:h, :w]
        if skin == 'civil':
            rgb = rgba[:, :, :3].astype(int)
            cloth = (yy > h * 0.49) & (rgb.min(2) > 62) & ((rgb.max(2) - rgb.min(2)) < 40)
            area &= ~cloth
        parts, _ = ndimage.label(area, np.ones((3, 3)))
        area = parts == (1 + np.bincount(parts.ravel())[1:].argmax())
        mask = Image.fromarray((area * 255).astype('uint8'))
        arm = im.copy()
        arm.putalpha(ImageChops.multiply(mask, im.getchannel('A')))
        socket = ((xx - joint[0]) / (h * 0.043)) ** 2 + ((yy - joint[1]) / (h * 0.045)) ** 2 < 1
        core.paste((0, 0, 0, 0), (0, 0), Image.fromarray(((area & ~socket) * 255).astype('uint8')))
        arms.append((arm, joint, hand))
    if side:
        # Reconstituir sob o braço, não deixar um buraco transparente no flanco.
        p = np.array(core)
        orig = np.asarray(im)
        for y in range(round(0.275 * h), round(0.69 * h)):
            left = round(
                w
                * np.interp(
                    y / h, [0.275, 0.32, 0.44, 0.51, 0.55, 0.69], [0.22, 0.15, 0.20, 0.21, 0.14, 0.15]
                )
            )
            p[y, :left] = 0
            # Amostra horizontal do mesmo tecido no flanco desocultado. A
            # opacidade original aqui inclui o braço, não o contorno da barriga.
            for x in range(left, round(w * 0.65)):
                src_x = round(w * (0.64 + 0.105 * (x - left) / (0.65 * w - left)))
                rgba = orig[y, src_x].copy()
                rgba[:3] = np.rint(rgba[:3] * (0.74 + 0.24 * min(1, (x - left) / 6)))
                if x == left:
                    rgba[:3] //= 2
                p[y, x] = rgba
        core = Image.fromarray(p)
    if side and action == 'cruise':
        # Arrancada X10: o perfil vem do operador em pé, NÃO do nadador.
        # Cabeça nivelada, mão guia no curso, joelho que recolhe atrás do quadril.
        joint = arms[0][1]
        arm = arms[0][0]
        neck = round(0.274 * h)
        knee = round(0.737 * h)
        torso = place(core.crop((0, neck - 1, w, knee + 2)), (joint[0], joint[1] - neck + 1))
        shin = place(core.crop((0, knee - 1, w, h)), (joint[0], joint[1] - knee + 1))
        hinge = (C + 0.34 * w - joint[0], C + knee - joint[1])
        rear = rotate(shin, hinge, -20 - beat * 14)
        rear.alpha_composite(torso)
        layer = rotate(rear, (C, C), -59 - beat * 6)
        head = place(im.crop((0, 0, w, neck + 1)), (0.5 * w, neck - 2), (C + 0.047 * h, C - 0.022 * h))
        layer.alpha_composite(rotate(head, (C, C), beat * 3))
        layer.alpha_composite(rotate(place(arm, joint), (C, C), 77 + beat * 10))
        return place(layer, (C - 32, C + 6))
    proj, legproj, spread, knee = {
        'scull': (0.95, 0.83, 30, 10),
        'pull': (0.74, 0.55, 62, 13),
        'hover': (0.99, 0.81, 20, 9),
        'cruise': (0.78, 0.62, 43, 13),
        'jab': (1, 1, 9, 0),
    }[action]
    if action == 'jab' and beat > 0:
        proj = 1 - 0.045 * beat
    waist = round(hip * h)
    # Quadril e joelhos continuam ligados; cada perna tem seu próprio batimento.
    members = [(0, w)] if side else [(0, round(w / 2)), (round(w / 2), w)]
    for n, (left, right) in enumerate(members):
        leg = core.crop((left, waist, right, h))
        pivot = (C + left - cx + leg.width * 0.5, C + (waist - cy) * proj)
        leg = leg.resize((leg.width, max(1, round(leg.height * legproj))), LAN)
        l = place(leg, (leg.width * 0.5, 2), pivot)
        ang = (knee * (0.4 + beat * (1 if n else -1))) * (1 if side or n else -1)
        legs.alpha_composite(rotate(l, pivot, ang))
    torso = core.crop((0, 0, w, waist + 2))
    chest = round(cy)
    # Escorço abaixo do pescoço, não uma escala vertical no sprite inteiro.
    top = torso.crop((0, 0, w, chest))
    body = torso.crop((0, chest, w, torso.height))
    legs.alpha_composite(place(body.resize((w, max(1, round(body.height * proj))), LAN), (cx, 0)))
    legs.alpha_composite(place(top, (cx, chest)))
    for arm, joint, hand in arms:
        fulcrum = (C + joint[0] - cx, C + (joint[1] - cy) * proj)
        if action == 'jab':
            angle = (26 + beat * (69 if side else 15)) if hand == 1 else -(18 - beat * 11)
            if not side and hand == 1:
                # Antebraço projetado na direção do olhar: recolher a palma
                # em vez de bater de lado nas vistas axiais.
                crop = arm.getbbox()
                part = arm.crop(crop)
                length = 1 - max(0, beat) * 0.46
                arm = Image.new('RGBA', im.size)
                arm.paste(part.resize((part.width, round(part.height * length)), LAN), crop[:2])
        elif action == 'cruise' and not side:
            guide = -1 if view == 'back' else 1
            angle = hand * (149 + beat * 8 if hand == guide else 34 - beat * 14)
        else:
            angle = hand * (spread + (beat * hand) * (21 if action == 'pull' else 11))
        if side and action in ('hover', 'cruise'):
            angle = -angle
        legs.alpha_composite(rotate(place(arm, joint, fulcrum), fulcrum, angle))
    return legs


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


def strip(images, *, ground=False):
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
    return cells, round(1 / k, 6), round((C - base) / PPM, 5) if not ground else 0


def build(name):
    cells = []
    actors = {}

    def add(skin, key, poses):
        assert key not in actors.setdefault(skin, {})
        line, fit, y = strip(poses, ground=key.startswith('jab-'))
        actors[skin][key] = [len(cells), len(line), fit, y]
        cells.extend(line)

    if name == 'vetor':
        for skin in X10:
            for view in VIEWS:
                for action in ('hover', 'cruise'):
                    if skin != 'civil' and action == 'cruise' and view == 'right':
                        poses = [beast_side(skin, action, i) for i in range(3)]
                    else:
                        poses = [axial(skin, view, action, b) for b in (-1, 0, 1)]
                    add(skin, action + '-' + view, poses)
        for view in VIEWS:
            add('civil', 'jab-' + view, [axial('civil', view, 'jab', b) for b in (-0.25, 0.3, 1)])
    else:
        for skin in X10 + SUITS:
            if skin == 'mare':
                for view, beat in [
                    ('front', [0, 4]),
                    ('back', [1, 5]),
                    ('right', [0, 2, 4, 6]),
                    ('backRight', [1, 3, 5, 7]),
                ]:
                    for clip, stem in [('swim', 'pull')] + (
                        [('tread', 'scull')] if view in ('front', 'back') else []
                    ):
                        line, fit = mare(clip, view, beat)
                        actors.setdefault(skin, {})[stem + '-' + view] = [
                            len(cells),
                            len(line),
                            fit,
                            round(-(FOOT - 128) * fit / PPM, 5),
                        ]
                        cells.extend(line)
                continue
            for view in ('front', 'back'):
                add(skin, 'pull-' + view, [axial(skin, view, 'pull', b) for b in (-1, 1)])
                if skin in SUITS:
                    poses = [axial(skin, view, 'scull', b) for b in (-1, 1)]
                    add(skin, 'scull-' + view, poses)
            add(
                skin,
                'pull-right',
                [beast_side(skin, 'water', i) if skin in X10[1:] else swimmer(skin, i) for i in range(4)],
            )
    rows = math.ceil(len(cells) / 8)
    assert rows <= 8
    atlas = Image.new('RGBA', (CELL * 8, CELL * rows))
    for i, c in enumerate(cells):
        atlas.paste(c, (CELL * (i % 8), CELL * (i // 8)))
    return atlas, {'rows': rows, 'count': len(cells), 'actors': actors}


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
