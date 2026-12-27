"""The words the pages put in the notice must fit its lines and exist in its font."""
import re
import unittest

from support import ROOT
from config import ui_contract
from config.ui_theme import load_theme

HINT = re.compile(r"\.(twice|hold|both) = ([^;]+);")
PREFIX = {"twice": "Double-Click A: ", "hold": "Hold A: ", "both": "A+B: "}


def phrases():
    """Every notice line the firmware can show, read from the pages' hints()."""
    out = []
    for path in sorted((ROOT / "src").rglob("*.cpp")):
        for kind, value in HINT.findall(path.read_text(encoding="utf-8")):
            out += [PREFIX[kind] + words for words in re.findall(r'"([^"]*)"', value)]
    return out


class NoticeWordingTests(unittest.TestCase):
    def test_finds_the_pages_words(self):
        for line in ("Double-Click A: Unmute", "Hold A: End Session"):
            self.assertIn(line, phrases())

    def test_finds_the_both_buttons_words(self):
        # Depends on src/App.cpp setting h.both = "Main Menu".
        self.assertIn("A+B: Main Menu", phrases())

    def test_every_line_fits_uncut(self):
        for line in phrases():
            self.assertLessEqual(len(line), ui_contract.MAX_NOTICE_CHARS, line)

    def test_the_font_has_every_character(self):
        font = load_theme(ROOT, "sprout", [])["notice_font"]
        for line in phrases():
            self.assertEqual(set(line) - set(font["chars"]) - {" "}, set(), line)

    def test_firmware_and_contract_agree(self):
        header = (ROOT / "lib/ui/src/ButtonHints.h").read_text(encoding="utf-8")
        for name, value in (("HINT_LABEL_CHARS", ui_contract.MAX_LABEL_CHARS),
                            ("HINT_NOTICE_CHARS", ui_contract.MAX_NOTICE_CHARS)):
            self.assertIn(f"{name} = {value};", header)


if __name__ == "__main__":
    unittest.main()
