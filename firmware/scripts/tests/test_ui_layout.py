import unittest

from ui_support import PREFIX, ThemeTestCase
from config import ui_contract
from config.pets import render_assets

# Fixture geometry: font cells 3x2, outline 1. Label A is centred near (46, 46), B near (188, 46);
# each band spans x 35..57 (A) and 176..198 (B), y 35..57. The notice lines are 101x4 at y 186 and 202.


def put(d, **kw):
    d["layout"]["buttons"].update(kw)


def label(d, name, **kw):
    d["layout"]["buttons"][name].update(kw)


def notice(d, **kw):
    d["layout"]["notice"].update(kw)


class LayoutKeyTests(ThemeTestCase):
    def test_layout_is_required(self):
        self.theme(lambda d: d.pop("layout"))
        self.fails(PREFIX + "missing fields ['layout']")

    def test_unknown_key_in_layout(self):
        self.theme(lambda d: d["layout"].update(extra=1))
        self.fails(PREFIX + "layout.extra: unknown field")

    def test_unknown_key_in_buttons(self):
        self.theme(lambda d: put(d, extra=1))
        self.fails(PREFIX + "layout.buttons.extra: unknown field")

    def test_unknown_key_in_a_label(self):
        self.theme(lambda d: label(d, "b", extra=1))
        self.fails(PREFIX + "layout.buttons.b.extra: unknown field")

    def test_unknown_key_in_notice(self):
        self.theme(lambda d: notice(d, extra=1))
        self.fails(PREFIX + "layout.notice.extra: unknown field")

    def test_missing_button(self):
        self.theme(lambda d: d["layout"]["buttons"].pop("b"))
        self.fails(PREFIX + "layout.buttons:", "missing fields ['b']")

    def test_missing_notice_key(self):
        self.theme(lambda d: d["layout"]["notice"].pop("chars"))
        self.fails(PREFIX + "layout.notice:", "missing fields ['chars']")


class LayoutRangeTests(ThemeTestCase):
    def test_radius_range(self):
        self.theme(lambda d: put(d, radius=0))
        self.fails(PREFIX + "layout.buttons.radius", "between 1 and 116")

    def test_angle_range(self):
        self.theme(lambda d: label(d, "a", angle=181))
        self.fails(PREFIX + "layout.buttons.a.angle", "between -180 and 180")

    def test_label_chars_at_least_the_contract(self):
        self.theme(lambda d: put(d, chars=ui_contract.MAX_LABEL_CHARS - 1))
        self.fails(PREFIX + "layout.buttons.chars", f"between {ui_contract.MAX_LABEL_CHARS} and 20")

    def test_label_chars_at_most_20(self):
        self.theme(lambda d: put(d, chars=21))
        self.fails(PREFIX + "layout.buttons.chars", "between 7 and 20")

    def test_notice_chars_range(self):
        self.theme(lambda d: notice(d, chars=ui_contract.MAX_NOTICE_CHARS - 1))
        self.fails(PREFIX + "layout.notice.chars", "between 25 and 30")
        self.theme(lambda d: notice(d, chars=31))
        self.fails(PREFIX + "layout.notice.chars", "between 25 and 30")

    def test_notice_font_must_exist(self):
        self.theme(lambda d: notice(d, font="small.yaml"))
        self.fails(PREFIX + "layout.notice.font", "small.yaml not found")
        self.theme(lambda d: notice(d, font=3))
        self.fails(PREFIX + "layout.notice.font", "must be a file name")

    def test_notice_font_errors_name_its_file(self):
        (self.base / "ui/themes/tiny/small.yaml").write_text("sheet: font.png\n", encoding="utf-8")
        self.theme(lambda d: notice(d, font="small.yaml"))
        self.fails("ui/themes/tiny/small.yaml: missing fields")

    def test_unknown_label_style(self):
        self.theme(lambda d: label(d, "a", style="nope"))
        self.fails(PREFIX + "layout.buttons.a.style", "unknown style 'nope'")

    def test_unknown_notice_style(self):
        self.theme(lambda d: notice(d, style="nope"))
        self.fails(PREFIX + "layout.notice.style", "unknown style 'nope'")

    def test_label_style_must_be_scale_one(self):
        self.theme(lambda d: label(d, "b", style="big"))
        self.fails(PREFIX + "layout.buttons.b.style", "scale 1")


class LayoutGeometryTests(ThemeTestCase):
    def test_outer_edge_inside_the_circle(self):
        # radius + cell height 2 + outline 1 must be at most 116
        self.theme(lambda d: put(d, radius=113))
        render_assets(self.base)
        self.theme(lambda d: put(d, radius=114))
        self.fails(PREFIX + "layout.buttons.radius", "outer edge", "117")

    def test_outer_edge_without_outline(self):
        def mutate(d):
            d["styles"]["plain"] = {"color": "ink"}
            put(d, radius=114)
            label(d, "a", style="plain")
            label(d, "b", style="plain")
        self.theme(mutate)
        render_assets(self.base)

    def test_labels_must_not_overlap(self):
        self.theme(lambda d: label(d, "b", angle=-40))
        self.fails(PREFIX + "layout.buttons:", "labels of A and B overlap")

    def test_labels_only_just_apart_are_fine(self):
        # Bands are 29 px along the arc at 101 px from the centre: they meet 16.4 degrees apart
        self.theme(lambda d: (label(d, "a", angle=-7), label(d, "b", angle=7)))
        self.fails(PREFIX + "layout.buttons:", "overlap")
        self.theme(lambda d: (label(d, "a", angle=-8), label(d, "b", angle=8)))
        render_assets(self.base)

    def test_notice_inside_the_circle(self):
        self.theme(lambda d: notice(d, at=[117, 2]))
        self.fails(PREFIX + "layout.notice.at", "notice line 1", "not inside the visible circle")

    def test_second_notice_line_inside_the_circle(self):
        self.theme(lambda d: notice(d, at=[117, 214]))
        self.fails(PREFIX + "layout.notice.at", "notice line 2", "not inside the visible circle")

    def test_notice_lines_must_not_overlap(self):
        self.theme(lambda d: notice(d, line_height=3))   # lines are 4 high with the outline
        self.fails(PREFIX + "layout.notice.line_height", "overlap")
        self.theme(lambda d: notice(d, line_height=4))
        render_assets(self.base)

    def test_notice_at_range(self):
        self.theme(lambda d: notice(d, at=[117]))
        self.fails(PREFIX + "layout.notice.at", "list of 2 integers")


class ElementOverlapTests(ThemeTestCase):
    def test_text_over_label_a(self):
        self.menu(lambda els: els[0].update(at=[46, 45]))
        self.fails(PREFIX + "screens.menu.elements[0].at", "label of button A")

    def test_text_over_label_b(self):
        self.menu(lambda els: els[0].update(at=[188, 45]))
        self.fails(PREFIX + "screens.menu.elements[0].at", "label of button B")

    def test_button_over_a_label(self):
        self.menu(lambda els: els[3].update(at=[160, 40], size=[30, 20]))
        self.fails(PREFIX + "screens.menu.elements[3].at", "label of button B")

    def test_text_in_the_bounding_box_but_off_the_band_is_fine(self):
        # The top-left corner of A's box (x 35..57, y 35..57) is clear of the arc.
        self.menu(lambda els: els[0].update(at=[39, 39], align="left"))
        render_assets(self.base)

    def test_text_over_the_notice(self):
        self.menu(lambda els: els[0].update(at=[117, 187]))
        self.fails(PREFIX + "screens.menu.elements[0].at", "notice")

    def test_text_over_the_second_notice_line(self):
        self.menu(lambda els: els[0].update(at=[117, 203]))
        self.fails(PREFIX + "screens.menu.elements[0].at", "notice")

    def test_other_screens_are_checked(self):
        self.theme(lambda d: d["screens"]["about"]["elements"].append(
            {"type": "text", "at": [117, 200], "align": "center", "style": "text", "text": "AB"}))
        self.fails(PREFIX + "screens.about.elements[0].at", "notice")

    def test_qr_over_a_label(self):
        self.menu(lambda els: els[5].update(at=[40, 40]))
        self.fails(PREFIX + "screens.menu.elements[5].at", "label of button A")

    def test_qr_over_the_notice(self):
        self.menu(lambda els: els[5].update(at=[90, 170]))
        self.fails(PREFIX + "screens.menu.elements[5].at", "notice")

    def test_pets_and_sprites_are_exempt(self):
        # the fixture menu's pet sits over the notice; this puts a sprite on label A too
        self.menu(lambda els: els[2].update(at=[40, 40]))
        render_assets(self.base)


if __name__ == "__main__":
    unittest.main()
