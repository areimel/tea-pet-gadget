#include "BootScreen.h"
#if FEATURE_DISPLAY
#include "Draw.h"
#include "Theme.h"
#include "generated_config.h"

namespace {
using namespace Theme;
using namespace draw;

// The panel is round, so all content stays inside a centred square (canvas pixels;
// the canvas is half the panel, see docs/rendering.md).
constexpr int kSafe = 164;
constexpr int kRadius = 22;  // button indicator circle

void indicator(M5Canvas& c, int cx, int cy, const char* name, bool held) {
  if (held) c.fillCircle(cx, cy, kRadius, ACCENT);
  else c.drawCircle(cx, cy, kRadius, DIM);
  label(c, cx - 6, cy - 8, name, held ? BG : INK, 2, 0);
}

int clampSafe(int v, int centre) {
  const int lo = centre - kSafe / 2 + 3, hi = centre + kSafe / 2 - 3;
  return v < lo ? lo : v > hi ? hi : v;
}

void touchInfo(M5Canvas& c, int cx, int cy, const BootModel& m) {
  char text[32];
  if (m.hasTouch) snprintf(text, sizeof text, "touch %d,%d", m.tx, m.ty);
  else snprintf(text, sizeof text, "touch the screen");
  labelCenter(c, cx, cy - kSafe / 2 + 54, text, m.touching ? ACCENT : DIM, 1);
  if (m.hasTouch) {
    // Touch coordinates are panel pixels; the canvas is half that.
    const int x = clampSafe(m.tx / 2, cx), y = clampSafe(m.ty / 2, cy);
    if (m.touching) c.fillCircle(x, y, 3, ACCENT);
    else c.drawCircle(x, y, 3, DIM);
  }
}
}  // namespace

void drawBoot(Display& display, const BootModel& m) {
  M5Canvas& c = display.canvas();
  const int cx = display.width() / 2;
  const int cy = display.height() / 2;
  const int top = cy - kSafe / 2;
  c.fillScreen(BG);
  labelCenter(c, cx, top + 12, AppConfig::PROJECT_NAME, INK,
              textWidth(AppConfig::PROJECT_NAME, 2, 1) <= kSafe ? 2 : 1);
  labelCenter(c, cx, top + 33, FIRMWARE_VERSION, DIM, 1);
  c.drawFastHLine(cx - kSafe / 2 + 20, top + 48, kSafe - 40, LINE);
  indicator(c, cx - 38, cy + 2, "A", m.held[0]);
  indicator(c, cx + 38, cy + 2, "B", m.held[1]);
  const char* line = m.updating ? "UPDATING" : (m.last[0] ? m.last : "press a button");
  labelCenter(c, cx, top + kSafe - 35, line, m.updating ? ACCENT : INK, 1);
  labelCenter(c, cx, top + kSafe - 16, BOARD_LABEL, DIM, 1);
  touchInfo(c, cx, cy, m);
  display.push();
}
#endif  // FEATURE_DISPLAY
