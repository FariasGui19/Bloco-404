"""Pele 2D offline: pesos seguem a distância DENTRO da silhueta. Um joelho
que passa diante do outro não arrasta a outra bota; não há cortes na junta.
Coordenadas dos ossos em % da matriz limpa (e não da célula empacotada).
"""

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra

# Tronco (linhas separadas), cadeias (ombro/quadril, junta, extremidade).
BONES = {
    "voo-vetor": (
        [[(67, 10), (63, 19), (57, 30), (47, 45), (40, 54)]],
        [
            [(61, 26), (78, 31), (97, 8)],
            [(49, 19), (33, 20), (23, 37)],
            [(45, 55), (61, 63), (38, 84)],
            [(40, 58), (29, 74), (3, 95)],
        ],
    ),
    "voo-lastro": (
        [[(50, 8), (51, 28), (50, 47), (49, 57)]],
        [
            [(37, 29), (25, 38), (3, 44)],
            [(62, 29), (75, 37), (97, 45)],
            [(54, 57), (65, 49), (59, 72)],
            [(43, 58), (42, 76), (45, 98)],
        ],
    ),
    "nado-arrasto": (
        [[(73, 36), (71, 48), (61, 50), (49, 56), (42, 61)]],
        [
            [(62, 49), (56, 11), (71, 6)],
            [(68, 51), (82, 51), (98, 48)],
            [(42, 58), (27, 62), (7, 40)],
            [(44, 64), (37, 84), (13, 93)],
        ],
    ),
    "nado-esteira": (
        [[(53, 10), (53, 29), (53, 44), (52, 59)]],
        [
            [(72, 30), (89, 19), (83, 3)],
            [(33, 31), (13, 40), (3, 55)],
            [(38, 63), (35, 81), (36, 97)],
            [(68, 63), (73, 72), (63, 83)],
        ],
    ),
    "pulso-civil": (
        [
            [(42, 8), (42, 21), (36, 33), (33, 54)],
            [(36, 54), (52, 69), (52, 89), (61, 91)],
            [(31, 54), (22, 71), (4, 92), (6, 98)],
        ],
        [[(51, 26), (71, 27), (96, 25)], [(24, 28), (17, 43), (34, 38)]],
    ),
    "atuador-bio": (
        [
            [(48, 9), (46, 25), (40, 42), (36, 53)],
            [(36, 54), (56, 64), (52, 84), (62, 86)],
            [(32, 57), (22, 75), (6, 91)],
            [(29, 26), (20, 41), (19, 54)],
        ],
        [[(57, 25), (74, 28), (96, 24)]],
    ),
    "duplo-mare": (
        [
            [(41, 11), (41, 28), (38, 49)],
            [(37, 50), (15, 67), (12, 90), (2, 93)],
            [(40, 50), (65, 67), (77, 94), (85, 98)],
        ],
        [[(56, 26), (73, 29), (94, 18)], [(23, 25), (12, 40), (35, 39)]],
    ),
    "garra-veloz": (
        [
            [(80, 34), (81, 43), (68, 41), (52, 35), (40, 36)],
            [(40, 38), (26, 55), (16, 71)],
            [(51, 44), (48, 64), (64, 73)],
            [(64, 42), (60, 58), (72, 62)],
        ],
        [
            [(83, 49), (91, 59), (84, 74), (69, 84), (61, 96)],
            [(38, 32), (21, 43), (4, 36), (5, 14), (14, 7), (26, 16)],
        ],
    ),
}


def rotate(x, y, origin, theta):
    c, s = np.cos(np.deg2rad(theta)), np.sin(np.deg2rad(theta))
    dx, dy = x - origin[0], y - origin[1]
    return origin[0] + c * dx + s * dy, origin[1] - s * dx + c * dy


class Skin:
    def __init__(self, im, name):
        self.w, self.h = im.size
        a = np.array(im)
        self.y, self.x = np.nonzero(a[:, :, 3] > 16)
        self.ink = a[self.y, self.x] / 255
        core, limbs = BONES[name]
        self.limbs = [(self.pos(l[0]), self.pos(l[1])) for l in limbs]
        chains = [core] + [seg for chain in limbs for seg in ([chain[:2]], [chain[1:]])]
        # Geodésica em uma máscara pequena; as cores vêm sempre da matriz integral.
        k = 170 / max(im.size)
        w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
        fg = np.asarray(im.resize((w, h)).getchannel("A")) > 40
        idx = np.full((h, w), -1, int)
        idx[fg] = np.arange(fg.sum())
        starts = []
        ends = []
        costs = []
        for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
            y, x = np.nonzero(fg)
            yy = y + dy
            xx = x + dx
            ok = (xx >= 0) & (xx < w) & (yy < h)
            y, x, yy, xx = y[ok], x[ok], yy[ok], xx[ok]
            ok = fg[yy, xx]
            u, v = idx[y[ok], x[ok]], idx[yy[ok], xx[ok]]
            starts.extend(u)
            ends.extend(v)
            costs.extend(np.full(len(u), np.hypot(dy, dx)))
        graph = coo_matrix((costs, (starts, ends)), shape=(fg.sum(), fg.sum())).tocsr()
        weights = []
        for lines in chains:
            m = Image.new("L", (w, h))
            d = ImageDraw.Draw(m)
            for line in lines:
                d.line(
                    [(round(x * w / 100), round(y * h / 100)) for x, y in line],
                    fill=255,
                    width=3,
                )
            ink = np.asarray(m) > 0
            seed = idx[ink & fg]
            assert len(seed), name
            dist = ndimage.distance_transform_edt(~ink)
            dist[fg] = np.minimum(
                dijkstra(graph, directed=False, indices=seed, min_only=True),
                dist[fg] + 60,
            )
            plane = Image.fromarray(dist.astype("float32")).resize(
                im.size, Image.Resampling.BILINEAR
            )
            weights.append(1 / (np.asarray(plane)[self.y, self.x] + 3.4) ** 4)
        self.weights = np.array(weights)
        self.weights /= self.weights.sum(axis=0)
        self.order = (self.weights.argmax(axis=0) + 1) // 2

    def pos(self, p):
        return (p[0] * self.w / 100, p[1] * self.h / 100)

    def paint(self, angles, origin, size):
        X = self.x * self.weights[0]
        Y = self.y * self.weights[0]
        for i, ((a, b), (j, h)) in enumerate(zip(angles, self.limbs, strict=True)):
            # Sem articulação distal, a peça inteira roda no primeiro eixo.
            for n, (x, y) in enumerate(
                ((self.x, self.y), rotate(self.x, self.y, h, b))
            ):
                x, y = rotate(x, y, j, a)
                wt = self.weights[1 + 2 * i + n]
                X += x * wt
                Y += y * wt
        X += origin[0]
        Y += origin[1]
        out = Image.new("RGBA", (size, size))
        for layer in np.unique(self.order):
            t = self.order == layer
            x, y = X[t], Y[t]
            col = self.ink[t]
            left, top = int(x.min()) - 2, int(y.min()) - 2
            x -= left
            y -= top
            w, h = int(x.max()) + 3, int(y.max()) + 3
            ix = x.astype(int)
            iy = y.astype(int)
            u = x - ix
            v = y - iy
            ids = np.concatenate(
                [(iy + dy) * w + ix + dx for dy, dx in ((0, 0), (0, 1), (1, 0), (1, 1))]
            )
            wt = np.concatenate([(1 - v) * (1 - u), (1 - v) * u, v * (1 - u), v * u])
            mass = np.bincount(ids, wt, minlength=w * h)
            wa = wt * np.tile(col[:, 3], 4)
            alpha = np.bincount(ids, wa, minlength=w * h)
            rgba = [
                np.bincount(ids, wa * np.tile(c, 4), minlength=w * h)
                / np.maximum(alpha, 1e-8)
                for c in col[:, :3].T
            ]
            rgba.append(alpha / np.maximum(mass, 1e-8) * np.minimum(1, mass * 2.3))
            arr = np.dstack([ch.reshape(h, w) for ch in rgba])
            out.alpha_composite(
                Image.fromarray(np.rint(np.clip(arr, 0, 1) * 255).astype("uint8")),
                (left, top),
            )
        return out
