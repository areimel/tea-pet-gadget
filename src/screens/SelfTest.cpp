#include "SelfTest.h"
#if FEATURE_DISPLAY
#include <string.h>

#include "Board.h"
#include "Log.h"
#include "generated_config.h"

namespace {
constexpr uint32_t kVibrateMs = 150;
}

const char* SelfTest::nextLabel() const {
  static const char* const kLabels[] = {"BEEP", "BUZZ", "BRIGHT"};
  return kLabels[next_ % 3];
}

void SelfTest::begin() {
  silence();
  next_ = 0;
  status_[0] = '\0';
}

void SelfTest::runNext(uint32_t now) {
  switch (next_ % 3) {
    case 0:
      board::tone(880, 120);
      strlcpy(status_, "BEEP", sizeof status_);
      break;
    case 1:
      board::vibrate(true);
      vibrating_ = true;
      vibrateStart_ = now;
      strlcpy(status_, "BUZZ", sizeof status_);
      LOG_I("vibrate");
      break;
    default: {
      brightFull_ = !brightFull_;
      const int level = brightFull_ ? 255 : int(AppConfig::DISPLAY_BRIGHTNESS);
      board::setBrightness(uint8_t(level));
      strlcpy(status_, brightFull_ ? "BRIGHT" : "NORMAL", sizeof status_);
      LOG_I("brightness %d", level);
      break;
    }
  }
  next_ = uint8_t((next_ + 1) % 3);
}

void SelfTest::onTouch() { strlcpy(status_, "TOUCH", sizeof status_); }

void SelfTest::update(uint32_t now) {
  if (vibrating_ && now - vibrateStart_ >= kVibrateMs) stopMotor();
}

void SelfTest::silence() {
  stopMotor();
  if (!brightFull_) return;
  brightFull_ = false;
  board::setBrightness(uint8_t(AppConfig::DISPLAY_BRIGHTNESS));
}

void SelfTest::stopMotor() {
  board::vibrate(false);
  vibrating_ = false;
}
#endif  // FEATURE_DISPLAY
