#pragma once
#include "UiTypes.h"

// What the two buttons do right now, in the words shown on screen, and how the notice
// phrases them. Pure: no Arduino or hardware includes (host-tested).

constexpr int HINT_LABEL_CHARS = 7;    // longest click word; contract.MAX_LABEL_CHARS
constexpr int HINT_NOTICE_CHARS = 25;  // longest notice line; contract.MAX_NOTICE_CHARS

// nullptr means the gesture does nothing here, so nothing is shown for it.
struct ButtonHint {
  const char* click = nullptr;   // the curved label, at most HINT_LABEL_CHARS
  const char* twice = nullptr;   // "Double-Click A: <words>", at most 9 characters
  const char* hold = nullptr;    // "Hold A: <words>", at most 17 characters
};

struct ButtonHints {
  ButtonHint a, b;
  const char* both = nullptr;  // "A+B: <words>", both buttons together
};

namespace buttonhints {

namespace detail {
// Appends s to line at position n, never past HINT_NOTICE_CHARS; keeps the NUL.
inline void put(char* line, int& n, const char* s) {
  for (; *s && n < HINT_NOTICE_CHARS; ++s) line[n++] = *s;
  line[n] = '\0';
}

inline bool add(char (&out)[UI_NOTICE_LINES][HINT_NOTICE_CHARS + 1], int& count, const char* prefix,
                const char* word) {
  if (!word || !*word || count >= UI_NOTICE_LINES) return false;
  int n = 0;
  put(out[count], n, prefix);
  put(out[count], n, word);
  ++count;
  return true;
}
}  // namespace detail

// The notice lines for the buttons, in a fixed order (A twice, B twice, A hold, B hold,
// then A+B, so it is the first dropped when the lines are full), skipping gestures with no word. Extra lines are dropped, long ones cut; unused lines are
// empty. Returns how many lines hold text.
inline int noticeLines(const ButtonHints& h, char (&out)[UI_NOTICE_LINES][HINT_NOTICE_CHARS + 1]) {
  for (int i = 0; i < UI_NOTICE_LINES; ++i) out[i][0] = '\0';
  int count = 0;
  detail::add(out, count, "Double-Click A: ", h.a.twice);
  detail::add(out, count, "Double-Click B: ", h.b.twice);
  detail::add(out, count, "Hold A: ", h.a.hold);
  detail::add(out, count, "Hold B: ", h.b.hold);
  detail::add(out, count, "A+B: ", h.both);
  return count;
}

}  // namespace buttonhints
