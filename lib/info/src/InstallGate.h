#pragma once

// Whether a firmware install may start, judged by the battery alone. Pure: no Arduino or
// hardware includes (host-tested). A failed read (negative percent) never blocks.
namespace installgate {

constexpr int MIN_PERCENT = 30;  // below this, and not charging, an install is refused

inline bool allowed(int percent, bool charging) {
  return percent < 0 || percent >= MIN_PERCENT || charging;
}

}  // namespace installgate
