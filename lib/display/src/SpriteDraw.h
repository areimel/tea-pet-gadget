#pragma once
#if FEATURE_DISPLAY
#include <M5GFX.h>
#include <stdint.h>

#include "SpriteTypes.h"

// Palette-indexed art onto a canvas. Everything clips to the canvas.
namespace draw {
// One sheet frame at (x, y) = top-left, each sprite pixel drawn as scale x scale
// canvas pixels. Index 0 is transparent. Out-of-range frame draws nothing.
void drawFrame(M5Canvas& c, const SpriteSheet& sheet, uint16_t frame, int x, int y, int scale);
// The sub-rectangle (sx, sy, sw, sh) of a sheet frame (sprite pixels) with its top-left at
// (x, y), at `scale`, drawn only inside the canvas rectangle (cx, cy, cw, ch). Index 0 is
// transparent. Used for nine-slice pieces; drawFrame is this with the whole frame.
void drawFrameRect(M5Canvas& c, const SpriteSheet& sheet, uint16_t frame, int sx, int sy, int sw,
                   int sh, int x, int y, int scale, int cx, int cy, int cw, int ch);
// Whole image, opaque, 1:1, top-left at (x, y).
void drawImage(M5Canvas& c, const Image& img, int x, int y);
// The part of the image inside canvas rectangle (x, y, w, h), drawn at the image
// position (ix, iy). Restores background under a sprite without redrawing it all.
void drawImageRect(M5Canvas& c, const Image& img, int ix, int iy, int x, int y, int w, int h);
}  // namespace draw
#endif  // FEATURE_DISPLAY
