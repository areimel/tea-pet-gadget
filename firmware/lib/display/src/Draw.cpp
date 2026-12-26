#include "Draw.h"
#if FEATURE_DISPLAY
#include <string.h>

namespace draw {
int textWidth(const char* s, int size, int spacing) {
  int n = int(strlen(s));
  return n ? n * (6 * size + spacing) - spacing : 0;
}

void label(M5Canvas& c, int x, int y, const char* s, uint16_t color, int size, int spacing) {
  c.setFont(&fonts::Font0);
  c.setTextSize(size);
  c.setTextColor(color);
  for (; *s; ++s) {
    c.setCursor(x, y);
    c.write(uint8_t(*s));
    x += 6 * size + spacing;
  }
}

void labelCenter(M5Canvas& c, int cx, int y, const char* s, uint16_t color, int size,
                 int spacing) {
  label(c, cx - textWidth(s, size, spacing) / 2, y, s, color, size, spacing);
}
}  // namespace draw
#endif  // FEATURE_DISPLAY
