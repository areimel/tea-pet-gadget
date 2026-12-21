"""Validate title-sequence.yaml (the boot title cards) and emit them as a UiTheme plus timing tables.

The cards are an ordinary theme whose screens are the cards, drawn by the existing renderer; it borrows
the active theme's font and global layout. A missing file means no cards. Errors read
`title-sequence.yaml: cards[1].elements[0].at: ...`."""
from pathlib import Path

from config import ui_contract as contract
from config.core import ConfigError, fields, integer
from config.sprites import in_file, int_list, read_yaml
from config.ui_elements import Env, load_element, lookup
from config.ui_emit import HEX, emit_art, emit_element, sized
from config.ui_theme import load_colors, load_sprites, load_styles

FILE, FOLDER = "title-sequence.yaml", "title"
MAX_CARDS, MAX_NOTES = 8, 16
DEFAULT_FADE_MS = 250
ALLOWED = ["text", "sprite", "pet"]
TITLE_NO_DROP = 255  # as in lib/title/src/TitleTypes.h


def load_chime(value, path):
    if not isinstance(value, list) or not 1 <= len(value) <= MAX_NOTES:
        raise ConfigError(path, f"must be a list of 1 to {MAX_NOTES} notes, each [hz, ms]")
    notes = []
    for i, note in enumerate(value):
        where = f"{path}[{i}]"
        hz, ms = int_list(note, where, 0, 10**9, 2)
        if hz != 0 and not 100 <= hz <= 8000:
            raise ConfigError(f"{where}[0]", "must be 0 (a rest) or a frequency from 100 to 8000 Hz")
        notes.append((hz, integer(ms, 10, 2000, f"{where}[1]")))
    return notes


def load_card_element(el, path, env):
    kind = el.get("type") if isinstance(el, dict) else None
    if kind not in ALLOWED and kind in ("button", "qr"):
        raise ConfigError(f"{path}.type", f"a title card cannot hold a {kind}; allowed types: {', '.join(ALLOWED)}")
    if kind == "text" and "bind" in el:
        raise ConfigError(f"{path}.bind", "title cards have no value slots; use `text` with a literal")
    return load_element(el, path, env)


def load_card(card, index, colors, env):
    path = f"cards[{index}]"
    card = fields(card, ["background", "hold_ms", "elements"], path, ["drop", "chime"])
    bg = card["background"]
    if bg != "pet":
        lookup(bg, list(colors), "colour (or `pet`)", f"{path}.background")
    items = card["elements"]
    if not isinstance(items, list) or not 1 <= len(items) <= contract.MAX_ELEMENTS:
        raise ConfigError(f"{path}.elements", f"must be a list of 1 to {contract.MAX_ELEMENTS} elements")
    elements = [load_card_element(el, f"{path}.elements[{i}]", env) for i, el in enumerate(items)]
    drop = (TITLE_NO_DROP, 0)
    if "drop" in card:
        spec = fields(card["drop"], ["element", "ms"], f"{path}.drop")
        element = integer(spec["element"], 0, len(items) - 1, f"{path}.drop.element")
        drop = (element, integer(spec["ms"], 100, 3000, f"{path}.drop.ms"))
    chime = load_chime(card["chime"], f"{path}.chime") if "chime" in card else []
    return {"bg": None if bg == "pet" else colors[bg], "hold": integer(card["hold_ms"], 200, 10000, f"{path}.hold_ms"),
            "drop": drop, "chime": chime, "elements": elements}


def load_title(base, active):
    """Returns {fade, styles, sprites, cards}; no file means no cards."""
    empty = {"fade": DEFAULT_FADE_MS, "styles": [], "sprites": [], "cards": []}
    if not (Path(base) / FILE).is_file():
        return empty
    data = read_yaml(base, FILE)
    with in_file(FILE):
        data = fields(data, ["cards"], "", ["fade_ms", "colors", "styles", "sprites"])
        fade = integer(data.get("fade_ms", DEFAULT_FADE_MS), 0, 2000, "fade_ms")
        cards = data["cards"]
        if not isinstance(cards, list) or len(cards) > MAX_CARDS:
            raise ConfigError("cards", f"must be a list of at most {MAX_CARDS} cards (empty: no title sequence)")
        if not cards:
            return {**empty, "fade": fade}
        colors = load_colors(data.get("colors"))
        styles = load_styles(data.get("styles", {}), colors)
        sprites = load_sprites(Path(base) / FOLDER, data.get("sprites", {}))
        font = {k: active["font"][k] for k in ("chars", "cell_w", "cell_h")}
        env = Env(font, list(colors), styles, sprites, active["fit"])
        return {"fade": fade, "styles": styles, "sprites": sprites,
                "cards": [load_card(c, i, colors, env) for i, c in enumerate(cards)]}


def emit_title(t, active_id):
    n, cards = "title_", t["cards"]
    lines = emit_art(t, n)
    for i, c in enumerate(cards):
        lines += [f"inline constexpr UiElement {n}card_{i}[] = {{", *[emit_element(n, e) for e in c["elements"]], "};"]
        if c["chime"]:
            lines.append(f"inline constexpr Step {n}chime_{i}[] = {{"
                         + ", ".join(f"{{{hz}, {ms}}}" for hz, ms in c["chime"]) + "};")
    if cards:
        lines += [f"inline constexpr UiScreen {n}screens[] = {{",
                  *[f"    {{{n}card_{i}, {len(c['elements'])}, {str(c['bg'] is None).lower()}, "
                    f"{HEX.format(c['bg'] or 0)}}}," for i, c in enumerate(cards)], "};"]
    screens = f"{n}screens" if cards else "nullptr"
    lines += [f'inline constexpr UiTheme TITLE_THEME = {{"title", "Title", {active_id}_font,',
              f"    {sized(n + 'styles', len(t['styles']))}, {sized(n + 'sprites', len(t['sprites']))},",
              f"    {screens}, {len(cards)}, THEMES[ACTIVE_THEME].layout}};"]
    if cards:
        entries = [f"    {{{c['hold']}, {c['drop'][0]}, {c['drop'][1]}, "
                   f"{(n + 'chime_' + str(i)) if c['chime'] else 'nullptr'}, {len(c['chime'])}}},"
                   for i, c in enumerate(cards)]
        lines += ["inline constexpr TitleCardDef TITLE_CARDS[] = {", *entries, "};"]
    else:
        lines.append("inline constexpr const TitleCardDef* TITLE_CARDS = nullptr;")
    return lines + [f"inline constexpr uint8_t TITLE_CARD_COUNT = {len(cards)};",
                    f"inline constexpr uint16_t TITLE_FADE_MS = {t['fade']};"]


def render_title(base, active):
    """Lines for inside `namespace Assets`; `active` is what render_ui returns: {id, font, fit}."""
    return emit_title(load_title(base, active), active["id"])
