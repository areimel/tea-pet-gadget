#include "UiRenderer.h"
#if FEATURE_DISPLAY
#include "PixelFont.h"
#include "SpriteDraw.h"

// The drawing half of UiRenderer: one element at a time, onto the canvas, inside whatever
// clip rectangle the caller set. Nothing here decides what changed.

using namespace uilayout;

void UiRenderer::restoreBackground(const UiRect& r) {
  M5Canvas& c = display_->canvas();
  c.fillRect(r.x, r.y, r.w, r.h, screen_->bgColor);  // also covers anything outside the image
  if (screen_->petBackground)
    draw::drawImageRect(c, pet_->background, 0, 0, r.x, r.y, r.w, r.h);
}

void UiRenderer::drawElement(int i) {
  // Drawn from a copy placed where the element is now (offset included), so each type's own
  // drawing code needs no offset of its own. Pet takes its rectangle from rectOf() below.
  UiElement e = screen_->elements[i];
  if (e.type != UiElementType::Pet) e.rect = rectOf(i);
  M5Canvas& c = display_->canvas();
  switch (e.type) {
    case UiElementType::Text: drawText(e, theme_->font, cur_[i]); break;
    case UiElementType::Pet: {
      const UiRect r = rectOf(i);
      const int scale = e.scale ? e.scale : pet_->scale;
      draw::drawFrame(c, pet_->sheet, curFrame_, r.x, r.y, scale);
      break;
    }
    case UiElementType::Sprite:
      if (e.sprite < theme_->spriteCount)
        drawSprite(theme_->sprites[e.sprite], e.rect, e.scale ? e.scale : 1);
      break;
    case UiElementType::Button: drawButton(e, i); break;
    case UiElementType::Qr:
      // Version 1 grows to fit the text; margin adds the quiet zone inside the rectangle.
      if (qrText_[i] && qrText_[i][0]) c.qrcode(qrText_[i], e.rect.x, e.rect.y, e.rect.w, 1, true);
      break;
  }
}

void UiRenderer::drawText(const UiElement& e, const FontDef& f, const char* text) {
  if (e.style >= theme_->styleCount) return;
  const UiTextStyle& st = theme_->styles[e.style];
  const int x = textX(e, st, f, text), y = textY(e, st, f);
  M5Canvas& c = display_->canvas();
  if (st.hasOutline) pixelfont::drawTextOutline(c, f, x, y, text, st.color, st.outline, st.scale);
  else pixelfont::drawText(c, f, x, y, text, st.color, st.scale);
}

void UiRenderer::drawButton(const UiElement& e, int i) {
  uint8_t sp = e.sprite;
  if (i == focus_ && e.focusSprite != UI_NONE) sp = e.focusSprite;
  if (sp < theme_->spriteCount) drawSprite(theme_->sprites[sp], e.rect, e.scale ? e.scale : 1);
  drawText(e, theme_->font, cur_[i]);
}

// Nine-slice (or plain) sprite filling `target`: each planned piece is tiled across its
// destination and cropped at the piece's edge.
void UiRenderer::drawSprite(const UiSprite& sp, const UiRect& target, int scale) {
  M5Canvas& c = display_->canvas();
  SlicePiece pieces[9];
  const int n = ninePlan(sp, target, scale, pieces);
  for (int k = 0; k < n; ++k) {
    const SlicePiece& p = pieces[k];
    const int tw = p.src.w * scale, th = p.src.h * scale;
    for (int ty = p.dst.y; ty < p.dst.y + p.dst.h; ty += th)
      for (int tx = p.dst.x; tx < p.dst.x + p.dst.w; tx += tw)
        draw::drawFrameRect(c, sp.sheet, 0, p.src.x, p.src.y, p.src.w, p.src.h, tx, ty, scale,
                            p.dst.x, p.dst.y, p.dst.w, p.dst.h);
  }
}
#endif  // FEATURE_DISPLAY
