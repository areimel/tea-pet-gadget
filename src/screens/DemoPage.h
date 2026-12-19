#pragma once
#if FEATURE_DISPLAY
#include "Page.h"

// Animation browser (Ui::Screen::Demo): A replays the current animation, B shows the active
// pet's next one, wrapping. Leaving restores the idle animation.
class DemoPage : public Page {
 public:
  explicit DemoPage(PageContext& ctx) : ctx_(ctx) {}
  Ui::Screen screen() const override { return Ui::Screen::Demo; }
  ButtonHints hints() const override;
  void enter(uint32_t now) override;
  void leave(uint32_t now) override;
  bool onPrimary(uint32_t now) override;
  bool onNext(uint32_t now) override;
  const char* slotText(uint8_t slot) override;

 private:
  void play(uint8_t index, uint32_t now);

  PageContext& ctx_;
  uint8_t index_ = 0;
  char position_[8] = "";  // "3/7"
};
#endif  // FEATURE_DISPLAY
