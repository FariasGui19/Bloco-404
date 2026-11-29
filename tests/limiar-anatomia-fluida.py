"""Contrato físico de água/ar. Rodar com as mesmas dependências dos atlas."""

import sys
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from rig_fluidos import (
    ARM,
    BODY_SCALE,
    FOREARM,
    HAND,
    HEAD,
    PAGES,
    SHIN,
    SHOE,
    THIGH,
    VIEWS,
    draw,
    skeleton,
)
from rosto_operador import ROOT, head
from volume_fluido import FIT, PX, Cell


class Anatomia(unittest.TestCase):
    def test_quatro_cadeias_de_comprimento_fisico_invariavel(self):
        for phrase in {p for page in PAGES.values() for _, p, _ in page}:
            for i in range(8):
                for side in (-1, 1):
                    arm, leg = skeleton(phrase, i, side)
                    for chain, lengths in [(arm, [26, 23, 11]), (leg, [37, 34, 14])]:
                        np.testing.assert_allclose(
                            np.linalg.norm(np.diff(chain, axis=0), axis=1), lengths
                        )
        self.assertEqual(
            (ARM, FOREARM, HAND, THIGH, SHIN, SHOE), (26, 23, 11, 37, 34, 14)
        )
        self.assertLessEqual(HAND / HEAD, 0.36)
        self.assertLessEqual(HEAD / 175, 0.18)

    def test_256_celulas_face_rigida_donos_e_guarda(self):
        # Comparar a FACE antes da oclusão com a área do doador sem rotação.
        # Uma componente só não bastaria: três braços colados também passariam.
        # Verificar a topologia antes de ocultar e a silhueta DEPOIS do pack.
        old_loft, old_face = Cell.loft, Cell.face
        owners = []

        def loft(c, owner, *args):
            owners.append(owner)
            return old_loft(c, owner, *args)

        def face(c, view, neck, angle, height):
            owners.append(6)
            single = Cell(c.skin, c.matrix)
            old_face(single, view, neck, angle, height)
            donor = head(view)
            expected = (
                np.count_nonzero(np.asarray(donor)[:, :, 3] >= 90)
                * (PX * 31 / donor.height) ** 2
            )
            area = np.count_nonzero(single.owner == 6)
            self.assertAlmostEqual(area / expected, 1, delta=0.024)
            old_face(c, view, neck, angle, height)
            self.assertGreater(np.count_nonzero(c.owner == 6), 0.32 * area)

        with patch.object(Cell, "loft", loft), patch.object(Cell, "face", face):
            audited = 0
            for name, rows in PAGES.items():
                skin = "mare" if name.startswith("nado") else "civil"
                with Image.open(
                    ROOT / "assets/sprites/campo-dimensional" / f"{name}.png"
                ) as sheet:
                    for r, (view, phrase, _) in enumerate(rows):
                        areas = []
                        for i in range(8):
                            with self.subTest(name=name, view=view, phase=i):
                                owners.clear()
                                c = draw(skin, view, phrase, i)
                                self.assertEqual(sorted(owners), list(range(1, 7)))
                                np.testing.assert_allclose(
                                    c.matrix.T @ c.matrix,
                                    np.eye(3) * BODY_SCALE[skin] ** 2,
                                    atol=1e-12,
                                )
                                self.assertTrue(
                                    np.allclose(
                                        c.project(np.array([0.0, 0.0, 0.0])),
                                        [256, 256, 0],
                                    )
                                )
                                tile = sheet.crop(
                                    (256 * i, 256 * r, 256 * i + 256, 256 * r + 256)
                                )
                                box = tile.getbbox()
                                self.assertGreaterEqual(
                                    min(*box[:2], 256 - box[2], 256 - box[3]), 16
                                )
                                ink = np.asarray(tile)[:, :, 3] >= 96
                                self.assertEqual(
                                    ndimage.label(ink, np.ones((3, 3)))[1], 1
                                )
                                areas.append(ink.sum())
                                audited += 1
                        self.assertGreater(min(areas), 2400)
                        # Braçada: a oclusão muda a área VISÍVEL, não o tamanho dos ossos.
                        self.assertLess(max(areas) / min(areas), 1.65)
            self.assertEqual(audited, 256)
            self.assertEqual(FIT, 9 / 8)
            self.assertEqual({x[1] for x in VIEWS.values()}, set("FQRDB"))


if __name__ == "__main__":
    unittest.main()
