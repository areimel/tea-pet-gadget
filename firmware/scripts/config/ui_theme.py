"""Discover and validate ui/themes/<id>/theme.yaml: colours, text styles, sprites, the global layout, screens."""
import re
from pathlib import Path

from config import font as fontmod
from config.core import ConfigError, fields, integer, is_printable
from config.sprites import (asset_path, discover_ids, in_file, int_list, open_png, pixels_of,
                            read_yaml, rgb565, to_palette, IDENT)
from config.ui_elements import Env, load_screens, lookup
from config.ui_layout import check_screens, load_layout

COLOR = re.compile(r"#[0-9a-fA-F]{6}\Z")
MAX_SLICE = 64


def discover(base):
    return discover_ids(base, "ui/themes", "theme", "theme.yaml")


def named(mapping, path):
    """Check `mapping` is a mapping whose keys are identifiers; yield (name, value, path)."""
    if not isinstance(mapping, dict):
        raise ConfigError(path, "must be a mapping")
    for name, value in mapping.items():
        if not IDENT.match(name):
            raise ConfigError(f"{path}.{name}", "names are lowercase identifiers (a-z, 0-9, _)")
        yield name, value, f"{path}.{name}"


def load_colors(colors):
    out = {}
    for name, value, path in named(colors, "colors"):
        if not isinstance(value, str) or not COLOR.match(value):
            raise ConfigError(path, 'must be a colour written "#rrggbb"')
        out[name] = rgb565(bytes.fromhex(value[1:]))
    if not out:
        raise ConfigError("colors", "define at least one colour")
    return out


def load_styles(styles, colors):
    out = []
    for name, value, path in named(styles, "styles"):
        value = fields(value, ["color"], path, ["outline", "scale"])
        names = list(colors)
        out.append({"name": name, "color": colors[names[lookup(value["color"], names, "colour", f"{path}.color")]],
                    "outline": colors[names[lookup(value["outline"], names, "colour", f"{path}.outline")]]
                    if "outline" in value else None,
                    "scale": integer(value.get("scale", 1), 1, 4, f"{path}.scale")})
    return out


def load_sprites(folder, sprites):
    out = []
    for name, value, path in named(sprites, "sprites"):
        value = fields(value, ["file"], path, ["slice"])
        w, h, rgba = open_png(asset_path(folder, value["file"], f"{path}.file"), f"{path}.file", "RGBA")
        if w > 255 or h > 255:
            raise ConfigError(f"{path}.file", f"is {w}x{h}; theme sprites are at most 255x255")
        pixels, palette = to_palette(pixels_of(rgba, 4, w, 0, 0, w, h), 256, f"{path}.file", transparent=True)
        edges = int_list(value["slice"], f"{path}.slice", 0, MAX_SLICE, 4) if "slice" in value else [0] * 4
        if edges[0] + edges[2] > w or edges[1] + edges[3] > h:
            raise ConfigError(f"{path}.slice", f"borders {edges} do not fit the {w}x{h} image")
        out.append({"name": name, "w": w, "h": h, "pixels": pixels, "palette": palette, "slice": edges})
    return out


def notice_font_file(folder, layout):
    """The font description layout.notice.font names, or None for the theme's font.yaml.
    Other shape errors in `layout` are load_layout's to report."""
    notice = layout.get("notice") if isinstance(layout, dict) else None
    if not isinstance(notice, dict) or "font" not in notice:
        return None
    asset_path(folder, notice["font"], "layout.notice.font")
    return notice["font"]


def load_theme(base, theme_id, pets):
    """Validate and convert one theme; `pets` is [{id, w, h, scale}] for the pet-fit check."""
    display, folder = f"ui/themes/{theme_id}/theme.yaml", Path(base) / "ui/themes" / theme_id
    data = read_yaml(base, display)
    with in_file(display):
        data = fields(data, ["name", "colors", "styles", "layout", "screens"], "", ["sprites"])
        name = data["name"]
        if not isinstance(name, str) or not 1 <= len(name) <= 16 or not is_printable(name):
            raise ConfigError("name", "must be 1 to 16 printable ASCII characters")
        colors = load_colors(data["colors"])
        styles = load_styles(data["styles"], colors)
        sprites = load_sprites(folder, data.get("sprites", {}))
        notice_file = notice_font_file(folder, data["layout"])
    font = fontmod.load_font(base, theme_id)
    notice_font = fontmod.load_font(base, theme_id, notice_file) if notice_file else None
    with in_file(display):
        env = Env({"chars": font["chars"], "cell_w": font["cell_w"], "cell_h": font["cell_h"]},
                  list(colors), styles, sprites, pets)
        layout = load_layout(data["layout"], env, notice_font)
        screens = load_screens(data["screens"], env)
        check_screens(layout, screens)
    for screen in screens:
        if screen["bg"] is not None:
            screen["bg"] = colors[screen["bg"]]
    return {"id": theme_id, "name": name, "font": font, "notice_font": notice_font, "styles": styles, "sprites": sprites,
            "layout": layout, "screens": screens}
