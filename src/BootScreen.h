#pragma once
#if FEATURE_DISPLAY
#include <stdint.h>
#include <string.h>

#include "Display.h"

// Plain description of the boot screen. main fills it; drawBoot renders it.
struct BootModel {
  bool held[2] = {false, false};  // A and B currently pressed
  char last[16] = "";              // last gesture, e.g. "A single"; empty if none
  bool updating = false;           // OTA in progress
  bool touching = false;           // finger currently down
  bool hasTouch = false;           // a touch point has been seen
  int16_t tx = 0, ty = 0;          // last touch point, panel coordinates

  bool operator==(const BootModel& o) const {
    return held[0] == o.held[0] && held[1] == o.held[1] && updating == o.updating &&
           touching == o.touching && hasTouch == o.hasTouch && tx == o.tx && ty == o.ty &&
           strcmp(last, o.last) == 0;
  }
  bool operator!=(const BootModel& o) const { return !(*this == o); }
};

// Full redraw inside the centred 164x164 safe square of the 234x234 canvas, then push.
// BootModel touch coordinates stay in panel pixels; drawBoot halves them.
void drawBoot(Display& display, const BootModel& m);
#endif  // FEATURE_DISPLAY
