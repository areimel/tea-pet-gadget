#pragma once
#include "UiTypes.h"
#include "PixelText.h"
#include <math.h>
#include <stdint.h>

// Text bent along the rim of the round screen, drawn in hard pixels (no antialiasing).
// The renderer asks sample() for each canvas pixel it may touch; the answer is found by
// mapping the pixel back into the flat glyph grid. Pure: no hardware includes (host-tested).
namespace arctext {

enum class Pixel : uint8_t { None, Ink, Outline };

struct Arc {
  const FontDef* font;
  const char* text;
  float angle;   // radians clockwise from 12 o'clock, the centre of the text
  float radius;  // of the glyph bottoms (the baseline); tops point outward
  bool outline;  // also mark pixels touching ink
};

constexpr float CENTER = 117.0f;  // centre of the 234x234 canvas

namespace detail {

constexpr float PI_F = 3.14159265f;

// Ink at integer cell coordinates (ui along the text, vi down from the glyph top).
inline bool inkAt(const FontDef& f, const char* text, int len, int ui, int vi) {
  const int adv = pixeltext::advance(f);
  if (ui < 0 || vi < 0 || vi >= f.cellH || ui >= len * adv) return false;
  const int cx = ui % adv;
  if (cx >= f.cellW) return false;  // the gap between characters
  return pixeltext::glyphPixel(f, pixeltext::glyphIndex(f, text[ui / adv]), cx, vi);
}

}  // namespace detail

inline Pixel sample(const Arc& arc, int x, int y) {
  if (!arc.font || !arc.text || !*arc.text) return Pixel::None;
  const FontDef& f = *arc.font;
  const float dx = x + 0.5f - CENTER, dy = y + 0.5f - CENTER;

  // Cheap reject first: this runs per pixel on the MCU. One pixel of margin for the outline.
  const float inner = arc.radius - 1.0f, outer = arc.radius + f.cellH + 1.0f;
  const float r2 = dx * dx + dy * dy;
  if (r2 > outer * outer || (inner > 0 && r2 < inner * inner)) return Pixel::None;
  const float r = sqrtf(r2);

  float a = atan2f(dx, -dy) - arc.angle;
  while (a > detail::PI_F) a -= 2 * detail::PI_F;
  while (a < -detail::PI_F) a += 2 * detail::PI_F;

  // Characters advance by a fixed number of pixels measured at mid-glyph radius, so the
  // text keeps its flat proportions however far round it runs.
  const float mid = arc.radius + f.cellH * 0.5f;
  const float u = a * mid + pixeltext::textWidth(f, arc.text) * 0.5f;
  const float v = f.cellH - (r - arc.radius);
  const int ui = int(floorf(u)), vi = int(floorf(v));

  int len = 0;
  while (arc.text[len]) ++len;
  if (detail::inkAt(f, arc.text, len, ui, vi)) return Pixel::Ink;
  if (!arc.outline) return Pixel::None;
  for (int du = -1; du <= 1; ++du)
    for (int dv = -1; dv <= 1; ++dv)
      if ((du || dv) && detail::inkAt(f, arc.text, len, ui + du, vi + dv)) return Pixel::Outline;
  return Pixel::None;
}

}  // namespace arctext
