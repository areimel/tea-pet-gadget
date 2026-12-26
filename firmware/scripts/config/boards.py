"""Board table lookup and the compiler defines derived from it."""
import os
import re
import subprocess

from config.core import ConfigError, cstr, fields, integer, load_yaml


def load_boards(path):
    return load_yaml(path)


def select_board(boards, board_id):
    if board_id not in boards:
        raise ConfigError("custom_board", f"unknown board {board_id!r}; known: {sorted(boards)}")
    return boards[board_id]


VERSION_ENV = "TEAPET_FIRMWARE_VERSION"
VERSION_OK = re.compile(r"v[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?")
MAX_VERSION = 40


def firmware_version(cwd):
    """$TEAPET_FIRMWARE_VERSION when set (and not empty), else `git describe` over the v* tags
    (desktop-v* tags are the desktop app's), else 0.0.0-dev."""
    override = os.environ.get(VERSION_ENV)
    if override:
        if len(override) > MAX_VERSION or not VERSION_OK.fullmatch(override):
            raise ConfigError(VERSION_ENV, f"{override!r} is not a firmware version: write vX.Y.Z, optionally "
                                           "followed by - and letters, digits, dots or hyphens, at most "
                                           f"{MAX_VERSION} characters")
        return override
    try:
        out = subprocess.run(["git", "describe", "--tags", "--always", "--match", "v[0-9]*"], cwd=cwd,
                             capture_output=True, text=True, timeout=10, check=True).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        out = ""
    return out or "0.0.0-dev"


def board_defines(board_id, board, features, version):
    """Return [(name, value)] for CPPDEFINES; string values are pre-quoted by the caller."""
    # M5Unified reads a numeric BOARD_ID define, so ours is APP_BOARD_ID.
    defines = [("APP_BOARD_ID", board_id), ("BOARD_LABEL", board["label"]), ("FIRMWARE_VERSION", version)]
    plain = [("BOARD_DRIVER_M5", 1),
             ("BOARD_HAS_DISPLAY", int(board.get("display", False))),
             ("BOARD_HAS_BATTERY", int(board.get("battery", False)))]
    plain += [(name, int(on)) for name, on in sorted(features.items())]
    return defines, plain


PARTS = (("touch", "TOUCH"), ("motion", "MOTION"), ("clock", "CLOCK"), ("microphone", "MICROPHONE"))
CHIP_CHARS = set("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-")


def _part(value, path):
    fields(value, ["chip"], path, ["i2c"])
    chip = value["chip"]
    if not isinstance(chip, str) or not 1 <= len(chip) <= 9 or not set(chip) <= CHIP_CHARS:
        raise ConfigError(f"{path}.chip", "must be 1-9 characters: A-Z, 0-9 and '-'")
    addrs = value.get("i2c", [])
    if "i2c" in value and (not isinstance(addrs, list) or not 1 <= len(addrs) <= 2):
        raise ConfigError(f"{path}.i2c", "must be a list of 1 or 2 addresses")
    for i, addr in enumerate(addrs):
        integer(addr, 0x08, 0x77, f"{path}.i2c[{i}]")
    padded = [f"0x{a:02x}" for a in addrs] + ["0"] * (2 - len(addrs))
    return f'{{{cstr(chip)}, {{{", ".join(padded)}}}, {len(addrs)}}}'


def render_board(board):
    """Validate a board row's `screen` and `sensors` and return generated_board.h text."""
    fields(board, ["screen", "sensors"], "", [k for k in board if k not in ("screen", "sensors")])
    screen = board["screen"]
    if not isinstance(screen, list) or len(screen) != 2:
        raise ConfigError("screen", "must be [width, height]")
    w, h = (integer(v, 1, 4096, f"screen[{i}]") for i, v in enumerate(screen))
    sensors = fields(board["sensors"], [k for k, _ in PARTS], "sensors")
    lines = ["// Generated from boards/boards.yaml. Edit YAML, not this file.", "#pragma once",
             "#include <stdint.h>", "namespace BoardInfo {",
             "struct Part { const char* chip; uint8_t i2c[2]; uint8_t i2cCount; };  "
             "// i2cCount 0: listed, not checked",
             f'inline constexpr char SCREEN[] = "{w}X{h}";']
    for key, name in PARTS:
        lines.append(f"inline constexpr Part {name}{_part(sensors[key], f'sensors.{key}')};")
    return "\n".join(lines + ["} // namespace BoardInfo", ""])
