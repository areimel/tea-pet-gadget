"""Regenerate title/arda_logo.png from title/arda_logo.svg.

Run from the firmware folder: ../.venv/bin/python title/make_logo.py
Needs Inkscape on the PATH. Output: the four ARDA letters only, hard pixels
(opaque ink #4a352a or fully transparent), 84 px wide, to be drawn at scale 2.
"""
import re
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

HERE = Path(__file__).parent
WIDTH = 84          # pixels in the PNG
THRESHOLD = 0.7     # share of a pixel that must be ink for it to be ink
INK = (0x4A, 0x35, 0x2A, 255)
BIG = 8             # rasterise at 8 px per viewBox unit, then shrink


def rasterise_letters() -> Image.Image:
    svg = (HERE / "arda_logo.svg").read_text()
    letters = re.search(r"<path[^>]*>", svg).group(0).replace('fill="none"', "")
    doc = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0.5 0.5 653.5 197.5" '
           f'width="{int(653.5 * BIG)}" height="{int(197.5 * BIG)}">'
           '<rect width="700" height="400" fill="#fff"/>' + letters + "</path></svg>")
    with tempfile.TemporaryDirectory() as tmp:
        src, out = Path(tmp, "letters.svg"), Path(tmp, "letters.png")
        src.write_text(doc)
        subprocess.run(["inkscape", str(src), "-o", str(out)], check=True,
                       capture_output=True)
        ink = Image.open(out).convert("L").point(lambda v: 255 if v < 128 else 0)
    return ink.crop(ink.getbbox())


def pixels(ink: Image.Image) -> Image.Image:
    height = round(ink.height * WIDTH / ink.width)
    cover = ink.resize((WIDTH, height), Image.BOX)
    return cover.point(lambda v: 255 if v >= THRESHOLD * 255 else 0)


def same_a(mask: Image.Image) -> None:
    """Copy the right A over the left A so the two match pixel for pixel."""
    w, h = mask.size
    start = w - round(w * 373 / 1300)   # right A: letter 373 of 1300 units wide
    shared = round(w * 0.27)            # left A's foot ends before R's stem
    mask.paste(mask.crop((start, 0, start + shared, h)), (0, 0))


def main() -> None:
    mask = pixels(rasterise_letters())
    same_a(mask)
    out = Image.new("RGBA", mask.size, (0, 0, 0, 0))
    out.paste(Image.new("RGBA", mask.size, INK), mask=mask)
    out.save(HERE / "arda_logo.png")
    print("wrote title/arda_logo.png", out.size)


if __name__ == "__main__":
    main()
