#pragma once
#include <stdint.h>

#include "PixelText.h"
#include "UiTypes.h"

// Pure layout logic for UiScreen data: rectangles, hit testing, focus order, text
// placement and the nine-slice plan. No Arduino or hardware includes (host-tested).
namespace uilayout {

inline bool isEmpty(const UiRect& r) { return r.w <= 0 || r.h <= 0; }

// Overlap of two rectangles; w = h = 0 when they do not overlap.
inline UiRect intersection(const UiRect& a, const UiRect& b) {
  const int x0 = a.x > b.x ? a.x : b.x, y0 = a.y > b.y ? a.y : b.y;
  const int ax1 = a.x + a.w, bx1 = b.x + b.w, ay1 = a.y + a.h, by1 = b.y + b.h;
  const int x1 = ax1 < bx1 ? ax1 : bx1, y1 = ay1 < by1 ? ay1 : by1;
  if (isEmpty(a) || isEmpty(b) || x1 <= x0 || y1 <= y0) return UiRect{int16_t(x0), int16_t(y0), 0, 0};
  return UiRect{int16_t(x0), int16_t(y0), int16_t(x1 - x0), int16_t(y1 - y0)};
}

inline bool intersects(const UiRect& a, const UiRect& b) { return !isEmpty(intersection(a, b)); }

inline bool contains(const UiRect& r, int x, int y) {
  return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
}

// The part of r inside a w x h canvas (empty when none).
inline UiRect clip(const UiRect& r, int w, int h) {
  return intersection(r, UiRect{0, 0, int16_t(w), int16_t(h)});
}

// The canvas rectangle an element occupies. Pet: (x, y) is the bottom-centre anchor and
// the size is frameW*scale by frameH*scale, scale being the element's or, when 0, the pet's.
inline UiRect rect(const UiElement& e, const PetDef* pet) {
  if (e.type != UiElementType::Pet) return e.rect;
  if (!pet) return UiRect{e.rect.x, e.rect.y, 0, 0};
  const int s = e.scale ? e.scale : pet->scale;
  const int w = pet->sheet.frameW * s, h = pet->sheet.frameH * s;
  return UiRect{int16_t(e.rect.x - w / 2), int16_t(e.rect.y - h), int16_t(w), int16_t(h)};
}

// Index of the topmost (last) Button containing the canvas point, or -1.
inline int hitTest(const UiScreen& s, int x, int y) {
  for (int i = s.count - 1; i >= 0; --i)
    if (s.elements[i].type == UiElementType::Button && contains(s.elements[i].rect, x, y)) return i;
  return -1;
}

// Focus order is the Buttons in element order, wrapping. -1 when there is no Button.
inline int firstFocus(const UiScreen& s) {
  for (int i = 0; i < s.count; ++i)
    if (s.elements[i].type == UiElementType::Button) return i;
  return -1;
}
inline int lastFocus(const UiScreen& s) {
  for (int i = s.count - 1; i >= 0; --i)
    if (s.elements[i].type == UiElementType::Button) return i;
  return -1;
}
// From -1 or a non-Button index: the first Button.
inline int nextFocus(const UiScreen& s, int current) {
  if (current < 0 || current >= s.count) return firstFocus(s);
  for (int i = current + 1; i < s.count; ++i)
    if (s.elements[i].type == UiElementType::Button) return i;
  return firstFocus(s);
}
// From -1 or an out-of-range index: the last Button.
inline int prevFocus(const UiScreen& s, int current) {
  if (current < 0 || current >= s.count) return lastFocus(s);
  for (int i = current - 1; i >= 0; --i)
    if (s.elements[i].type == UiElementType::Button) return i;
  return lastFocus(s);
}

// Margin an outlined style adds on each side of the glyphs (one text pixel per scale).
inline int textMargin(const UiTextStyle& st) { return st.hasOutline ? st.scale : 0; }

// x of the first glyph column for text s inside e.rect. The rect of an outlined style is
// grown by `scale` on each side, so the glyph area is the rect shrunk by that margin.
inline int textX(const UiElement& e, const UiTextStyle& st, const FontDef& f, const char* s) {
  const int m = textMargin(st);
  const int left = e.rect.x + m, inner = e.rect.w - 2 * m;
  const int tw = pixeltext::textWidth(f, s, st.scale);
  if (e.align == UiAlign::Right) return left + inner - tw;
  if (e.align == UiAlign::Center) return left + (inner - tw) / 2;
  return left;
}

// y of the glyph top: the text is centred vertically in e.rect.
inline int textY(const UiElement& e, const UiTextStyle& st, const FontDef& f) {
  return e.rect.y + (e.rect.h - pixeltext::textHeight(f, st.scale)) / 2;
}

// One piece of a nine-slice: source rectangle in sprite pixels, destination in canvas pixels.
// The renderer fills dst by tiling src at the plan's scale, cropped at dst's edges.
struct SlicePiece {
  UiRect src, dst;
};

// Pieces (row-major: corners keep their size, edges and centre fill the rest) for drawing
// sprite `sp` into `target` at integer `scale`; returns the count (at most 9), skipping empty
// pieces. A sprite without borders is one piece at its natural size at target's top-left.
// When target is smaller than the borders the corners shrink proportionally.
inline int ninePlan(const UiSprite& sp, const UiRect& target, int scale, SlicePiece out[9]) {
  if (scale < 1) scale = 1;
  const int sw = sp.sheet.frameW, sh = sp.sheet.frameH;
  if (sw <= 0 || sh <= 0) return 0;
  if (!(sp.left | sp.top | sp.right | sp.bottom)) {
    out[0] = SlicePiece{UiRect{0, 0, int16_t(sw), int16_t(sh)},
                        UiRect{target.x, target.y, int16_t(sw * scale), int16_t(sh * scale)}};
    return 1;
  }
  if (isEmpty(target)) return 0;
  int l = sp.left < sw ? sp.left : sw, r = sp.right < sw - l ? sp.right : sw - l;
  int t = sp.top < sh ? sp.top : sh, b = sp.bottom < sh - t ? sp.bottom : sh - t;
  int dl = l * scale, dr = r * scale, dt = t * scale, db = b * scale;
  if (dl + dr > target.w) {
    dl = dl * target.w / (dl + dr);
    dr = target.w - dl;
  }
  if (dt + db > target.h) {
    dt = dt * target.h / (dt + db);
    db = target.h - dt;
  }
  const int sx[3] = {0, l, sw - r}, swd[3] = {l, sw - l - r, r};
  const int sy[3] = {0, t, sh - b}, sht[3] = {t, sh - t - b, b};
  const int dx[3] = {0, dl, target.w - dr}, dwd[3] = {dl, target.w - dl - dr, dr};
  const int dy[3] = {0, dt, target.h - db}, dht[3] = {dt, target.h - dt - db, db};
  int n = 0;
  for (int j = 0; j < 3; ++j)
    for (int i = 0; i < 3; ++i) {
      if (swd[i] <= 0 || sht[j] <= 0 || dwd[i] <= 0 || dht[j] <= 0) continue;
      out[n++] = SlicePiece{UiRect{int16_t(sx[i]), int16_t(sy[j]), int16_t(swd[i]), int16_t(sht[j])},
                            UiRect{int16_t(target.x + dx[i]), int16_t(target.y + dy[j]),
                                   int16_t(dwd[i]), int16_t(dht[j])}};
    }
  return n;
}

}  // namespace uilayout
