#pragma once
#include <stdint.h>

// Repeat rule for the end-of-steep alert: `plays` plays, one every `repeatMs`, the first at once,
// until dismissed. Pure: no Arduino or hardware includes. Due times are compared as wrap-safe
// signed differences.
class AlertSchedule {
 public:
  // plays >= 1 (0 is treated as 1). The first play is due immediately.
  void start(uint32_t nowMs, uint32_t repeatMs, uint8_t plays) {
    repeatMs_ = repeatMs;
    plays_ = plays ? plays : 1;
    played_ = 0;
    nextMs_ = nowMs;
    active_ = true;
  }

  void dismiss() { active_ = false; }

  // Started and not dismissed; stays true after the last play, until dismissed.
  bool active() const { return active_; }
  uint8_t played() const { return played_; }
  uint8_t plays() const { return plays_; }

  // True exactly once per due play. A stalled loop fires once and counts one (no burst).
  bool update(uint32_t nowMs) {
    if (!active_ || played_ >= plays_) return false;
    if (int32_t(nowMs - nextMs_) < 0) return false;
    played_++;
    nextMs_ += repeatMs_;
    if (int32_t(nowMs - nextMs_) >= 0) nextMs_ = nowMs + repeatMs_;
    return true;
  }

 private:
  uint32_t repeatMs_ = 0;
  uint32_t nextMs_ = 0;
  uint8_t plays_ = 1;
  uint8_t played_ = 0;
  bool active_ = false;
};
