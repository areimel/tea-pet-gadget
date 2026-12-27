#pragma once
#if FEATURE_DISPLAY
#include <M5GFX.h>
#include <stdint.h>
#include "SpriteTypes.h"

// Pixel-font text on a canvas. Top-left origin, transparent background, integer
// scale, clipped by the canvas. Characters the font lacks (space) leave a gap.
// Layout and bit access come from PixelText.h.
namespace pixelfont {
void drawText(M5Canvas& c, const FontDef& f, int x, int y, const char* s, uint16_t color,
              int scale = 1, int spacing = 1);
void drawTextCentered(M5Canvas& c, const FontDef& f, int cx, int y, const char* s, uint16_t color,
                      int scale = 1, int spacing = 1);
// The right edge of the text is at x.
void drawTextRight(M5Canvas& c, const FontDef& f, int x, int y, const char* s, uint16_t color,
                   int scale = 1, int spacing = 1);
// Same text drawn first in `shadow`, offset by (scale, scale) canvas pixels.
void drawTextShadow(M5Canvas& c, const FontDef& f, int x, int y, const char* s, uint16_t color,
                    uint16_t shadow, int scale = 1, int spacing = 1);
// Same text drawn first in `outline` at the eight neighbouring offsets of `scale` pixels.
void drawTextOutline(M5Canvas& c, const FontDef& f, int x, int y, const char* s, uint16_t color,
                     uint16_t outline, int scale = 1, int spacing = 1);
}  // namespace pixelfont
#endif  // FEATURE_DISPLAY
