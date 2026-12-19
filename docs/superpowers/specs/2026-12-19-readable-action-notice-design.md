# Readable action notice: design

Plan item 6.2c, approved by the owner on 2026-12-19. Builds on
[2026-12-18-device-global-layout-design.md](2026-12-18-device-global-layout-design.md).

## Intent

The notice near the bottom (`2X B MUTE`) is too terse. It should read like a person
wrote it (`Double-Click B: Go Back`), in smaller text so that fits.

## Design

- The notice gets a font of its own, named by `layout.notice.font` in `theme.yaml`
  (optional; without it the theme's `font.yaml` is used). Sprout's is 5x9 cells with
  real lowercase, drawn for this project.
- A glyph lookup tries the exact character, then its capital. `font.yaml` has no
  lowercase, so all other text is drawn in capitals as before.
- Still two centred lines, dark with a cream outline: first line at y 184, 11 pixels
  apart, 25 characters reserved.
- Wording is built in `ButtonHints.h`: `Double-Click X: ` (words up to 9 characters)
  and `Hold X: ` (up to 17). The words stay in each page's `hints()`.
- The site's device draws the same font and wording.

## Approaches

- **A second small font (chosen):** sharp at integer scale and long enough.
- Shrinking the 8x14 font: rejected, strokes break up at this size.
- A 6x9 font: easier to read, but about 21 characters fit on the lower line, and
  `Double-Click B: Go Back` needs 23.

## Not changing

The curved labels, every screen's elements, what the buttons do, and the two-line
limit: the self-test has three extra actions and shows the first two.

## Unproven

Legibility on the device. Capitals are half their former height.
