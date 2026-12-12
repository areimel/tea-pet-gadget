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


def make_font(base, font=None):
    """Sheet is 13x7: cells at x = 1, 5, y = 1, 4. Ink pixels: A has (0,0) and (2,1)."""
    folder = Path(base) / "ui"
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "font.yaml").write_text(yaml.safe_dump(font or copy.deepcopy(FONT)), encoding="utf-8")
    img = Image.new("RGB", (9, 7), (243, 244, 231))
    img.putpixel((1, 1), (0, 0, 0))
    img.putpixel((3, 2), (0, 0, 0))
    img.putpixel((5, 1), (0, 0, 0))
    img.putpixel((1, 4), (0, 0, 0))
    img.save(folder / "font.png")
    return folder
