#include "TimerPage.h"
#if FEATURE_DISPLAY
#include "Board.h"
#include "Log.h"
#include "PetMotion.h"
#include "PetState.h"
#include "TimerText.h"
#include "generated_teas.h"

namespace {
constexpr uint16_t kBeepHz = 880;  // stand-in for the Phase 4 jingle
constexpr uint16_t kBeepMs = 300;
}  // namespace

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
      board::tone(kBeepHz, kBeepMs);
      break;
    case SessionEvent::SessionFinished: LOG_I("timer: session done"); break;
    case SessionEvent::Ended: LOG_I("timer: session ended"); break;
    default: break;  // None; AlmostReady is ignored for now
  }
}

bool TimerPage::onGesture(uint8_t button, GestureEvent event, uint32_t now) {
  now_ = now;
  if (button == 1) {
    if (event == GestureEvent::SINGLE && session_.state() == SessionState::Idle) {
      ctx_.host.open(PageId::TeaPicker);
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
      case SessionState::Done: handle(session_.dismiss(now), now); return true;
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
  showPet(now);
}

const char* TimerPage::slotText(uint8_t slot) {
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
    return session_.state() == SessionState::Paused ? "PAUSED  A RESUME" : "A PAUSE 2X SKIP";
  return "";
}
#endif  // FEATURE_DISPLAY
