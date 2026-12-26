#pragma once
#include "Gesture.h"

// Log name of a gesture event.
inline const char* gestureName(GestureEvent e) {
  return e == GestureEvent::SINGLE ? "single" : e == GestureEvent::DOUBLE ? "double" : "long";
}
