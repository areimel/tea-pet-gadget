#pragma once
#if FEATURE_DISPLAY
#include <M5GFX.h>
#include <stdint.h>

// Small drawing helpers shared by Display and any app that composes its own
// screens. Font0 text; ASCII only.
namespace draw {
int textWidth(const char* s, int size, int spacing);
void label(M5Canvas& c, int x, int y, const char* s, uint16_t color, int size = 1, int spacing = 1);
void labelCenter(M5Canvas& c, int cx, int y, const char* s, uint16_t color, int size = 1,
                 int spacing = 1);
}  // namespace draw
#endif  // FEATURE_DISPLAY
