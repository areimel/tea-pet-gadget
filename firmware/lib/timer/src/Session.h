#pragma once
#include <stdint.h>
#include "Tea.h"

// One tea session: a pure state machine over a TeaDef's steeps. No Arduino or
// hardware includes. Time comes in as millis(); every elapsed value is a
// uint32 difference, so it is wrap-safe and independent of the update() rate.
enum class SessionState : uint8_t { Idle, Steeping, Paused, SteepDone, Between, Done };
enum class SessionEvent : uint8_t {
  None, SteepStarted, Paused, Resumed, AlmostReady, SteepFinished, SessionFinished, Ended
};

class Session {
 public:
  static constexpr uint32_t kAlmostReadyMs = 10000;

  // Only in Idle; the tea must outlive the session.
  void setTea(const TeaDef& tea) {
    if (state_ != SessionState::Idle) return;
    tea_ = &tea;
    steep_ = 0;
  }
  const TeaDef* tea() const { return tea_; }
  SessionState state() const { return state_; }
  // True from the AlmostReady event until the next steep starts (stays set after SteepDone).
  bool almostReady() const { return almost_; }
  // 0-based: the steep running, just finished, or next to start.
  uint8_t steep() const { return steep_; }
  uint8_t steepCount() const { return tea_ ? tea_->steepCount : 0; }
  uint16_t steepSeconds() const { return tea_ && tea_->steepCount ? tea_->steeps[steep_] : 0; }

  uint32_t remainingMs(uint32_t nowMs) const {
    uint32_t total = uint32_t(steepSeconds()) * 1000u;
    switch (state_) {
      case SessionState::Idle:
      case SessionState::Between: return total;
      case SessionState::Steeping: return left(total, uint32_t(nowMs - ref_));
      case SessionState::Paused: return left(total, frozen_);
      default: return 0;
    }
  }

  SessionEvent start(uint32_t nowMs) {
    if (!tea_ || !tea_->steepCount) return SessionEvent::None;
    if (state_ != SessionState::Idle && state_ != SessionState::Between) return SessionEvent::None;
    state_ = SessionState::Steeping;
    ref_ = nowMs;
    almost_ = false;
    return SessionEvent::SteepStarted;
  }

  SessionEvent togglePause(uint32_t nowMs) {
    if (state_ == SessionState::Steeping) {
      frozen_ = uint32_t(nowMs - ref_);
      state_ = SessionState::Paused;
      return SessionEvent::Paused;
    }
    if (state_ == SessionState::Paused) {
      ref_ = nowMs - frozen_;  // elapsed picks up exactly where it stopped
      state_ = SessionState::Steeping;
      return SessionEvent::Resumed;
    }
    return SessionEvent::None;
  }

  SessionEvent skip(uint32_t) {
    if (state_ != SessionState::Steeping && state_ != SessionState::Paused) return SessionEvent::None;
    state_ = SessionState::SteepDone;
    return SessionEvent::SteepFinished;
  }

  SessionEvent dismiss(uint32_t) {
    if (state_ == SessionState::SteepDone) {
      if (steep_ + 1 >= tea_->steepCount) {
        state_ = SessionState::Done;
        return SessionEvent::SessionFinished;
      }
      ++steep_;
      state_ = SessionState::Between;
      return SessionEvent::None;
    }
    if (state_ == SessionState::Done) return end();
    return SessionEvent::None;
  }

  SessionEvent end() {
    if (state_ == SessionState::Idle) return SessionEvent::None;
    state_ = SessionState::Idle;
    steep_ = 0;
    return SessionEvent::Ended;
  }

  SessionEvent update(uint32_t nowMs) {
    if (state_ != SessionState::Steeping) return SessionEvent::None;
    uint32_t total = uint32_t(steepSeconds()) * 1000u;
    uint32_t elapsed = uint32_t(nowMs - ref_);
    if (elapsed >= total) {
      state_ = SessionState::SteepDone;
      return SessionEvent::SteepFinished;
    }
    if (!almost_ && total > kAlmostReadyMs && total - elapsed <= kAlmostReadyMs) {
      almost_ = true;
      return SessionEvent::AlmostReady;
    }
    return SessionEvent::None;
  }

 private:
  static uint32_t left(uint32_t total, uint32_t elapsed) { return elapsed >= total ? 0 : total - elapsed; }

  const TeaDef* tea_ = nullptr;
  SessionState state_ = SessionState::Idle;
  uint8_t steep_ = 0;
  bool almost_ = false;
  uint32_t ref_ = 0;     // Steeping: the time at which elapsed was 0
  uint32_t frozen_ = 0;  // Paused: elapsed when paused
};
