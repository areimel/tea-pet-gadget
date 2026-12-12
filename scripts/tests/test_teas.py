import copy
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

import yaml

from support import ROOT
from config.core import ConfigError
from config.teas import render_teas

GOOD = {"teas": [{"name": "Green", "temp_c": 80, "steeps": [15, 20]},
                 {"name": "Black", "temp_c": 95, "steeps": [10]}]}


class TeaTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = Path(tmp.name)

    def write(self, mutate=None, data=None):
        data = copy.deepcopy(GOOD if data is None else data)
        if mutate:
            mutate(data)
        (self.base / "teas.yaml").write_text(yaml.safe_dump(data, sort_keys=False), encoding="utf-8")

    def fails(self, mutate, *fragments):
        self.write(mutate)
        with self.assertRaises(ConfigError) as caught:
            render_teas(self.base)
        text = str(caught.exception)
        self.assertTrue(text.startswith("teas.yaml: "), text)
        for fragment in fragments:
            self.assertIn(fragment, text)

    def test_shipped_file_is_valid(self):
        text = render_teas(ROOT)
        self.assertIn("TEA_COUNT = 6", text)
        for name in ("Green", "White", "Oolong", "Black", "Sheng Puerh", "Shou Puerh"):
            self.assertIn(f'"{name}"', text)
        self.assertIn('{"Shou Puerh", 100, tea5_steeps, 8}', text)

    def test_render_format(self):
        self.write()
        text = render_teas(self.base)
        self.assertTrue(text.startswith("// Generated from teas.yaml. Edit that, not this file.\n#pragma once\n"
                                        '#include "Tea.h"\n'))
        self.assertIn("inline constexpr uint16_t tea0_steeps[] = {\n15, 20,\n};", text)
        self.assertIn('{"Green", 80, tea0_steeps, 2},', text)
        self.assertIn("TEA_COUNT = 2;", text)

    def test_header_compiles(self):
        gpp = shutil.which("g++")
        if not gpp:
            self.skipTest("no g++")
        out = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, out, True)
        (out / "generated_teas.h").write_text(render_teas(ROOT), encoding="utf-8")
        (out / "t.cpp").write_text('#include "generated_teas.h"\n'
                                   "static_assert(Teas::TEA_COUNT == 6);\n"
                                   "static_assert(Teas::TEAS[0].steepCount == 6);\n", encoding="utf-8")
        run = subprocess.run([gpp, "-std=gnu++17", "-fsyntax-only", f"-I{ROOT / 'lib/timer/src'}",
                              f"-I{out}", str(out / "t.cpp")], capture_output=True, text=True)
        self.assertEqual(run.returncode, 0, run.stderr)

    def test_missing_file(self):
        with self.assertRaises(ConfigError) as caught:
            render_teas(self.base)
        self.assertIn("teas.yaml: missing file", str(caught.exception))

    def test_top_level_not_mapping(self):
        self.write(data=[1])
        with self.assertRaises(ConfigError):
            render_teas(self.base)

    def test_unknown_top_level_key(self):
        self.fails(lambda d: d.update(extra=1), "extra", "unknown field")

    def test_empty_list(self):
        self.fails(lambda d: d.update(teas=[]), "teas: must be a list of 1 to 32")

    def test_too_many_teas(self):
        self.fails(lambda d: d.update(teas=[{"name": f"T{i}", "temp_c": 90, "steeps": [5]} for i in range(33)]),
                   "teas: must be a list of 1 to 32")

    def test_32_teas_ok(self):
        self.write(lambda d: d.update(teas=[{"name": f"T{i}", "temp_c": 90, "steeps": [5]} for i in range(32)]))
        self.assertIn("TEA_COUNT = 32", render_teas(self.base))

    def test_missing_name(self):
        self.fails(lambda d: d["teas"][1].pop("name"), "teas[1]", "missing fields", "name")

    def test_blank_name(self):
        self.fails(lambda d: d["teas"][0].update(name="   "), "teas[0].name")

    def test_empty_name(self):
        self.fails(lambda d: d["teas"][0].update(name=""), "teas[0].name")

    def test_name_too_long(self):
        self.fails(lambda d: d["teas"][0].update(name="A" * 13), "teas[0].name")

    def test_name_max_length_ok(self):
        self.write(lambda d: d["teas"][0].update(name="A" * 12))
        render_teas(self.base)

    def test_name_bad_character(self):
        for bad in ("Gr-een", 'Gr"een', "Grün", "Gr\\een", "A?"):
            self.fails(lambda d, b=bad: d["teas"][0].update(name=b), "teas[0].name")

    def test_name_not_string(self):
        self.fails(lambda d: d["teas"][0].update(name=5), "teas[0].name")

    def test_duplicate_name_ignoring_case(self):
        self.fails(lambda d: d["teas"][1].update(name="GREEN"), "teas[1].name", "duplicate")

    def test_temp_out_of_range(self):
        for bad in (39, 101, 0, -5):
            self.fails(lambda d, b=bad: d["teas"][0].update(temp_c=b), "teas[0].temp_c")

    def test_temp_not_integer(self):
        for bad in (80.5, "80", True, None):
            self.fails(lambda d, b=bad: d["teas"][0].update(temp_c=b), "teas[0].temp_c")

    def test_temp_bounds_ok(self):
        self.write(lambda d: (d["teas"][0].update(temp_c=40), d["teas"][1].update(temp_c=100)))
        render_teas(self.base)

    def test_empty_steeps(self):
        self.fails(lambda d: d["teas"][0].update(steeps=[]), "teas[0].steeps")

    def test_steeps_not_list(self):
        self.fails(lambda d: d["teas"][0].update(steeps=15), "teas[0].steeps")

    def test_bad_steep_values(self):
        for bad in (0, -1, 3601, True, 1.5, "20"):
            self.fails(lambda d, b=bad: d["teas"][0].update(steeps=[10, b]), "teas[0].steeps[1]",
                       "integer between 1 and 3600")

    def test_steep_bounds_ok(self):
        self.write(lambda d: d["teas"][0].update(steeps=[1, 3600]))
        render_teas(self.base)

    def test_too_many_steeps(self):
        self.fails(lambda d: d["teas"][0].update(steeps=[5] * 21), "teas[0].steeps")

    def test_unknown_key_in_tea(self):
        self.fails(lambda d: d["teas"][1].update(color="red"), "teas[1].color", "unknown field")

    def test_error_names_key_path(self):
        self.fails(lambda d: d["teas"].append({"name": "X", "temp_c": 90, "steeps": [0]}),
                   "teas.yaml: teas[2].steeps[0]: must be an integer between 1 and 3600")

    def test_malformed_yaml_names_file(self):
        (self.base / "teas.yaml").write_text("teas: [", encoding="utf-8")
        with self.assertRaises(ConfigError) as caught:
            render_teas(self.base)
        self.assertTrue(str(caught.exception).startswith("teas.yaml: "))


if __name__ == "__main__":
    unittest.main()
