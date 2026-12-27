#pragma once
#include <stdint.h>

#include "SpriteTypes.h"

// Time-based animation stepping. Pure: no Arduino or hardware includes.
// The frame shown depends only on milliseconds since play(), never on how often
// frame() is called or how long a draw takes. Elapsed time is a wrap-safe uint32
// difference, so millis() rollover is harmless, but that difference itself wraps after
// ~49.7 days. The owner calls rebase() on every update; it moves the start forward long before
// that, without changing any frame, so a looping animation runs indefinitely.
class AnimationPlayer {
 public:
  // Start (or restart) `def` at nowMs. `def` must outlive the player.
  void play(const AnimationDef& def, uint32_t nowMs) {
    def_ = &def;
    startMs_ = nowMs;
  }

  // Keeps elapsed time far from the uint32 wrap. Call at least once every ~12 days (every update).
  // Does not change what frame() or finished() return. Looping: start moves by a whole number of
  // loops, chosen so the shift is an integer ms and a multiple of the loop length in frames.
  // One-shot: once finished, the start is pinned so it stays finished instead of restarting.
  void rebase(uint32_t nowMs) {
    if (!valid()) return;
    const uint32_t elapsed = nowMs - startMs_;
    if (elapsed < kRebaseAfterMs) return;
    if (!def_->loop) {
      if (step(nowMs) >= def_->frameCount) startMs_ = nowMs - kRebaseAfterMs;
      return;
    }
    // Shifting by k*unit ms shifts the step count by k*frameCount*(fps/g): a whole number of loops.
    const uint32_t loopMs = uint32_t(def_->frameCount) * 1000;
    uint32_t a = loopMs, b = def_->fps;
    while (b) {
      const uint32_t t = a % b;
      a = b;
      b = t;
    }
    const uint32_t unit = loopMs / a;
    startMs_ += elapsed / unit * unit;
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

  static constexpr uint32_t kRebaseAfterMs = 1u << 30;  // ~12.4 days; well under the 2^32 wrap
  const AnimationDef* def_ = nullptr;
  uint32_t startMs_ = 0;
};
