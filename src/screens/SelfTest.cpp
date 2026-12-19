#include "SelfTest.h"
#if FEATURE_DISPLAY
#include <stdio.h>
#include <string.h>

#include "Board.h"
#include "GestureName.h"
#include "Log.h"
#include "generated_config.h"

namespace {
constexpr uint32_t kVibrateMs = 150;
}

ButtonHints SelfTest::hints() {
  ButtonHints h;
  h.a.click = "BEEP";
  h.a.hold = "Brightness";
  h.b.click = "BUZZ";
  return h;
}

void SelfTest::onGesture(uint8_t button, GestureEvent event, uint32_t now) {
  snprintf(status_, sizeof status_, "%c %s", 'A' + button, gestureName(event));
  if (button == 0 && event == GestureEvent::SINGLE) {
    board::tone(880, 120);
  } else if (button == 0 && event == GestureEvent::HOLD) {
    brightFull_ = !brightFull_;
    const int level = brightFull_ ? 255 : int(AppConfig::DISPLAY_BRIGHTNESS);
    board::setBrightness(uint8_t(level));
    LOG_I("brightness %d", level);
  } else if (button == 1 && event == GestureEvent::SINGLE) {
    board::vibrate(true);
    vibrating_ = true;
    vibrateStart_ = now;
    LOG_I("vibrate");
  }
}

void SelfTest::onTouch() { strlcpy(status_, "TOUCH", sizeof status_); }

void SelfTest::update(uint32_t now) {
  if (vibrating_ && now - vibrateStart_ >= kVibrateMs) silence();
}

void SelfTest::silence() {
  board::vibrate(false);
  vibrating_ = false;
}
#endif  // FEATURE_DISPLAY
