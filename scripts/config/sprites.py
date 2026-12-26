"""PNG reading, palette conversion and C array formatting for the asset pipeline."""
import re
from contextlib import contextmanager
from pathlib import Path

from config.core import ConfigError, integer, load_yaml

CANVAS = 234
IDENT = re.compile(r"[a-z][a-z0-9_]*\Z")


def list_ids(base, subdir, noun, marker):
    """Sorted names of the folders under `subdir`/; an error when there is none."""
    root = Path(base) / subdir
    ids = sorted(p.name for p in root.iterdir() if p.is_dir() and not p.name.startswith(".")) \
        if root.is_dir() else []
    if not ids:
        raise folder_error(subdir, f"no {noun}s found: add a folder {subdir}/<id>/ with a {marker}")
    return ids


def folder_error(path, msg):
    """A problem with a folder itself, not with a key inside a file."""
    return ConfigError(path, msg, file=path, key="")


def check_id(base, subdir, noun, marker, item):
    """One folder under `subdir`/ must be a lowercase identifier and hold `marker`."""
    if not IDENT.match(item):
        raise folder_error(f"{subdir}/{item}", f"{noun} id (folder name) must be a lowercase "
                                               "identifier: a-z, 0-9 and _, starting with a letter")
    if not (Path(base) / subdir / item / marker).is_file():
        raise folder_error(f"{subdir}/{item}", f"folder has no {marker}")


def check_count(ids, subdir, noun):
    if len(ids) > 255:
        raise folder_error(subdir, f"at most 255 {noun}s")


def discover_ids(base, subdir, noun, marker):
    """Sorted ids of the folders under `subdir`/, each one checked by check_id."""
    ids = list_ids(base, subdir, noun, marker)
    for item in ids:
        check_id(base, subdir, noun, marker, item)
    return ids


@contextmanager
def in_file(display):
    """Re-raise ConfigErrors as `<file>: <key path>: <message>`."""
    try:
        yield
    except ConfigError as exc:
        if exc.path == display:
            raise
        raise ConfigError(display, f"{exc.path}: {exc.msg}" if exc.path else exc.msg,
                          file=display, key=exc.path, detail=exc.msg) from None


def int_list(value, path, low, high, count=None):
    if not isinstance(value, list) or (count is not None and len(value) != count):
        raise ConfigError(path, f"must be a list of {count} integers" if count else "must be a list")
    return [integer(v, low, high, f"{path}[{i}]") for i, v in enumerate(value)]


def read_yaml(base, display):
    """Load a YAML file under `base`; every error names `display`."""
    path = Path(base) / display
    if not path.is_file():
        raise ConfigError(display, "missing file", file=display, key="")
    try:
        return load_yaml(path)
    except ConfigError as exc:
        raise ConfigError(display, exc.msg, file=display, key="") from None


def asset_path(folder, name, key):
    """A file inside `folder`; `name` must be a plain relative path."""
    if not isinstance(name, str) or not name:
        raise ConfigError(key, "must be a file name")
    path = Path(name)
    if path.is_absolute() or ".." in path.parts:
        raise ConfigError(key, "must be a file inside the same folder tree, without '..'")
    full = Path(folder) / path
    if not full.is_file():
        raise ConfigError(key, f"file {name} not found")
    return full


def require_pillow():
    try:
        from PIL import Image, UnidentifiedImageError
    except ImportError:
        raise ConfigError("", "Missing Pillow. Run: python -m pip install -r requirements.txt "
                              "using the Python environment that runs PlatformIO.") from None
    return Image, UnidentifiedImageError


def open_png(path, key, mode):
    """Return (width, height, raw bytes) of a PNG converted to `mode` ("RGB" or "RGBA")."""
    Image, UnidentifiedImageError = require_pillow()
    try:
        with Image.open(path) as image:
            if image.format != "PNG":
                raise ConfigError(key, f"{Path(path).name} is not a PNG file")
            image = image.convert(mode)
            return image.width, image.height, image.tobytes()
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        raise ConfigError(key, f"{Path(path).name} is not a readable PNG file") from None


def rgb565(rgb):
    r, g, b = rgb[0], rgb[1], rgb[2]
    return ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3)


def pixels_of(data, bpp, width, x0, y0, w, h):
    """Rows of the w*h rectangle at (x0, y0) as a flat list of bpp-byte pixels."""
    out = []
    for y in range(y0, y0 + h):
        start = (y * width + x0) * bpp
        row = data[start:start + w * bpp]
        out += [row[i:i + bpp] for i in range(0, len(row), bpp)]
    return out


def to_palette(pixels, limit, key, transparent=False):
    """Map RGB(A) pixels to indexes. With `transparent`, alpha < 128 is index 0 and
    opaque colours get 1..limit-1. Returns (indexes bytes, RGB565 palette list)."""
    palette, lookup, indexes = ([0] if transparent else []), {}, bytearray()
    for px in pixels:
        if transparent and px[3] < 128:
            indexes.append(0)
            continue
        colour = rgb565(px)
        if colour not in lookup:
            if len(palette) >= limit:
                what = f"{limit - 1} colours plus transparency" if transparent else f"{limit} colours"
                raise ConfigError(key, f"uses more than {what}")
            lookup[colour] = len(palette)
            palette.append(colour)
        indexes.append(lookup[colour])
    return bytes(indexes), palette


def c_array(ctype, name, values, per_line=24, fmt="{}"):
    lines = [", ".join(fmt.format(v) for v in values[i:i + per_line]) + ","
             for i in range(0, len(values), per_line)]
    return [f"inline constexpr {ctype} {name}[] = {{", *lines, "};"]
