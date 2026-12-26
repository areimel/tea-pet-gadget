# Rendering

How pixel art gets onto the Stopwatch's round screen, and the measurements
behind those choices (PROJECT_PLAN item 2.2).

Paths here are relative to `firmware/`, except root folders such as `.venv/`
and `web/`. Commands run from the repository root.

## Decisions

| Choice | Value | Why |
|---|---|---|
| Logical canvas | 234x234, RGB565, in PSRAM | One canvas pixel is 2x2 panel pixels, so all art lands on an even pixel grid. The panel reports 468x468, so the canvas covers it exactly |
| Push | Canvas to panel at 2x zoom | A full push costs the same at any canvas size (the bus is the limit); a smaller canvas makes composing 4x cheaper |
| Animation redraw | Only the changed rectangle | A pet-sized rectangle pushes in 2 to 6 ms instead of 31 ms |
| Sprite storage | 8-bit palette-indexed, index 0 transparent, RGB565 palette per sheet | The art uses 11 to 41 colours per sheet; half the flash of RGB565 and transparency without a colour key |
| Background storage | Indexed like sprites, no transparency, exactly 234x234 | Drawn 1:1 at the canvas origin |
| Scale | Integer, in canvas pixels, per sprite (`scale` in `pet.yaml`) | Scale 3 draws a 32x32 frame as 96x96 on the canvas, 192x192 on the panel |
| Font | 1 bit per pixel, 8x14 cells, drawn at integer scale | 16x28 panel pixels per glyph at scale 1 |

## Safe area

The visible screen is a circle about 466 panel pixels across, centred on the
canvas at (117, 117) with a radius of about 116 canvas pixels. Backgrounds may
fill the whole canvas; the corners are simply not visible.

Text and controls stay inside the largest centred square that fits the circle:
164x164 canvas pixels, from (35, 35) to (199, 199) (328x328 on the panel).
A wider strip is available near the vertical centre: at a row `dy` canvas
pixels above or below the centre, the visible half-width is
`sqrt(116^2 - dy^2)`.

The button labels of the global layout are the exception: they follow the rim
outside that square, between the baseline radius in `theme.yaml` and the visible
edge. They are the only text not drawn at an integer scale: each canvas pixel is
mapped back to a pixel of the font, with no smoothing. A label is redrawn only
when its word changes or something under it does. Its draw time has not been
measured on the device.

## Measurements

Taken on the device on 2026-12-11 with a throwaway spike (not in the repo),
averaged over 20 runs, logged over USB serial. Observed by Claude; the picture
itself was not looked at.

| Operation | Time |
|---|---|
| Push a 466x466 canvas 1:1 | 30.7 ms |
| Push a 233x233 canvas at 2x zoom | 32.4 ms |
| Push a 155x155 canvas at 3x zoom | 31.2 ms |
| Partial push, 192x192 panel pixels (1:1 / 2x zoom) | 5.6 ms / 6.0 ms |
| Partial push, 128x128 panel pixels (1:1 / 2x zoom) | 2.4 ms / 2.7 ms |
| Partial push, 64x64 panel pixels (1:1 / 2x zoom) | 0.4 ms / 0.7 ms |
| Compose (clear, ground, one scaled 32x32 frame) at 466 / 233 / 155 | 19.1 ms / 4.9 ms / 2.3 ms |
| Whole frame, full-resolution canvas (compose + full push) | 49.9 ms (20 fps) |
| Whole frame, half-resolution canvas (compose + full push) | 37.0 ms (27 fps) |

Reading:

- A full-screen push is about 31 ms whatever the canvas resolution, so full
  redraws top out near 30 fps and are kept for screen changes.
- The pet animates at a few frames per second inside a 96x96 canvas rectangle,
  which costs about 6 ms to push. The countdown text is smaller still.
- M5GFX reports the panel as 468x468 at 16 bits. 7.9 MB of PSRAM was free
  before the canvas was created; the 234x234 canvas needs 110 KB.

## In the firmware

Measured on the device on 2026-12-11 with the earlier `PetScene` (since
replaced by the generic `UiRenderer`, see [modules.md](modules.md) and
[ui.md](ui.md)), logged over USB serial: one idle-animation redraw (restore the
background under the pet, draw the 32x32 frame at scale 3, push the 96x96
canvas rectangle) takes 8.3 ms on average, 8.3 ms at worst. `UiRenderer` uses
the same dirty-rectangle approach and `main.cpp` logs its `scene:` redraw
times every 5 s, but its timings have not been recorded here.

## Pending

- Whether partial pushes show artefacts at odd panel coordinates is not
  observed. The 2x canvas keeps every pushed rectangle on even coordinates, so
  the firmware does not depend on the answer.
- No tearing or flicker check has been made by eye.
