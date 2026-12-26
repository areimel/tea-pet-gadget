#pragma once
#if FEATURE_DISPLAY
#include <M5GFX.h>
#include <stdint.h>

// Logical off-screen canvas for the panel (docs/rendering.md). The canvas is
// half the panel size in each direction (234x234 on the 468x468 Stopwatch) and
// is pushed at 2x zoom, so one canvas pixel is 2x2 panel pixels. Drawing only: an
// app composes on canvas() and calls push() to show it. Colors: Theme.h.
class Display {
 public:
  static constexpr int ZOOM = 2;

  // Creates the canvas (PSRAM first, panel size / ZOOM) and clears the panel.
  // Does not change rotation: the panel default is used.
  void begin(M5GFX& gfx, uint8_t brightness);
  bool ok() const { return ok_; }  // false when the canvas could not be allocated; push() is then a no-op
  M5Canvas& canvas() { return canvas_; }
  int width() const { return canvas_.width(); }    // canvas pixels
  int height() const { return canvas_.height(); }  // canvas pixels
  void push();  // whole canvas to the panel (~31 ms; use for screen changes)
  // Only the canvas rectangle (x, y, w, h), clamped to the canvas. Cost scales
  // with the area (about 6 ms for 96x96 canvas pixels).
  void push(int x, int y, int w, int h);

 private:
  void pushZoomed();
  M5GFX* gfx_ = nullptr;
  bool ok_ = false;
  M5Canvas canvas_;
};
#endif  // FEATURE_DISPLAY
