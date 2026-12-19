# Standard button actions: design

Plan item 6.2d, approved by the owner on 2026-12-19. Builds on
[2026-12-18-device-global-layout-design.md](2026-12-18-device-global-layout-design.md).

## Intent

The device should be easy to learn: a button means the same thing on every screen.
Before this, "next" was B on the menu and tea picker but A on Demo and About, "back"
was hold B or double-click B, and the About Test view took both buttons for its tests,
so paging stopped there.

## The rule (owner's choices, 2026-12-19)

| Input | Kind | Meaning |
|---|---|---|
| A + B together | Global | Start Menu, from anywhere. Ends a running session at once |
| Hold B | Global | Back one level |
| B | Per-screen | Next item, wrapping. No label where there is nothing to move through |
| A | Per-screen | The screen's main action |
| Double-click A | Per-screen | The screen's one extra action |
| Hold A, double-click B | – | Unassigned. Hold A stays reserved for the planned pet picker |

| Screen | A | B | Double-click A | Hold B |
|---|---|---|---|---|
| Start Menu | OPEN | NEXT | – | – |
| Timer home | START | TEAS | Mute / Unmute | Go Back |
| Tea picker | PICK | NEXT | – | Go Back (Timer home) |
| Steeping / paused | PAUSE / RESUME | – | Skip | End Session |
| Steep done / all done | OK | – | – | End Session |
| Between steeps | START | – | – | End Session |
| Demo | REPLAY | NEXT | – | Go Back |
| About info views | – | NEXT | – | Go Back |
| About Update | CHECK | NEXT | Install (only when a release is known) | Go Back |
| About Test | BEEP → BUZZ → BRIGHT | NEXT | – | Go Back |

## Design

- `Controls.h` is the only place that maps a button gesture to a meaning; `Chord.h`
  sees both buttons down and cancels their own gestures.
- `App` handles the global actions. A page only receives main, next and extra, so it
  cannot give a global gesture another meaning. `onBack()` lets it say what one level
  back is.
- B has no double-click, so its click acts on release and quick taps all count.
- The notice keeps its two lines. `A+B: Main Menu` comes last, so Timer home and the
  running steep do not show it; it works there all the same.
- The press that wakes a dimmed screen does nothing else, A+B included.
- Installing an update stays a deliberate double-click (FR-71). Checking is a click.
- Leaving the self-test restores the configured brightness.

## Approaches

- **A does, B moves (chosen):** one meaning per button. Demo and About lose
  "previous", but their lists are short and wrap.
- B is always Back: easy to find, but opening or picking would need a hold.
- Keep the clicks and fix only Back: smallest change, but "next" still swaps buttons.

For A+B during a steep the owner chose ending the session over keeping the timer
running behind the menu or ignoring the press.

## Not changing

Touch, the theme, the site, and the timing of the gestures.

## Unproven

On the device: that A+B is easy to press and never triggers A or B alone, and that an
accidental A+B during a steep is rare.
