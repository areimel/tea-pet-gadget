#pragma once
#include <stdint.h>

// One step of a timed sequence. Melody: value = Hz, 0 = rest. Vibration: value = 1 on, 0 off.
struct Step {
  uint16_t value;
  uint16_t ms;
};

// Non-blocking player for a Step sequence (the jingle and the vibration pattern share it).
// Pure: no Arduino or hardware includes. Step boundaries are cumulative from play(), so timing does
// not drift with the loop rate; elapsed time is a wrap-safe uint32 difference. The sequence must
// outlive the player and be well under ~49 days long.
class StepPlayer {
 public:
  void play(const Step* steps, uint8_t count, uint32_t nowMs) {
    steps_ = steps;
    count_ = steps ? count : 0;
    startMs_ = nowMs;
    shown_ = kNone;
    active_ = count_ > 0;
  }

  void stop() { active_ = false; }

  bool active() const { return active_; }

  // True when a new step has just begun (the first one on the first update after play()); `out` is
  // then that step. Steps that elapsed between updates are skipped. After the last step's time has
  // passed, active() becomes false and this returns false.
  bool update(uint32_t nowMs, Step& out) {
    if (!active_) return false;
    const uint32_t elapsed = uint32_t(nowMs - startMs_);
    uint32_t end = 0;
    for (uint8_t i = 0; i < count_; i++) {
      end += steps_[i].ms;
      if (elapsed < end) {
        if (i == shown_) return false;
        shown_ = i;
        out = steps_[i];
        return true;
      }
    }
    active_ = false;
    return false;
  }

 private:
  static constexpr uint8_t kNone = 0xFF;
  const Step* steps_ = nullptr;
  uint8_t count_ = 0;
  uint8_t shown_ = kNone;
  uint32_t startMs_ = 0;
  bool active_ = false;
};
