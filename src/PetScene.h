#pragma once
#if FEATURE_DISPLAY
#include <stdint.h>

#include "Animation.h"
#include "Display.h"
#include "SpriteTypes.h"

// The pet idling over its background, with its name and one status line below.
// Drawing only: main feeds it the time and a status text. After the first full
// draw, only the rectangles that changed are redrawn and pushed.
class PetScene {
 public:
  void begin(Display& display, const PetDef& pet, const FontDef& font, uint32_t nowMs);
  void setStatus(const char* text);  // copied; shown on the next update
  void update(uint32_t nowMs);       // draws when the animation frame or status changed

  // Redraw cost since the last call, for the serial log. Resets the counters.
  struct Stats { uint32_t frames, avgUs, maxUs; };
  Stats takeStats();

 private:
  void drawPet(uint32_t nowMs);
  void drawStatus();

  Display* display_ = nullptr;
  const PetDef* pet_ = nullptr;
  const FontDef* font_ = nullptr;
  AnimationPlayer player_;
  int petX_ = 0, petY_ = 0, petW_ = 0, petH_ = 0;
  int shownFrame_ = -1;
  char status_[20] = "";
  bool statusDirty_ = false;
  uint32_t frames_ = 0, totalUs_ = 0, maxUs_ = 0;
};
#endif  // FEATURE_DISPLAY
