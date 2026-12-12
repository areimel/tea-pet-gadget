#pragma once
#include <stdint.h>

#include "SpriteTypes.h"

// Time-based animation stepping. Pure: no Arduino or hardware includes.
// The frame shown depends only on milliseconds since play(), never on how often
// frame() is called or how long a draw takes. Elapsed time is a wrap-safe uint32
// difference, so millis() rollover is harmless; one animation instance should
// not run longer than ~49 days without a new play().
class AnimationPlayer {
 public:
  // Start (or restart) `def` at nowMs. `def` must outlive the player.
  void play(const AnimationDef& def, uint32_t nowMs) {
    def_ = &def;
    startMs_ = nowMs;
  }

  // SpriteSheet frame index to draw at nowMs. 0 if nothing was played.
  uint8_t frame(uint32_t nowMs) const {
    if (!valid()) return 0;
    const uint32_t n = step(nowMs);
    uint32_t i;
    if (def_->loop) i = n % def_->frameCount;
    else i = n < def_->frameCount ? n : uint32_t(def_->frameCount - 1);
    return def_->frames[i];
  }

  // Looping animations never finish. A non-looping one finishes once its last
  // frame has been shown for a full frame period. Nothing played counts as finished.
  bool finished(uint32_t nowMs) const {
    if (!valid()) return true;
    return !def_->loop && step(nowMs) >= def_->frameCount;
  }

 private:
  bool valid() const { return def_ && def_->frameCount >= 1 && def_->fps >= 1; }
  // Number of whole frame periods elapsed (frame k is shown from k*1000/fps ms).
  uint32_t step(uint32_t nowMs) const {
    const uint64_t elapsed = uint32_t(nowMs - startMs_);
    return uint32_t(elapsed * def_->fps / 1000);
  }

  const AnimationDef* def_ = nullptr;
  uint32_t startMs_ = 0;
};
