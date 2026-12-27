#pragma once
#include <stdint.h>
#include <stdio.h>

// Pure text formatting for the About page facts: snprintf into caller buffers, no Arduino or
// hardware includes. The pixel font has no '%' or '_'. Every result is at most 12 characters
// (usedOf at most 14) for any input.
namespace infotext {

// Binary units, truncated not rounded: "5.1K" and "0.0K" under 10K, "341K" below 1M, "1.3M" and
// "8.0M" below 10M, then whole megabytes ("16M"). At most 5 characters.
inline void size(char* out, size_t n, uint32_t bytes) {
  const uint32_t K = 1024u, M = 1024u * 1024u;
  if (bytes < 10u * K) {
    snprintf(out, n, "%u.%uK", unsigned(bytes / K), unsigned((bytes % K) * 10u / K));
  } else if (bytes < M) {
    snprintf(out, n, "%uK", unsigned(bytes / K));
  } else if (bytes < 10u * M) {
    snprintf(out, n, "%u.%uM", unsigned(bytes / M), unsigned((bytes % M) * 10u / M));
  } else {
    snprintf(out, n, "%uM", unsigned(bytes / M));
  }
}

// "92K OF 341K"; "NONE" when total is 0. Used is capped at total.
inline void usedOf(char* out, size_t n, uint32_t used, uint32_t total) {
  if (total == 0) {
    snprintf(out, n, "NONE");
    return;
  }
  char a[12], b[12];
  size(a, sizeof a, used > total ? total : used);
  size(b, sizeof b, total);
  snprintf(out, n, "%s OF %s", a, b);
}

// "4:12:09" (h:mm:ss) below one day, "1D 04:12" (hh:mm) from one day on.
inline void uptime(char* out, size_t n, uint32_t seconds) {
  const uint32_t day = 86400u;
  if (seconds < day) {
    snprintf(out, n, "%u:%02u:%02u", unsigned(seconds / 3600u), unsigned(seconds / 60u % 60u),
             unsigned(seconds % 60u));
  } else {
    snprintf(out, n, "%uD %02u:%02u", unsigned(seconds / day), unsigned(seconds % day / 3600u),
             unsigned(seconds % 3600u / 60u));
  }
}

// "4.12V", truncated; "NONE" for zero or less. Capped at 9.99V.
inline void volts(char* out, size_t n, int millivolts) {
  if (millivolts <= 0) {
    snprintf(out, n, "NONE");
    return;
  }
  if (millivolts > 9999) millivolts = 9999;
  snprintf(out, n, "%d.%02dV", millivolts / 1000, millivolts % 1000 / 10);
}

// "BATTERY 87" or "CHARGING 87" (percent capped at 100); "NO BATTERY" for a negative percent.
inline void battery(char* out, size_t n, int percent, bool charging) {
  if (percent < 0) {
    snprintf(out, n, "NO BATTERY");
    return;
  }
  if (percent > 100) percent = 100;
  snprintf(out, n, charging ? "CHARGING %d" : "BATTERY %d", percent);
}

}  // namespace infotext
