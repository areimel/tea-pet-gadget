#include "PixelFont.h"
#if FEATURE_DISPLAY
#include "PixelText.h"

namespace pixelfont {
namespace {
// Horizontal runs of ink become one fillRect each.
void drawGlyph(M5Canvas& c, const FontDef& f, int g, int x0, int y0, uint16_t color, int scale) {
  for (int y = 0; y < f.cellH; ++y) {
    for (int x = 0; x < f.cellW;) {
      if (!pixeltext::glyphPixel(f, g, x, y)) {
        ++x;
        continue;
      }
      int run = x;
      while (run < f.cellW && pixeltext::glyphPixel(f, g, run, y)) ++run;
      c.fillRect(x0 + x * scale, y0 + y * scale, (run - x) * scale, scale, color);
      x = run;
    }
  }
}
}  // namespace

void drawText(M5Canvas& c, const FontDef& f, int x, int y, const char* s, uint16_t color,
              int scale, int spacing) {
  if (!s || scale < 1) return;
  const int step = pixeltext::advance(f, scale, spacing);
  const int w = f.cellW * scale, h = f.cellH * scale;
  for (; *s; ++s, x += step) {
    const int g = pixeltext::glyphIndex(f, *s);
    if (g < 0 || x >= c.width() || x + w <= 0 || y >= c.height() || y + h <= 0) continue;
    drawGlyph(c, f, g, x, y, color, scale);
  }
}

void drawTextCentered(M5Canvas& c, const FontDef& f, int cx, int y, const char* s, uint16_t color,
                      int scale, int spacing) {
  drawText(c, f, cx - pixeltext::textWidth(f, s, scale, spacing) / 2, y, s, color, scale, spacing);
}

void drawTextRight(M5Canvas& c, const FontDef& f, int x, int y, const char* s, uint16_t color,
                   int scale, int spacing) {
  drawText(c, f, x - pixeltext::textWidth(f, s, scale, spacing), y, s, color, scale, spacing);
}

void drawTextShadow(M5Canvas& c, const FontDef& f, int x, int y, const char* s, uint16_t color,
                    uint16_t shadow, int scale, int spacing) {
  drawText(c, f, x + scale, y + scale, s, shadow, scale, spacing);
  drawText(c, f, x, y, s, color, scale, spacing);
}

void drawTextOutline(M5Canvas& c, const FontDef& f, int x, int y, const char* s, uint16_t color,
                     uint16_t outline, int scale, int spacing) {
  for (int dy = -1; dy <= 1; ++dy)
    for (int dx = -1; dx <= 1; ++dx)
      if (dx || dy) drawText(c, f, x + dx * scale, y + dy * scale, s, outline, scale, spacing);
  drawText(c, f, x, y, s, color, scale, spacing);
}
}  // namespace pixelfont
#endif  // FEATURE_DISPLAY
