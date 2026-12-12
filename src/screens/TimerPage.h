#pragma once
#if FEATURE_DISPLAY
#include "Page.h"
#include "Session.h"

// The tea timer. Owns the Session and shows the theme screen for its state: TimerHome
// (idle), Steeping (running or paused), SteepDone, Between, SessionDone. The tea comes
// from PageContext::tea (chosen in TeaPickerPage). Nothing about a session is saved.
//
// A single starts / pauses / dismisses / starts the next steep; A double skips to the end of
// the steep; B single on the home screen opens the tea picker; long B ends the session
// (page-handled) or, when idle, leaves for the Start Menu (app).
class TimerPage : public Page {
 public:
  explicit TimerPage(PageContext& ctx) : ctx_(ctx) {}
  Ui::Screen screen() const override;
  void enter(uint32_t now) override;
  bool onGesture(uint8_t button, GestureEvent event, uint32_t now) override;
  bool onBack(uint32_t now) override;
  void update(uint32_t now) override;
  const char* slotText(uint8_t slot) override;

 private:
  void handle(SessionEvent event, uint32_t now);

  PageContext& ctx_;
  Session session_;
  uint32_t now_ = 0;  // last time seen, for the countdown text
  char steep_[16] = "";
  char time_[8] = "";
  char temp_[8] = "";
};
#endif  // FEATURE_DISPLAY
