#pragma once
#if FEATURE_DISPLAY
#include "Page.h"

// Tea picker (Ui::Screen::TeaPicker): one tea per view. B shows the next tea (wrapping),
// A selects it, saves it and returns to the timer; hold B goes back without changing it.
// The selection lives in PageContext::tea, shared with TimerPage.
class TeaPickerPage : public Page {
 public:
  explicit TeaPickerPage(PageContext& ctx) : ctx_(ctx) {}
  // The saved tea index (0 when none is saved or it is out of range). Logs the tea.
  static uint8_t load();

  Ui::Screen screen() const override { return Ui::Screen::TeaPicker; }
  ButtonHints hints() const override;
  void enter(uint32_t now) override;
  bool onPrimary(uint32_t now) override;
  bool onNext(uint32_t now) override;
  bool onBack(uint32_t now) override;
  const char* slotText(uint8_t slot) override;

 private:
  PageContext& ctx_;
  uint8_t view_ = 0;  // the tea being looked at
  char temp_[8] = "";
  char steeps_[12] = "";
  char index_[8] = "";
};
#endif  // FEATURE_DISPLAY
