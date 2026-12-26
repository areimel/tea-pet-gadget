#include "UiRenderer.h"
#if FEATURE_DISPLAY
#include <Arduino.h>
#include <string.h>

// Dirty-rectangle redraw. Each element remembers what it last drew (text, pet frame,
// focus). update() fetches the current state, then walks the elements in order; for each
// whose state differs it clips the canvas to the element's rectangle, restores the
// background there, redraws every element overlapping that rectangle in order, and pushes
// just that rectangle. Only the changed element records its new state, so an element that
// was merely overlapped is redrawn whole in its own turn. The global layout's items follow
// the same rule and are always on top. A full push happens in show() (and after setPet()) only.

using namespace uilayout;

int UiRenderer::count() const {
  if (!screen_) return 0;
  return screen_->count < MAX_ELEMENTS ? screen_->count : MAX_ELEMENTS;
}

namespace {
UiRect moved(UiRect r, int dx, int dy) {
  r.x = int16_t(r.x + dx);
  r.y = int16_t(r.y + dy);
  return r;
}
// The smallest rectangle covering both.
UiRect cover(const UiRect& a, const UiRect& b) {
  const int x0 = a.x < b.x ? a.x : b.x, y0 = a.y < b.y ? a.y : b.y;
  const int ax1 = a.x + a.w, bx1 = b.x + b.w, ay1 = a.y + a.h, by1 = b.y + b.h;
  const int x1 = ax1 > bx1 ? ax1 : bx1, y1 = ay1 > by1 ? ay1 : by1;
  return UiRect{int16_t(x0), int16_t(y0), int16_t(x1 - x0), int16_t(y1 - y0)};
}
}  // namespace

int UiRenderer::offsetX(int i) const {
  const bool pet = screen_->elements[i].type == UiElementType::Pet;
  return elemDx_[i] + (pet ? petDx_ : 0);
}

int UiRenderer::offsetY(int i) const {
  const bool pet = screen_->elements[i].type == UiElementType::Pet;
  return elemDy_[i] + (pet ? petDy_ : 0);
}

UiRect UiRenderer::rectOf(int i) const {
  return moved(rect(screen_->elements[i], pet_), offsetX(i), offsetY(i));
}

UiRect UiRenderer::drawnRectOf(int i) const {
  return moved(rect(screen_->elements[i], pet_), drawnDx_[i], drawnDy_[i]);
}

void UiRenderer::setPetOffset(int dx, int dy) {
  petDx_ = int8_t(dx < -100 ? -100 : dx > 100 ? 100 : dx);
  petDy_ = int8_t(dy < -100 ? -100 : dy > 100 ? 100 : dy);
}

void UiRenderer::setElementOffset(int elementIndex, int dx, int dy) {
  if (!screen_ || elementIndex < 0 || elementIndex >= count()) return;
  elemDx_[elementIndex] = int16_t(dx < -512 ? -512 : dx > 512 ? 512 : dx);
  elemDy_[elementIndex] = int16_t(dy < -512 ? -512 : dy > 512 ? 512 : dy);
}

void UiRenderer::begin(Display& display, const UiTheme& theme, const PetDef& pet, uint32_t nowMs) {
  display_ = &display;
  theme_ = &theme;
  screen_ = nullptr;
  focus_ = -1;
  needFull_ = false;
  setPet(pet, nowMs);
  needFull_ = false;
}

void UiRenderer::setPet(const PetDef& pet, uint32_t nowMs) {
  pet_ = &pet;
  anim_ = pet.idle;
  if (pet.animations && pet.idle < pet.animationCount) player_.play(pet.animations[pet.idle], nowMs);
  needFull_ = true;
}

void UiRenderer::playAnimation(uint8_t animationIndex, uint32_t nowMs) {
  if (!pet_ || !pet_->animations || animationIndex >= pet_->animationCount) return;
  anim_ = animationIndex;
  player_.play(pet_->animations[animationIndex], nowMs);
}

void UiRenderer::setFocus(int elementIndex) { focus_ = elementIndex < 0 ? -1 : elementIndex; }

// Current text of every element: the literal, or the slot's value copied from the source.
void UiRenderer::fetch(UiSlotSource& src, uint32_t nowMs) {
  player_.rebase(nowMs);  // keeps a long-running loop clear of the 49.7-day elapsed wrap
  curFrame_ = player_.frame(nowMs);
  for (int i = 0; i < count(); ++i) {
    const UiElement& e = screen_->elements[i];
    const char* s = nullptr;
    if (e.type == UiElementType::Qr) {
      qrText_[i] = e.slot != UI_NONE ? src.slotText(e.slot) : nullptr;  // too long to copy
      continue;
    }
    if (e.type == UiElementType::Text || e.type == UiElementType::Button)
      s = e.slot != UI_NONE ? src.slotText(e.slot) : e.text;
    strlcpy(cur_[i], s ? s : "", TEXT_LEN);
  }
}

bool UiRenderer::changed(int i) const {
  if (offsetX(i) != drawnDx_[i] || offsetY(i) != drawnDy_[i]) return true;
  switch (screen_->elements[i].type) {
    case UiElementType::Text: return strcmp(cur_[i], drawn_[i]) != 0;
    case UiElementType::Pet: return curFrame_ != drawnFrame_[i];
    case UiElementType::Button:
      return strcmp(cur_[i], drawn_[i]) != 0 || (i == focus_) != drawnFocus_[i];
    default: return false;
  }
}

void UiRenderer::record(int i) {
  memcpy(drawn_[i], cur_[i], TEXT_LEN);
  drawnFrame_[i] = curFrame_;
  drawnDx_[i] = int16_t(offsetX(i));
  drawnDy_[i] = int16_t(offsetY(i));
  drawnFocus_[i] = (i == focus_);
}

void UiRenderer::show(const UiScreen& screen, UiSlotSource& src, uint32_t nowMs, int movedElement, int dx, int dy) {
  screen_ = &screen;
  memset(qrText_, 0, sizeof qrText_);  // the old screen's text may be gone
  memset(elemDx_, 0, sizeof elemDx_);  // a new screen has new elements; the pet offset stays
  memset(elemDy_, 0, sizeof elemDy_);
  setElementOffset(movedElement, dx, dy);
  focus_ = firstFocus(screen);
  if (focus_ >= MAX_ELEMENTS) focus_ = -1;
  needFull_ = false;
  if (!ready()) return;
  fetch(src, nowMs);
  drawAll();
}

void UiRenderer::drawAll() {
  M5Canvas& c = display_->canvas();
  c.clearClipRect();
  restoreBackground(UiRect{0, 0, int16_t(display_->width()), int16_t(display_->height())});
  for (int i = 0; i < count(); ++i) {
    drawElement(i);
    record(i);
  }
  const UiRect all{0, 0, int16_t(display_->width()), int16_t(display_->height())};
  for (int k = 0; k < OVERLAYS; ++k) {
    drawOverlay(k, all);
    recordOverlay(k);
  }
  display_->push();
}

void UiRenderer::update(UiSlotSource& src, uint32_t nowMs) {
  if (!ready()) return;
  fetch(src, nowMs);
  if (needFull_) {
    needFull_ = false;
    drawAll();
    return;
  }
  uint32_t t0 = 0;
  bool drew = false;
  const auto draw = [&](const UiRect& r) {
    if (!drew) t0 = micros();
    drew = true;
    redraw(r);
  };
  for (int i = 0; i < count(); ++i) {
    if (!changed(i)) continue;  // checked at its turn: an earlier redraw may not cover it
    draw(cover(rectOf(i), drawnRectOf(i)));  // a moved element also clears where it was
    record(i);
  }
  for (int k = 0; k < OVERLAYS; ++k) {
    if (!overlayChanged(k)) continue;
    draw(overlayRect(k));
    recordOverlay(k);
  }
  if (!drew) return;
  const uint32_t us = micros() - t0;
  ++frames_;
  totalUs_ += us;
  if (us > maxUs_) maxUs_ = us;
}

void UiRenderer::redraw(const UiRect& want) {
  const UiRect r = clip(want, display_->width(), display_->height());
  if (isEmpty(r)) return;
  M5Canvas& c = display_->canvas();
  c.setClipRect(r.x, r.y, r.w, r.h);
  restoreBackground(r);
  for (int j = 0; j < count(); ++j)
    if (intersects(rectOf(j), r)) drawElement(j);
  for (int k = 0; k < OVERLAYS; ++k) drawOverlay(k, r);
  c.clearClipRect();
  display_->push(r.x, r.y, r.w, r.h);
}

UiRenderer::Stats UiRenderer::takeStats() {
  const Stats s{frames_, frames_ ? totalUs_ / frames_ : 0, maxUs_};
  frames_ = totalUs_ = maxUs_ = 0;
  return s;
}
#endif  // FEATURE_DISPLAY
