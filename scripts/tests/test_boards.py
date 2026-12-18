import copy
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from support import BOARDS, ROOT, make_ctx
from config.boards import render_board
from config.core import ConfigError
from generate_config import generate

REAL = BOARDS["stopwatch"]


def mutated(mutate):
    board = copy.deepcopy(REAL)
    mutate(board)
    return board


class BoardInfoTests(unittest.TestCase):
    def fails(self, mutate, *fragments):
        with self.assertRaises(ConfigError) as caught:
            render_board(mutated(mutate))
        for fragment in fragments:
            self.assertIn(fragment, str(caught.exception))

    def test_real_table(self):
        text = render_board(REAL)
        self.assertTrue(text.startswith("// Generated from boards/boards.yaml. Edit YAML, not this file.\n"
                                        "#pragma once\n#include <stdint.h>\nnamespace BoardInfo {\n"))
        self.assertIn("struct Part { const char* chip; uint8_t i2c[2]; uint8_t i2cCount; };", text)
        self.assertIn('SCREEN[] = "466X466";', text)
        self.assertIn('Part TOUCH{"CST820", {0, 0}, 0};', text)
        self.assertIn('Part MOTION{"BMI270", {0x68, 0x69}, 2};', text)
        self.assertIn('Part CLOCK{"RX8130", {0x32, 0}, 1};', text)
        self.assertIn('Part MICROPHONE{"ES8311", {0, 0}, 0};', text)
        self.assertTrue(text.endswith("} // namespace BoardInfo\n"))

    def test_header_compiles(self):
        gpp = shutil.which("g++")
        if not gpp:
            self.skipTest("no g++")
        out = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, out, True)
        (out / "generated_board.h").write_text(render_board(REAL), encoding="utf-8")
        (out / "t.cpp").write_text('#include "generated_board.h"\n'
                                   "static_assert(BoardInfo::MOTION.i2cCount == 2);\n"
                                   "static_assert(BoardInfo::MOTION.i2c[1] == 0x69);\n"
                                   "static_assert(BoardInfo::TOUCH.i2cCount == 0);\n", encoding="utf-8")
        run = subprocess.run([gpp, "-std=gnu++17", "-fsyntax-only", f"-I{out}", str(out / "t.cpp")],
                             capture_output=True, text=True)
        self.assertEqual(run.returncode, 0, run.stderr)

    def test_missing_keys(self):
        self.fails(lambda b: b.pop("screen"), "missing fields", "screen")
        self.fails(lambda b: b.pop("sensors"), "missing fields", "sensors")

    def test_screen(self):
        self.fails(lambda b: b.update(screen=[466]), "screen")
        self.fails(lambda b: b.update(screen=[466, 0]), "screen[1]")
        self.fails(lambda b: b.update(screen="466x466"), "screen")

    def test_sensors_keys(self):
        self.fails(lambda b: b["sensors"].pop("clock"), "sensors", "clock")
        self.fails(lambda b: b["sensors"].update(extra={"chip": "X"}), "sensors.extra", "unknown field")

    def test_part_keys(self):
        self.fails(lambda b: b["sensors"]["touch"].update(bus=1), "sensors.touch.bus", "unknown field")
        self.fails(lambda b: b["sensors"]["touch"].pop("chip"), "sensors.touch", "chip")

    def test_chip(self):
        for bad in ("", "TOOLONG123", "cst820", "CST 820", 5):
            self.fails(lambda b, v=bad: b["sensors"]["motion"].update(chip=v), "sensors.motion.chip")
        self.assertIn('"A-1"', render_board(mutated(lambda b: b["sensors"]["touch"].update(chip="A-1"))))

    def test_i2c(self):
        for bad in ([], [0x68, 0x69, 0x6A], [0x07], [0x78], ["a"], 0x68):
            self.fails(lambda b, v=bad: b["sensors"]["motion"].update(i2c=v), "sensors.motion.i2c")
        self.fails(lambda b: b["sensors"]["motion"].update(i2c=[0x78]), "sensors.motion.i2c[0]")

    def test_generate_writes_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            generate(ROOT / "config.yaml", Path(tmp) / "generated_config.h", make_ctx())
            self.assertEqual((Path(tmp) / "generated_board.h").read_text(encoding="utf-8"), render_board(REAL))

    def test_generate_error_names_file_and_key(self):
        ctx = make_ctx()
        ctx.board = mutated(lambda b: b["sensors"]["motion"].update(i2c=[0x78]))
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ConfigError) as caught:
                generate(ROOT / "config.yaml", Path(tmp) / "generated_config.h", ctx)
        self.assertIn("boards/boards.yaml", str(caught.exception))
        self.assertIn("sensors.motion.i2c", str(caught.exception))


if __name__ == "__main__":
    unittest.main()
