#pragma once
#include "TitleSequence.h"
#include <cstdint>

// Shared by test_title_sequence and test_title_skip.
static const Step CHIME[] = {{880, 100}, {1320, 200}};
// card 0: drop + chime; card 1: no drop, no chime; card 2: drop, no chime.
static const TitleCardDef CARDS[] = {
    {1000, 0, 400, CHIME, 2},
    {500, TITLE_NO_DROP, 0, nullptr, 0},
    {600, 1, 200, nullptr, 0},
};
static const uint16_t FADE = 100;

// Card 0 (t from start): FadeIn 0-100, Drop 100-500, Hold 500-1500, FadeOut 1500-1600.
// Card 1: FadeIn 1600-1700, Hold 1700-2200, FadeOut 2200-2300.
// Card 2: FadeIn 2300-2400, Drop 2400-2600, Hold 2600-3200, FadeOut 3200-3300. Reveal 3300-3400.

inline TitleSequence at(uint32_t t0, uint32_t t) {
  TitleSequence s;
  s.start(CARDS, 3, FADE, t0);
  s.update(t0 + t);
  return s;
}

