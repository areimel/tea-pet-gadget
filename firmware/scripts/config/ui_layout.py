"""Validate the `layout` of a theme.yaml: the curved button labels and the action notice
every screen shares, and that no screen element sits under them.

The labels' geometry (angle, radius, characters advancing along the arc) is the one
lib/ui/src/ArcText.h draws. Errors carry a key path relative to theme.yaml."""
import math

from config import ui_contract as contract
from config.core import ConfigError, fields, integer
from config.sprites import CANVAS, int_list
from config.ui_elements import CENTER, RADIUS, blank, check_circle, lookup, text_rect

MAX_CHARS = 20
MAX_NOTICE = 30
BUTTONS = ["a", "b"]


def band(angle, radius, chars, font, outline):
    """Every canvas pixel (sampled at its centre) the widest label of `chars` can touch."""
    o = 1 if outline else 0
    half = (chars * (font["cell_w"] + 1) - 1) / 2 + o   # along the arc, at mid-height
    mid = radius + font["cell_h"] / 2
    low, high = radius - o, radius + font["cell_h"] + o
    pixels = set()
    for y in range(CANVAS):
        for x in range(CANVAS):
            dx, dy = x + 0.5 - CENTER, y + 0.5 - CENTER
            if not low <= math.hypot(dx, dy) <= high:
                continue
            turn = (math.degrees(math.atan2(dx, -dy)) - angle + 180) % 360 - 180
            if abs(math.radians(turn) * mid) <= half:
                pixels.add((x, y))
    return pixels


def bounds(pixels):
    xs, ys = [p[0] for p in pixels], [p[1] for p in pixels]
    return min(xs), min(ys), max(xs) - min(xs) + 1, max(ys) - min(ys) + 1


def rects_meet(a, b):
    return a[0] < b[0] + b[2] and b[0] < a[0] + a[2] and a[1] < b[1] + b[3] and b[1] < a[1] + a[3]


def load_buttons(value, env):
    value = fields(value, ["radius", "chars", *BUTTONS], "layout.buttons")
    radius = integer(value["radius"], 1, RADIUS, "layout.buttons.radius")
    chars = integer(value["chars"], contract.MAX_LABEL_CHARS, MAX_CHARS, "layout.buttons.chars")
    labels = []
    for name in BUTTONS:
        path = f"layout.buttons.{name}"
        item = fields(value[name], ["angle", "style"], path)
        angle = integer(item["angle"], -180, 180, f"{path}.angle")
        style = lookup(item["style"], env.names(env.styles), "style", f"{path}.style")
        if env.styles[style]["scale"] != 1:
            raise ConfigError(f"{path}.style", "label styles must have scale 1 (the text is bent pixel by pixel)")
        outline = env.styles[style]["outline"] is not None
        edge = radius + env.font["cell_h"] + (1 if outline else 0)
        if edge > RADIUS:
            raise ConfigError("layout.buttons.radius", f"the outer edge of label {name.upper()} "
                              f"would be at {edge}, beyond the visible circle's radius {RADIUS}")
        pixels = band(angle, radius, chars, env.font, outline)
        labels.append({"angle": angle, "style": style, "rect": bounds(pixels), "pixels": pixels})
    if labels[0]["pixels"] & labels[1]["pixels"]:
        raise ConfigError("layout.buttons", "the labels of A and B overlap; move their angles apart "
                                            "or shorten `chars`")
    return radius, labels


def load_notice(value, env, font):
    """The notice lines, set in `font`."""
    value = fields(value, ["at", "line_height", "chars", "style"], "layout.notice", ["font"])
    at = int_list(value["at"], "layout.notice.at", -1000, 1000, 2)
    height = integer(value["line_height"], 1, 100, "layout.notice.line_height")
    chars = integer(value["chars"], contract.MAX_NOTICE_CHARS, MAX_NOTICE, "layout.notice.chars")
    style = lookup(value["style"], env.names(env.styles), "style", "layout.notice.style")
    st = env.styles[style]
    lines = []
    for i in range(contract.NOTICE_LINES):
        rect = text_rect([at[0], at[1] + i * height], "center", chars, font, st["scale"],
                         st["outline"] is not None)
        check_circle(rect, "layout.notice.at", f"notice line {i + 1}")
        lines.append(blank(type="Text", rect=rect, align="Center", style=style))
    if rects_meet(lines[0]["rect"], lines[1]["rect"]):
        raise ConfigError("layout.notice.line_height", "the two notice lines overlap")
    return lines


def load_layout(value, env, notice_font=None):
    """Returns {radius, labels: [{angle, style, rect, pixels}], notice: [element, element]}.
    `notice_font` is the font layout.notice.font names; None: the theme's own."""
    value = fields(value, ["buttons", "notice"], "layout")
    radius, labels = load_buttons(value["buttons"], env)
    return {"radius": radius, "labels": labels, "notice": load_notice(value["notice"], env, notice_font or env.font)}


def check_screens(layout, screens):
    """No text, button or QR code may sit under a label or the notice (pets and sprites may)."""
    for name, screen in zip(contract.SCREENS, screens):
        for i, el in enumerate(screen["elements"]):
            if el["type"] not in ("Text", "Button", "Qr"):
                continue
            x, y, w, h = el["rect"]
            path = f"screens.{name}.elements[{i}].at"
            for letter, label in zip("AB", layout["labels"]):
                if any(x <= px < x + w and y <= py < y + h for px, py in label["pixels"]):
                    raise ConfigError(path, f"overlaps the label of button {letter}; "
                                            f"it would be drawn over this element")
            if any(rects_meet(el["rect"], line["rect"]) for line in layout["notice"]):
                raise ConfigError(path, "overlaps the notice at the bottom; it would be drawn over this element")
