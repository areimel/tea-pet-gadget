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
// A starts / pauses / dismisses / starts the next steep; double A skips to the end of the
// steep, or on the home screen toggles mute (saved; it silences the speaker only); B on the
// home screen opens the tea picker; hold B ends the session (page-handled) or, when idle,
// goes back to the Start Menu (app). Leaving the page by any route (A+B included) ends a
// running session and stops the alert.
//
// The end of a steep starts the alert (AlertOutput: jingle and vibration, repeated until A
// dismisses it or the limit in config.yaml `alert` is reached).
//
// The pet follows the session: its state comes from petstate::of() and how it looks (animation,
// motion) from the active pet's `states` in pet.yaml.
class TimerPage : public Page {
 public:
  explicit TimerPage(PageContext& ctx) : ctx_(ctx) {}
  bool muted() const { return alert_.muted(); }
  void load();  // restore the saved mute state; call once after boot
  Ui::Screen screen() const override;
  ButtonHints hints() const override;
  void enter(uint32_t now) override;
  void leave(uint32_t now) override;
  bool onPrimary(uint32_t now) override;
  bool onNext(uint32_t now) override;
  void onExtra(uint32_t now) override;
  bool onBack(uint32_t now) override;
  void update(uint32_t now) override;
  void silence() override { alert_.dismiss(); }
  bool busy() const override;
  const char* slotText(uint8_t slot) override;

 private:
  void handle(SessionEvent event, uint32_t now);
  void toggleMute();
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
