#pragma once
#include "SpriteTypes.h"
#include <stddef.h>

// Pure layout and bit access for fixed-pitch bitmap text. No hardware includes.
// Every character, including space and characters the font lacks, advances by
// (cellW + spacing) * scale canvas pixels, so changing digits never jitter.
namespace pixeltext {

// Index of the glyph for c, or -1 if the font has none. A lowercase letter the font lacks
// maps to its capital.
inline int glyphIndex(const FontDef& f, char c) {
  if (!f.chars) return -1;
  for (int i = 0; i < f.glyphCount && f.chars[i]; ++i)
    if (f.chars[i] == c) return i;
  return c >= 'a' && c <= 'z' ? glyphIndex(f, char(c - 'a' + 'A')) : -1;
}

inline int advance(const FontDef& f, int scale = 1, int spacing = 1) {
  return (f.cellW + spacing) * scale;
}

// Width in canvas pixels without the trailing spacing; 0 for null or empty.
inline int textWidth(const FontDef& f, const char* s, int scale = 1, int spacing = 1) {
  if (!s || !*s) return 0;
  int n = 0;
  while (s[n]) ++n;
  return n * advance(f, scale, spacing) - spacing * scale;
}

inline int textHeight(const FontDef& f, int scale = 1) { return f.cellH * scale; }

// True when pixel (x, y) of glyph is ink. Out of range is false.
inline bool glyphPixel(const FontDef& f, int glyph, int x, int y) {
  if (glyph < 0 || glyph >= f.glyphCount || x < 0 || y < 0 || x >= f.cellW || y >= f.cellH)
    return false;
  const int rowBytes = (f.cellW + 7) / 8;
  const uint8_t b = f.bits[(size_t(glyph) * f.cellH + y) * rowBytes + x / 8];
  return (b >> (7 - x % 8)) & 1;
}

}  // namespace pixeltext
