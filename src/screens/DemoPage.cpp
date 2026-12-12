#include "DemoPage.h"
#if FEATURE_DISPLAY
#include <stdio.h>

#include "Log.h"

void DemoPage::enter(uint32_t now) { play(ctx_.pet->idle, now); }

void DemoPage::leave(uint32_t now) { ctx_.renderer.playAnimation(ctx_.pet->idle, now); }

bool DemoPage::onGesture(uint8_t button, GestureEvent event, uint32_t now) {
  if (event != GestureEvent::SINGLE || button > 1) return false;
  step(button == 0 ? 1 : -1, now);
  return true;
}

void DemoPage::step(int delta, uint32_t now) {
  const int n = ctx_.pet->animationCount;
  if (n <= 0) return;
  play(uint8_t((index_ + delta + n) % n), now);
}

void DemoPage::play(uint8_t index, uint32_t now) {
  const PetDef& pet = *ctx_.pet;
  if (index >= pet.animationCount) return;
  index_ = index;
  ctx_.renderer.playAnimation(index, now);
  snprintf(position_, sizeof position_, "%u/%u", unsigned(index) + 1, unsigned(pet.animationCount));
  LOG_I("demo: %s %s", pet.animations[index].name, position_);
}

const char* DemoPage::slotText(uint8_t slot) {
  if (isSlot(slot, Ui::Slot::AnimName)) return ctx_.pet->animations[index_].name;
  if (isSlot(slot, Ui::Slot::AnimIndex)) return position_;
  return "";
}
#endif  // FEATURE_DISPLAY
