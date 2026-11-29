"""Oficina offline de recorte em volume. As superfícies levam a TINTA dos
turnarounds de terra; nenhuma imagem do corpo inteiro é colada sob os membros.
Um z-buffer ortográfico resolve inclusive o antebraço que cruza o peito.
O jogo recebe apenas uma célula RGBA, nunca geometria ou camadas por membro.
"""

from functools import lru_cache

import numpy as np
from PIL import Image
from rosto_operador import head, standing
from scipy import ndimage

CELL, SS, FIT = 256, 2, 9 / 8
PX = SS / FIT  # amostras por texel físico; FIXO até para a vista axial
S = CELL * SS
N = 28  # lados dos anéis; a emenda frente/costas coincide com um meridiano
THETA = np.arange(N) * (2 * np.pi / N)
CO, SI = np.cos(THETA), np.sin(THETA)


def unit(a):
    return a / np.linalg.norm(a, axis=-1, keepdims=True).clip(1e-9)


@lru_cache(maxsize=8)
def paint(skin, rear):
    im = np.asarray(standing(skin, "back" if rear else "front"))
    # Prolongar a última cor só na borda da amostra (a cobertura será a do
    # próprio volume). Não importar um segundo contorno de punho ou de calça.
    mask = im[:, :, 3] >= 128
    ix = ndimage.distance_transform_edt(
        ~mask, return_distances=False, return_indices=True
    )
    return im[ix[0], ix[1], :3], mask


@lru_cache(maxsize=128)
def bands(skin, rear, part, side, surface=paint):
    """Limites de tinta, linha por linha, na vista de repouso. Entre o braço e
    a calça há fundo ou uma costura: nunca tomar a próxima ilha como mão.
    Coordenadas laterais referem-se à esquerda VISÍVEL da ficha de origem.
    """
    _rgb, mask = surface(skin, rear)
    h, w = mask.shape
    y = np.arange(h) / h
    if part == "body":
        x = 0.5 + 0 * y
        width = np.interp(
            y,
            [0.20, 0.25, 0.29, 0.35, 0.41, 0.46, 0.51, 0.56, 0.60, 0.63],
            [0.12, 0.43, 0.54, 0.56, 0.48, 0.43, 0.47, 0.50, 0.48, 0.45],
        )
    elif part == "arm":
        x = np.interp(
            y,
            [0.24, 0.29, 0.36, 0.42, 0.49, 0.56, 0.62],
            [0.23, 0.19, 0.145, 0.116, 0.091, 0.091, 0.102],
        )
        width = np.interp(
            y,
            [0.24, 0.29, 0.36, 0.42, 0.49, 0.56, 0.62],
            [0.13, 0.17, 0.15, 0.175, 0.155, 0.12, 0.12],
        )
    else:
        x = np.interp(
            y,
            [0.54, 0.60, 0.68, 0.75, 0.82, 0.89, 0.95, 0.99],
            [0.36, 0.36, 0.343, 0.303, 0.302, 0.278, 0.244, 0.223],
        )
        width = np.interp(
            y,
            [0.54, 0.60, 0.69, 0.75, 0.82, 0.89, 0.95, 0.99],
            [0.24, 0.245, 0.235, 0.21, 0.20, 0.20, 0.22, 0.16],
        )
    mirrored = part != "body" and (side > 0) != rear
    if mirrored:
        x = 1 - x
    result = []
    for i in range(h):
        edges = np.flatnonzero(np.diff(np.r_[False, mask[i], False])).reshape(-1, 2)
        a, b = w * (x[i] - width[i] / 2), w * (x[i] + width[i] / 2)
        if len(edges):
            # Interseção com a ilha mais próxima do centro da peça. Se já
            # está separada em ambos os lados, usar toda a tinta dessa peça.
            lo, hi = min(
                edges, key=lambda ab: max(0, ab[0] - w * x[i], w * x[i] - ab[1])
            )
            if (hi - lo) < width[i] * w * 1.52:
                a, b = lo, hi - 1
            else:
                a, b = max(lo, a), min(hi - 1, b)
        result.append((a + 0.9, max(a + 1, b - 0.9)))
    return np.asarray(result)


@lru_cache(maxsize=32)
def triangles(rings):
    a = np.arange((rings - 1) * N)
    b = a // N * N + (a + 1) % N
    return np.r_[np.stack([a, b, a + N], 1), np.stack([b, b + N, a + N], 1)]


class Cell:
    def __init__(self, skin, matrix, surface=paint):
        self.surface = surface
        self.skin, self.matrix = skin, matrix
        self.depth = np.full(S * S, -np.inf)
        self.rgb = np.zeros((S * S, 3), np.uint8)
        self.owner = np.zeros(S * S, np.uint8)

    def project(self, pts):
        p = pts @ self.matrix.T
        p[..., :2] = S / 2 + PX * p[..., :2]
        return p

    def loft(self, owner, part, side, centres, radii, tex_y):
        """Um tubo contínuo por membro (inclusive cotovelo, punho e dedos).
        O referencial passa pela bissetriz da junta. Não sobra a metade antiga
        do braço no tronco e não há duas botas em posições de origem e destino.
        """
        c = np.asarray(centres)
        direction = unit(np.diff(c, axis=0))
        axis = unit(
            np.vstack([direction[0], direction[:-1] + direction[1:], direction[-1]])
        )
        across = unit(np.array([1, 0, 0]) - axis * axis[:, 0:1])
        outward = np.cross(across, axis)
        rx, rz = np.transpose(radii)
        xyz = (
            c[:, None]
            + (across * rx[:, None])[:, None] * CO[None, :, None]
            + (outward * rz[:, None])[:, None] * SI[None, :, None]
        )
        p = self.project(xyz).reshape(-1, 3)
        # Normal só para luz de recorte; os óculos, tecido, tatuagens, fivelas
        # e respiradores são amostrados como tinta, não luz procedural.
        normals = (
            unit(
                across[:, None] * CO[None, :, None]
                + outward[:, None] * SI[None, :, None]
            )
            @ self.matrix.T
        )
        uv = np.stack(np.broadcast_arrays(CO, SI, np.array(tex_y)[:, None]), axis=-1)
        attrs = np.concatenate((uv, normals), axis=-1).reshape(-1, 6)
        tri = triangles(len(c))
        # Rasterizar apenas as caixas das faces com área, vetorizado em NumPy.
        points = p[tri]
        d1 = points[:, 1] - points[:, 0]
        d2 = points[:, 2] - points[:, 0]
        det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]
        lo = np.maximum(0, np.ceil(points[:, :, :2].min(axis=1) - 0.5).astype(int))
        hi = np.minimum(S - 1, np.floor(points[:, :, :2].max(axis=1) - 0.5).astype(int))
        size = np.maximum(0, hi + 1 - lo)
        counts = size.prod(axis=1) * (abs(det) > 1e-6)
        face = np.repeat(np.arange(len(tri)), counts)
        n = np.arange(len(face)) - np.repeat(counts.cumsum() - counts, counts)
        x = lo[face, 0] + n % size[face, 0]
        y = lo[face, 1] + n // size[face, 0]
        dx = x + 0.5 - points[face, 0, 0]
        dy = y + 0.5 - points[face, 0, 1]
        a = (dx * d2[face, 1] - dy * d2[face, 0]) / det[face]
        b = (dy * d1[face, 0] - dx * d1[face, 1]) / det[face]
        z = points[face, 0, 2] + a * d1[face, 2] + b * d2[face, 2]
        pixel = y * S + x
        hit = (
            (a >= -1e-7) & (b >= -1e-7) & (a + b <= 1.0000001) & (z > self.depth[pixel])
        )
        pixel, z = pixel[hit], z[hit]
        np.maximum.at(self.depth, pixel, z)
        near = z == self.depth[pixel]
        pixel = pixel[near]
        idx = tri[face[hit][near]]
        a, b = a[hit][near, None], b[hit][near, None]
        u, v, t, nx, ny, nz = (
            attrs[idx[:, 0]] * (1 - a - b) + attrs[idx[:, 1]] * a + attrs[idx[:, 2]] * b
        ).T
        self.owner[pixel] = owner
        for rear in (False, True):
            m = (v < 0) == rear
            rgb, _ = self.surface(self.skin, rear)
            row = np.clip(np.rint(t[m] * (len(rgb) - 1)).astype(int), 0, len(rgb) - 1)
            left, right = bands(self.skin, rear, part, side, self.surface)[row].T
            col = np.clip(
                np.rint(
                    left
                    + (right - left)
                    * (
                        0.5
                        + (-1 if rear else 1)
                        * (0.42 if part == "body" else 0.345)
                        * u[m]
                    )
                ).astype(int),
                0,
                rgb.shape[1] - 1,
            )
            light = np.clip(
                0.89 - 0.09 * nx[m] - 0.14 * ny[m] + 0.15 * nz[m], 0.69, 1.13
            )
            self.rgb[pixel[m]] = (
                (rgb[row, col] * light[:, None]).clip(0, 255).astype(np.uint8)
            )

    def face(self, view, neck, angle, height, art=None):
        # Similaridade 2D estrita: o mesmo fator para as lentes e o queixo.
        # A nuca gira, mas não é arrastada junto com o braço que faz a entrada.
        im = head(view) if art is None else art
        pivot = {
            "F": (0.5, 0.88),
            "Q": (0.40, 0.86),
            "R": (0.36, 0.83),
            "D": (0.44, 0.84),
            "B": (0.50, 0.88),
        }[view]
        self.stamp(im, neck, angle, height, pivot, 6)

    def stamp(self, im, joint, angle, height, pivot, owner):
        pin = np.array(pivot) * im.size
        x, y, z = self.project(joint)
        co, si = np.cos(angle), np.sin(angle)
        inv = np.array([[co, si], [-si, co]]) * (im.height / (PX * height))
        rect = round(PX * height * max(1.55, im.width / im.height + 0.05))
        left, top = max(0, int(x) - rect), max(0, int(y) - rect)
        w, h = min(S - left, 2 * rect), min(S - top, 2 * rect)
        dx, dy = pin + inv @ np.array([left - x, top - y])
        art = np.asarray(
            im.transform(
                (w, h),
                Image.Transform.AFFINE,
                (inv[0, 0], inv[0, 1], dx, inv[1, 0], inv[1, 1], dy),
                Image.Resampling.BICUBIC,
            )
        )
        iy, ix = np.nonzero(art[:, :, 3] >= 90)
        pixel = (top + iy) * S + left + ix
        # O centro convexo excede a linha da gola, mas o braço realmente mais
        # próximo ainda pode ocluir o cabelo. Nada de repintar o rosto por cima.
        d = z + 5 + 3 * (1 - np.minimum(1, abs(ix + left - x) / (PX * height * 0.5)))
        hit = d > self.depth[pixel]
        q = pixel[hit]
        self.depth[q] = d[hit]
        self.rgb[q] = art[iy[hit], ix[hit], :3]
        self.owner[q] = owner

    def finish(self):
        own = self.owner.reshape(S, S)
        # Traço de contorno na silhueta e no lado próximo de uma oclusão,
        # não desenhar uma linha entre ombro e manga que se tocam.
        z = self.depth.reshape(S, S)
        ink = own != 0
        low = ndimage.minimum_filter(z, size=3)
        edge = ink & (own != 6) & (z > low + 6)
        rgb = self.rgb.reshape(S, S, 3)
        rgb[edge] = (rgb[edge] * 0.60).astype(np.uint8)
        rgba = np.dstack((rgb, ink.astype(np.uint8) * 255))
        small = np.array(
            Image.fromarray(rgba).resize((CELL, CELL), Image.Resampling.LANCZOS)
        )
        small[small[:, :, 3] < 28] = 0
        return Image.fromarray(small)
