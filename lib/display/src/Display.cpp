#include "Display.h"
#if FEATURE_DISPLAY
#include "Log.h"
#include "Theme.h"

void Display::begin(M5GFX& gfx, uint8_t brightness) {
  gfx_ = &gfx;
  gfx.setBrightness(brightness);
  canvas_.setColorDepth(16);
  canvas_.setPsram(true);
  if (!canvas_.createSprite(gfx.width(), gfx.height())) {
    canvas_.setPsram(false);  // no PSRAM: fall back to internal RAM
    if (!canvas_.createSprite(gfx.width(), gfx.height())) {
      LOG_E("display: cannot allocate %dx%d canvas", int(gfx.width()), int(gfx.height()));
    }
  }
  canvas_.fillScreen(Theme::BG);
  push();
}

void Display::push() { canvas_.pushSprite(gfx_, 0, 0); }
#endif  // FEATURE_DISPLAY
