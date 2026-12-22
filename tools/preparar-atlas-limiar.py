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
from PIL import Image
from reserva_fluidos import air, mare, samples, water_skin
from rig_fluidos import pixel_stamp
from rosto_operador import REG, registered, study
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
    if name in ('player-10x-q', 'player-mare-q') or name.startswith('quebra-'):
        return separate_row(name, cols, rows, row)[col]
    src = source(name)
    w, h = src.size
    ys = [round(i * h / rows) for i in range(rows + 1)]
    im = matte(src.crop((round(col * w / cols), ys[row], round((col + 1) * w / cols), ys[row + 1])))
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


def native_stance(skin, frame, fit):
    """Um único `views` junta o repouso de páginas com ajustes diferentes.
    Desfazer o fit da PÁGINA em torno do pé, não normalizar/centralizar cada corpo.
    A extensão de um golpe vizinho nunca determina a estatura do perfil parado.
    """
    box = frame.getbbox()
    if not box or not np.isfinite(fit) or fit < 1:
        raise ValueError(f'{skin}: amostra de repouso inválida')
    if fit != 1:
        pivot = (CELL // 2, FOOT) * 2
        left, top, right, bottom = (round(p + (x - p) * fit) for x, p in zip(box, pivot, strict=True))
        if min(left, top, CELL - right, CELL - bottom) < GUTTER:
            raise ValueError(f'{skin}: o repouso na escala física ultrapassa a guarda')
        art = frame.crop(box).resize((right - left, bottom - top), Image.Resampling.LANCZOS)
        frame = Image.new('RGBA', (CELL, CELL))
        frame.paste(art, (left, top))
    ink = frame.getchannel('A').point(lambda a: 255 if a >= CUTOFF else 0).getbbox()
    if not ink or abs(ink[3] - FOOT) > 1 or abs(ink[3] - ink[1] - HEIGHT[skin]) > 4:
        raise ValueError(f'{skin}: apoio ou estatura divergente na reserva {ink}')
    return frame


def collect():
    atlas = Atlas()
    strip = atlas.strip

    # As reservas terrestres/voadoras são outras texturas, mas agora mostram a
    # mesma mandíbula e as mesmas botas. Entrada de rede lenta não troca de ator.
    def idle(skin, pages):
        line = []
        for view, page in zip(('front', 'right', 'back'), pages, strict=True):
            (frame,), fit = samples(page, 'idle', view, [0])
            line.append(native_stance(skin, frame, fit))
        line.append(line[1].transpose(Image.Transpose.FLIP_LEFT_RIGHT))
        atlas.add(skin, 'views', line)

    idle('civil', ['civil-eixo', 'civil-perfil', 'civil-eixo'])
    for view, page in [('front', 'civil-eixo'), ('right', 'civil-perfil'), ('back', 'civil-eixo')]:
        atlas.add('civil', 'walk-' + view, *samples(page, 'walk', view, [0, 2, 4, 6]))
        atlas.add('civil', 'hit-' + view, *samples('pulso-civil', 'basic', view, [1, 3, 6]))
    for clip, key in [('hover', 'hover'), ('flight', 'glide')]:
        for view in ('front', 'back', 'right') + (('backRight',) if key == 'glide' else ()):
            atlas.add('civil', key + '-' + view, *air(clip, view, [0, 3, 6]))
    atlas.add('civil', 'stroke', *water_skin('civil', 'right', [0, 4]))
    atlas.add('civil', 'bracelet', *samples('civil-mostrador', 'bracelet', 'front', [0, 2, 4, 6]))
    strip('civil', 'pulse', 'player-10x-q', foot=662, pivot='stance', ref=481)
    strip('civil', 'echo', 'player-10x-r', seq=[0, 1, 1, 0], foot=662, pivot='stance', ref=481)

    for skin, title in [('bio_forja', 'bio'), ('dominio', 'dominio'), ('mare', 'mare')]:
        page = {'bio': 'forja-apoio', 'dominio': 'dominio-apoio', 'mare': 'mare-apoio'}[title]
        punch = {'bio': 'punho-forja', 'dominio': 'fio-dominio', 'mare': 'duplo-mare'}[title]
        idle(skin, [page] * 3)
        for view in ('front', 'back'):
            atlas.add(skin, 'walk-' + view, *samples(page, 'walk', view, [0, 2, 4, 6]))
        walk, side, rear = {
            'bio': ('bio-andar-lateral-0315', 'player-bio-ataque-lateral', 'player-bio-ataque-costas'),
            'dominio': (
                'dominio-andar-lateral-0317',
                'dominio-ataque-lateral-0316',
                'dominio-ataque-costas-0317',
            ),
            'mare': ('mare-andar-lateral-0318', 'mare-ataque-lateral-0318', 'mare-ataque-costas-0318'),
        }[title]
        strip(skin, 'walk-right', walk)
        atlas.add(
            skin,
            'hit-front',
            *samples(punch, 'hit', 'front', [0, 1, 2, 3, 5, 7] if title == 'bio' else [0, 2, 3, 6]),
        )
        strip(skin, 'hit-right', side, ref=230 if title == 'bio' else None)
        strip(skin, 'hit-back', rear, ref=230 if title == 'bio' else None)
        strip(skin, 'transform', 'player-t-' + title, foot=276, ref=249)
        if skin == 'mare':
            atlas.add(skin, 'stroke', *mare('swim', 'right', [0, 4]))
        else:
            atlas.add(skin, 'stroke', *water_skin(skin, 'right', [0, 4]))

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
        ('tread-right', 'tread', 'right', [1, 5]),
        ('stroke-frontRight', 'swim', 'frontRight', [2, 6]),
        ('stroke-quarter', 'swim', 'backRight', [1]),
        ('stroke-quarter-b', 'swim', 'backRight', [5]),
        ('tread-back', 'tread', 'back', [0, 4]),
        ('stroke-front', 'swim', 'front', [0, 4]),
        ('stroke-back', 'swim', 'back', [0, 4]),
        ('float', 'tread', 'front', [1, 5]),
    ]:
        atlas.add('mare', key, *mare(clip, view, beats))

    # Usar o espaço da própria folha, sem deslocar índices dos comandos antigos.
    # Civil tem quatro slots livres; as armaduras têm também diagonais e boia.
    for skin in ('civil', 'bio_forja', 'dominio'):
        for view in ('front', 'back') if skin == 'civil' else ('front', 'back', 'frontRight', 'backRight'):
            atlas.add(skin, 'stroke-' + view, *water_skin(skin, view, [0, 4]))
        if skin != 'civil':
            for view in ('front', 'back', 'right'):
                atlas.add(skin, 'tread-' + view, *water_skin(skin, view, [1, 5], 'scull'))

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
    strip('nexo', 'views', '../npcs/nexo-04-sheet', rows=2, pivot='stance')
    strip('nexo', 'gestures', '../npcs/nexo-04-sheet', rows=2, row=1, pivot='stance')
    for skin, registers in REG.items():
        for key, description in registers.items():
            line = atlas.skins[skin][key]
            assert len(description.split()) == len(line), (skin, key)
            atlas.skins[skin][key] = [cleaned(registered(im, skin, key, i)) for i, im in enumerate(line)]
    # A única fase ainda humana da transformação Veloz é a mesma do pulso.
    atlas.skins[v]['shift'][0] = atlas.skins['civil']['pulse'][1].copy()
    return atlas


def embedded():
    # Último recurso, até sem um único PNG na rede. A própria mecha e os óculos
    # da matriz, não uma silhueta genérica. Só a paleta opaca entra na quantização.
    small = study('civil-frente').resize((30, 76), Image.Resampling.LANCZOS)
    a = np.asarray(small)
    ink = a[:, :, 3] >= 96
    live = Image.fromarray(a[:, :, :3][ink][None, ...]).quantize(colors=20, dither=Image.Dither.NONE)
    palette = np.array(live.getpalette(), dtype=int).reshape(-1, 3)
    codes = '0123456789ABCDEFGHIJ'
    pixels = np.full(ink.shape, '.', dtype='<U1')
    pixels[ink] = np.array(list(codes))[np.asarray(live)[0]]
    return {
        'palette': [int(r << 16 | g << 8 | b) for r, g, b in palette[:20]],
        'rows': [''.join(row) for row in pixels],
    }


def pack(atlas, check, fluids_only=False):
    index = {}
    if set(atlas.skins) != HEIGHT.keys():
        raise ValueError('conjunto de folhas inesperado')
    for skin, strips in atlas.skins.items():
        compare = check or (fluids_only and skin not in ('civil', 'bio_forja', 'dominio', 'mare'))
        count = sum(map(len, strips.values()))
        cols = min(8, count)
        rows = (count + cols - 1) // cols
        size = (CELL * cols, CELL * rows)
        path = DEST / (skin + '.png')
        sheet = Image.open(path) if compare else Image.new('RGBA', size)
        if compare and (sheet.mode != 'RGBA' or sheet.size != size):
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
                if compare:
                    if im.tobytes() != sheet.crop((x, y, x + CELL, y + CELL)).tobytes():
                        raise ValueError(f'{path}#{offset}: pixels divergentes')
                else:
                    sheet.paste(im, (x, y))
                offset += 1
        if compare:
            for i in range(count, rows * cols):
                x, y = i % cols * CELL, i // cols * CELL
                if sheet.crop((x, y, x + CELL, y + CELL)).getbbox():
                    raise ValueError(f'{path}#{i}: sobra na cauda')
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            sheet.save(path, optimize=True)
        if skin in ('civil', 'mare', 'bio_forja', 'dominio'):
            spec['stamp'] = pixel_stamp(sheet)
        print(f'{skin:12s} {cols}×{rows}, {count:2d} células; {len(spec["fit"])} faixas compensadas')
    fmt = lambda v: json.dumps(v, separators=(',', ':'))
    layout = {'cell': CELL, 'foot': FOOT, 'gutter': GUTTER, 'ppm': PPM, 'cutoff': CUTOFF}
    text = (
        '// Gerado por tools/preparar-atlas-limiar.py. [início, quantidade], linha a linha.\n'
        + 'export const ATLAS_LAYOUT = '
        + fmt(layout)
        + ';\nexport const EMBEDDED_CIVIL = '
        + fmt(embedded())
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
    args.add_argument('--fluidos', action='store_true', help='conferir sem regravar os três não humanos')
    options = args.parse_args()
    pack(collect(), options.check, options.fluidos)
