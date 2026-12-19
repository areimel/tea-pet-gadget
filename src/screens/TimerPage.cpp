#include "TimerPage.h"
#if FEATURE_DISPLAY
#include "Log.h"
#include "PetMotion.h"
#include "PetState.h"
#include "Settings.h"
#include "TimerText.h"
#include "generated_teas.h"

namespace {
constexpr const char* kMuteKey = "mute";
}  // namespace

void TimerPage::load() {
  alert_.setMuted(Settings(kSettingsNamespace).getU8(kMuteKey, 0) != 0);
  LOG_I("mute: %s", alert_.muted() ? "on" : "off");
}

Ui::Screen TimerPage::screen() const {
  switch (session_.state()) {
    case SessionState::Steeping:
    case SessionState::Paused: return Ui::Screen::Steeping;
    case SessionState::SteepDone: return Ui::Screen::SteepDone;
    case SessionState::Between: return Ui::Screen::Between;
    case SessionState::Done: return Ui::Screen::SessionDone;
    default: return Ui::Screen::TimerHome;
  }
}

ButtonHints TimerPage::hints() const {
  ButtonHints h;
  switch (session_.state()) {
    case SessionState::Idle:  // holding B leaves for the menu, which the app says itself
      h.a.click = "START";
      h.b.click = "TEAS";
      h.b.twice = alert_.muted() ? "Unmute" : "Mute";
      return h;
    case SessionState::Steeping:
    case SessionState::Paused:
      h.a.click = session_.state() == SessionState::Paused ? "RESUME" : "PAUSE";
      h.a.twice = "Skip";
      break;
    case SessionState::Between: h.a.click = "START"; break;
    case SessionState::SteepDone:
    case SessionState::Done: h.a.click = "OK"; break;
  }
  h.b.hold = "End Session";
  return h;
}

// A steep running or paused, or the alert still sounding. Home, between steeps, session done and
// a finished alert nobody dismissed may dim (a static screen must not stay lit for hours).
bool TimerPage::busy() const {
  const SessionState s = session_.state();
  return s == SessionState::Steeping || s == SessionState::Paused || alert_.ringing();
}

void TimerPage::enter(uint32_t now) {
  now_ = now;
  if (session_.state() == SessionState::Idle)
    session_.setTea(Teas::TEAS[ctx_.tea < Teas::TEA_COUNT ? ctx_.tea : 0]);
  petState_ = PetState::Count;
  showPet(now);
}

void TimerPage::leave(uint32_t now) {
  ctx_.renderer.playAnimation(ctx_.pet->idle, now);  // other pages show the pet idling in place
  ctx_.renderer.setPetOffset(0, 0);
  alert_.dismiss();
}

void TimerPage::showPet(uint32_t now) {
  const PetState state = petstate::of(session_.state(), session_.almostReady(), ctx_.asleep);
  if (state != petState_) {
    petState_ = state;
    petLook_ = petstate::resolve(*ctx_.pet, state);
    motionStart_ = now;
    ctx_.renderer.playAnimation(petLook_.animation, now);
    LOG_I("pet: %s", petstate::name(state));
  }
  const petmotion::Offset o = petmotion::offset(petLook_.motion, uint32_t(now - motionStart_));
  ctx_.renderer.setPetOffset(o.dx, o.dy);
}

void TimerPage::handle(SessionEvent event, uint32_t now) {
  now_ = now;
  char t[8];
  switch (event) {
    case SessionEvent::SteepStarted:
      LOG_I("timer: steep %u/%u started %us", unsigned(session_.steep()) + 1,
            unsigned(session_.steepCount()), unsigned(session_.steepSeconds()));
      break;
    case SessionEvent::Paused:
      timertext::clock(t, sizeof t, session_.remainingMs(now));
      LOG_I("timer: paused %s", t);
      break;
    case SessionEvent::Resumed: LOG_I("timer: resumed"); break;
    case SessionEvent::SteepFinished:
      LOG_I("timer: steep %u/%u done", unsigned(session_.steep()) + 1, unsigned(session_.steepCount()));
      alert_.start(now);
      break;
    case SessionEvent::SessionFinished: LOG_I("timer: session done"); break;
    case SessionEvent::Ended:
      LOG_I("timer: session ended");
      alert_.dismiss();
      break;
    default: break;  // None; AlmostReady is ignored for now
  }
}

bool TimerPage::onGesture(uint8_t button, GestureEvent event, uint32_t now) {
  now_ = now;
  if (button == 1) {
    if (session_.state() != SessionState::Idle) return false;
    if (event == GestureEvent::SINGLE) {
      ctx_.host.open(PageId::TeaPicker);
      return true;
    }
    if (event == GestureEvent::DOUBLE) {
      alert_.setMuted(!alert_.muted());
      Settings(kSettingsNamespace).putU8(kMuteKey, alert_.muted() ? 1 : 0);
      LOG_I("mute: %s", alert_.muted() ? "on" : "off");
      return true;
    }
    return false;
  }
  if (button != 0) return false;
  const SessionState state = session_.state();
  if (event == GestureEvent::SINGLE) {
    switch (state) {
      case SessionState::Idle:
      case SessionState::Between: handle(session_.start(now), now); return true;
      case SessionState::Steeping:
      case SessionState::Paused: handle(session_.togglePause(now), now); return true;
      case SessionState::SteepDone:
      case SessionState::Done:
        alert_.dismiss();
        handle(session_.dismiss(now), now);
        return true;
    }
  } else if (event == GestureEvent::DOUBLE &&
             (state == SessionState::Steeping || state == SessionState::Paused)) {
    LOG_I("timer: skipped");
    handle(session_.skip(now), now);
    return true;
  }
  return false;
}

bool TimerPage::onBack(uint32_t now) {
  if (session_.state() == SessionState::Idle) return false;
  handle(session_.end(), now);
  return true;
}

void TimerPage::update(uint32_t now) {
  now_ = now;
  handle(session_.update(now), now);
  alert_.update(now);
  showPet(now);
}

const char* TimerPage::slotText(uint8_t slot) {
  if (isSlot(slot, Ui::Slot::Mute)) return alert_.muted() ? "MUTED" : "";
  const TeaDef* tea = session_.tea();
  if (!tea) return "";
  if (isSlot(slot, Ui::Slot::TeaName)) return tea->name;
  if (isSlot(slot, Ui::Slot::TeaTemp)) {
    timertext::temp(temp_, sizeof temp_, tea->tempC);
    return temp_;
  }
  if (isSlot(slot, Ui::Slot::Steep)) {
    timertext::steep(steep_, sizeof steep_, session_.steep(), session_.steepCount());
    return steep_;
  }
  if (isSlot(slot, Ui::Slot::TimeLeft)) {
    timertext::clock(time_, sizeof time_, session_.remainingMs(now_));
    return time_;
  }
  if (isSlot(slot, Ui::Slot::NextTime)) {
    timertext::clock(time_, sizeof time_, uint32_t(session_.steepSeconds()) * 1000u);
    return time_;
  }
  if (isSlot(slot, Ui::Slot::Status))
    return session_.state() == SessionState::Paused ? "PAUSED" : "";
  return "";
}
#endif  // FEATURE_DISPLAY
