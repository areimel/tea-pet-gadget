#include "PetScene.h"
#if FEATURE_DISPLAY
#include <Arduino.h>
#include <string.h>

#include "PixelFont.h"
#include "PixelText.h"
#include "SpriteDraw.h"
#include "Theme.h"

namespace {
// Layout on the 234x234 canvas (docs/rendering.md): the pet sits above the centre,
// both text lines stay inside the 164x164 safe square.
constexpr int kPetBottom = 156;
constexpr int kNameY = 161;
constexpr int kStatusY = 179;
constexpr int kOutline = 1;  // text outline thickness in canvas pixels
constexpr uint16_t kTextInk = Theme::rgb565(0x4a, 0x35, 0x2a);    // dark brown
constexpr uint16_t kTextEdge = Theme::rgb565(0xf6, 0xf0, 0xd8);  // cream
}  // namespace

void PetScene::begin(Display& display, const PetDef& pet, const FontDef& font, uint32_t nowMs) {
  display_ = &display;
  pet_ = &pet;
  font_ = &font;
  petW_ = pet.sheet.frameW * pet.scale;
  petH_ = pet.sheet.frameH * pet.scale;
  petX_ = (display.width() - petW_) / 2;
  petY_ = kPetBottom - petH_;
  player_.play(pet.animations[pet.idle], nowMs);
  shownFrame_ = player_.frame(nowMs);

  M5Canvas& c = display.canvas();
  draw::drawImage(c, pet.background, 0, 0);
  draw::drawFrame(c, pet.sheet, shownFrame_, petX_, petY_, pet.scale);
  const int nameX = (display.width() - pixeltext::textWidth(font, pet.name)) / 2;
  pixelfont::drawTextOutline(c, font, nameX, kNameY, pet.name, kTextInk, kTextEdge);
  display.push();
}

void PetScene::setStatus(const char* text) {
  if (strncmp(status_, text, sizeof status_) == 0) return;
  strlcpy(status_, text, sizeof status_);
  statusDirty_ = true;
}

void PetScene::update(uint32_t nowMs) {
  if (!display_ || !display_->ok()) return;
  player_.rebase(nowMs);  // keeps the looping idle animation correct past 49.7 days
  const bool petDirty = player_.frame(nowMs) != shownFrame_;
  if (!petDirty && !statusDirty_) return;
  const uint32_t t0 = micros();
  if (petDirty) drawPet(nowMs);
  if (statusDirty_) drawStatus();
  const uint32_t us = micros() - t0;
  ++frames_;
  totalUs_ += us;
  if (us > maxUs_) maxUs_ = us;
}

void PetScene::drawPet(uint32_t nowMs) {
  M5Canvas& c = display_->canvas();
  shownFrame_ = player_.frame(nowMs);
  draw::drawImageRect(c, pet_->background, 0, 0, petX_, petY_, petW_, petH_);
  draw::drawFrame(c, pet_->sheet, shownFrame_, petX_, petY_, pet_->scale);
  display_->push(petX_, petY_, petW_, petH_);
}

void PetScene::drawStatus() {
  M5Canvas& c = display_->canvas();
  statusDirty_ = false;
  // The whole line is restored, so a shorter text leaves nothing behind.
  const int y = kStatusY - kOutline, h = pixeltext::textHeight(*font_) + 2 * kOutline;
  draw::drawImageRect(c, pet_->background, 0, 0, 0, y, display_->width(), h);
  const int x = (display_->width() - pixeltext::textWidth(*font_, status_)) / 2;
  pixelfont::drawTextOutline(c, *font_, x, kStatusY, status_, kTextInk, kTextEdge);
  display_->push(0, y, display_->width(), h);
}

PetScene::Stats PetScene::takeStats() {
  const Stats s{frames_, frames_ ? totalUs_ / frames_ : 0, maxUs_};
  frames_ = totalUs_ = maxUs_ = 0;
  return s;
}
#endif  // FEATURE_DISPLAY
