#pragma once
#if FEATURE_DISPLAY
#include <stdint.h>

// The hardware self-test behind the last About view. A runs the next test, cycling: a beep, a
// 150 ms buzz, then the brightness toggled between the configured level and 255. nextLabel()
// names the test A runs next (for the button label) and status() the one that ran last, or
// TOUCH after a tap. Entering or leaving the view resets the cycle and puts the brightness
// back if it was left at full.
class SelfTest {
 public:
  void begin();                 // reset: forget the last test, motor off, brightness restored
  void runNext(uint32_t now);   // run the test nextLabel() names, then advance
  const char* nextLabel() const;  // BEEP, BUZZ or BRIGHT; at most 7 characters
  void onTouch();
  void update(uint32_t now);  // ends the buzz
  void silence();  // motor off, brightness restored (also on dimming and when an OTA transfer starts)
  const char* status() const { return status_; }

 private:
  void stopMotor();

  uint8_t next_ = 0;  // index of the test A runs next
  bool vibrating_ = false;
  uint32_t vibrateStart_ = 0;
  bool brightFull_ = false;
  char status_[16] = "";  // at most 8 characters shown
};
#endif  // FEATURE_DISPLAY
