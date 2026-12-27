import copy
import shutil
import yaml
from pathlib import Path

from PIL import Image

from ui_support import ThemeTestCase
from config.pets import render_assets

PREFIX = "title-sequence.yaml: "
VALID = {
    "fade_ms": 100,
    "colors": {"ink": "#000000", "cream": "#ffffff"},
    "styles": {"text": {"color": "ink"}},
    "sprites": {"logo": {"file": "logo.png"}},
    "cards": [
        {"background": "cream", "hold_ms": 1000, "drop": {"element": 1, "ms": 300},
         "chime": [[1047, 90], [0, 20], [2093, 420]],
         "elements": [{"type": "text", "at": [117, 100], "align": "center", "style": "text", "text": "AB"},
                      {"type": "sprite", "at": [20, 20], "sprite": "logo"}]},
        {"background": "pet", "hold_ms": 500,
         "elements": [{"type": "pet", "at": [117, 200]}]},
    ],
}


class TitleTests(ThemeTestCase):
    def title(self, mutate=None, png=True):
        data = copy.deepcopy(VALID)
        if mutate:
            mutate(data)
        (self.base / "title").mkdir(exist_ok=True)
        if png:
            Image.new("RGBA", (10, 4), (200, 0, 0, 255)).save(self.base / "title/logo.png")
        (self.base / "title-sequence.yaml").write_text(yaml.safe_dump(data, sort_keys=False), encoding="utf-8")

    def card_el(self, change, index=0):
        self.title(lambda d: d["cards"][0]["elements"][index].update(change))

    def test_valid_file_emits_constants(self):
        self.title()
        text = render_assets(self.base)
        for fragment in ('#include "TitleTypes.h"', "inline constexpr UiTheme TITLE_THEME = {",
                         "title_screens, 2, THEMES[ACTIVE_THEME].layout};",
                         "inline constexpr TitleCardDef TITLE_CARDS[] = {",
                         "{1000, 1, 300, title_chime_0, 3},", "{500, 255, 0, nullptr, 0},",
                         "inline constexpr Step title_chime_0[] = {{1047, 90}, {0, 20}, {2093, 420}};",
                         "TITLE_CARD_COUNT = 2;", "TITLE_FADE_MS = 100;", "title_sprites[]", "title_styles[]",
                         "title_card_0[]", "title_card_1[]", "tiny_font,"):
            self.assertIn(fragment, text)

    def test_missing_file_means_no_cards(self):
        text = render_assets(self.base)
        self.assertIn("TITLE_CARDS = nullptr;", text)
        self.assertIn("TITLE_CARD_COUNT = 0;", text)
        self.assertIn("TITLE_FADE_MS = 250;", text)
        self.assertIn("nullptr, 0, THEMES[ACTIVE_THEME].layout};", text)

    def test_empty_cards(self):
        self.title(lambda d: d.update(cards=[]))
        text = render_assets(self.base)
        self.assertIn("TITLE_CARD_COUNT = 0;", text)
        self.assertIn("TITLE_FADE_MS = 100;", text)

    def test_unknown_top_level_key(self):
        self.title(lambda d: d.update(extra=1))
        self.fails(PREFIX + "extra: unknown field")

    def test_unknown_card_key(self):
        self.title(lambda d: d["cards"][1].update(extra=1))
        self.fails(PREFIX + "cards[1].extra: unknown field")

    def test_bind_is_rejected(self):
        self.card_el({"bind": "tea_name", "chars": 3, "text": None})
        self.card_el({"bind": "tea_name"})
        self.fails(PREFIX + "cards[0].elements[0].bind", "no value slots")

    def test_button_is_rejected(self):
        self.card_el({"type": "button", "size": [40, 20], "label": "ab", "style": "text",
                      "sprite": "logo", "focus_sprite": "logo", "action": "back"})
        self.fails(PREFIX + "cards[0].elements[0].type", "button", "text, sprite, pet")

    def test_qr_is_rejected(self):
        self.card_el({"type": "qr"})
        self.fails(PREFIX + "cards[0].elements[0].type", "qr")

    def test_text_outside_circle(self):
        self.card_el({"at": [5, 5]})
        self.fails(PREFIX + "cards[0].elements[0].at", "not inside the visible circle")

    def test_sprite_outside_canvas(self):
        self.card_el({"at": [230, 20]}, 1)
        self.fails(PREFIX + "cards[0].elements[1].at", "outside the 234x234 canvas")

    def test_hold_ms_range(self):
        for bad in (199, 10001):
            self.title(lambda d: d["cards"][0].update(hold_ms=bad))
            self.fails(PREFIX + "cards[0].hold_ms")

    def test_fade_ms_range(self):
        for bad in (-1, 2001):
            self.title(lambda d: d.update(fade_ms=bad))
            self.fails(PREFIX + "fade_ms")

    def test_fade_zero_is_allowed(self):
        self.title(lambda d: d.update(fade_ms=0))
        self.assertIn("TITLE_FADE_MS = 0;", render_assets(self.base))

    def test_drop_ms_range(self):
        for bad in (99, 3001):
            self.title(lambda d: d["cards"][0]["drop"].update(ms=bad))
            self.fails(PREFIX + "cards[0].drop.ms")

    def test_drop_element_range(self):
        self.title(lambda d: d["cards"][0]["drop"].update(element=2))
        self.fails(PREFIX + "cards[0].drop.element")

    def test_bad_chime_notes(self):
        cases = [([[50, 100]], "chime[0][0]"), ([[1000, 5]], "chime[0][1]"), ([[1000]], "chime[0]"),
                 ([1000], "chime[0]"), ([[9000, 100]], "chime[0][0]"), ([], "chime"),
                 ([[1000, 10]] * 17, "chime"), ("beep", "chime")]
        for chime, path in cases:
            self.title(lambda d: d["cards"][0].update(chime=chime))
            self.fails(PREFIX + "cards[0]." + path)

    def test_sixteen_notes_are_allowed(self):
        self.title(lambda d: d["cards"][0].update(chime=[[1000, 10]] * 16))
        render_assets(self.base)

    def test_nine_cards(self):
        self.title(lambda d: d.update(cards=[copy.deepcopy(d["cards"][1]) for _ in range(9)]))
        self.fails(PREFIX + "cards:", "at most 8")

    def test_unknown_background(self):
        self.title(lambda d: d["cards"][1].update(background="nope"))
        self.fails(PREFIX + "cards[1].background", "unknown colour")

    def test_missing_sprite_file(self):
        self.title(png=False)
        self.fails(PREFIX + "sprites.logo.file", "logo.png not found")

    def test_unknown_character(self):
        self.card_el({"text": "AZ"})
        self.fails(PREFIX + "cards[0].elements[0].text", "no character")

    def test_card_without_elements(self):
        self.title(lambda d: d["cards"][1].update(elements=[]))
        self.fails(PREFIX + "cards[1].elements", "1 to 16")
