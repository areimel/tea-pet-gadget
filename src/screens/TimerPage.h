#pragma once
#if FEATURE_DISPLAY
#include "Page.h"

// PLACEHOLDER (plan 3.0e). Shows Ui::Screen::TimerHome with the pet name and a status text.
// The timer pages (src/screens/Timer*.{h,cpp}, TeaPicker*.{h,cpp}) replace this class: keep
// the name TimerPage and the constructor TimerPage(PageContext&), and implement the Page
// interface (screen() may return a different Ui::Screen as the session moves along;
// onBack() ends a running session and returns true, false when idle).
class TimerPage : public Page {
 public:
  explicit TimerPage(PageContext& ctx) : ctx_(ctx) {}
  Ui::Screen screen() const override { return Ui::Screen::TimerHome; }
  const char* slotText(uint8_t slot) override;

 private:
  PageContext& ctx_;
};
#endif  // FEATURE_DISPLAY
