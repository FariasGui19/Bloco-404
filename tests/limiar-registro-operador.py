"""O custo do fit é da página, não da estatura. Rodar com as dependências de arte."""

from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
import sys
import unittest

from PIL import Image

TOOLS = Path(__file__).resolve().parents[1] / "tools"
sys.path.insert(0, str(TOOLS))
spec = spec_from_file_location("atlas_limiar", TOOLS / "preparar-atlas-limiar.py")
pack = module_from_spec(spec)
spec.loader.exec_module(pack)


class Registro(unittest.TestCase):
    def test_compensa_em_torno_do_pe_e_preserva_deslocamento(self):
        # A passada/golpe de outra linha forçou o fit da página para 1.25.
        sheet = Image.new("RGBA", (256, 256))
        sheet.paste("#ffaa33", (120, 88, 152, 228))
        restored = pack.native_stance("civil", sheet, 1.25)
        self.assertEqual(restored.getbbox(), (118, 53, 158, 228))
        self.assertEqual(sheet.getbbox(), (120, 88, 152, 228))
        self.assertIs(pack.native_stance("civil", restored, 1), restored)

    def test_recusa_guarda_estatura_e_apoio_errados(self):
        for box, fit in [
            ((20, 88, 120, 228), 1.25),
            ((120, 88, 152, 228), 1),
            ((120, 52, 152, 226), 1),
        ]:
            with self.subTest(box=box, fit=fit):
                sheet = Image.new("RGBA", (256, 256))
                sheet.paste("white", box)
                with self.assertRaises(ValueError):
                    pack.native_stance("civil", sheet, fit)


if __name__ == "__main__":
    unittest.main()
