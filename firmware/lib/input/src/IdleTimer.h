#pragma once
#include <stdint.h>

// Inactivity detector. Pure: no Arduino or hardware includes. Elapsed time is a wrap-safe uint32
// difference; once idle the state is latched, so it cannot flip back when that difference wraps.
// A `nowMs` slightly earlier than the last reset (two clock readings in one loop pass) counts as
// no time elapsed, not as a wrapped, enormous one. Timeouts must stay under 2^31 ms (~24 days).
class IdleTimer {
 public:
  explicit IdleTimer(uint32_t timeoutMs) : timeoutMs_(timeoutMs) {}  // 0 = never idle

  // Input happened, or boot.
  void reset(uint32_t nowMs) {
    lastMs_ = nowMs;
    idle_ = false;
  }

  // `busy` counts as activity: the timeout restarts from the moment busy ends. Returns idle().
  bool update(uint32_t nowMs, bool busy) {
    if (busy) {
      reset(nowMs);
    } else if (!idle_ && timeoutMs_ != 0) {
      const int32_t elapsed = int32_t(nowMs - lastMs_);  // negative: nowMs is older than the reset
      if (elapsed >= 0 && uint32_t(elapsed) >= timeoutMs_) idle_ = true;
    }
    return idle_;
  }

  bool idle() const { return idle_; }

 private:
  uint32_t timeoutMs_;
  uint32_t lastMs_ = 0;
  bool idle_ = false;
};
