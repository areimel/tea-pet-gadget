"""Emit the UI themes as C constants of the types in lib/ui/src/UiTypes.h."""
from config import font as fontmod
from config import ui_contract as contract
from config.core import ConfigError, cstr
from config.sprites import c_array, check_count, require_pillow
from config.ui_theme import discover, load_theme

HEX = "0x{:04X}"


def camel(name):
    return "".join(part.capitalize() for part in name.split("_"))


def enum_lines(name, items):
    return [f"enum class {name} : uint8_t {{ {', '.join(camel(i) for i in items)}, Count }};"]


def emit_element(n, e):
    x, y, w, h = e["rect"]
    text = cstr(e["text"]) if e["text"] is not None else "nullptr"
    return (f"    {{UiElementType::{e['type']}, {{{x}, {y}, {w}, {h}}}, UiAlign::{e['align']}, {e['style']}, "
            f"{e['sprite']}, {e['focus']}, {text}, {e['slot']}, {e['action']}, {e['scale']}}},")


def sized(name, count):
    return f"{name}, {count}" if count else f"nullptr, 0"


def emit_art(t, n):
    """Sprite pixel arrays, `<n>styles[]` and `<n>sprites[]` of a theme-like dict (a theme or the title cards)."""
    lines = []
    for s in t["sprites"]:
        lines += c_array("uint8_t", f"{n}sprite_{s['name']}_pixels", list(s["pixels"]), 32)
        lines += c_array("uint16_t", f"{n}sprite_{s['name']}_palette", s["palette"], 16, HEX)
    if t["styles"]:
        lines += [f"inline constexpr UiTextStyle {n}styles[] = {{",
                  *[f"    {{{HEX.format(s['color'])}, {HEX.format(s['outline'] or 0)}, "
                    f"{str(s['outline'] is not None).lower()}, {s['scale']}}}," for s in t["styles"]], "};"]
    if t["sprites"]:
        lines += [f"inline constexpr UiSprite {n}sprites[] = {{"]
        for s in t["sprites"]:
            p, (l, tp, r, b) = f"{n}sprite_{s['name']}", s["slice"]
            lines.append(f"    {{{{{p}_pixels, {p}_palette, {s['w']}, {s['h']}, 1, {len(s['palette'])}}}, "
                         f"{l}, {tp}, {r}, {b}}},")
        lines.append("};")
    return lines


def emit_theme(t):
    n = t["id"] + "_"
    lines = [*fontmod.emit(t["font"], n)]
    if t["notice_font"]:
        lines += fontmod.emit(t["notice_font"], f"{n}notice_")
    lines += emit_art(t, n)
    for name, screen in zip(contract.SCREENS, t["screens"]):
        if screen["elements"]:
            lines += [f"inline constexpr UiElement {n}screen_{name}[] = {{",
                      *[emit_element(n, e) for e in screen["elements"]], "};"]
    lines.append(f"inline constexpr UiScreen {n}screens[] = {{")
    for name, screen in zip(contract.SCREENS, t["screens"]):
        els = f"{n}screen_{name}" if screen["elements"] else "nullptr"
        bg = screen["bg"]
        lines.append(f"    {{{els}, {len(screen['elements'])}, {str(bg is None).lower()}, "
                     f"{HEX.format(bg or 0)}}},")
    lines.append("};")
    return lines


def emit_layout(layout, notice_font):
    labels = ", ".join("{{{}, {}, {{{}, {}, {}, {}}}}}".format(l["angle"], l["style"], *l["rect"])
                       for l in layout["labels"])
    lines = ",\n       ".join(emit_element("", e).strip().rstrip(",") for e in layout["notice"])
    return f"     {{{layout['radius']},\n      {{{labels}}},\n      {notice_font},\n      {{{lines}}}}}"


def theme_entry(t):
    n = t["id"] + "_"
    notice_font = n + ("notice_font" if t["notice_font"] else "font")
    return (f"    {{{cstr(t['id'])}, {cstr(t['name'])}, {n}font,\n"
            f"     {sized(n + 'styles', len(t['styles']))}, {sized(n + 'sprites', len(t['sprites']))},\n"
            f"     {n}screens, {len(contract.SCREENS)},\n{emit_layout(t['layout'], notice_font)}}},")


def resolve_active(ids, active):
    """The theme id the firmware shows: `active` (ui.theme), or the first theme when None."""
    if active is None:
        return ids[0]
    if active not in ids:
        raise ConfigError("ui.theme", f"unknown theme {active!r}; available: {', '.join(ids)}")
    return active


def pet_fit(pet):
    """What theme validation needs to know of a loaded pet: its id, frame size and scale."""
    return {"id": pet["id"], "w": pet["sheet"]["w"], "h": pet["sheet"]["h"], "scale": pet["scale"]}


def render_ui(base, active, pets):
    """Validate the themes; returns (lines outside Assets: the Ui enums, lines inside Assets, the active
    theme {id, font, fit}: what the title sequence borrows). `active` is the ui.theme id (None: the first)."""
    require_pillow()
    ids = discover(base)
    active = resolve_active(ids, active)
    check_count(ids, "ui/themes", "theme")
    fit = [pet_fit(p) for p in pets]
    themes = [load_theme(base, theme_id, fit) for theme_id in ids]
    head = ["namespace Ui {", *enum_lines("Screen", contract.SCREENS), *enum_lines("Slot", contract.SLOTS),
            *enum_lines("Action", contract.ACTIONS), "} // namespace Ui", ""]
    body = []
    for t in themes:
        body += emit_theme(t)
    body += ["inline constexpr UiTheme THEMES[] = {", *[theme_entry(t) for t in themes], "};",
             f"inline constexpr uint8_t THEME_COUNT = {len(themes)};",
             f"inline constexpr uint8_t ACTIVE_THEME = {ids.index(active)};"]
    chosen = themes[ids.index(active)]
    return head, body, {"id": active, "font": chosen["font"], "fit": fit}
