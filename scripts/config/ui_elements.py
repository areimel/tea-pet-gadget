"""Validate the `screens` of a theme.yaml: elements, their rectangles and the geometry rules.

Every function raises ConfigError with a key path relative to theme.yaml, for example
`screens.menu.elements[1].at`."""
from config import ui_contract as contract
from config.core import ConfigError, fields, integer, is_printable
from config.sprites import CANVAS, int_list

CENTER, RADIUS = CANVAS // 2, 116   # the visible circle, in canvas pixels
MAX_LITERAL = 20
UI_NONE = 255  # as in lib/ui/src/UiTypes.h
ALIGNS = ["left", "center", "right"]
TYPES = {
    "text": (["type", "at", "style"], ["align", "text", "bind", "chars"]),
    "pet": (["type", "at"], ["scale"]),
    "sprite": (["type", "at", "sprite"], ["scale"]),
    "button": (["type", "at", "size", "label", "style", "sprite", "focus_sprite", "action"], []),
    "qr": (["type", "at", "size", "bind"], []),
}


class Env:
    """What element validation needs to know about the rest of the theme."""

    def __init__(self, font, colors, styles, sprites, pets):
        self.font = font          # {chars, cell_w, cell_h}
        self.colors = colors      # list of names
        self.styles = styles      # list of {name, outline, scale, ...}
        self.sprites = sprites    # list of {name, w, h, slice}
        self.pets = pets          # list of {id, w, h, scale}: frame size and own scale

    def names(self, items):
        return [i["name"] if isinstance(i, dict) else i for i in items]


def lookup(value, names, kind, path):
    """Index of `value` in `names`, or an error listing what is defined."""
    if not isinstance(value, str) or value not in names:
        raise ConfigError(path, f"unknown {kind} {value!r}; defined: {', '.join(names) or 'none'}")
    return names.index(value)


def inside_circle(x, y, w, h):
    dx = max(abs(x - CENTER), abs(x + w - CENTER))
    dy = max(abs(y - CENTER), abs(y + h - CENTER))
    return dx * dx + dy * dy <= RADIUS * RADIUS


def text_rect(at, align, count, font, scale, outline):
    """Rectangle of `count` characters at `scale`; `at` is the left edge, centre or right edge."""
    w = count * (font["cell_w"] + 1) * scale - scale
    h = font["cell_h"] * scale
    x = {"left": at[0], "center": at[0] - w // 2, "right": at[0] - w}[align]
    y = at[1]
    if outline:
        x, y, w, h = x - scale, y - scale, w + 2 * scale, h + 2 * scale
    return x, y, w, h


def literal(value, font, path):
    if not isinstance(value, str) or not 1 <= len(value) <= MAX_LITERAL or not is_printable(value):
        raise ConfigError(path, f"must be 1 to {MAX_LITERAL} printable ASCII characters")
    for ch in value:
        if ch != " " and ch.upper() not in font["chars"]:
            raise ConfigError(path, f"the theme's font has no character {ch!r}")
    return value


def check_circle(rect, path, what):
    if not inside_circle(*rect):
        raise ConfigError(path, f"{what} at ({rect[0]}, {rect[1]}) size {rect[2]}x{rect[3]} is not "
                                f"inside the visible circle (centre {CENTER}, {CENTER}; radius {RADIUS})")


def blank(**kw):
    return {"type": "Text", "rect": (0, 0, 0, 0), "align": "Left", "style": UI_NONE,
            "sprite": UI_NONE, "focus": UI_NONE, "text": None,
            "slot": UI_NONE, "action": UI_NONE, "scale": 0, **kw}


def text_element(el, path, env):
    at = int_list(el["at"], f"{path}.at", -1000, 1000, 2)
    align = el.get("align", "left")
    if align not in ALIGNS:
        raise ConfigError(f"{path}.align", f"must be one of {', '.join(ALIGNS)}")
    style = lookup(el["style"], env.names(env.styles), "style", f"{path}.style")
    if ("text" in el) == ("bind" in el):
        raise ConfigError(path, "needs exactly one of `text` (a literal) or `bind` (a slot name)")
    out = {"align": align.capitalize(), "style": style}
    if "text" in el:
        if "chars" in el:
            raise ConfigError(f"{path}.chars", "is only for `bind`; a literal's length is its width")
        out["text"] = literal(el["text"], env.font, f"{path}.text")
        count = len(out["text"])
    else:
        out["slot"] = lookup(el["bind"], contract.SLOTS, "slot", f"{path}.bind")
        if "chars" not in el:
            raise ConfigError(path, "`bind` needs `chars`, the widest text the slot will show")
        count = integer(el["chars"], 1, contract.MAX_SLOT_CHARS, f"{path}.chars")
    st = env.styles[style]
    rect = text_rect(at, align, count, env.font, st["scale"], st["outline"] is not None)
    check_circle(rect, f"{path}.at", "text")
    return blank(type="Text", rect=rect, **out)


def pet_element(el, path, env):
    at = int_list(el["at"], f"{path}.at", -1000, 1000, 2)
    scale = integer(el["scale"], 1, 7, f"{path}.scale") if "scale" in el else 0
    for pet in env.pets:
        s = scale or pet["scale"]
        w, h = pet["w"] * s, pet["h"] * s
        x, y = at[0] - w // 2, at[1] - h
        if x < 0 or y < 0 or x + w > CANVAS or y + h > CANVAS:
            raise ConfigError(f"{path}.at", f"pet {pet['id']!r} ({w}x{h} at scale {s}) would reach "
                                            f"({x}, {y}) to ({x + w}, {y + h}), outside the "
                                            f"{CANVAS}x{CANVAS} canvas")
    return blank(type="Pet", rect=(at[0], at[1], 0, 0), scale=scale)


def sprite_element(el, path, env):
    at = int_list(el["at"], f"{path}.at", -1000, 1000, 2)
    index = lookup(el["sprite"], env.names(env.sprites), "sprite", f"{path}.sprite")
    scale = integer(el.get("scale", 1), 1, 4, f"{path}.scale")
    spr = env.sprites[index]
    w, h = spr["w"] * scale, spr["h"] * scale
    if at[0] < 0 or at[1] < 0 or at[0] + w > CANVAS or at[1] + h > CANVAS:
        raise ConfigError(f"{path}.at", f"sprite {w}x{h} at ({at[0]}, {at[1]}) is outside the "
                                        f"{CANVAS}x{CANVAS} canvas")
    return blank(type="Sprite", rect=(at[0], at[1], w, h), sprite=index, scale=scale)


def button_element(el, path, env):
    at = int_list(el["at"], f"{path}.at", -1000, 1000, 2)
    size = int_list(el["size"], f"{path}.size", 1, CANVAS, 2)
    style = lookup(el["style"], env.names(env.styles), "style", f"{path}.style")
    sprites = [lookup(el[k], env.names(env.sprites), "sprite", f"{path}.{k}")
               for k in ("sprite", "focus_sprite")]
    for key, index in zip(("sprite", "focus_sprite"), sprites):
        left, top, right, bottom = env.sprites[index]["slice"]
        if size[0] < left + right or size[1] < top + bottom:
            raise ConfigError(f"{path}.size", f"{size[0]}x{size[1]} is smaller than the borders of "
                                              f"{key} {el[key]!r} ({left + right}x{top + bottom})")
    out = {"type": "Button", "rect": (at[0], at[1], size[0], size[1]), "align": "Center",
           "style": style, "sprite": sprites[0], "focus": sprites[1],
           "text": literal(el["label"], env.font, f"{path}.label"),
           "action": lookup(el["action"], contract.ACTIONS, "action", f"{path}.action")}
    check_circle(out["rect"], f"{path}.at", "button")
    return blank(**out)


def qr_element(el, path, env):
    at = int_list(el["at"], f"{path}.at", -1000, 1000, 2)
    size = integer(el["size"], 1, CANVAS, f"{path}.size")
    slot = lookup(el["bind"], contract.SLOTS, "slot", f"{path}.bind")
    rect = (at[0], at[1], size, size)
    check_circle(rect, f"{path}.at", "QR code")
    return blank(type="Qr", rect=rect, slot=slot)


BUILDERS = {"text": text_element, "pet": pet_element, "sprite": sprite_element,
            "button": button_element, "qr": qr_element}


def load_element(el, path, env):
    if not isinstance(el, dict) or el.get("type") not in TYPES:
        raise ConfigError(f"{path}.type" if isinstance(el, dict) else path,
                          f"each element is a mapping whose `type` is one of {', '.join(TYPES)}")
    required, optional = TYPES[el["type"]]
    fields(el, required, path, optional)
    return BUILDERS[el["type"]](el, path, env)


def load_screens(screens, env):
    """Validate `screens`; returns a list in contract order of {bg, elements}."""
    if not isinstance(screens, dict):
        raise ConfigError("screens", "must be a mapping")
    for name in screens:
        if name not in contract.SCREENS:
            raise ConfigError(f"screens.{name}", f"unknown screen; the firmware has: "
                                                 f"{', '.join(contract.SCREENS)}")
    missing = [n for n in contract.SCREENS if n not in screens]
    if missing:
        raise ConfigError("screens", f"missing screens {missing}")
    out = []
    for name in contract.SCREENS:
        path = f"screens.{name}"
        screen = fields(screens[name], ["background", "elements"], path)
        bg = screen["background"]
        if bg != "pet":
            lookup(bg, env.colors, "colour (or `pet`)", f"{path}.background")
        items = screen["elements"]
        if not isinstance(items, list) or len(items) > contract.MAX_ELEMENTS:
            raise ConfigError(f"{path}.elements", f"must be a list of at most {contract.MAX_ELEMENTS} elements")
        out.append({"bg": None if bg == "pet" else bg,
                    "elements": [load_element(el, f"{path}.elements[{i}]", env)
                                 for i, el in enumerate(items)]})
    return out
