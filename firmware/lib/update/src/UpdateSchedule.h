#pragma once
#include <stdint.h>

// When to look for a new release. Pure: no Arduino or hardware includes. Call due() every loop pass
// with the clock, the connection state and whether something else is busy; start a check when it
// returns true, and report the outcome with finished().
//   first check   60 s after the device was first seen online
//   after success intervalMs
//   after failure one hour (or intervalMs when that is shorter)
// A check that comes due while offline or busy stays pending and fires once, when conditions allow.
// Times are wrap-safe signed differences, so intervalMs must stay under 2^31 ms (~24 days; 7 days
// is the intended maximum). A due time is latched as soon as due() sees it, so a long wait offline
// cannot flip it back to "not yet" when the difference passes 2^31.
namespace update {

class CheckSchedule {
 public:
  explicit CheckSchedule(uint32_t intervalMs) : intervalMs_(intervalMs) {}

  // True when a check should start now. Once per check: false again until finished().
  bool due(uint32_t nowMs, bool online, bool busy) {
    if (!armed_ && online) arm(nowMs, FIRST_DELAY_MS);
    if (armed_ && !pending_ && !running_ && int32_t(nowMs - dueMs_) >= 0) pending_ = true;
    if (!pending_ || !online || busy) return false;
    pending_ = false;
    running_ = true;
    return true;
  }

  // A check ended (the one due() started, or one started by hand). Schedules the next one.
  void finished(uint32_t nowMs, bool ok) {
    running_ = false;
    pending_ = false;
    arm(nowMs, ok || intervalMs_ < RETRY_MS ? intervalMs_ : RETRY_MS);
  }

 private:
  static const uint32_t FIRST_DELAY_MS = 60u * 1000u;
  static const uint32_t RETRY_MS = 60u * 60u * 1000u;

  void arm(uint32_t nowMs, uint32_t delayMs) {
    armed_ = true;
    dueMs_ = nowMs + delayMs;
  }

  uint32_t intervalMs_;
  uint32_t dueMs_ = 0;
  bool armed_ = false;    // a due time exists (first seen online, or a check finished)
  bool pending_ = false;  // due time reached, waiting for online and not busy
  bool running_ = false;  // due() returned true and finished() has not been called
};

}  // namespace update
