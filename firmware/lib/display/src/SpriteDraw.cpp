#include "SpriteDraw.h"
#if FEATURE_DISPLAY

namespace draw {
void drawFrameRect(M5Canvas& c, const SpriteSheet& s, uint16_t frame, int sx, int sy, int sw,
                   int sh, int x, int y, int scale, int cx, int cy, int cw, int ch) {
  if (!s.pixels || !s.palette || frame >= s.frameCount || scale < 1) return;
  const int fw = s.frameW, fh = s.frameH;
  if (sx < 0) { sw += sx; x -= sx * scale; sx = 0; }
  if (sy < 0) { sh += sy; y -= sy * scale; sy = 0; }
  if (sx + sw > fw) sw = fw - sx;
  if (sy + sh > fh) sh = fh - sy;
  // Clip rectangle: the request intersected with the canvas.
  const int cx0 = cx > 0 ? cx : 0, cy0 = cy > 0 ? cy : 0;
  const int cx1 = cx + cw < c.width() ? cx + cw : c.width();
  const int cy1 = cy + ch < c.height() ? cy + ch : c.height();
  if (sw <= 0 || sh <= 0 || cx0 >= cx1 || cy0 >= cy1) return;
  const uint8_t* base = s.pixels + size_t(frame) * fw * fh;
  for (int row = sy; row < sy + sh; ++row) {
    int py = y + (row - sy) * scale, ph = scale;
    if (py < cy0) { ph -= cy0 - py; py = cy0; }
    if (py + ph > cy1) ph = cy1 - py;
    if (ph <= 0) continue;
    const uint8_t* p = base + row * fw;
    for (int col = sx; col < sx + sw;) {
      const uint8_t idx = p[col];
      int run = 1;
      while (col + run < sx + sw && p[col + run] == idx) ++run;  // same colour: one fillRect
      if (idx != 0 && idx < s.paletteSize) {
        int px = x + (col - sx) * scale, pw = run * scale;
        if (px < cx0) { pw -= cx0 - px; px = cx0; }
        if (px + pw > cx1) pw = cx1 - px;
        if (pw > 0) c.fillRect(px, py, pw, ph, s.palette[idx]);
      }
      col += run;
    }
  }
}

void drawFrame(M5Canvas& c, const SpriteSheet& s, uint16_t frame, int x, int y, int scale) {
  drawFrameRect(c, s, frame, 0, 0, s.frameW, s.frameH, x, y, scale, 0, 0, c.width(), c.height());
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
