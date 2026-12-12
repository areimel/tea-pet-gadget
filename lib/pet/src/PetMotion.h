#pragma once
#include <stdint.h>
#include "SpriteTypes.h"

// Pure movement of the whole pet on top of its animation. Depends only on the
// time since the motion began (a uint32 difference, wrap-safe). Offsets are in
// canvas pixels. No Arduino or hardware includes.
namespace petmotion {

constexpr uint32_t HOP_PERIOD_MS = 600;
constexpr int HOP_PEAK_PX = 6;  // upward
constexpr uint32_t PACE_PERIOD_MS = 2400;
constexpr int PACE_AMPLITUDE_PX = 8;  // each side

struct Offset {
  int8_t dx, dy;
};

inline Offset offset(PetMotion motion, uint32_t elapsedMs) {
  switch (motion) {
    case PetMotion::Hop: {
      uint32_t p = elapsedMs % HOP_PERIOD_MS;
      // Parabola: 4*p*(T-p)/T^2 in 0..1, scaled to the peak.
      uint32_t num = 4u * p * (HOP_PERIOD_MS - p) * uint32_t(HOP_PEAK_PX);
      int up = int((num + HOP_PERIOD_MS * HOP_PERIOD_MS / 2) / (HOP_PERIOD_MS * HOP_PERIOD_MS));
      return Offset{0, int8_t(-up)};
    }
    case PetMotion::Pace: {
      uint32_t p = (elapsedMs % PACE_PERIOD_MS);
      // 0 -> +A (quarter) -> 0 (half) -> -A (three quarters) -> 0.
      uint32_t q = PACE_PERIOD_MS / 4;
      int dx;
      if (p < q) dx = int((p * PACE_AMPLITUDE_PX + q / 2) / q);
      else if (p < 3 * q) dx = PACE_AMPLITUDE_PX - int(((p - q) * PACE_AMPLITUDE_PX * 2 + q / 2) / (2 * q) * 1);
      else dx = -PACE_AMPLITUDE_PX + int(((p - 3 * q) * PACE_AMPLITUDE_PX + q / 2) / q);
      return Offset{int8_t(dx), 0};
    }
    default: return Offset{0, 0};
  }
}

}  // namespace petmotion
