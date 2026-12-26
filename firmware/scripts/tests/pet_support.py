"""Build tiny pet folders and font sheets in temp dirs for asset pipeline tests."""
import copy
from pathlib import Path

import yaml
from PIL import Image

CANVAS = 234
PET = {
    "name": "Tiny",
    "sprite": {"sheet": "sprites.png", "frame": [2, 2], "scale": 2},
    "background": "background.png",
    "animations": {"idle": {"frames": [0, 1], "fps": 2, "loop": True},
                   "wave": {"frames": [1, 3], "fps": 4}},
}
FONT = {"sheet": "font.png", "cell": [3, 2], "origin": [1, 1], "pitch": [4, 3],
        "ink": [0, 0, 0], "rows": ["AB", "C"]}


def make_sheet(path, cols=2, rows=2, size=2):
    """Frame i is filled with colour (10 * (i + 1), 0, 0); frame 2 is fully transparent."""
    img = Image.new("RGBA", (cols * size, rows * size), (0, 0, 0, 0))
    for i in range(cols * rows):
        if i == 2:
            continue
        x, y = (i % cols) * size, (i // cols) * size
        img.paste((10 * (i + 1), 0, 0, 255), (x, y, x + size, y + size))
    img.save(path)


def make_pet(base, pet_id="tiny", pet=None, sheet=True, background=True):
    folder = Path(base) / "pets" / pet_id
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "pet.yaml").write_text(yaml.safe_dump(pet or copy.deepcopy(PET), sort_keys=False), encoding="utf-8")
    if sheet:
        make_sheet(folder / "sprites.png")
    if background:
        Image.new("RGB", (CANVAS, CANVAS), (0, 128, 255)).save(folder / "background.png")
    return folder


SCREEN_NAMES = ["menu", "timer_home", "tea_picker", "steeping", "steep_done", "between",
                "session_done", "demo", "about", "updating",
                "about_memory", "about_parts", "about_health", "about_test", "about_update", "about_website"]
# Fixture theme for font cells of 3x2 and the `tiny` pet (2x2 frames at scale 2). The labels
# sit at 10:30 and 1:30. The menu screen holds one element of each type; the other screens are empty.
THEME = {
    "name": "Tiny",
    "colors": {"ink": "#000000", "cream": "#ffffff"},
    "styles": {"text": {"color": "ink", "outline": "cream"}, "big": {"color": "ink", "scale": 2}},
    "sprites": {"panel": {"file": "panel.png", "slice": [1, 1, 1, 1]},
                "panel_on": {"file": "panel_on.png", "slice": [2, 2, 2, 2]}},
    "layout": {"buttons": {"radius": 100, "chars": 7, "a": {"angle": -45, "style": "text"},
                           "b": {"angle": 45, "style": "text"}},
               "notice": {"at": [117, 187], "line_height": 16, "chars": 25, "style": "text"}},
    "screens": {name: {"background": "pet", "elements": []} for name in SCREEN_NAMES},
}
THEME["screens"]["menu"]["elements"] = [
    {"type": "text", "at": [117, 50], "align": "center", "style": "text", "text": "AB"},
    {"type": "text", "at": [200, 100], "align": "right", "style": "big", "bind": "tea_name", "chars": 3},
    {"type": "sprite", "at": [10, 20], "sprite": "panel", "scale": 2},
    {"type": "button", "at": [90, 100], "size": [40, 20], "label": "ab", "style": "text",
     "sprite": "panel", "focus_sprite": "panel_on", "action": "back"},
    {"type": "pet", "at": [117, 200]},
    {"type": "qr", "at": [90, 60], "size": 40, "bind": "website"},
]


def make_theme(base, theme_id="tiny", theme=None, png=True):
    """Write ui/themes/<id>/theme.yaml and its two 8x6 sprite PNGs (the font is make_font's)."""
    folder = Path(base) / "ui/themes" / theme_id
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "theme.yaml").write_text(yaml.safe_dump(theme or copy.deepcopy(THEME), sort_keys=False),
                                       encoding="utf-8")
    if png:
        for name, colour in (("panel.png", (200, 0, 0, 255)), ("panel_on.png", (0, 200, 0, 128))):
            Image.new("RGBA", (8, 6), colour).save(folder / name)
    return folder


def make_font(base, font=None, theme_id="tiny"):
    """Sheet is 9x7: cells at x = 1, 5, y = 1, 4. Ink pixels: A has (0,0) and (2,1).
    Also writes the fixture theme unless the folder already has a theme.yaml."""
    folder = Path(base) / "ui/themes" / theme_id
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "font.yaml").write_text(yaml.safe_dump(font or copy.deepcopy(FONT)), encoding="utf-8")
    img = Image.new("RGB", (9, 7), (243, 244, 231))
    img.putpixel((1, 1), (0, 0, 0))
    img.putpixel((3, 2), (0, 0, 0))
    img.putpixel((5, 1), (0, 0, 0))
    img.putpixel((1, 4), (0, 0, 0))
    img.save(folder / "font.png")
    if not (folder / "theme.yaml").exists():
        make_theme(base, theme_id)
    return folder
