#pragma once
#if FEATURE_DISPLAY
#include "Board.h"
#include "Every.h"
#include "Page.h"
#include "SelfTest.h"
#include "UpdateView.h"

// About: six views, each its own theme screen. A shows the next and B the previous one,
// wrapping. The second is the firmware update view, where double A installs or checks (see
// UpdateView). The last view is the hardware self-test, where A and B beep and buzz instead and
// double B goes back a view. Changing facts are refreshed once a second, not on every tick;
// the sensor check and the fixed facts are read once, when the page is entered.
class AboutPage : public Page {
 public:
  Ui::Screen screen() const override;
  ButtonHints hints() const override;
  void enter(uint32_t now) override;
  void leave(uint32_t now) override;
  bool onGesture(uint8_t button, GestureEvent event, uint32_t now) override;
  void onTouch(int x, int y, uint32_t now) override;
  void update(uint32_t now) override;
  void silence() override { test_.silence(); }
  const char* slotText(uint8_t slot) override;

 private:
  bool testing() const;
  bool updating() const;
  void step(int delta, uint32_t now);
  void readFixed();
  void refresh();

  SelfTest test_;
  UpdateView update_;
  Every refreshTimer_{1000};
  uint8_t view_ = 0;
  board::DeviceInfo info_ = {};
  // Slot texts; each array holds the longest text the slot can show.
  char index_[8] = "", battery_[16] = "", wifi_[20] = "";
  char ram_[16] = "", psram_[16] = "", app_[16] = "", flash_[16] = "";
  char chip_[20] = "", motion_[16] = "", clock_[16] = "";
  char uptime_[16] = "", ramLow_[8] = "", ramBlock_[8] = "", stack_[8] = "", volts_[8] = "";
};
#endif  // FEATURE_DISPLAY
