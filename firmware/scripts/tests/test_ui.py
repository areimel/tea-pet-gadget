import copy
import shutil
import unittest

from pet_support import make_font, make_pet
from support import ROOT, default_config, make_ctx
from ui_support import PREFIX, ThemeTestCase
from config import ui_contract
from config.core import ConfigError
from config.pets import render_assets
from generate_config import render


class KeyRuleTests(ThemeTestCase):
    def test_fixture_is_valid(self):
        self.theme()
        render_assets(self.base)

    def test_unknown_key_at_top_level(self):
        self.theme(lambda d: d.update(extra=1))
        self.fails(PREFIX + "extra: unknown field")

    def test_unknown_key_in_style(self):
        self.theme(lambda d: d["styles"]["text"].update(extra=1))
        self.fails(PREFIX + "styles.text.extra: unknown field")

    def test_unknown_key_in_sprite(self):
        self.theme(lambda d: d["sprites"]["panel"].update(extra=1))
        self.fails(PREFIX + "sprites.panel.extra: unknown field")

    def test_unknown_key_in_screen(self):
        self.theme(lambda d: d["screens"]["menu"].update(extra=1))
        self.fails(PREFIX + "screens.menu.extra: unknown field")

    def test_unknown_key_in_element(self):
        self.element_fails(0, {"extra": 1}, "extra", "unknown field")

    def test_element_key_of_another_type(self):
        self.element_fails(4, {"size": [1, 1]}, "size", "unknown field")

    def test_unknown_element_type(self):
        self.element_fails(0, {"type": "blob"}, "type", "one of text, pet, sprite, button, qr")

    def test_missing_screen(self):
        self.theme(lambda d: d["screens"].pop("about"))
        self.fails(PREFIX + "screens:", "missing screens ['about']")

    def test_extra_screen(self):
        self.theme(lambda d: d["screens"].update(settings={"background": "pet", "elements": []}))
        self.fails(PREFIX + "screens.settings: unknown screen")

    def test_too_many_elements(self):
        self.menu(lambda els: els.extend([copy.deepcopy(els[0]) for _ in range(ui_contract.MAX_ELEMENTS)]))
        self.fails(PREFIX + "screens.menu.elements:", "at most 16")

    def test_bad_screen_background(self):
        self.theme(lambda d: d["screens"]["menu"].update(background="nope"))
        self.fails(PREFIX + "screens.menu.background", "unknown colour")

    def test_bad_colour_value_and_name(self):
        self.theme(lambda d: d["colors"].update(ink="red"))
        self.fails(PREFIX + "colors.ink", "#rrggbb")
        self.theme(lambda d: d["colors"].update(Bad="#000000"))
        self.fails(PREFIX + "colors.Bad", "lowercase identifiers")

    def test_bad_name_length(self):
        self.theme(lambda d: d.update(name="x" * 17))
        self.fails(PREFIX + "name", "1 to 16")


class NameRuleTests(ThemeTestCase):
    def test_unknown_slot(self):
        self.element_fails(1, {"bind": "nope"}, "bind", "unknown slot 'nope'")

    def test_unknown_action(self):
        self.element_fails(3, {"action": "nope"}, "action", "unknown action 'nope'")

    def test_unknown_style_in_text(self):
        self.element_fails(0, {"style": "nope"}, "style", "unknown style 'nope'")

    def test_unknown_style_colour(self):
        self.theme(lambda d: d["styles"]["text"].update(outline="nope"))
        self.fails(PREFIX + "styles.text.outline", "unknown colour 'nope'")

    def test_unknown_sprite_in_sprite_and_button(self):
        self.element_fails(2, {"sprite": "nope"}, "sprite", "unknown sprite 'nope'")
        self.element_fails(3, {"focus_sprite": "nope"}, "focus_sprite", "unknown sprite")

    def test_text_with_both_text_and_bind(self):
        self.element_fails(0, {"bind": "tea_name", "chars": 3}, "", "exactly one of")

    def test_text_with_neither(self):
        self.menu(lambda els: els[0].pop("text"))
        self.fails(PREFIX + "screens.menu.elements[0]:", "exactly one of")

    def test_bind_without_chars(self):
        self.menu(lambda els: els[1].pop("chars"))
        self.fails(PREFIX + "screens.menu.elements[1]:", "needs `chars`")

    def test_chars_with_literal(self):
        self.element_fails(0, {"chars": 2}, "chars", "only for `bind`")

    def test_chars_out_of_range(self):
        self.element_fails(1, {"chars": ui_contract.MAX_SLOT_CHARS + 1}, "chars", "between 1 and 20")

    def test_literal_character_font_lacks(self):
        self.element_fails(0, {"text": "AZ"}, "text", "no character 'Z'")

    def test_literal_lowercase_counts_as_uppercase(self):
        self.menu(lambda els: els[0].update(text="a b"))
        render_assets(self.base)

    def test_button_label_character_font_lacks(self):
        self.element_fails(3, {"label": "Q"}, "label", "no character 'Q'")

    def test_bad_align(self):
        self.element_fails(0, {"align": "middle"}, "align", "left, center, right")


class GeometryTests(ThemeTestCase):
    def test_text_outside_visible_circle(self):
        self.element_fails(0, {"at": [117, 2]}, "at", "not inside the visible circle")

    def test_text_corner_outside_circle_although_in_canvas(self):
        self.element_fails(1, {"at": [232, 20]}, "at", "not inside the visible circle")

    def test_outline_counts_toward_the_rectangle(self):
        # "AB" at scale 1 is 7x2 (9x4 with the outline). At x=3 the plain text still fits the
        # circle; the outline reaches x=2 and does not.
        self.menu(lambda els: els[0].update(at=[3, 98], align="left"))
        self.fails(PREFIX + "screens.menu.elements[0].at", "not inside")
        self.menu(lambda els: els[0].update(at=[4, 98], align="left"))
        render_assets(self.base)

    def test_button_outside_visible_circle(self):
        self.element_fails(3, {"at": [0, 0]}, "at", "not inside the visible circle")

    def test_qr_rules(self):
        self.element_fails(5, {"at": [0, 0]}, "at", "QR code at (0, 0)", "not inside the visible circle")
        self.element_fails(5, {"bind": "nope"}, "bind", "unknown slot 'nope'")
        self.element_fails(5, {"size": 0}, "size", "between 1 and 234")
        self.element_fails(5, {"size": [40, 40]}, "size")
        self.element_fails(5, {"label": "x"}, "label", "unknown field")
        self.element_fails(5, {"bind": None}, "bind")

    def test_sprite_outside_canvas(self):
        self.element_fails(2, {"at": [225, 20]}, "at", "outside the 234x234 canvas")
        self.element_fails(2, {"at": [-1, 20]}, "at", "outside the 234x234 canvas")

    def test_sprite_scale_counts(self):
        self.element_fails(2, {"at": [220, 20], "scale": 2}, "at", "16x12")

    def test_pet_off_canvas(self):
        self.element_fails(4, {"at": [2, 2]}, "at", "pet 'tiny'", "outside the 234x234 canvas")

    def test_pet_scale_counts(self):
        self.element_fails(4, {"at": [117, 8], "scale": 7}, "at", "14x14")

    def test_every_pet_is_checked(self):
        data = {"name": "Big", "sprite": {"sheet": "sprites.png", "frame": [2, 2], "scale": 7},
                "background": "background.png",
                "animations": {"idle": {"frames": [0], "fps": 1}}}
        make_pet(self.base, "big", pet=data)
        self.menu(lambda els: els[4].update(at=[117, 10]))
        self.fails(PREFIX + "screens.menu.elements[4].at", "pet 'big'")

    def test_button_smaller_than_sprite_borders(self):
        self.element_fails(3, {"size": [3, 20]}, "size", "smaller than the borders of focus_sprite")

    def test_slice_must_fit_the_image(self):
        self.theme(lambda d: d["sprites"]["panel"].update(slice=[5, 1, 5, 1]))
        self.fails(PREFIX + "sprites.panel.slice", "do not fit")

    def test_slice_range(self):
        self.theme(lambda d: d["sprites"]["panel"].update(slice=[65, 0, 0, 0]))
        self.fails(PREFIX + "sprites.panel.slice[0]", "between 0 and 64")


class FolderTests(ThemeTestCase):
    def test_missing_png(self):
        self.theme()
        (self.base / "ui/themes/tiny/panel.png").unlink()
        self.fails(PREFIX + "sprites.panel.file: file panel.png not found")

    def test_missing_theme_yaml(self):
        (self.base / "ui/themes/tiny/theme.yaml").unlink()
        self.fails("ui/themes/tiny", "no theme.yaml")

    def test_no_themes(self):
        shutil.rmtree(self.base / "ui")
        self.fails("ui/themes: no themes found")

    def test_bad_theme_id(self):
        make_font(self.base, theme_id="Bad-Id")
        self.fails("ui/themes/Bad-Id", "lowercase identifier")

    def test_missing_font_names_the_theme(self):
        (self.base / "ui/themes/tiny/font.yaml").unlink()
        self.fails("ui/themes/tiny/font.yaml: missing file")

    def test_unknown_active_theme(self):
        self.theme()
        self.fails("ui.theme", "unknown theme 'nope'", "available: tiny", active="nope")

    def test_config_section_rejects_bad_theme_id(self):
        data = default_config()
        data["ui"] = {"theme": "Bad-Id"}
        with self.assertRaises(ConfigError) as caught:
            render(data, make_ctx())
        self.assertIn("ui.theme", str(caught.exception))

    def test_config_section_rejects_unknown_key(self):
        data = default_config()
        data["ui"] = {"them": "x"}
        with self.assertRaises(ConfigError) as caught:
            render(data, make_ctx())
        self.assertIn("ui.them: unknown field", str(caught.exception))

    def test_default_config_names_an_existing_theme(self):
        self.assertIn(default_config()["ui"]["theme"], [p.name for p in (ROOT / "ui/themes").iterdir()])


if __name__ == "__main__":
    unittest.main()
