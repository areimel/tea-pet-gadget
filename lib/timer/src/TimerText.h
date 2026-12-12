#pragma once
#include <stdint.h>
#include <stdio.h>

// Pure text formatting for the timer screens: snprintf into caller buffers, no Arduino or
// hardware includes. Every result fits 20 characters (the slot limit) for any input.
namespace timertext {

// "m:ss" from milliseconds, rounded UP to the next whole second: a full 25 s steep shows
// 0:25 at the start and 0:00 only when it is done. Minutes are capped at 99.
inline void clock(char* out, size_t n, uint32_t ms) {
  uint32_t s = ms / 1000u + (ms % 1000u ? 1u : 0u);
  uint32_t m = s / 60u;
  if (m > 99u) m = 99u, s = 59u;
  else s %= 60u;
  snprintf(out, n, "%u:%02u", unsigned(m), unsigned(s));
}

// "STEEP 2/6" for a 0-based steep index.
inline void steep(char* out, size_t n, uint8_t index, uint8_t count) {
  snprintf(out, n, "STEEP %u/%u", unsigned(index) + 1u, unsigned(count));
}

// "7 STEEPS" ("1 STEEP" for one).
inline void steeps(char* out, size_t n, uint8_t count) {
  snprintf(out, n, count == 1 ? "%u STEEP" : "%u STEEPS", unsigned(count));
}

// "95C".
inline void temp(char* out, size_t n, uint8_t celsius) { snprintf(out, n, "%uC", unsigned(celsius)); }

// "2/6" for a 1-based position.
inline void position(char* out, size_t n, uint8_t pos, uint8_t count) {
  snprintf(out, n, "%u/%u", unsigned(pos), unsigned(count));
}

}  // namespace timertext
