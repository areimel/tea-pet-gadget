#include "SpriteDraw.h"
#if FEATURE_DISPLAY

namespace draw {
void drawFrame(M5Canvas& c, const SpriteSheet& s, uint16_t frame, int x, int y, int scale) {
  if (!s.pixels || !s.palette || frame >= s.frameCount || scale < 1) return;
  const int w = s.frameW, h = s.frameH;
  if (x >= c.width() || y >= c.height() || x + w * scale <= 0 || y + h * scale <= 0) return;
  const uint8_t* base = s.pixels + size_t(frame) * w * h;
  for (int row = 0; row < h; ++row) {
    const int py = y + row * scale;
    if (py >= c.height()) break;
    if (py + scale <= 0) continue;
    const uint8_t* p = base + row * w;
    for (int col = 0; col < w;) {
      const uint8_t idx = p[col];
      int run = 1;
      while (col + run < w && p[col + run] == idx) ++run;  // same colour: one fillRect
      if (idx != 0 && idx < s.paletteSize) {
        c.fillRect(x + col * scale, py, run * scale, scale, s.palette[idx]);
      }
      col += run;
    }
  }
}

void drawImageRect(M5Canvas& c, const Image& img, int ix, int iy, int x, int y, int w, int h) {
  if (!img.pixels || !img.palette) return;
  // Intersect the request with the image and the canvas.
  int x0 = x > ix ? x : ix, y0 = y > iy ? y : iy;
  int x1 = x + w < ix + img.w ? x + w : ix + img.w;
  int y1 = y + h < iy + img.h ? y + h : iy + img.h;
  if (x0 < 0) x0 = 0;
  if (y0 < 0) y0 = 0;
  if (x1 > c.width()) x1 = c.width();
  if (y1 > c.height()) y1 = c.height();
  if (x0 >= x1 || y0 >= y1) return;
  uint16_t line[128];  // converted in chunks; no allocation
  for (int py = y0; py < y1; ++py) {
    const uint8_t* src = img.pixels + size_t(py - iy) * img.w;
    for (int px = x0; px < x1;) {
      const int n = x1 - px < 128 ? x1 - px : 128;
      for (int i = 0; i < n; ++i) {
        const uint8_t idx = src[px + i - ix];
        line[i] = idx < img.paletteSize ? img.palette[idx] : 0;
      }
      c.pushImage(px, py, n, 1, line);
      px += n;
    }
  }
}

void drawImage(M5Canvas& c, const Image& img, int x, int y) {
  drawImageRect(c, img, x, y, x, y, img.w, img.h);
}
}  // namespace draw
#endif  // FEATURE_DISPLAY
