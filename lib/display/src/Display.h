#pragma once
#if FEATURE_DISPLAY
#include <M5GFX.h>
#include <stdint.h>

// Full-screen off-screen canvas for the panel. Drawing only: an app composes its
// screens on canvas() and calls push() to show them. Colors come from Theme.h.
// The size comes from the M5GFX handle; no panel size is hard-coded.
class Display {
 public:
  // Creates a canvas the size of the panel (PSRAM first) and clears the panel.
  // Does not change rotation: the panel default is used.
  void begin(M5GFX& gfx, uint8_t brightness);
  M5Canvas& canvas() { return canvas_; }
  int width() const { return canvas_.width(); }
  int height() const { return canvas_.height(); }
  void push();  // copy the canvas to the panel

 private:
  M5GFX* gfx_ = nullptr;
  M5Canvas canvas_;
};
#endif  // FEATURE_DISPLAY
