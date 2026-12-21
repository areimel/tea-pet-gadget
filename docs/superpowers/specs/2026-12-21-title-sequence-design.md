# Title sequence at boot

Approved by the owner 2026-12-21.

## Context

The owner wants the firmware to feel like a finished handheld game. When the device starts, a short title sequence in the style of a Game Boy game plays before the Start Menu. The cards come from a new file, `title-sequence.yaml`, so anyone can add, reorder or remove cards without changing C++ or Python. Two cards ship: the logo of the owner's agency (ARDA, Advanced Research & Development Agency) and a credits card.

Owner's decisions:
- **Look:** the Sprout palette: a flat cream background, brown ink, honey accents.
- **Motion:** the logo drops in from the top and settles. Cards change with a backlight fade out and in.
- **Sound:** a short chime when the logo settles, silent while mute is on.
- **Skipping:** any button press or touch jumps to the next card. That press is not passed on to the Start Menu.

Calls made in the design, not by the owner:
- The order is logo, credits, Start Menu.
- Only the ARDA letters come from the logo's SVG. Its tagline would be about 6 pixels tall at the width that fits the round screen, so it is set in the device's pixel font instead. The font has no `&`, so it reads `ADVANCED RESEARCH` / `+ DEVELOPMENT AGENCY`.
- The chime's notes are data in the YAML, not a jingle in the firmware.
- The website's device preview does not play the sequence.

## Design

```
   card 1                     card 2
                                   CREDITS
     A R D A   (drops in)    HARDWARE  M5STACK
  ADVANCED RESEARCH               ART  CUP NOOBLE
 + DEVELOPMENT AGENCY                  SPROUT LANDS
                                 CODE  M5UNIFIED
                                       PLATFORMIO
```

- **Data:** `title-sequence.yaml` sits in the repo root beside `teas.yaml`; its images are in `title/`. It has `fade_ms`, its own `colors`, `styles` and `sprites` (the same grammar as `theme.yaml`), and `cards`. A card has a `background` (a colour name, or `pet`), `hold_ms`, `elements`, and optionally `drop` (`element`, `ms`) and `chime` (a list of `[hz, ms]` notes). An empty `cards` list turns the sequence off.
- **Elements:** `text` with a literal, `sprite` and `pet`. A card has no value slots and no buttons, so `bind`, `button` and `qr` are rejected. Text must lie inside the visible circle, as in a theme.
- **Build step:** `scripts/config/title.py` validates the file with the theme's own validators and writes the cards into `generated_assets.h` as a `UiTheme` (`TITLE_THEME`) whose screens are the cards. It borrows the font and the global layout of the active theme. Because the cards are an ordinary theme, the existing renderer draws them and there is no second drawing path.
- **Timeline:** `lib/title/src/TitleSequence.h` is pure and host-tested. Each card runs fade in, drop, hold, fade out; after the last card one more fade in reveals the Start Menu. A skip cuts to the next card's fade in.
- **Renderer:** it can move only the pet today. The offset becomes per element, so the timeline can move the logo with the same code.
- **Firmware:** `src/TitlePlayer` turns the timeline into renderer and board calls. `App` runs it from `begin()` and, while it plays, sends every press and touch to `skip`, reports itself busy (no dimming, no update install) and ends it if a firmware transfer starts. Nothing blocks: WiFi, Improv and the boot guard run as before.
- **Limits:** up to 8 cards; `fade_ms` 0 to 2000 (0 is a hard cut); `hold_ms` 200 to 10000; `drop.ms` 100 to 3000; up to 16 chime notes of 0 (a rest) or 100 to 8000 Hz for 10 to 2000 ms each. The code holds the limits; docs must be checked against it.

## Approaches considered

1. *Cards as their own compiled theme, drawn by the existing renderer* (chosen): no new drawing code, the YAML reads like `theme.yaml`, and cards may be any number.
2. *Cards as extra screens in `theme.yaml`:* the theme contract fixes the list of screens, so a card list of any length does not fit, and every theme would have to carry the owner's logo.
3. *A dedicated splash drawer in C++:* quick to write, but layout and text would be hard-coded, against FR-63.

## Not observed

Nothing here has been seen on the device. Fade smoothness, whether brightness 0 is dark on this panel, the chime, skipping and the drop's frame rate are pending in `TODO.md`.
