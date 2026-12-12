"""Discover and validate pets/<id>/pet.yaml, convert their art, emit generated_assets.h."""
import re
from pathlib import Path

from config import font
from config.core import ConfigError, cstr, fields, integer, is_printable
from config.sprites import (CANVAS, asset_path, c_array, in_file, open_png, pixels_of,
                            read_yaml, require_pillow, to_palette)

IDENT = re.compile(r"[a-z][a-z0-9_]*\Z")
HEADER = "// Generated from pets/*/pet.yaml and ui/font.yaml. Edit those, not this file."


def discover(base):
    """Sorted pet ids: every directory under pets/ (each must hold a pet.yaml)."""
    root = Path(base) / "pets"
    ids = sorted(p.name for p in root.iterdir() if p.is_dir() and not p.name.startswith(".")) \
        if root.is_dir() else []
    if not ids:
        raise ConfigError("pets", "no pets found: add a folder pets/<id>/ with a pet.yaml")
    for pet_id in ids:
        if not IDENT.match(pet_id):
            raise ConfigError(f"pets/{pet_id}", "pet id (folder name) must be a lowercase "
                                                "identifier: a-z, 0-9 and _, starting with a letter")
        if not (root / pet_id / "pet.yaml").is_file():
            raise ConfigError(f"pets/{pet_id}", "folder has no pet.yaml")
    return ids


def int_list(value, path, low, high, count=None):
    if not isinstance(value, list) or (count is not None and len(value) != count):
        raise ConfigError(path, f"must be a list of {count} integers" if count else "must be a list")
    return [integer(v, low, high, f"{path}[{i}]") for i, v in enumerate(value)]


def load_sheet(folder, sprite):
    """Validate the `sprite` block and read the sheet; returns (cfg, frames list of RGBA pixel lists)."""
    sprite = fields(sprite, ["sheet", "frame", "scale"], "sprite")
    fw, fh = int_list(sprite["frame"], "sprite.frame", 1, CANVAS, 2)
    scale = integer(sprite["scale"], 1, 7, "sprite.scale")
    if fw * scale > CANVAS or fh * scale > CANVAS:
        raise ConfigError("sprite.scale", f"{fw}x{fh} frames at scale {scale} are "
                                          f"{fw * scale}x{fh * scale}, larger than the {CANVAS}x{CANVAS} canvas")
    width, height, rgba = open_png(asset_path(folder, sprite["sheet"], "sprite.sheet"), "sprite.sheet", "RGBA")
    if width % fw or height % fh:
        raise ConfigError("sprite.frame", f"the {width}x{height} sheet is not a multiple of {fw}x{fh}")
    cols, rows = width // fw, height // fh

    def frame(index):
        return pixels_of(rgba, 4, width, (index % cols) * fw, (index // cols) * fh, fw, fh)

    return {"w": fw, "h": fh, "scale": scale, "count": cols * rows}, frame


def load_animations(anims, sheet, frame_of):
    """Validate animations; returns (defs, used source frames in first-use order)."""
    if not isinstance(anims, dict) or not anims:
        raise ConfigError("animations", "must be a mapping with at least an idle animation")
    if len(anims) > 255:
        raise ConfigError("animations", "at most 255 animations")
    if "idle" not in anims:
        raise ConfigError("animations", "missing required animation idle")
    defs, used, empty = [], {}, {}
    for name, anim in anims.items():
        path = f"animations.{name}"
        if not IDENT.match(name):
            raise ConfigError(path, "animation names are lowercase identifiers (a-z, 0-9, _)")
        anim = fields(anim, ["frames", "fps"], path, ["loop"])
        frames = anim["frames"]
        if not isinstance(frames, list) or not 1 <= len(frames) <= 255:
            raise ConfigError(f"{path}.frames", "must be a list of 1 to 255 frame numbers")
        for i, index in enumerate(frames):
            where = f"{path}.frames[{i}]"
            integer(index, 0, 10**9, where)
            if index >= sheet["count"]:
                raise ConfigError(where, f"frame {index} is outside the sheet ({sheet['count']} frames)")
            if index not in empty:
                empty[index] = all(px[3] < 128 for px in frame_of(index))
            if empty[index]:
                raise ConfigError(where, f"frame {index} is entirely transparent")
            used.setdefault(index, len(used))
        loop = anim.get("loop", False)
        if type(loop) is not bool:
            raise ConfigError(f"{path}.loop", "must be true or false")
        defs.append({"name": name, "frames": [used[i] for i in frames], "loop": loop,
                     "fps": integer(anim["fps"], 1, 30, f"{path}.fps")})
    return defs, list(used)


def load_pet(base, pet_id):
    """Validate and convert one pet; returns a dict ready for emit_pet."""
    display, folder = f"pets/{pet_id}/pet.yaml", Path(base) / "pets" / pet_id
    data = read_yaml(base, display)
    with in_file(display):
        data = fields(data, ["name", "sprite", "background", "animations"], "")
        name = data["name"]
        if not isinstance(name, str) or not 1 <= len(name) <= 16 or not is_printable(name):
            raise ConfigError("name", "must be 1 to 16 printable ASCII characters")
        sheet, frame_of = load_sheet(folder, data["sprite"])
        anims, used = load_animations(data["animations"], sheet, frame_of)
        sheet_px = [px for index in used for px in frame_of(index)]
        pixels, palette = to_palette(sheet_px, 256, "sprite.sheet", transparent=True)
        bg_w, bg_h, rgb = open_png(asset_path(folder, data["background"], "background"), "background", "RGB")
        if (bg_w, bg_h) != (CANVAS, CANVAS):
            raise ConfigError("background", f"is {bg_w}x{bg_h}; it must be exactly {CANVAS}x{CANVAS}")
        bg_pixels, bg_palette = to_palette(pixels_of(rgb, 3, bg_w, 0, 0, bg_w, bg_h), 256, "background")
    return {"id": pet_id, "name": name, "sheet": sheet, "scale": sheet["scale"], "pixels": pixels,
            "palette": palette, "frames": len(used), "anims": anims, "bg": bg_pixels,
            "bg_palette": bg_palette, "bg_size": (bg_w, bg_h)}


def emit_pet(p):
    n, sheet = p["id"], p["sheet"]
    lines = [*c_array("uint8_t", f"{n}_pixels", list(p["pixels"]), 32),
             *c_array("uint16_t", f"{n}_palette", p["palette"], 16, "0x{:04X}"),
             *c_array("uint8_t", f"{n}_bg_pixels", list(p["bg"]), 32),
             *c_array("uint16_t", f"{n}_bg_palette", p["bg_palette"], 16, "0x{:04X}")]
    for a in p["anims"]:
        lines += c_array("uint8_t", f"{n}_anim_{a['name']}", a["frames"], 32)
    lines.append(f"inline constexpr AnimationDef {n}_animations[] = {{")
    lines += [f"    {{{n}_anim_{a['name']}, {len(a['frames'])}, {a['fps']}, {str(a['loop']).lower()}}},"
              for a in p["anims"]]
    lines.append("};")
    return lines


def pet_entry(p):
    idle = [a["name"] for a in p["anims"]].index("idle")
    n, (bw, bh) = p["id"], p["bg_size"]
    return (f"    {{{cstr(p['id'])}, {cstr(p['name'])},\n"
            f"     {{{n}_pixels, {n}_palette, {p['sheet']['w']}, {p['sheet']['h']}, {p['frames']}, {len(p['palette'])}}},\n"
            f"     {p['scale']},\n"
            f"     {{{n}_bg_pixels, {n}_bg_palette, {bw}, {bh}, {len(p['bg_palette'])}}},\n"
            f"     {n}_animations, {len(p['anims'])}, {idle}}},")


def render_assets(base):
    """Validate every pet and the font under `base`; return generated_assets.h text."""
    require_pillow()
    pets = [load_pet(base, pet_id) for pet_id in discover(base)]
    if len(pets) > 255:
        raise ConfigError("pets", "at most 255 pets")
    lines = [HEADER, "#pragma once", '#include "SpriteTypes.h"', "", "namespace Assets {"]
    for p in pets:
        lines += emit_pet(p)
    lines += ["inline constexpr PetDef PETS[] = {", *[pet_entry(p) for p in pets], "};",
              f"inline constexpr uint8_t PET_COUNT = {len(pets)};",
              *font.emit(font.load_font(base)), "} // namespace Assets", ""]
    return "\n".join(lines)
