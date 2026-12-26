#pragma once
#if FEATURE_DISPLAY
#include <stdint.h>

#include "StepPlayer.h"
#include "TitleSequence.h"
#include "UiRenderer.h"

// The boot-time title sequence on the hardware: shows each card of the title theme, slides the
// card's drop element in, sets the backlight from the fade, and plays the card's chime. The
// timeline is the pure lib/title code; this class only turns it into renderer and board calls.
// Non-blocking: update() runs every loop tick.
//
// Hand-over: update() returns true once, when the Start Menu is to be shown (the reveal begins).
// The caller then switches the renderer to the real theme and keeps calling update() until
// active() is false; the reveal fade (and the final backlight level) are still this class's job.
class TitlePlayer {
 public:
  void begin(UiRenderer& renderer, const UiTheme& titleTheme, const TitleCardDef* cards, uint8_t count,
             uint16_t fadeMs, uint8_t brightness, bool muted, uint32_t now);
  bool update(uint32_t now);  // true once: show the Start Menu now
  void skip(uint32_t now);    // a press or touch: next card, or straight to the reveal
  void finish();              // end at once (a firmware transfer is starting)
  bool active() const { return started_; }

 private:
  struct NoSlots : UiSlotSource {
    const char* slotText(uint8_t) override { return ""; }
  };

  void showCard(uint32_t now);
  int dropOffset(const UiScreen& screen, const TitleCardDef& card) const;  // y offset now; 0 without a drop
  void applyBrightness();

  UiRenderer* renderer_ = nullptr;
  const UiTheme* theme_ = nullptr;
  const TitleCardDef* cards_ = nullptr;
  TitleSequence seq_;
  StepPlayer chime_;
  NoSlots slots_;
  uint8_t brightness_ = 255;
  int16_t applied_ = -1;  // the last level sent to the board; -1 = none yet
  bool muted_ = false;
  bool started_ = false;
  bool menuSignaled_ = false;
};
#endif  // FEATURE_DISPLAY
