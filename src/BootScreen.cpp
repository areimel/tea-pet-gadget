#include "BootScreen.h"
#if FEATURE_DISPLAY
#include "Draw.h"
#include "Theme.h"
#include "generated_config.h"

namespace {
using namespace Theme;
using namespace draw;

// The panel is round, so all content stays inside a centred square.
constexpr int kSafe = 328;
constexpr int kRadius = 44;  // button indicator circle

void indicator(M5Canvas& c, int cx, int cy, const char* name, bool held) {
  if (held) c.fillCircle(cx, cy, kRadius, ACCENT);
  else c.drawCircle(cx, cy, kRadius, DIM);
  label(c, cx - 12, cy - 16, name, held ? BG : INK, 4, 0);
}
}  // namespace

void drawBoot(Display& display, const BootModel& m) {
  M5Canvas& c = display.canvas();
  const int cx = display.width() / 2;
  const int cy = display.height() / 2;
  const int top = cy - kSafe / 2;
  c.fillScreen(BG);
  labelCenter(c, cx, top + 24, AppConfig::PROJECT_NAME, INK,
              textWidth(AppConfig::PROJECT_NAME, 3, 1) <= kSafe ? 3 : 2);
  labelCenter(c, cx, top + 66, FIRMWARE_VERSION, DIM, 2);
  c.drawFastHLine(cx - kSafe / 2 + 40, top + 96, kSafe - 80, LINE);
  indicator(c, cx - 76, cy + 4, "A", m.held[0]);
  indicator(c, cx + 76, cy + 4, "B", m.held[1]);
  const char* line = m.updating ? "UPDATING" : (m.last[0] ? m.last : "press a button");
  labelCenter(c, cx, top + kSafe - 70, line, m.updating ? ACCENT : INK, 2);
  labelCenter(c, cx, top + kSafe - 32, BOARD_LABEL, DIM, 1);
  display.push();
}
#endif  // FEATURE_DISPLAY
