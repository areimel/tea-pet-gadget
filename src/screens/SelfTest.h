#pragma once
#if FEATURE_DISPLAY
#include <stdint.h>

#include "ButtonHints.h"
#include "Gesture.h"

// The hardware self-test behind the last About view: A single beeps, B single buzzes for
// 150 ms, A long toggles the brightness between the configured level and 255. status() is the
// last press or touch, as the check of button identity needs.
class SelfTest {
 public:
  static ButtonHints hints();
  void begin() { status_[0] = '\0'; }  // forget the last event
  void onGesture(uint8_t button, GestureEvent event, uint32_t now);
  void onTouch();
  void update(uint32_t now);  // ends the buzz
  void silence();             // motor off
  const char* status() const { return status_; }

 private:
  bool vibrating_ = false;
  uint32_t vibrateStart_ = 0;
  bool brightFull_ = false;
  char status_[16] = "";
};
#endif  // FEATURE_DISPLAY
