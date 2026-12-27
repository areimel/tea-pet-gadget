"""check_content.py and print_contract.py, run as the desktop app runs them."""
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from support import ROOT
from config import pet_states, ui_contract as contract
from config.core import is_printable

CONTENT = ["config.yaml", "teas.yaml", "title-sequence.yaml", "boards", "pets", "ui", "title"]


def run(script, *args):
    done = subprocess.run([sys.executable, str(ROOT / "scripts" / script), *args],
                          capture_output=True, text=True, timeout=120)
    return done.returncode, json.loads(done.stdout)


def snapshot(base):
    return {str(p.relative_to(base)): p.read_bytes() if p.is_file() else None for p in base.rglob("*")}


class CheckContentTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = Path(tmp.name)
        for name in CONTENT:
            source = ROOT / name
            if source.is_dir():
                shutil.copytree(source, self.base / name)
            else:
                shutil.copy(source, self.base / name)

    def edit(self, file, old, new):
        path = self.base / file
        text = path.read_text(encoding="utf-8")
        self.assertIn(old, text)
        path.write_text(text.replace(old, new, 1), encoding="utf-8")

    def check(self):
        before = snapshot(self.base)
        code, out = run("check_content.py", "--project", str(self.base))
        self.assertEqual(snapshot(self.base), before, "the checker wrote into the project")
        self.assertEqual(out["ok"], code == 0)
        return code, out

    def one_error(self, file, key, *fragments):
        code, out = self.check()
        self.assertEqual(code, 1, out)
        self.assertEqual([(e["file"], e["keyPath"]) for e in out["errors"]], [(file, key)], out)
        for fragment in fragments:
            self.assertIn(fragment, out["errors"][0]["message"])
        self.assertNotIn(file, out["errors"][0]["message"])

    def test_real_repo_is_ok(self):
        code, out = run("check_content.py")
        self.assertEqual((code, out["ok"], out["errors"]), (0, True, []), out)

    def test_copy_is_ok(self):
        self.assertEqual(self.check()[0], 0)

    def test_broken_tea_name(self):
        lines = (self.base / "teas.yaml").read_text(encoding="utf-8")
        name = [line for line in lines.splitlines() if line.lstrip().startswith("- name:")][2]
        self.edit("teas.yaml", name, name.split(":")[0] + ": Bad!Name")
        self.one_error("teas.yaml", "teas[2].name", "letters, digits and spaces")

    def test_unknown_pet_key(self):
        self.edit("pets/sprout/pet.yaml", "\nsprite:", "\ncolour: red\nsprite:")
        self.one_error("pets/sprout/pet.yaml", "colour", "unknown field")

    def test_missing_sprite_file(self):
        self.edit("pets/sprout/pet.yaml", "sheet: ", "sheet: gone-")
        self.one_error("pets/sprout/pet.yaml", "sprite.sheet", "not found")
        self.assertIn("sprout", self.check()[1]["warnings"][-1])

    def test_broken_theme_key(self):
        self.edit("ui/themes/sprout/theme.yaml", "\ncolors:", "\ncolours:")
        self.one_error("ui/themes/sprout/theme.yaml", "colours", "unknown field")

    def test_broken_title_and_config_section(self):
        self.edit("title-sequence.yaml", "\ncards:", "\nfade_ms: -1\ncards:")
        self.edit("config.yaml", "repeat_s: 15", "repeat_s: 1")
        self.edit("config.yaml", "timeout_s: 60", "timeout_s: 1")
        code, out = self.check()
        self.assertEqual(code, 1)
        found = {(e["file"], e["keyPath"]) for e in out["errors"]}
        self.assertTrue({("config.yaml", "alert.repeat_s"), ("config.yaml", "idle.timeout_s")} <= found, out)
        self.assertEqual({f for f, _ in found}, {"config.yaml", "title-sequence.yaml"}, out)

    def test_two_broken_files_give_two_errors(self):
        self.edit("teas.yaml", "teas:", "tea:")
        self.edit("pets/sprout/pet.yaml", "name: ", "nmae: ")
        code, out = self.check()
        self.assertEqual(code, 1)
        self.assertEqual([e["file"] for e in out["errors"]], ["teas.yaml", "pets/sprout/pet.yaml"], out)

    def test_broken_font_and_theme_are_both_reported(self):
        self.edit("ui/themes/sprout/theme.yaml", "\ncolors:", "\ncolours:")
        (self.base / "ui/themes/sprout/font.yaml").write_text("sheet: [", encoding="utf-8")
        code, out = self.check()
        self.assertEqual([e["file"] for e in out["errors"]],
                         ["ui/themes/sprout/font.yaml", "ui/themes/sprout/theme.yaml"], out)

    def test_bad_folder_does_not_hide_the_others(self):
        (self.base / "pets/Bad").mkdir()
        self.edit("pets/sprout/pet.yaml", "name: ", "nmae: ")
        code, out = self.check()
        self.assertEqual([e["file"] for e in out["errors"]], ["pets/Bad", "pets/sprout/pet.yaml"], out)

    def test_unknown_active_theme(self):
        self.edit("config.yaml", "theme: sprout", "theme: nope")
        code, out = self.check()
        self.assertEqual([(e["file"], e["keyPath"]) for e in out["errors"]], [("config.yaml", "ui.theme")], out)

    def test_secrets_are_located_and_not_quoted(self):
        (self.base / "secrets.yaml").write_text("update_url: ftp://hunter2\n", encoding="utf-8")
        self.one_error("secrets.yaml", "update_url")
        self.assertNotIn("hunter2", json.dumps(self.check()[1]))

    def test_usage_errors_are_json(self):
        for args in (["--project", str(self.base / "nowhere")], ["--bogus"]):
            code, out = run("check_content.py", *args)
            self.assertEqual((code, out["ok"], out["errors"][0]["file"]), (2, False, ""), out)


class ContractTests(unittest.TestCase):
    def test_contract_json(self):
        code, out = run("print_contract.py")
        self.assertEqual(code, 0)
        self.assertEqual(sorted(out), sorted(
            ["screens", "slots", "slotExamples", "actions", "elementTypes", "aligns", "petStates",
             "petMotions", "canvas", "circle", "maxLabelChars", "maxNoticeChars", "noticeLines"]))
        for key, expected in (("screens", contract.SCREENS), ("slots", contract.SLOTS),
                              ("actions", contract.ACTIONS), ("petStates", pet_states.STATES),
                              ("petMotions", pet_states.MOTIONS)):
            self.assertEqual(out[key], expected)
        self.assertEqual(out["circle"], {"center": 117, "radius": 116})
        self.assertIn("style", out["elementTypes"]["text"]["required"])

    def test_every_slot_has_an_example_that_fits(self):
        self.assertEqual(list(contract.SLOT_EXAMPLES), contract.SLOTS)
        for slot, text in contract.SLOT_EXAMPLES.items():
            self.assertTrue(1 <= len(text) <= contract.MAX_SLOT_CHARS and is_printable(text), slot)


if __name__ == "__main__":
    unittest.main()
