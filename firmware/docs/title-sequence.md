# Title sequence

When the device starts, a short title sequence plays before the Start Menu. It
is a list of cards, each drawn like a theme screen and shown in order. The
cards are data: add, reorder or remove them in `title-sequence.yaml` and
rebuild, with no C++ or Python changes. The design is in
[superpowers/specs/2026-12-21-title-sequence-design.md](../../docs/superpowers/specs/2026-12-21-title-sequence-design.md).

Built and host-tested only; not yet observed on the device ([below](#what-is-pending)).

Paths here are relative to `firmware/`, except root folders such as `.venv/`
and `web/`. Commands run from the repository root.

## Files

```text
title-sequence.yaml   the cards, their look and timing
title/                the pictures the cards use (PNG), CREDITS.md, make_logo.py
```

`scripts/config/title.py` validates the file on every build and names the file
and key path in errors, e.g. `title-sequence.yaml: cards[1].elements[0].at: ...`.

## Keys

| Key | Rule |
|---|---|
| `fade_ms` | Backlight fade between cards, integer 0 to 2000. Default 250. 0 is a hard cut |
| `colors` | Named colours, `"#rrggbb"`. Required when there are cards |
| `styles` | `color` (required), `outline` (optional), `scale` (integer 1 to 4, default 1) |
| `sprites` | Name, then `file` (a PNG in `title/`, at most 255x255, with transparency) and optional `slice` |
| `cards` | 0 to 8 cards, shown in file order. `cards: []` turns the sequence off |
| `background` | A colour name, or `pet` for the active pet's background |
| `hold_ms` | Time the card stays after its entrance, integer 200 to 10000 |
| `elements` | 1 to 16 elements, drawn in order |
| `drop` | Optional. `element` is the index (from 0, within the card) that slides in from above; `ms` is how long that takes, integer 100 to 3000 |
| `chime` | Optional. 1 to 16 notes, each `[hz, ms]`: `hz` is 0 (a rest) or 100 to 8000, `ms` is 10 to 2000 |

Element types on a card are `text`, `sprite` and `pet`. A card has no value
slots, so `text` takes a literal `text` only and `bind` is an error. `button`
and `qr` are errors too. The other element rules are the ones in
[ui.md](ui.md#elements), with these limits:

- `text` is 1 to 20 printable ASCII characters, each one the active theme's
  font has. The Sprout font has letters, digits and `> < . : , ; ' " ( ) ! ? + - * / =`,
  and no `&`.
- Text must lie inside the visible circle (centre 117, 117, radius 116). The
  build checks text rectangles.
- A `sprite` is at most scale 4 and must lie on the canvas.

## Add a card

Add a card with one centred line of text on the `cream` background. Put it
where it should play in `cards:`; here, as the last card:

```yaml
  # A line of text: no drop, no chime.
  - background: cream
    hold_ms: 1500
    elements:
      - { type: text, at: [117, 110], align: center, style: text, text: "THANK YOU" }
```

`THANK YOU` is 80 pixels wide and 14 tall; its corners (77, 110) and (157, 124)
are inside the circle. A 20-character line (179 pixels) still fits at y 110.
Near the top or bottom, check the corners of any new line; the build names
an element that does not fit.

## Change the logo

`title/arda_logo.png` is the logo the first card shows, at `scale: 2` (84x25
pixels, drawn 168x50).

- To use another picture, put a PNG in `title/` and add a `sprites` entry. The
  loader converts it to RGBA. Alpha under 128 is transparent, and the picture
  may use at most 255 other colours.
- `title/make_logo.py` redraws the ARDA letters from `title/arda_logo.svg`. It
  needs Inkscape on the PATH. Run
  `.venv/bin/python firmware/title/make_logo.py` from the repo root.
- The logo is the agency's mark. Its origin and licence are in
  [title/CREDITS.md](../title/CREDITS.md) and [CREDITS.md](../../CREDITS.md).

## Turn it off

Set `cards: []`, or delete `title-sequence.yaml`; the device then goes straight
to the Start Menu.

## What happens on the device

Each card runs these phases in order:

1. **Fade in:** the backlight rises from off over `fade_ms`.
2. **Drop:** only when the card has a `drop`. The element starts above its
   resting place and eases down to it over `drop.ms`.
3. **Hold:** the card stays for `hold_ms`. Its chime, if any, starts when the
   entrance ends.
4. **Fade out:** the backlight falls to off over `fade_ms`, then the next card
   fades in.

After the last card, one more fade in brings up the Start Menu. With the two
shipped cards (logo, then credits) and the default `fade_ms`, the sequence takes
about 6.5 seconds without skipping.

- **Skipping.** Any button press or touch jumps to the next card's fade in; on
  the last card, to the fade in of the Start Menu. The press is not passed on
  to the menu, and a press during that last fade does nothing more.
- **Sound.** The chime plays only when mute is off (the timer's mute choice, read at start).
- **Other activity.** While the sequence plays, the screen does not dim and a
  firmware update does not start. A firmware transfer over WiFi ends the
  sequence. WiFi, Improv Serial and the boot trial run as before.
- **Website.** The 3D device preview on the website does not play the sequence.

## What is pending

Each of these is pending on the device, and tracked in [TODO.md](../../TODO.md):

- the fades: smoothness, and whether brightness 0 is dark on this panel
- the logo drop: its speed and frame rate
- the chime, and that mute silences it
- button and touch skipping
- the sequence's effect on screen dimming and on updates
