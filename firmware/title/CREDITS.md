# Credits: title

Art for `title-sequence.yaml`, the title card shown at start-up.

- `arda_logo.svg`: the logo of ARDA (Advanced Research & Development Agency,
  https://advancedresearch.dev), the project owner's agency. Copied from the
  header of that site on 2026-12-21 and used with the owner's permission. It is
  the agency's mark and is not covered by the project's code licence. Changed
  only so it opens on its own: `fill="currentColor"` became `fill="#000000"` and
  the class and style attributes were dropped. It holds the four large letters
  (first path) and the small tagline (second path); the tagline is not used in
  the image.
- `arda_logo.png`: the four ARDA letters (first path of the SVG only) redrawn as
  pixels, 84x25, opaque brown ink `#4a352a` on transparent, no anti-aliasing.
  It is meant to be drawn at scale 2. `make_logo.py` regenerates it: Inkscape
  draws the letters at 8x, the picture is shrunk to 84 px wide and a pixel is
  ink when at least 70% of it is covered, then the left A is overwritten with
  the right A so the two match.
