#pragma once
#if FEATURE_DISPLAY
#include "Every.h"
#include "Page.h"

// About (Ui::Screen::About): project, version, battery and WiFi state, and the hardware
// self-test: A single beeps, B single buzzes for 150 ms, A long toggles the brightness
// between the configured level and 255, a touch shows TOUCH. The status slot shows the
// last event. Battery and WiFi texts are refreshed once a second, not on every tick.
class AboutPage : public Page {
 public:
  Ui::Screen screen() const override { return Ui::Screen::About; }
  ButtonHints hints() const override;
  void enter(uint32_t now) override;
  void leave(uint32_t now) override;
  bool onGesture(uint8_t button, GestureEvent event, uint32_t now) override;
  void onTouch(int x, int y, uint32_t now) override;
  void update(uint32_t now) override;
  void silence() override;
  const char* slotText(uint8_t slot) override;

 private:
  void refresh();
  void setStatus(const char* text);

  Every refreshTimer_{1000};
  bool vibrating_ = false;
  uint32_t vibrateStart_ = 0;
  bool brightFull_ = false;
  char status_[16] = "";
  char battery_[16] = "";
  char wifi_[20] = "";
};
#endif  // FEATURE_DISPLAY
