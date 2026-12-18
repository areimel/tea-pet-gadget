# Global device layout: curved button labels and an action notice

Design, approved by the owner 2026-12-18. Plan item 6.2a. The coordinates below are the
starting point; `ui/themes/sprout/theme.yaml` is the source of truth once built.

## Context

Each of the ten device screens in `ui/themes/sprout/theme.yaml` places its own elements. Nothing is shared, and button help is one-off text (`A START  B TEA`) that the menu, demo and tea picker lack entirely. The owner wants a global layout, like a web app's layout file, whose labels sit beside the physical buttons and always say what they do in the current context.

**Outcome:** every screen shows a curved label at each button for its click action, plus a notice near the bottom for double-click and hold actions. Both follow the page's state.

## Decisions

Owner:
- A (yellow) is upper left at about 10:30, B (blue) upper right at about 1:30.
- One curved label per button, click action only. This replaces the original three-lines-per-button idea.
- Double-click and hold actions go in a notice near the bottom, always visible.
- The existing font is bent along the rim at draw time, with hard pixels.

Proposed by Claude, approved with the plan:
- Labels are tinted to match the buttons, with the `cream` outline all other text has. Revised while building: the exact key colours with an `ink` outline were hard to read at this size, because the outline fills the gaps inside the letters, so the tints are darker.
- The notice has at most two lines, worded `2X A SKIP` and `HOLD B END`. Labels are at most 7 characters, notice lines at most 12.
- A button with no click action has no label.
- `MUTED` and `PAUSED` stay as status text. `PAUSED  A RESUME` becomes `PAUSED`.
- The site's 2D and 3D previews get the same layout, so they keep matching the device.

Approaches considered: live bending with hard pixels (chosen), live bending with smooth edges (softer than the other art), pre-drawn words (fixed vocabulary, more flash). Upright letters on an arc were dropped because the letters collide.

## Design

**Theme data.** A new required top-level `layout` block in `theme.yaml`; every screen inherits it:

```yaml
layout:
  buttons:
    radius: 100          # baseline of the curved text, canvas px from the centre
    chars: 7
    a: { angle: -45, style: key_a }   # degrees clockwise from 12 o'clock
    b: { angle: 45,  style: key_b }
  notice: { at: [117, 187], line_height: 16, chars: 12, style: text }
```

**Page to layout.** A pure `ButtonHints` struct in `lib/ui/src/ButtonHints.h` holds six optional strings: click, double and hold for A and B. `Page` gains `virtual ButtonHints hints() const`. A pure helper composes the notice lines. `App` fills in the generic actions a page does not supply: `OPEN`/`NEXT` on screens with button elements, and `HOLD B MENU` off the menu.

| Screen | A | B | Notice |
|---|---|---|---|
| menu | OPEN | NEXT | |
| timer_home | START | TEAS | 2X B MUTE (or UNMUTE), HOLD B MENU |
| tea_picker | PICK | NEXT | HOLD B BACK |
| steeping | PAUSE (or RESUME) | | 2X A SKIP, HOLD B END |
| steep_done, session_done | OK | | HOLD B END |
| between | START | | HOLD B END |
| demo | NEXT | PREV | HOLD B MENU |
| about | BEEP | BUZZ | HOLD A LIGHT, HOLD B MENU |
| updating | | | |

Button behaviour does not change, only what is shown.

**Drawing.**
- `lib/ui/src/ArcText.h` (pure): for a canvas pixel, converts to angle and radius, then samples the glyph with the existing `pixeltext::glyphPixel`. Returns none, ink or outline. Also gives the label's bounding rectangle.
- `UiRenderer` treats the two labels and two notice lines as overlay items drawn after the screen's elements. They use the same changed, redraw and record path as elements, so only a changed label is pushed (about 56x56 canvas px). An element redraw that overlaps an overlay item redraws that item too.
- Put overlay drawing in a new `UiRendererOverlay.cpp` to keep files under 300 lines.

**Build validation.** `scripts/config/ui_layout.py` validates `layout` with key paths: unknown keys, styles, ranges, and everything inside the circle. It also rejects any text or button element that overlaps the label band or the notice. Sprites and pets are exempt because their frames are mostly transparent. `ui_emit.py` emits a `UiGlobalLayout` into `UiTheme`.

**New positions.** Checked by script for the circle, the band, the notice and each other; all ten screens pass. `y` is the `at` value, and `x` stays 117.

| Screen | Changes |
|---|---|
| menu | title 46 |
| timer_home | tea name 38, mute 54, pet 172, hint text removed |
| tea_picker | index 50, name 80, temp 114, steeps 131, pet 184 at scale 1 |
| steeping | steep 36, time 54, status 102 (`chars: 6`), pet 184 |
| steep_done | steep 46 (now above the title), title 66, pet 184, hint removed |
| between | unchanged apart from the hint removed |
| session_done | title 56, tea name 90, pet 184, hint removed |
| demo | pet 142, name 148, index 166 |
| about | unchanged |
| updating | title 56, pet 154 at scale 2 (it covered the title) |

Sprout drops to scale 1 on the tea picker. That is the one visible loss, and worth judging on the device.
