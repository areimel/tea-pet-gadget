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

  bool operator==(const BootModel& o) const {
    return held[0] == o.held[0] && held[1] == o.held[1] && updating == o.updating &&
           strcmp(last, o.last) == 0;
  }
  bool operator!=(const BootModel& o) const { return !(*this == o); }
};

// Full redraw inside the centred safe square, then push to the panel.
void drawBoot(Display& display, const BootModel& m);
#endif  // FEATURE_DISPLAY
