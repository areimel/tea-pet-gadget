#pragma once
#include <stdint.h>
#include "Gesture.h"

// What a button gesture means. This is the only place that maps buttons to meanings;
// pages and App react to a Control and never look at button numbers.
//   A single  -> Primary (the screen's main action)
//   A double  -> Extra   (a second action, where a screen has one)
//   B single  -> Next
//   B hold    -> Back
//   Home      comes from the A+B chord (Chord.h), never from controlFor().
// A hold is reserved for the planned pet picker, so it maps to None for now.
enum class Control : uint8_t { None, Primary, Next, Extra, Back, Home };

inline Control controlFor(uint8_t button, GestureEvent event) {
  if (button == 0) {
    if (event == GestureEvent::SINGLE) return Control::Primary;
    if (event == GestureEvent::DOUBLE) return Control::Extra;
  } else if (button == 1) {
    if (event == GestureEvent::SINGLE) return Control::Next;
    if (event == GestureEvent::HOLD) return Control::Back;
  }
  return Control::None;
}
