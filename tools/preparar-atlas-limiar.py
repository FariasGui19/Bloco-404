"""Empacota somente os atores 3D do Limiar. Python + Pillow, NumPy e SciPy.
--check compara pixels e índice sem gravar. Nenhuma entrada do 2D é modificada.
"""

import argparse
import json
from functools import lru_cache
from pathlib import Path
from statistics import median

import numpy as np
from bio_arte import SOURCE_BIO, SOURCE_MARE, disc_mask, load_frames, remove_magenta
from PIL import Image, ImageChops, ImageDraw
from reserva_fluidos import civil_swimmer, mare
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[1]
PLAYER = ROOT / 'assets/sprites/player'
RAW = ROOT / 'assets/source-art'
DEST = ROOT / 'assets/sprites/limiar-entidades'
INDEX = ROOT / 'js/dimension/sprite-strips.js'
CELL, FOOT, GUTTER, PPM = 256, 228, 16, 96
# Altura de referência da SILHUETA, não da célula transparente. 96 texels/metro.
HEIGHT = {
    'civil': 175,
    'forma_bruta': 226,
    'forma_veloz': 146,
    'bio_forja': 186,
    'dominio': 182,
    'mare': 175,
    'nexo': 170,
}
CONNECTED = np.ones((3, 3), bool)
CUTOFF = 96  # mesmo corte de visibilidade do material; não binariza as bordas


@lru_cache(maxsize=3)
def source(name):
    if name.startswith('quebra-'):
        rgb = np.asarray(Image.open(RAW / 'nucleo' / (name + '.png')).convert('RGB'))
        return Image.fromarray(remove_magenta(rgb))
    return Image.open(PLAYER / (name + '.png')).convert('RGBA')


def matte(im):
    # Poeira de compressão quase transparente não pode definir bbox/pivô.
    # Entre o piso e o teto conserva a cobertura, inclusive luz pintada.
    im.putalpha(im.getchannel('A').point(lambda a: max(0, min(255, round((a - 12) * 255 / 234)))))
    return im


@lru_cache(maxsize=2)
def separate_row(name, cols, rows, row):
    """Quadros irregulares: uma peça pertence INTEIRA a uma pose.

    Um corte vertical é impossível no Q: o flanco da criatura e a luz da
    montagem humana ocupam algumas das mesmas colunas em alturas diferentes.
    Separe os corpos; atribua peças soltas (botas Bio, faíscas) ao corpo mais
    próximo por maioria de área. Preserva o Y da ficha para o registro dos pés.
    """
    src = source(name)
    w, h = src.size
    im = matte(src.crop((0, round(row * h / rows), w, round((row + 1) * h / rows))))
    pixels = np.asarray(im)
    labels, _ = nd.label(pixels[:, :, 3] > 0, structure=CONNECTED)
    mass = np.bincount(labels.ravel())
    bodies = np.argsort(mass[1:])[-cols:] + 1
    centers = nd.center_of_mass(pixels[:, :, 3], labels, bodies)
    bodies = bodies[np.argsort([p[1] for p in centers])]
    if min(mass[bodies]) < max(mass[bodies]) * 0.18:
        raise ValueError(f'{name}: corpo ausente ou colado na linha {row}')
    seeds = np.zeros(len(mass), dtype=np.uint8)
    seeds[bodies] = np.arange(1, cols + 1)
    owners = seeds[labels]
    yy, xx = nd.distance_transform_edt(owners == 0, return_distances=False, return_indices=True)
    nearest = owners[yy, xx] - 1
    votes = np.bincount((labels * cols + nearest).ravel(), minlength=len(mass) * cols)
    parts = votes.reshape(-1, cols).argmax(axis=1)[labels]
    result = []
    for col in range(cols):
        alpha = np.where(parts == col, pixels[:, :, 3], 0).astype('uint8')
        x, _, right, _ = Image.fromarray(alpha).getbbox()
        p = im.crop((x, 0, right, im.height))
        p.putalpha(Image.fromarray(alpha[:, x:right]))
        result.append(p)
    return result


@lru_cache(maxsize=3)
def recovered_fx(name):
    """Recupera o original: as células 320/276 cortavam o topo destes jatos."""
    frames = load_frames(name + '.png', 4, source=SOURCE_BIO if name == 'bio-propulsor' else SOURCE_MARE)
    if name == 'mare-ult-vortice':
        frames[2] = disc_mask(frames[2], feather=0.16)
    if name == 'mare-propulsor-costas':
        # Na arte bruta a lâmina de água termina numa linha do painel. Dissolver
        # só a água na borda inferior/lateral; não mascarar cabelo nem botas.
        for frame in frames[1:]:
            r, g, b = frame[:, :, :3].astype(np.int16).transpose(2, 0, 1)
            h, w = r.shape
            y, x = np.ogrid[:h, :w]
            fade = np.clip(np.minimum((h - 1 - y) / (0.12 * h), np.minimum(x, w - 1 - x) / (0.10 * w)), 0, 1)
            water = (g > 120) & (b > 125) & (y > h * 0.55)
            frame[:, :, 3] = np.rint(frame[:, :, 3] * np.where(water, fade, 1))
    return [matte(Image.fromarray(f)) for f in frames]


def source_frame(name, cols, rows, col, row):
    if name.startswith('fx:'):
        return recovered_fx(name[3:])[col]
    if name in ('player-10x-q', 'player-bio-ataque-frontal', 'player-mare-q') or name.startswith('quebra-'):
        return separate_row(name, cols, rows, row)[col]
    src = source(name)
    w, h = src.size
    ys = [0, 580, h] if name == 'player-sheet' else [round(i * h / rows) for i in range(rows + 1)]
    im = matte(src.crop((round(col * w / cols), ys[row], round((col + 1) * w / cols), ys[row + 1])))
    if name == 'nado-civil':
        im = civil_swimmer(im, col)
    if name == 'player-t-nucleo' and col == 2:
        # O cilindro tem duas paredes planas e glifos soltos. Conservar o anel
        # superior e a figura que ele envolve, não um painel verde de altura cheia.
        x0, y0, x1, y1 = im.getbbox()
        p = np.array(im)
        y, x = np.ogrid[: im.height, : im.width]
        u, v = (x - x0) / (x1 - x0), (y - y0) / (y1 - y0)
        rim = 0.17 + 0.14 * np.sqrt(np.maximum(0, 1 - (2 * u - 1) ** 2))
        half = np.interp(v[:, 0], [0.25, 0.40, 0.60, 0.75, 1], [0.20, 0.27, 0.235, 0.17, 0.20])[:, None]
        mask = np.maximum(np.clip((rim - v) * 75, 0, 1), np.clip((half - abs(u - 0.5)) * 80, 0, 1))
        p[:, :, 3] = np.rint(p[:, :, 3] * mask)
        im = Image.fromarray(p)
    if name == 'player-sheet':
        # A sombra de contato é 3D. Só remover a elipse acromática sob o sapato.
        p = np.array(im)
        r, g, b = p[:, :, :3].astype(np.int16).transpose(2, 0, 1)
        bottom = im.getchannel('A').point(lambda a: 255 if a >= CUTOFF else 0).getbbox()[3]
        shadow = (
            (np.arange(im.height)[:, None] >= bottom - 50)
            & (g >= 55)
            & (g <= 99)
            & (g <= r + 1)
            & (g <= b)
            & (np.maximum(r, b) - np.minimum(r, g) < 12)
        )
        p[shadow] = 0
        im = Image.fromarray(p)
    return im


def cleaned(im, *, single=False):
    # Na densidade FINAL: não confundir uma marreta, vapor ou cabo desenhado
    # com lixo de 1–3 texels. Manter a cobertura parcial no contorno sobrevivente.
    p = np.array(im)
    alpha = p[:, :, 3]
    labels, n = nd.label(alpha >= CUTOFF, structure=CONNECTED)
    if not n:
        raise ValueError('célula sem silhueta')
    mass = np.bincount(labels.ravel())
    valid = mass >= 4
    valid[0] = False
    if single:
        valid[:] = False
        valid[1 + mass[1:].argmax()] = True
    visible = valid[labels]
    edge = nd.binary_dilation(visible, structure=CONNECTED, iterations=2)
    p[(~edge) | ((labels > 0) & ~visible) | (alpha < 5)] = 0
    return Image.fromarray(p)


def stance(im, box):
    # Registro no tronco, não na largura da arma nem no braço que avança.
    x, y, r, b = box
    h = b - y
    band = np.asarray(im)[round(y + h * 0.36) : round(y + h * 0.54), x:r, 3]
    _, xs = np.where(band >= 150)
    return x + float(np.median(xs)) if len(xs) else (x + r) / 2


class Atlas:
    def __init__(self):
        self.skins = {}
        self.fit = {}

    def add(self, skin, key, line, zoom=1):
        strips = self.skins.setdefault(skin, {})
        if not line or key in strips:
            raise ValueError((skin, key))
        for i, im in enumerate(line):
            b = im.getbbox()
            if not b or min(b[0], b[1], CELL - b[2], CELL - b[3]) < GUTTER:
                raise ValueError(f'{skin}/{key}/{i}: invadiu a guarda {b}')
        strips[key] = line
        if zoom > 1.00001:
            self.fit.setdefault(skin, {})[key] = round(zoom, 6)

    def strip(
        self,
        skin,
        key,
        file,
        cols=4,
        rows=1,
        row=0,
        seq=None,
        *,
        ref=None,
        target=None,
        foot=None,
        pivot='grid',
    ):
        frames = [source_frame(file, cols, rows, i, row) for i in (range(cols) if seq is None else seq)]
        boxes = [im.getbbox() for im in frames]
        ink = [im.getchannel('A').point(lambda a: 255 if a >= CUTOFF else 0).getbbox() for im in frames]
        if not all(ink):
            raise ValueError(f'{file}: quadro vazio')
        # Uma calibração por faixa. Um ataque que agacha NÃO cresce para
        # preencher a célula; um jato longo NÃO encolhe o corpo só naquele beat.
        intended = (target or HEIGHT[skin]) / (ref or median(b[3] - b[1] for b in ink))
        factor = intended
        pivots = []
        for im, b, core in zip(frames, boxes, ink):
            cx = (
                im.width / 2
                if pivot == 'grid'
                else stance(im, core)
                if pivot == 'stance'
                else (core[0] + core[2]) / 2
                if pivot == 'center'
                else float(pivot)
            )
            base = core[3] if foot is None else foot
            pivots.append((cx, base))
            for reach, room in [
                (max(cx - b[0], b[2] - cx), CELL / 2 - GUTTER - 1),
                (base - b[1], FOOT - GUTTER - 1),
                (b[3] - base, CELL - FOOT - GUTTER - 1),
            ]:
                if reach > 0:
                    factor = min(factor, room / reach)
        line = []
        for im, b, (cx, base) in zip(frames, boxes, pivots):
            body = im.crop(b)
            body = body.resize(tuple(max(1, round(s * factor)) for s in body.size), Image.Resampling.LANCZOS)
            out = Image.new('RGBA', (CELL, CELL))
            xy = round(CELL / 2 + (b[0] - cx) * factor), round(FOOT + (b[1] - base) * factor)
            out.paste(body, xy)
            line.append(cleaned(out))
        self.add(skin, key, line, intended / factor)


def flight_pose(src, rear, beat, glide):
    # Máscaras no referencial anatômico do modelo frontal/traseiro (84 unidades
    # do tênis à cabeça), aplicadas à NOVA arte, nunca ao atlas antigo ampliado.
    h = src.getbbox()[3] - src.getbbox()[1]
    sx = lambda x: round(CELL / 2 + (x - 64) * h / 84)
    sy = lambda y: round(FOOT + (y - 116) * h / 84)
    dy = 3 if rear else 0
    out = Image.new('RGBA', src.size)
    core = src.copy()
    left = [
        (50, 52 + dy),
        (55, 52 + dy),
        (57, 57 + dy),
        (54, 63 + dy),
        (53, 73),
        (52, 79),
        (54, 86),
        (47, 88),
        (44, 81),
        (45, 62),
    ]
    for side in (-1, 1):
        mask = Image.new('L', src.size)
        ImageDraw.Draw(mask).polygon([(sx(x if side < 0 else 128 - x), sy(y)) for x, y in left], fill=255)
        arm = src.copy()
        arm.putalpha(ImageChops.multiply(src.getchannel('A'), mask))
        core.paste((0, 0, 0, 0), (0, 0), mask)
        angle = side * ((150 if side < 0 else 33) if glide else 24) + (0, 3, 0, -3)[beat]
        arm = arm.rotate(
            angle, center=(sx(54 if side < 0 else 74), sy(56 + dy)), resample=Image.Resampling.BICUBIC
        )
        out.alpha_composite(arm)
    hip = 89
    for side, (x0, x1) in enumerate([(41, 64), (64, 87)]):
        leg = src.crop((sx(x0), sy(hip), sx(x1), FOOT + 1))
        high = (14 if glide else 23) + (0, 1, 0, -1)[(beat + 2 * side) % 4] - side * 2
        leg = leg.resize((leg.width, round(high * h / 84)), Image.Resampling.LANCZOS)
        out.alpha_composite(leg, (sx(x0 + (1 if side == 0 else -1)), sy(hip - 1)))
    mask = Image.new('L', src.size)
    path = [
        (0, 0),
        (128, 0),
        (128, 52 + dy),
        (71, 54 + dy),
        (73, 60 + dy),
        (71, 72),
        (74, 84),
        (75, hip),
        (52, hip),
        (54, 78),
        (55, 69),
        (55, 60 + dy),
        (56, 54 + dy),
        (0, 52 + dy),
    ]
    ImageDraw.Draw(mask).polygon([(sx(x), sy(y)) for x, y in path], fill=255)
    core.putalpha(ImageChops.multiply(core.getchannel('A'), mask))
    out.alpha_composite(core.crop((0, 0, CELL, sy(hip))))
    return cleaned(out, single=True)


def collect():
    atlas = Atlas()
    strip = atlas.strip

    def views(skin, file, rows=2):
        strip(skin, 'views', file, rows=rows, pivot='stance')
        if skin in ('civil', 'dominio', 'mare'):
            # A quarta coluna dessas fontes também olha à direita. No contrato
            # de saída é SEMPRE esquerda; o passo esquerdo civil já é autêntico.
            line = atlas.skins[skin]['views']
            line[3] = line[3].transpose(Image.Transpose.FLIP_LEFT_RIGHT)

    def swimmer(skin, name):
        # Registro nativo: pés x14, centro da cabeça x230, eixo do corpo y68.
        # A mão que estende não reposiciona o corpo para o meio da nova bbox.
        strip(skin, 'stroke', 'nado-' + name, 2, ref=216, target=HEIGHT[skin] * 0.92, pivot=130, foot=96)

    views('civil', 'player-sheet')
    strip('civil', 'steps', 'player-sheet', rows=2, row=1, pivot='stance')
    for name, i in [('front', 0), ('back', 2)]:
        for key in ('hover', 'glide'):
            atlas.add(
                'civil',
                key + '-' + name,
                [
                    flight_pose(atlas.skins['civil']['views'][i], i == 2, beat, key == 'glide')
                    for beat in range(4)
                ],
            )
    swimmer('civil', 'civil')
    strip('civil', 'bracelet', 'player-t-nucleo', foot=276, ref=249)
    strip('civil', 'pulse', 'player-10x-q', foot=662, pivot='stance', ref=481)
    strip('civil', 'echo', 'player-10x-r', seq=[0, 1, 1, 0], foot=662, pivot='stance', ref=481)

    for skin, title in [('bio_forja', 'bio'), ('dominio', 'dominio'), ('mare', 'mare')]:
        views(skin, 'player-' + ('bio-forja' if title == 'bio' else title) + '-lvl1')
        walk, hit = {
            'bio': (
                ['bio-frente-andar-0314', 'bio-andar-lateral-0315', 'bio-andar-costas-0315'],
                ['player-bio-ataque-frontal', 'player-bio-ataque-lateral', 'player-bio-ataque-costas'],
            ),
            'dominio': (
                ['dominio-andar-frente-0316', 'dominio-andar-lateral-0317', 'dominio-andar-costas-0317'],
                ['dominio-ataque-frente-0317', 'dominio-ataque-lateral-0316', 'dominio-ataque-costas-0317'],
            ),
            'mare': (
                ['mare-andar-' + d + '-0318' for d in ['frente', 'lateral', 'costas']],
                ['mare-ataque-' + d + '-0318' for d in ['frente', 'lateral', 'costas']],
            ),
        }[title]
        for d, w, h in zip(['front', 'right', 'back'], walk, hit):
            strip(skin, 'walk-' + d, w)
            if h.endswith('frontal'):
                strip(skin, 'hit-' + d, h, 9, seq=[0, 2, 3, 5, 7, 8], foot=759, ref=683, pivot='stance')
            else:
                strip(skin, 'hit-' + d, h, ref=230 if title == 'bio' else None)
        strip(skin, 'transform', 'player-t-' + title, foot=276, ref=249)
        if skin == 'mare':
            atlas.add(skin, 'stroke', *mare('swim', 'right', [0, 4]))
        else:
            swimmer(skin, title)

    strip('bio_forja', 'boost', 'fx:bio-propulsor', ref=448, pivot='center')
    strip('bio_forja', 'diagnose', 'player-bio-ult-cabos', foot=276, ref=230)
    strip('bio_forja', 'signature', 'player-bio-ult-propulsores', foot=276, ref=230)
    strip('dominio', 'read-views', 'player-dominio-r', rows=2, row=1, ref=383)
    strip('dominio', 'signature', 'player-dominio-ult-lamina', foot=276, ref=249)
    strip('mare', 'sonar', 'player-mare-ult-sonar', foot=276, ref=249)
    strip('mare', 'signature', 'fx:mare-ult-vortice', ref=417, pivot='center')
    strip('mare', 'boost', 'player-mare-q', rows=2, ref=380, pivot='center')
    strip('mare', 'boost-back', 'fx:mare-propulsor-costas', ref=434, pivot='center')
    for key, clip, view, beats in [
        ('dive', 'dive', 'right', [1, 5]),
        ('surge', 'surge', 'right', [2, 6]),
        ('stroke-quarter', 'swim', 'backRight', [1]),
        ('stroke-quarter-b', 'swim', 'backRight', [5]),
        ('tread-back', 'tread', 'back', [0, 4]),
        ('stroke-front', 'swim', 'front', [0, 4]),
        ('stroke-back', 'swim', 'back', [0, 4]),
        ('float', 'tread', 'front', [1, 5]),
    ]:
        atlas.add('mare', key, *mare(clip, view, beats))

    v = 'forma_veloz'
    side = '../../source-art/proximas-animacoes/veloz-lateral'
    hit = '../../source-art/proximas-animacoes/veloz-ataque-alternativa'
    for d, r in [('front', 0), ('back', 2)]:
        strip(
            v,
            'walk-' + d,
            'player-10x-veloz-andar-' + ('frente' if r == 0 else 'costas'),
            foot=208,
            ref=182,
        )
        strip(v, 'hit-' + d, hit, 6, 4, r, foot=236, ref=211)
    for key, row in [('walk-right', 0), ('bound', 1), ('hit-right', 2)]:
        strip(v, key, side, 6, 4, row, foot=212 if row < 2 else 218, ref=174)
    strip(v, 'shift', 'player-10x-q', seq=[1, 2], foot=662, pivot='stance', ref=481, target=HEIGHT['civil'])
    strip(v, 'signature', 'player-10x-veloz-ultimate', foot=220, ref=150)

    b = 'forma_bruta'
    strip(b, 'views', 'quebra-sistemas-turnaround', rows=2, ref=343, pivot='stance')
    strip(b, 'walk-front', 'quebra-sistemas-andar', rows=2, ref=343, pivot='stance')
    strip(b, 'walk-back', 'quebra-sistemas-andar', rows=2, row=1, seq=[0, 2, 0, 2], ref=353, pivot='stance')
    strip(b, 'walk-right', 'quebra-corrida-faixa', ref=347, pivot='stance')
    for d, src in [('front', 'frente'), ('back', 'costas'), ('right', 'lateral')]:
        strip(b, 'hit-' + d, 'player-10x-bruta-ataque-' + src, foot=220, ref=178)
    strip(b, 'shift', 'player-10x-bruta-transformacao', foot=220, ref=178)
    strip(b, 'signature', 'player-10x-bruta-ultimate', foot=220, ref=178)
    views('nexo', '../npcs/nexo-04-sheet')
    strip('nexo', 'gestures', '../npcs/nexo-04-sheet', rows=2, row=1, pivot='stance')
    return atlas


def pack(atlas, check):
    index = {}
    if set(atlas.skins) != HEIGHT.keys():
        raise ValueError('conjunto de folhas inesperado')
    for skin, strips in atlas.skins.items():
        count = sum(map(len, strips.values()))
        cols = min(8, count)
        rows = (count + cols - 1) // cols
        size = (CELL * cols, CELL * rows)
        path = DEST / (skin + '.png')
        sheet = Image.open(path) if check else Image.new('RGBA', size)
        if check and (sheet.mode != 'RGBA' or sheet.size != size):
            raise ValueError(f'{path}: formato/tamanho divergente')
        if max(size) > 2048:
            raise ValueError('atlas excede o mínimo garantido no WebGL2')
        spec = index[skin] = {
            'cols': cols,
            'rows': rows,
            'count': count,
            'bodyPx': HEIGHT[skin],
            'strips': {},
            'fit': atlas.fit.get(skin, {}),
        }
        offset = 0
        for key, line in strips.items():
            spec['strips'][key] = [offset, len(line)]
            for im in line:
                x, y = offset % cols * CELL, offset // cols * CELL
                if check:
                    if im.tobytes() != sheet.crop((x, y, x + CELL, y + CELL)).tobytes():
                        raise ValueError(f'{path}#{offset}: pixels divergentes')
                else:
                    sheet.paste(im, (x, y))
                offset += 1
        if check:
            for i in range(count, rows * cols):
                x, y = i % cols * CELL, i // cols * CELL
                if sheet.crop((x, y, x + CELL, y + CELL)).getbbox():
                    raise ValueError(f'{path}#{i}: sobra na cauda')
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            sheet.save(path, optimize=True)
        print(f'{skin:12s} {cols}×{rows}, {count:2d} células; {len(spec["fit"])} faixas compensadas')
    fmt = lambda v: json.dumps(v, separators=(',', ':'))
    layout = {'cell': CELL, 'foot': FOOT, 'gutter': GUTTER, 'ppm': PPM, 'cutoff': CUTOFF}
    text = (
        '// Gerado por tools/preparar-atlas-limiar.py. [início, quantidade], linha a linha.\n'
        + 'export const ATLAS_LAYOUT = '
        + fmt(layout)
        + ';\nexport const STRIPS = {\n'
        + ''.join('  ' + json.dumps(k) + ': ' + fmt(v) + ',\n' for k, v in index.items())
        + '};\n'
    )
    if check:
        if INDEX.read_text() != text:
            raise ValueError('índice divergente')
    else:
        INDEX.write_text(text)


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--check', action='store_true')
    options = args.parse_args()
    pack(collect(), options.check)
