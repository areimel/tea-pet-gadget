#pragma once
#include "Gesture.h"

// Both buttons pressed together (A+B). Pure; call update() every tick, after both
// Gesture::update() calls. It fires once per press of the pair.
//
// It stays quiet (disarmed) until both buttons have been seen released at the same
// moment, which is also the state after construction and reset(). A long press that
// already fired on either button never makes a chord, now or later in that press.
// When it fires, the caller calls cancel() on both gestures so releasing the buttons
// gives no tap, double or hold.
class Chord {
 public:
  // True once, on the tick both buttons are down.
  bool update(const Gesture& a, const Gesture& b) {
    const bool pa = a.pressed(), pb = b.pressed();
    if (!armed_) {
      armed_ = !pa && !pb;
      return false;
    }
    if (!pa || !pb) return false;
    armed_ = false;
    return !a.holdFired() && !b.holdFired();
  }

  // E.g. after a transfer: nothing fires until both buttons are released.
  void reset() { armed_ = false; }

 private:
  bool armed_ = false;
};
