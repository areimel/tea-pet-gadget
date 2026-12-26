#include "DemoPage.h"
#if FEATURE_DISPLAY
#include "Log.h"
#include "TimerText.h"

ButtonHints DemoPage::hints() const {
  ButtonHints h;
  h.a.click = "REPLAY";
  h.b.click = "NEXT";
  return h;
}

void DemoPage::enter(uint32_t now) { play(ctx_.pet->idle, now); }

void DemoPage::leave(uint32_t now) { ctx_.renderer.playAnimation(ctx_.pet->idle, now); }

bool DemoPage::onPrimary(uint32_t now) {
  play(index_, now);
  return true;
}

bool DemoPage::onNext(uint32_t now) {
  const uint8_t n = ctx_.pet->animationCount;
  if (n) play(uint8_t((index_ + 1) % n), now);
  return true;
}

void DemoPage::play(uint8_t index, uint32_t now) {
  const PetDef& pet = *ctx_.pet;
  if (index >= pet.animationCount) return;
  index_ = index;
  ctx_.renderer.playAnimation(index, now);
  timertext::position(position_, sizeof position_, uint8_t(index + 1), pet.animationCount);
  LOG_I("demo: %s %s", pet.animations[index].name, position_);
}

const char* DemoPage::slotText(uint8_t slot) {
  if (isSlot(slot, Ui::Slot::AnimName)) return ctx_.pet->animations[index_].name;
  if (isSlot(slot, Ui::Slot::AnimIndex)) return position_;
  return "";
}
#endif  // FEATURE_DISPLAY
