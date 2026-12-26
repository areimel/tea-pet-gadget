import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

import yaml

from pet_support import FONT, PET, make_font, make_pet
from support import ROOT
from config import font as fontmod, pets
from config.core import ConfigError
from config.sprites import to_palette


class ConversionTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = Path(tmp.name)
        make_font(self.base)
        make_pet(self.base)

    def test_palette_and_transparency(self):
        pixels, palette = to_palette([bytes((255, 0, 0, 255)), bytes((9, 9, 9, 127)),
                                      bytes((0, 255, 0, 128)), bytes((255, 0, 0, 255))],
                                     256, "k", transparent=True)
        self.assertEqual(list(pixels), [1, 0, 2, 1])
        self.assertEqual(palette, [0, 0xF800, 0x07E0])

    def test_background_is_opaque_indexed(self):
        pixels, palette = to_palette([bytes((0, 0, 255)), bytes((0, 0, 0))], 256, "k")
        self.assertEqual(list(pixels), [0, 1])
        self.assertEqual(palette, [0x001F, 0])

    def test_frames_deduplicated_and_renumbered(self):
        pet = pets.load_pet(self.base, "tiny")
        # idle uses 0,1; wave uses 1,3: stored frames are 0,1,3 -> new numbers 0,1,2
        self.assertEqual(pet["frames"], 3)
        self.assertEqual(len(pet["pixels"]), 3 * 4)
        self.assertEqual([a["frames"] for a in pet["anims"]], [[0, 1], [1, 2]])
        self.assertEqual(pet["palette"][0], 0)
        self.assertEqual(len(pet["palette"]), 4)  # transparent + 3 reds

    def test_header_layout(self):
        text = pets.render_assets(self.base)
        self.assertIn('#include "SpriteTypes.h"', text)
        self.assertIn("namespace Assets {", text)
        self.assertIn("inline constexpr PetDef PETS[]", text)
        self.assertNotIn("FontDef FONT", text)
        self.assertIn('{"idle", tiny_anim_idle,', text)
        self.assertIn('#include "UiTypes.h"', text)
        self.assertIn("tiny_anim_idle", text)
        self.assertIn("{tiny_bg_pixels, tiny_bg_palette, 234, 234, 1}", text)

    def test_idle_index_follows_yaml_order(self):
        data = {**PET, "animations": {"wave": PET["animations"]["wave"], "idle": PET["animations"]["idle"]}}
        make_pet(self.base, pet=data)
        self.assertIn("tiny_animations, 2, 1, tiny_states},", pets.render_assets(self.base))

    def test_font_bit_packing(self):
        font = fontmod.load_font(self.base, "tiny")
        self.assertEqual(font["chars"], "ABC")
        self.assertEqual((font["cell_w"], font["cell_h"]), (3, 2))
        # A: row0 = X.. -> 0x80, row1 = ..X -> 0x20 ; B: row0 = X.. ; C: row0 = X..
        self.assertEqual(list(font["bits"]), [0x80, 0x20, 0x80, 0x00, 0x80, 0x00])

    def test_font_wide_cells_use_two_bytes(self):
        cfg = {**FONT, "cell": [9, 1], "pitch": [10, 3], "rows": ["A"]}
        make_font(self.base, cfg)
        # sheet is only 9 px wide: origin 1 + 9 > 9
        with self.assertRaises(ConfigError) as caught:
            fontmod.load_font(self.base, "tiny")
        self.assertIn("ui/themes/tiny/font.yaml: rows[0]", str(caught.exception))

    def test_font_errors_name_file_and_key(self):
        cases = [({**FONT, "extra": 1}, "extra: unknown field"),
                 ({**FONT, "rows": ["AA"]}, "rows[0]: duplicate character"),
                 ({**FONT, "pitch": [2, 3]}, "pitch[0]"),
                 ({**FONT, "ink": [0, 0]}, "ink:"),
                 ({**FONT, "sheet": "nope.png"}, "sheet: file nope.png not found")]
        for cfg, fragment in cases:
            with self.subTest(fragment):
                make_font(self.base, cfg)
                with self.assertRaises(ConfigError) as caught:
                    fontmod.load_font(self.base, "tiny")
                self.assertIn("ui/themes/tiny/font.yaml: " + fragment, str(caught.exception))

    def test_font_missing_yaml(self):
        (self.base / "ui/themes/tiny/font.yaml").unlink()
        with self.assertRaises(ConfigError) as caught:
            fontmod.load_font(self.base, "tiny")
        self.assertIn("ui/themes/tiny/font.yaml: missing file", str(caught.exception))

    def test_real_font(self):
        font = fontmod.load_font(ROOT, "sprout")
        self.assertEqual(len(font["chars"]), 53)
        self.assertEqual(len(font["bits"]), 53 * 14)
        self.assertTrue(any(font["bits"][0:14]))  # 'A' has ink

    def test_real_pet_converts(self):
        pet = pets.load_pet(ROOT, "sprout")
        self.assertEqual(pet["frames"], 19)
        self.assertEqual(len(pet["pixels"]), 19 * 32 * 32)
        self.assertEqual(len(pet["bg"]), 234 * 234)
        self.assertEqual(pet["scale"], 3)
        self.assertLessEqual(len(pet["palette"]), 256)


@unittest.skipUnless(shutil.which("g++"), "g++ not installed")
class HostCompileTest(unittest.TestCase):
    def test_generated_header_compiles(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            (out / "generated_assets.h").write_text(pets.render_assets(ROOT), encoding="utf-8")
            (out / "x.cpp").write_text(
                '#include "generated_assets.h"\n'
                "static_assert(Assets::PET_COUNT >= 1, \"pets\");\n"
                "int main() { return Assets::PETS[0].idle + Assets::THEMES[Assets::ACTIVE_THEME].font.glyphCount; }\n",
                encoding="utf-8")
            result = subprocess.run(
                ["g++", "-std=gnu++17", "-fsyntax-only", f"-I{ROOT / 'lib/sprite/src'}", f"-I{ROOT / 'lib/ui/src'}", f"-I{ROOT / 'lib/alert/src'}", f"-I{ROOT / 'lib/title/src'}", f"-I{out}",
                 str(out / "x.cpp")], capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == "__main__":
    unittest.main()
