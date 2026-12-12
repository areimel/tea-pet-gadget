#include "Display.h"
#if FEATURE_DISPLAY
#include "Log.h"
#include "Theme.h"

void Display::begin(M5GFX& gfx, uint8_t brightness) {
  gfx_ = &gfx;
  gfx.setBrightness(brightness);
  const int w = gfx.width() / ZOOM, h = gfx.height() / ZOOM;
  canvas_.setColorDepth(16);
  canvas_.setPsram(true);
  if (!canvas_.createSprite(w, h)) {
    canvas_.setPsram(false);  // no PSRAM: fall back to internal RAM
    if (!canvas_.createSprite(w, h)) {
      LOG_E("display: cannot allocate %dx%d canvas", w, h);
      return;  // ok() stays false: push() does nothing; the failed sprite is 0x0 so every draw is clipped away
    }
  }
  ok_ = true;
  canvas_.fillScreen(Theme::BG);
  push();
}

// Zoom about the canvas centre, placed on the panel centre: canvas (0,0) lands on
// panel (0,0) because the canvas is exactly half the panel.
void Display::pushZoomed() {
  canvas_.pushRotateZoom(gfx_, gfx_->width() / 2.0f, gfx_->height() / 2.0f, 0.0f, ZOOM, ZOOM);
}

void Display::push() {
  if (!ok_) return;
  pushZoomed();
}

void Display::push(int x, int y, int w, int h) {
  if (!ok_) return;
  const int x1 = x + w < width() ? x + w : width();
  const int y1 = y + h < height() ? y + h : height();
  if (x < 0) x = 0;
  if (y < 0) y = 0;
  if (x >= x1 || y >= y1) return;
  gfx_->setClipRect(x * ZOOM, y * ZOOM, (x1 - x) * ZOOM, (y1 - y) * ZOOM);
  pushZoomed();
  gfx_->clearClipRect();
}
#endif  // FEATURE_DISPLAY
