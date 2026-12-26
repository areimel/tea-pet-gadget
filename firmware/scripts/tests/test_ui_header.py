import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

import yaml

from pet_support import make_font, make_theme
from support import ROOT
from ui_support import ThemeTestCase
from config import ui_contract
from config.pets import render_assets


class HeaderTests(ThemeTestCase):
    def setUp(self):
        super().setUp()
        self.theme()
        make_font(self.base, theme_id="zed")
        make_theme(self.base, "zed")
        self.text = render_assets(self.base, "zed")

    def test_enums_follow_the_contract(self):
        def camel(name):
            return "".join(p.capitalize() for p in name.split("_"))
        for kind, items in (("Screen", ui_contract.SCREENS), ("Slot", ui_contract.SLOTS),
                            ("Action", ui_contract.ACTIONS)):
            self.assertIn(f"enum class {kind} : uint8_t {{ {', '.join(map(camel, items))}, Count }};", self.text)

    def test_themes_and_active_theme(self):
        self.assertIn("inline constexpr UiTheme THEMES[] = {", self.text)
        self.assertIn("THEME_COUNT = 2;", self.text)
        self.assertIn("ACTIVE_THEME = 1;", self.text)
        self.assertLess(self.text.index('{"tiny", "Tiny"'), self.text.index('{"zed", "Tiny"'))

    def test_default_active_theme_is_the_first(self):
        self.assertIn("ACTIVE_THEME = 0;", render_assets(self.base))

    def test_rectangles(self):
        t = self.text
        # "AB" centred at 117, scale 1, outline: width 7, so x 114, then grown by 1 each side
        self.assertIn('{UiElementType::Text, {113, 49, 9, 4}, UiAlign::Center, 0, 255, 255, "AB", 255, 255, 0}', t)
        # 3 chars at scale 2 right-aligned at 200: width 3*4*2-2 = 22, height 4
        self.assertIn("{UiElementType::Text, {178, 100, 22, 4}, UiAlign::Right, 1, 255, 255, nullptr, 1, 255, 0}", t)
        # 8x6 sprite at scale 2
        self.assertIn("{UiElementType::Sprite, {10, 20, 16, 12}, UiAlign::Left, 255, 0, 255, nullptr, 255, 255, 2}", t)
        # button: its own rectangle, label upper-cased by the firmware not the build
        self.assertIn('{UiElementType::Button, {90, 100, 40, 20}, UiAlign::Center, 0, 0, 1, "ab", 255, 3, 0}', t)
        # QR code: a square of its own, its slot is the content
        self.assertIn("{UiElementType::Qr, {90, 60, 40, 40}, UiAlign::Left, 255, 255, 255, nullptr, 37, 255, 0}", t)
        self.assertIn("{UiElementType::Pet, {117, 200, 0, 0}, UiAlign::Left, 255, 255, 255, nullptr, 255, 255, 0}", t)

    def test_styles_and_sprites(self):
        self.assertIn("{0x0000, 0xFFFF, true, 1},", self.text)
        self.assertIn("{0x0000, 0x0000, false, 2},", self.text)
        self.assertIn("zed_sprite_panel_pixels, zed_sprite_panel_palette, 8, 6, 1, 2}, 1, 1, 1, 1}", self.text)

    def test_layout(self):
        t = self.text
        self.assertIn("     {100,\n      {{-45, 0, {35, 35, 23, 23}}, {45, 0, {176, 35, 23, 23}}},\n      zed_font,\n", t)
        self.assertIn('{UiElementType::Text, {67, 186, 101, 4}, UiAlign::Center, 0, 255, 255, nullptr, 255, 255, 0},\n'
                      '       {UiElementType::Text, {67, 202, 101, 4}, UiAlign::Center, 0, 255, 255, nullptr, 255, 255, 0}}', t)

    def test_layout_follows_the_theme(self):
        self.theme(lambda d: (d["layout"]["buttons"]["b"].update(angle=90, style="text"),
                              d["layout"]["notice"].update(at=[117, 180], line_height=20)))
        text = render_assets(self.base, "tiny")
        self.assertIn("{90, 0, {215, 102, 5, 30}}", text)
        self.assertIn("{67, 179, 101, 4}", text)
        self.assertIn("{67, 199, 101, 4}", text)

    def test_notice_font_sizes_the_notice(self):
        font = {"sheet": "font.png", "cell": [2, 1], "origin": [1, 1], "pitch": [4, 3],
                "ink": [0, 0, 0], "rows": ["Aa"]}
        (self.base / "ui/themes/tiny/small.yaml").write_text(yaml.safe_dump(font), encoding="utf-8")
        self.theme(lambda d: d["layout"]["notice"].update(font="small.yaml"))
        text = render_assets(self.base, "tiny")
        self.assertIn('tiny_notice_font = {tiny_notice_font_bits, tiny_notice_font_chars, 2, 1, 2};', text)
        self.assertIn("      tiny_notice_font,\n", text)
        self.assertIn("{79, 186, 76, 3}", text)   # 25 * 3 - 1 = 74 wide, 1 high, outline 1
        self.assertIn("{113, 49, 9, 4}", text)    # other text keeps the theme's font

    def test_empty_screens_have_no_array(self):
        self.assertIn("{nullptr, 0, true, 0x0000},", self.text)
        self.assertNotIn("zed_screen_about[]", self.text)

    def test_solid_background_colour(self):
        self.theme(lambda d: d["screens"]["about"].update(background="cream"))
        text = render_assets(self.base, "tiny")
        self.assertIn("{nullptr, 0, false, 0xFFFF},", text)


@unittest.skipUnless(shutil.which("g++"), "g++ not installed")
class HostCompileTest(unittest.TestCase):
    def test_real_theme_header_compiles(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            (out / "generated_assets.h").write_text(render_assets(ROOT, "sprout"), encoding="utf-8")
            (out / "x.cpp").write_text(
                '#include "generated_assets.h"\n'
                "using namespace Assets;\n"
                'static_assert(THEME_COUNT >= 1, "themes");\n'
                'static_assert(THEMES[ACTIVE_THEME].screenCount == (int)Ui::Screen::Count, "screens");\n'
                'static_assert(THEMES[ACTIVE_THEME].font.cellH > 0, "font");\n'
                'static_assert(TITLE_THEME.screenCount == TITLE_CARD_COUNT, "title cards");\n'
                "const TitleCardDef* cards = TITLE_CARDS;\n"
                "int main() { return cards != nullptr || TITLE_THEME.layout.radius > 0; }\n", encoding="utf-8")
            result = subprocess.run(
                ["g++", "-std=gnu++17", "-fsyntax-only", f"-I{ROOT / 'lib/sprite/src'}",
                 f"-I{ROOT / 'lib/ui/src'}", f"-I{ROOT / 'lib/alert/src'}", f"-I{ROOT / 'lib/title/src'}", f"-I{out}", str(out / "x.cpp")], capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)

    def test_real_theme_screens_all_validate(self):
        self.assertIn("ACTIVE_THEME = 0;", render_assets(ROOT))


if __name__ == "__main__":
    unittest.main()
