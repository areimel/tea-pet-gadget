#pragma once
#if FEATURE_DISPLAY
#include "AlertOutput.h"
#include "Page.h"
#include "Session.h"
#include "SpriteTypes.h"

// The tea timer. Owns the Session and shows the theme screen for its state: TimerHome
// (idle), Steeping (running or paused), SteepDone, Between, SessionDone. The tea comes
// from PageContext::tea (chosen in TeaPickerPage). Nothing about a session is saved.
//
// A single starts / pauses / dismisses / starts the next steep; A double skips to the end of
// the steep; B single on the home screen opens the tea picker and B double there toggles mute
// (saved; it silences the speaker only); long B ends the session
// (page-handled) or, when idle, leaves for the Start Menu (app).
//
// The end of a steep starts the alert (AlertOutput: jingle and vibration, repeated until A
// dismisses it or the limit in config.yaml `alert` is reached).
//
// The pet follows the session: its state comes from petstate::of() and how it looks (animation,
// motion) from the active pet's `states` in pet.yaml.
class TimerPage : public Page {
 public:
  explicit TimerPage(PageContext& ctx) : ctx_(ctx) {}
  void load();  // restore the saved mute state; call once after boot
  Ui::Screen screen() const override;
  ButtonHints hints() const override;
  void enter(uint32_t now) override;
  void leave(uint32_t now) override;
  bool onGesture(uint8_t button, GestureEvent event, uint32_t now) override;
  bool onBack(uint32_t now) override;
  void update(uint32_t now) override;
  void silence() override { alert_.dismiss(); }
  bool busy() const override;
  const char* slotText(uint8_t slot) override;

 private:
  void handle(SessionEvent event, uint32_t now);
  void showPet(uint32_t now);  // play the pet state's animation when it changes; apply its motion

  PageContext& ctx_;
  Session session_;
  AlertOutput alert_;
  uint32_t now_ = 0;  // last time seen, for the countdown text
  PetState petState_ = PetState::Count;  // Count: nothing shown yet, so the next showPet() plays
  PetStateDef petLook_{0, PetMotion::None};
  uint32_t motionStart_ = 0;
  char steep_[16] = "";
  char time_[8] = "";
  char temp_[8] = "";
};
#endif  // FEATURE_DISPLAY
