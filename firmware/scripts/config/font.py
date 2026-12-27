"""ui/themes/<id>/font.yaml: describe a fixed-cell bitmap font sheet and pack it to 1 bit per pixel."""
from pathlib import Path

from config.core import ConfigError, cstr, fields, integer, is_printable
from config.sprites import asset_path, c_array, in_file, open_png, read_yaml

MAX_GLYPHS = 255


def pair(value, low, high, path):
    if not isinstance(value, list) or len(value) != 2:
        raise ConfigError(path, "must be a list of two integers")
    return [integer(v, low, high, f"{path}[{i}]") for i, v in enumerate(value)]


def validate(data):
    data = fields(data, ["sheet", "cell", "origin", "pitch", "ink", "rows"], "")
    cell = pair(data["cell"], 1, 32, "cell")
    origin = pair(data["origin"], 0, 4096, "origin")
    pitch = pair(data["pitch"], 1, 4096, "pitch")
    for i in range(2):
        if pitch[i] < cell[i]:
            raise ConfigError(f"pitch[{i}]", f"must be at least the cell size ({cell[i]})")
    ink = data["ink"]
    if not isinstance(ink, list) or len(ink) != 3:
        raise ConfigError("ink", "must be a list of three integers [r, g, b]")
    ink = [integer(v, 0, 255, f"ink[{i}]") for i, v in enumerate(ink)]
    rows = data["rows"]
    if not isinstance(rows, list) or not rows:
        raise ConfigError("rows", "must be a non-empty list of strings")
    seen = set()
    for i, row in enumerate(rows):
        if not isinstance(row, str) or not row:
            raise ConfigError(f"rows[{i}]", "must be a non-empty string")
        if not is_printable(row):
            raise ConfigError(f"rows[{i}]", "must contain only printable ASCII")
        for ch in row:
            if ch in seen:
                raise ConfigError(f"rows[{i}]", f"duplicate character {ch!r}")
            seen.add(ch)
    if len(seen) > MAX_GLYPHS:
        raise ConfigError("rows", f"has {len(seen)} characters; at most {MAX_GLYPHS}")
    return {"sheet": data["sheet"], "cell": cell, "origin": origin, "pitch": pitch,
            "ink": ink, "rows": rows}


def pack(cfg, width, height, rgb):
    """Return the glyph bit data (ink = 1, MSB first) for every cell, row by row."""
    (cw, ch), (ox, oy), (px, py) = cfg["cell"], cfg["origin"], cfg["pitch"]
    ink, stride, bits = bytes(cfg["ink"]), (cw + 7) // 8, bytearray()
    for r, row in enumerate(cfg["rows"]):
        x_end, y_end = ox + px * (len(row) - 1) + cw, oy + py * r + ch
        if x_end > width or y_end > height:
            raise ConfigError(f"rows[{r}]", f"cells reach ({x_end}, {y_end}), outside the "
                                            f"{width}x{height} sheet")
        for c in range(len(row)):
            for y in range(ch):
                line = bytearray(stride)
                for x in range(cw):
                    at = ((oy + py * r + y) * width + ox + px * c + x) * 3
                    if rgb[at:at + 3] == ink:
                        line[x // 8] |= 0x80 >> (x % 8)
                bits += line
    return bytes(bits)


def load_font(base, theme_id, file="font.yaml"):
    """Read and convert one of a theme's fonts; returns {bits, chars, cell_w, cell_h}."""
    display = f"ui/themes/{theme_id}/{file}"
    with in_file(display):
        cfg = validate(read_yaml(base, display))
        sheet = asset_path(Path(base) / "ui/themes" / theme_id, cfg["sheet"], "sheet")
        width, height, rgb = open_png(sheet, "sheet", "RGB")
        bits = pack(cfg, width, height, rgb)
    return {"bits": bits, "chars": "".join(cfg["rows"]), "cell_w": cfg["cell"][0],
            "cell_h": cfg["cell"][1]}


def emit(font, prefix):
    """Arrays plus `inline constexpr FontDef <prefix>font`."""
    return [*c_array("uint8_t", f"{prefix}font_bits", list(font["bits"]), 32),
            f"inline constexpr char {prefix}font_chars[] = {cstr(font['chars'])};",
            f"inline constexpr FontDef {prefix}font = {{{prefix}font_bits, {prefix}font_chars, "
            f"{font['cell_w']}, {font['cell_h']}, {len(font['chars'])}}};"]
