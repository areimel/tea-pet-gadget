#pragma once
#include "Gesture.h"

// Both buttons pressed together (A+B). Pure; call update() every tick, after both
// Gesture::update() calls. It fires once per press of the pair.
//
// It stays quiet (disarmed) until both buttons have been seen released at the same
// moment, which is also the state after construction and reset(). A long press that
// already fired on either button never makes a chord, now or later in that press.
// While latched() (from firing until both are up) the caller calls cancel() on both
// gestures and drops their events, so neither button acts on its own, even when one is
// let go and pressed again.
class Chord {
 public:
  // True once, on the tick both buttons are down.
  bool update(const Gesture& a, const Gesture& b) {
    const bool pa = a.pressed(), pb = b.pressed();
    if (!armed_) {
      armed_ = !pa && !pb;
      if (armed_) latched_ = false;
      return false;
    }
    if (!pa || !pb) return false;
    armed_ = false;
    latched_ = !a.holdFired() && !b.holdFired();
    return latched_;
  }

  // The chord fired and at least one button is still down.
  bool latched() const { return latched_; }

  // E.g. after a transfer: nothing fires until both buttons are released.
  void reset() { armed_ = latched_ = false; }

 private:
  bool armed_ = false, latched_ = false;
};
