"""Recortes com oclusão real. No perfil, uma perna passa DIANTE da outra: IK
mantém comprimentos/tornozelos e pousa calcanhar → sola → ponta. De costas,
uma mão à frente do peito desaparece ATRÁS do dorsal, não estica a camiseta.
"""

from functools import lru_cache
import math

import numpy as np
from PIL import Image, ImageDraw
from rosto_operador import study
from scipy import ndimage

BIC = Image.Resampling.BICUBIC


def polygon(im, points):
    m = Image.new("L", im.size)
    ImageDraw.Draw(m).polygon(points, fill=255)
    return np.asarray(m) > 0


def isolate(im, mask):
    a = np.array(im)
    a[~mask] = 0
    return Image.fromarray(a)


def vec(x, y):
    return np.array((x, y), dtype=float)


def rotate(p, angle):
    c, s = math.cos(angle), math.sin(angle)
    return vec(c * p[0] - s * p[1], s * p[0] + c * p[1])


def pose(out, im, origin, end, target, tip):
    # Malha inversa local: só a distância no eixo do osso acompanha a extensão.
    # Luva e bota continuam com volume. Recortar a bbox antes do affine é só custo offline.
    a, b = end - origin, tip - target
    u = a / np.linalg.norm(a)
    v = b / np.linalg.norm(b)
    m = np.outer(u, v) * np.linalg.norm(a) / np.linalg.norm(b) + np.outer(
        vec(-u[1], u[0]), vec(-v[1], v[0])
    )
    off = origin - m @ target
    out.alpha_composite(
        im.transform(
            out.size,
            Image.Transform.AFFINE,
            (m[0, 0], m[0, 1], off[0], m[1, 0], m[1, 1], off[1]),
            BIC,
        )
    )


def bend(start, tip, lengths, side):
    # Interseção dos círculos do ombro/quadril e do punho/tornozelo.
    delta = tip - start
    dist = np.linalg.norm(delta)
    u = delta / dist
    a, b = lengths
    z = np.clip((a * a - b * b + dist * dist) / (2 * dist), 0, a)
    return start + u * z + side * vec(u[1], -u[0]) * math.sqrt(max(0, a * a - z * z))


def chain(im, mask, joints, shoe=None):
    start, hinge, tip = map(lambda p: vec(*p), joints)
    yy, xx = np.ogrid[: im.height, : im.width]
    axis = tip - hinge
    axis /= np.linalg.norm(axis)
    side = (xx - hinge[0]) * axis[0] + (yy - hinge[1]) * axis[1]
    if shoe is None:
        shoe = np.zeros(im.size[::-1], bool)
    cap = (xx - hinge[0]) ** 2 + (yy - hinge[1]) ** 2 < (
        15 if not shoe.any() else 21
    ) ** 2
    root_axis = hinge - start
    root_axis /= np.linalg.norm(root_axis)
    root = (xx - start[0]) * root_axis[0] + (yy - start[1]) * root_axis[1]
    shoulder = root >= 0 if not shoe.any() else root >= -3
    shoulder |= (xx - start[0]) ** 2 + (yy - start[1]) ** 2 < (
        23 if not shoe.any() else 31
    ) ** 2
    upper = isolate(im, mask & ((side < 0) | cap) & ~shoe & shoulder)
    lower = isolate(im, mask & ((side >= 0) | cap) & ~shoe)
    return start, hinge, tip, upper, lower, isolate(im, mask & shoe)


def draw_chain(out, pieces, target, tip, side, elbow=None):
    start, hinge, end, upper, lower, _ = pieces
    if elbow is None:
        elbow = bend(
            target,
            tip,
            (np.linalg.norm(hinge - start), np.linalg.norm(end - hinge)),
            side,
        )
    pose(out, upper, start, hinge, target, elbow)
    pose(out, lower, hinge, end, elbow, tip)


@lru_cache(maxsize=1)
def profile():
    im = study("civil-passo")
    w, h = im.size
    yy, xx = np.ogrid[:h, :w]
    near = polygon(
        im,
        [
            (138, 112),
            (179, 104),
            (203, 98),
            (221, 100),
            (232, 107),
            (236, 121),
            (231, 144),
            (218, 160),
            (205, 164),
            (181, 156),
            (157, 154),
            (137, 157),
            (122, 183),
            (96, 209),
            (94, 233),
            (80, 250),
            (52, 251),
            (40, 236),
            (43, 214),
            (68, 188),
            (77, 164),
            (98, 137),
            (111, 120),
        ],
    )
    far = polygon(
        im,
        [
            (240, 148),
            (255, 149),
            (333, 222),
            (334, 279),
            (269, 278),
            (267, 232),
            (238, 217),
            (220, 197),
            (217, 183),
            (227, 169),
        ],
    )
    hips = (
        polygon(
            im,
            [
                (103, 218),
                (137, 224),
                (163, 229),
                (194, 237),
                (222, 244),
                (361, 305),
                (361, 468),
                (0, 468),
                (0, 300),
                (92, 284),
            ],
        )
        & ~far
        & ~near
    )
    lead = hips & polygon(
        im,
        [
            (103, 218),
            (361, 218),
            (361, 468),
            (181, 468),
            (186, 330),
            (193, 315),
            (159, 303),
            (133, 293),
            (111, 282),
            (103, 272),
        ],
    )
    trail = hips & ~lead
    # A parte coberta da coxa e a regata sob o braço ganham material próprio.
    # Essas superfícies só aparecem no momento de cruzar os membros.
    thigh = Image.new("RGBA", im.size)
    d = ImageDraw.Draw(thigh)
    d.polygon(
        [
            (111, 233),
            (152, 236),
            (170, 253),
            (151, 299),
            (105, 337),
            (91, 321),
            (104, 273),
        ],
        fill="#a89b94",
    )
    d.polygon(
        [(121, 237), (151, 241), (140, 282), (114, 313), (100, 312)], fill="#c3b4aa"
    )
    thigh.alpha_composite(isolate(im, trail))
    trunk = Image.new("RGBA", im.size)
    d = ImageDraw.Draw(trunk)
    d.polygon(
        [
            (111, 223),
            (127, 154),
            (151, 119),
            (187, 87),
            (218, 90),
            (233, 113),
            (229, 155),
            (206, 193),
            (187, 242),
            (155, 239),
        ],
        fill="#1c191d",
    )
    d.polygon(
        [(122, 211), (139, 159), (166, 127), (184, 123), (175, 168), (157, 196)],
        fill="#30272a",
    )
    torso_mask = polygon(
        im,
        [
            (100, 219),
            (126, 158),
            (145, 124),
            (165, 103),
            (190, 82),
            (196, 0),
            (361, 0),
            (361, 180),
            (227, 170),
            (190, 242),
            (155, 243),
        ],
    )
    trunk.alpha_composite(isolate(im, torso_mask & ~(hips | near | far)))
    # Recobrir o topo da calça pelo cós, não deixar a abertura do recorte à vista.
    waist = isolate(
        im,
        hips
        & polygon(
            im,
            [
                (106, 221),
                (143, 222),
                (185, 237),
                (195, 248),
                (194, 259),
                (182, 270),
                (169, 282),
                (137, 280),
                (114, 267),
                (106, 252),
            ],
        ),
    )
    legs = [
        chain(
            thigh,
            np.asarray(thigh.getchannel("A")) > 0,
            [(137, 239), (105, 341), (28, 402)],
            (yy >= 392 + (xx - 25) * 0.48) & (xx < 76),
        ),
        chain(
            im,
            lead,
            [(148, 242), (237, 318), (273, 419)],
            (yy >= 420 - (xx - 263) * 0.39) & (xx > 233),
        ),
    ]
    arms = [
        chain(im, far, [(232, 153), (243, 197), (299, 248)]),
        chain(im, near, [(211, 121), (125, 145), (69, 227)]),
    ]
    # Os dois tênis estão voltados à direita. Desenho da sola próxima também
    # para a bota distante, com o valor da perna em sombra, não um pé invertido.
    boot = np.array(legs[1][5])
    boot[:, :, :3] = np.rint(boot[:, :, :3] * 0.83).astype("uint8")
    # O disco verde existe apenas em R/T do X10. Estampar no punho distante
    # ANTES de articular: a mão próxima pode ocultá-lo enquanto pressiona.
    dial = study("civil-pulso").crop((148, 168, 176, 191))
    edge = Image.new("L", dial.size)
    ImageDraw.Draw(edge).ellipse((0, 0, 27, 22), fill=255)
    dial.putalpha(edge)
    sleeve = arms[0][4].copy()
    sleeve.alpha_composite(
        dial.resize((20, 15), BIC).rotate(36, BIC, expand=True), (273, 207)
    )
    key_arm = (*arms[0][:4], sleeve, arms[0][5])
    return trunk, legs, arms, Image.fromarray(boot), waist, key_arm


# Offsets do tornozelo e direção da sola relativa ao quadril, do contato à próxima troca.
STEP = [
    (88, 182, -0.24),
    (56, 199, -0.06),
    (9, 202, 0),
    (-40, 194, 0.15),
    (-79, 177, 0.48),
    (-54, 144, 0.61),
    (0, 137, 0.27),
    (57, 157, -0.13),
]
RUN = [
    (113, 158, -0.30),
    (62, 188, -0.1),
    (4, 188, 0.06),
    (-71, 160, 0.32),
    (-109, 124, 0.75),
    (-77, 85, 1.02),
    (-4, 95, 0.65),
    (77, 118, 0.01),
]


def profile_frame(phrase, i):
    trunk, legs, arms, far_boot, waist, key_arm = profile()
    out = Image.new("RGBA", (580, 580))
    t = math.tau * i / 8
    c, s = math.cos(t), math.sin(t)
    walking = phrase in ("step", "run")
    run = phrase == "run"
    dial = phrase == "dialSide"
    hip = vec(264, 284)
    origin = vec(144, 239)
    angle = math.radians(-10 if run else -21 if walking else -27)
    angle += 0.018 * s if walking else 0.009 * s

    def at(j):
        return hip + rotate(j - origin, angle)

    for j, leg in enumerate(legs):
        x, y, roll = (
            (RUN if run else STEP)[(i + 4 * (1 - j)) % 8]
            if walking
            else ((26, 200, -0.06) if not j else (-14, 213, 0))
        )
        direction = vec(78, -34)
        toe = vec(math.cos(roll), math.sin(roll)) * np.linalg.norm(direction)
        tip = hip + vec(x, y)
        start = hip + leg[0] - origin
        knee = bend(
            start,
            tip,
            (np.linalg.norm(leg[1] - leg[0]), np.linalg.norm(leg[2] - leg[1])),
            1,
        )
        up = (knee - tip) / np.linalg.norm(knee - tip)
        # Meia por baixo do punho da calça. O pivô de um calcanhar elevado
        # não está na quina superior da bota desenhada em apoio.
        sock = ImageDraw.Draw(out)
        sock.line((tuple(tip + up * 19), tuple(tip - up * 2)), fill="#282329", width=17)
        draw_chain(out, leg, start, tip, 1, knee)
        tip = tip + up * (7 if j == 0 else 3)
        end = legs[1][2]
        pose(out, legs[1][5] if j else far_boot, end, end + direction, tip, tip + toe)

    def arm(j):
        a = key_arm if dial and j == 0 else arms[j]
        p = at(a[0])
        pol = 1 if j == 0 else -1
        if dial:
            press = (0, 0.08, 0.38, 0.78, 1, 0.72, 0.30, 0.08)[i]
            disp = (
                vec(48 + 4 * c, 29 - 5 * press)
                if j == 0
                else vec(34 + 21 * press, 10 + 24 * press)
            )
        elif walking:
            disp = vec(
                9 + (54 if run else 46) * pol * c, (75 if run else 91) - 21 * pol * c
            ) * (1 if j == 0 else 1.24)
        else:
            disp = vec((17 if not j else 1) + 2 * s, (97 if not j else 159) + 1.7 * c)
        draw_chain(out, a, p, p + disp, -1)

    arm(0)
    out.alpha_composite(waist, tuple(np.rint(hip - origin).astype(int)))
    pose(out, trunk, origin, origin + vec(1, 0), hip, hip + rotate(vec(1, 0), angle))
    arm(1)
    # Mesmo espaço autoral dos demais rigs. Âncora horizontal no centro do quadril.
    k = 2 * (164 / 483 if run else 170 / 506 if walking else 175 / 540)
    out = out.transform(
        (768, 640),
        Image.Transform.AFFINE,
        (1 / k, 0, hip[0] - 384 / k, 0, 1 / k, 504 - 480 / k),
        BIC,
    )
    a = np.array(out)
    ink = a[:, :, 3] >= 80
    # Só os fios mais finos do recorte do punho/bolso, sem engrossar as mechas.
    solid = ndimage.binary_erosion(ink, np.ones((4, 4)))
    a[~ndimage.binary_dilation(solid, np.ones((7, 7)))] = 0
    return Image.fromarray(a)


@lru_cache(maxsize=1)
def rear():
    im = study("civil-costas")
    h, w = im.height, im.width
    yy, xx = np.ogrid[:h, :w]
    # Da mão ao ombro há ar entre a pele e a calça: a máscara fica deste lado da costura.
    a = polygon(
        im,
        [
            (0, 101),
            (53, 102),
            (56, 133),
            (50, 157),
            (45, 175),
            (36, 194),
            (31, 219),
            (35, 257),
            (39, 298),
            (0, 307),
        ],
    )
    b = polygon(
        im,
        [
            (135, 103),
            (187, 102),
            (187, 305),
            (148, 304),
            (150, 259),
            (151, 230),
            (147, 194),
            (140, 166),
            (133, 150),
        ],
    )
    core = isolate(im, ~(a | b))
    arms = [
        chain(im, a, [(41, 130), (23, 201), (17, 278)]),
        chain(im, b, [(145, 130), (165, 201), (170, 278)]),
    ]
    return core, arms


def rear_gesture(phrase, i):
    core, arms = rear()
    im = Image.new("RGBA", (345, 540))
    offset = vec(74, 24)
    ext = (0, -0.12, 0.17, 1, 0.93, 0.50, 0.08, 0.023)[i]
    s = math.sin(math.tau * i / 8)
    c = math.cos(math.tau * i / 8)
    # Vista de fuga: o antebraço vai para o fundo, não atravessa a largura do personagem.
    for j, a in enumerate(arms):
        j0, j1, end, *_ = a
        p = j0 + offset
        sign = 1 if j else -1
        if phrase == "away":
            elbow = p + vec(
                sign * ((28 + 26 * ext) if j else 24), (58 - 34 * ext) if j else 53
            )
            tip = p + vec(
                sign * ((11 - 20 * ext) if j else -7), (84 - 71 * ext) if j else 76
            )
        else:
            elbow = p + vec(sign * (26 + 3 * s), 53 + 2 * s)
            tip = p + vec(-sign * (15 + 2 * c), 45 - 3 * c)
        pose(im, a[3], j0, j1, p, elbow)
        pose(im, a[4], j1, end, elbow, tip)
    im.alpha_composite(core, tuple(offset.astype(int)))
    k = 2 * 173 / core.height
    lean = 0.015 + 0.065 * ext if phrase == "away" else 0.007 * s + 0.003 * c
    return im.transform(
        (768, 640),
        Image.Transform.AFFINE,
        (
            1 / k,
            lean / k,
            offset[0] + core.width / 2 - 384 / k - 480 * lean / k,
            0,
            1 / k,
            offset[1] + core.height - 480 / k,
        ),
        BIC,
    )
