#pragma once
#if FEATURE_DISPLAY
#include "Board.h"
#include "Every.h"
#include "Page.h"
#include "SelfTest.h"
#include "UpdateView.h"

// About: seven views, each its own theme screen. B shows the next one, wrapping. The second is
// the website QR code; the third is the firmware update view, where A checks and double A
// installs (see UpdateView). The last view is the hardware self-test, where A runs the next
// test (see SelfTest). Changing facts are refreshed once a second, not on every tick; the
// sensor check and the fixed facts are read once, when the page is entered.
class AboutPage : public Page {
 public:
  Ui::Screen screen() const override;
  ButtonHints hints() const override;
  void enter(uint32_t now) override;
  void leave(uint32_t now) override;
  bool onPrimary(uint32_t now) override;
  bool onNext(uint32_t now) override;
  void onExtra(uint32_t now) override;
  void onTouch(int x, int y, uint32_t now) override;
  void update(uint32_t now) override;
  void silence() override { test_.silence(); }
  const char* slotText(uint8_t slot) override;

 private:
  bool testing() const;
  bool updating() const;
  void show(uint8_t view, uint32_t now);  // switch to a view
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
