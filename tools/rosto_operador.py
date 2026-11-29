"""Identidade do operador humano, offline. As dez matrizes RGBA limpas (480 por
célula) são a fonte; o recorte frontal já traz o próprio rosto do nado de proa.
Os registros abaixo se aplicam só às poses antigas cujo equipamento/FX é mantido.
Não alterar folhas compartilhadas com o 2D nem trocar a cabeça das criaturas.
"""

from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets/source-art/campo-dimensional"
NAMES = (
    "civil-frente",
    "civil-passo",
    "civil-costas",
    "civil-direto",
    "civil-guarda",
    "forja-atuador",
    "dominio-corte",
    "mare-refluxo",
    "civil-pulso",
    "voo-curva",
)
LAN = Image.Resampling.LANCZOS


@lru_cache(maxsize=1)
def master():
    return Image.open(SRC / "estudos-operador.png").convert("RGBA")


@lru_cache(maxsize=10)
def study(key):
    i = NAMES.index(key)
    x, y = i % 5 * 480, i // 5 * 480
    im = master().crop((x, y, x + 480, y + 480))
    return im.crop(im.getbbox())


@lru_cache(maxsize=6)
def head(view):
    key, poly = {
        "F": (
            "civil-frente",
            [
                (44, 0),
                (139, 0),
                (135, 72),
                (128, 78),
                (122, 93),
                (109, 105),
                (102, 110),
                (86, 110),
                (76, 103),
                (64, 92),
                (62, 81),
                (52, 76),
            ],
        ),
        "R": (
            "civil-passo",
            [
                (198, 0),
                (319, 0),
                (313, 109),
                (282, 111),
                (271, 108),
                (256, 100),
                (244, 86),
                (228, 85),
                (217, 79),
                (220, 61),
                (198, 52),
            ],
        ),
        "B": (
            "civil-costas",
            [
                (52, 0),
                (135, 0),
                (133, 73),
                (125, 76),
                (119, 87),
                (113, 89),
                (74, 89),
                (66, 78),
                (59, 70),
            ],
        ),
        "Q": (
            "mare-refluxo",
            [
                (134, 0),
                (232, 0),
                (231, 66),
                (214, 79),
                (208, 97),
                (194, 105),
                (174, 101),
                (161, 91),
                (151, 74),
                (139, 68),
            ],
        ),
        "D": (
            "voo-curva",
            [
                (265, 0),
                (364, 0),
                (362, 72),
                (350, 78),
                (340, 94),
                (329, 96),
                (316, 89),
                (298, 80),
                (289, 75),
                (279, 65),
                (279, 52),
                (265, 43),
            ],
        ),
    }[view if view != "L" else "R"]
    im = study(key).copy()
    mask = Image.new("L", im.size)
    ImageDraw.Draw(mask).polygon(poly, fill=255)
    im.putalpha(ImageChops.multiply(im.getchannel("A"), mask))
    im = im.crop(im.getbbox())
    return im.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if view == "L" else im


def outline(im, box, view):
    """A tabela localiza a nuca (também sob fumaça); medir a sua tinta dentro
    dessa janela evita deixar uma lua do cabelo antigo junto à nova têmpora.
    Não segmentar o corpo inteiro: preto da ombreira não é cabelo.
    """
    x, y, w, h = box
    xa, xb = max(0, x - round(0.38 * w)), min(im.width, x + w + round(0.38 * w))
    ya, yb = max(0, y - round(0.43 * h)), min(im.height, y + round(0.57 * h))
    a = np.asarray(im)[ya:yb, xa:xb]
    r, g, b = a[:, :, :3].astype(int).transpose(2, 0, 1)
    ink = (
        (a[:, :, 3] > 95) & (r < 80) & (g < 54) & (b < 64) & (r + 2 >= g) & (b < r + 10)
    )
    # Fechar só ruído de um texel. O centro das maiores massas de tinta tem
    # prioridade sobre asa do propulsor, lâmina, anel e pixels dos cantos.
    labels, n = ndimage.label(
        ndimage.binary_closing(ink, np.ones((3, 3)), border_value=0) | ink,
        np.ones((3, 3)),
    )

    def score(points):
        yy, xx = points
        return len(xx) / (
            1
            + 7 * ((np.median(xx) + xa - x - w * 0.5) / w) ** 2
            + 2 * ((np.median(yy) + ya - y - h * 0.26) / h) ** 2
        )

    if not n:
        return box
    candidates = [np.where(labels == label) for label in range(1, n + 1)]
    yy, xx = max(candidates, key=score)
    if len(xx) < w * h * 0.042:
        return box
    # Na franja a cor de cara é mais clara; medir as laterais nas bandas do topo.
    top = ya + int(yy.min())
    band = yy < yy.min() + min(h * 0.54, max(3, np.ptp(yy) + 1))
    left = max(0, xa + int(xx[band].min()) - 2)
    right = min(im.width, xa + int(xx[band].max()) + 3)
    width = right - left
    # O contorno ocluído pela espada pode ser só metade da cabeça. A caixa
    # registrada mantém o alcance do conjunto nesse caso.
    if width < 0.79 * w or width > 1.36 * w:
        return box
    return (
        left,
        max(0, top - 1),
        width,
        max(6, round(h * min(1.10, max(0.92, width / w)))),
    )


def replace_head(im, box, view, gold=False, vortex=False):
    x, y, w, h = box
    old = np.array(im.crop((x, y, x + w, y + h)))
    r, g, b = old[:, :, :3].astype(int).transpose(2, 0, 1)
    yy, xx = np.ogrid[:h, :w]
    u = xx / w
    if view == "L":
        u = 1 - u
    # O doador termina no maxilar; a pele do pescoço e o colar permanecem POR
    # BAIXO. Nunca limpar até o rodapé de um retângulo (cabeça flutuante).
    edge = np.interp(
        u,
        [0, 0.15, 0.32, 0.48, 0.62, 0.76, 0.89, 1],
        [0.62, 0.60, 0.54, 0.65, 0.78, 0.85, 0.80, 0.67]
        if view in ("R", "L", "Q", "D")
        else [0.63, 0.71, 0.78, 0.84, 0.84, 0.78, 0.71, 0.63],
    )
    fx = (g > r + 10) | (b > r + 20)
    if gold:
        fx |= (r > 130) & (g > 0.57 * r) & (g > b * 1.30)
    patch = old.copy()
    patch[(yy < h * edge) & ~fx] = 0
    if vortex:
        # Há água *atrás* da têmpora. Repor a faixa da mesma altura em vez de
        # abrir um buraco transparente com o contorno da cabeça anterior.
        src = np.asarray(im)
        for row in range(h):
            left, right = src[y + row, x - 3], src[y + row, x + w + 2]
            if all(c[3] > 96 and int(c[2]) > int(c[0]) + 25 for c in (left, right)):
                use = (yy[row] < h * edge)[0] & ~fx[row]
                wash = (1 - xx.T / w) * left + (xx.T / w) * right
                patch[row, use] = np.rint(wash[use])
    p = Image.fromarray(patch)
    donor = head(view)
    # A franja e as têmporas agora vêm da pintura, não da silhueta antiga.
    p.alpha_composite(donor.resize((w, h), LAN))
    merged = np.array(p)
    keep = fx & (old[:, :, 3] >= 96)
    if not vortex:  # O anel e o gume passam à frente. O redemoinho fica atrás.
        merged[keep] = old[keep]
    out = im.copy()
    out.paste(Image.fromarray(merged), (x, y))
    return out


@lru_cache(maxsize=12)
def standing(skin, view):
    """Matriz anatômica para repouso/passada: ombreiras, luvas e botas autênticas
    em resolução de fonte. O olho direito nunca aparece na nuca ao orbitar.
    """
    if skin == "civil":
        return study({"front": "civil-frente", "back": "civil-costas"}[view])
    file = {
        "bio_forja": "player-bio-forja-lvl1",
        "dominio": "player-dominio-lvl1",
        "mare": "player-mare-lvl1",
    }[skin]
    im = Image.open(ROOT / "assets/sprites/player" / (file + ".png")).convert("RGBA")
    i = {"front": 0, "right": 1, "back": 2}[view]
    im = im.crop(
        (
            round(i * im.width / 4),
            0,
            round((i + 1) * im.width / 4),
            round(im.height / 2),
        )
    )
    a = np.array(im)
    a[a[:, :, 3] < 40] = 0
    labels, _ = ndimage.label(a[:, :, 3] >= 40, np.ones((3, 3)))
    a[labels != (1 + np.bincount(labels.ravel())[1:].argmax())] = 0
    im = Image.fromarray(a)
    im = im.crop(im.getbbox())
    # Na altura das têmporas só há cabeça, inclusive no traje com gola alta.
    visible = np.asarray(im.getchannel("A")) > 64
    yy, xx = np.where(visible[: round(im.height * 0.144)])
    x, r = max(0, xx.min() - 2), min(im.width, xx.max() + 3)
    h = round(
        im.height
        * {
            "bio_forja": (0.251, 0.22, 0.215),
            "dominio": (0.239, 0.214, 0.201),
            "mare": (0.241, 0.219, 0.192),
        }[skin][i]
    )
    return replace_head(im, (x, 0, r - x, h), "FRB"[i])


# (vista, x, y, largura, altura) na célula BASE de 256, antes de animar as reservas.
# F frente; Q 3/4 frontal; R/L perfil; B nuca; D 3/4 traseiro; '-' é já criatura.
# A caixa vem junto com a inscrição que a usa, não com o número global do atlas.
REG = {
    "civil": {
        "pulse": "Q120,52,37,43 Q126,54,35,42 - Q125,54,37,42",
        "echo": "Q121,52,37,44 Q124,52,37,44 Q124,52,37,44 Q121,52,37,44",
    },
    "bio_forja": {
        "walk-right": "R109,43,41,43 R109,41,41,43 R107,43,43,43 R113,41,41,43",
        "hit-right": "Q127,51,44,49 Q119,50,43,49 Q104,55,44,47 Q133,50,43,48",
        "hit-back": "B108,41,33,35 D94,41,35,37 D88,41,34,37 B110,41,33,35",
        "transform": "F112,41,36,42 F109,40,36,43 F114,41,36,42 F110,41,36,44",
        "stroke": "R180,182,27,31 R178,179,27,31",
        "boost": "F108,74,37,45 Q131,32,39,44 R200,67,40,45 F134,52,39,46",
        "diagnose": "F82,58,35,44 F43,60,35,43 F102,67,34,43 F113,59,34,43",
        "signature": "F104,39,43,54 F109,32,43,54 R187,60,45,49 Q143,62,45,54",
    },
    "dominio": {
        "walk-right": "R114,45,40,41 R110,47,40,41 R109,45,40,42 R112,45,40,41",
        "hit-right": "R120,41,38,40 R110,48,38,39 R110,61,37,39 R113,43,38,40",
        "hit-back": "B111,43,34,38 D109,49,37,36 D89,48,39,36 B113,44,34,38",
        "transform": "F91,44,34,41 F113,44,34,42 F111,45,34,42 F113,45,34,42",
        "stroke": "R181,181,25,30 R181,181,25,30",
        "read-views": "F116,46,32,40 B112,40,32,37 L107,45,38,38 F108,52,33,42",
        "signature": "F114,46,34,44 F131,46,34,43 Q127,60,36,41 F109,45,34,42",
    },
    "mare": {
        "walk-right": "R115,54,39,40 R110,51,39,40 R112,55,39,40 R109,50,38,40",
        "hit-right": "R110,53,37,39 R111,53,36,39 R109,53,37,39 R110,53,37,39",
        "hit-back": "B112,53,33,36 B113,53,32,35 B111,54,34,36 B111,53,34,37",
        "transform": "F110,46,37,45 F110,52,37,45 F104,51,45,45 F109,50,37,44",
        "sonar": "F111,52,35,45 F113,46,33,43 F112,40,34,43 F110,52,34,43",
        "signature": "F116,64,36,43 F117,37,36,43 F116,63,38,52 F105,46,36,43",
        "boost": "Q108,79,34,40 R134,70,36,37 R117,60,36,37 R136,71,36,37",
        "boost-back": "D131,73,31,31 D128,36,31,32 D193,33,29,31 B112,37,32,32",
    },
}


def registered(im, skin, strip, i):
    code = REG[skin][strip].split()[i]
    if code == "-":
        return im
    view = code[0]
    box = tuple(map(int, code[1:].split(",")))
    # Gume, cartucho, sonar e redemoinho cortam a testa na imagem original.
    # Manter a caixa registrada, não encaixar na ilha de cabelo acima do efeito.
    if (skin, strip, i) not in [
        ("dominio", "hit-right", 1),
        ("civil", "pulse", 1),
        ("mare", "sonar", 0),
        ("mare", "signature", 2),
    ]:
        box = outline(im, box, view)
    return replace_head(
        im,
        box,
        view,
        gold=skin == "dominio" and strip == "hit-right" and i == 1,
        vortex=skin == "mare" and strip == "signature" and i in (1, 2),
    )
