#pragma once
#include <stdint.h>

#include "StepPlayer.h"

// Plain data layout of one title card's timing. The build step (scripts/config/title.py)
// validates title-sequence.yaml and writes constants of this type into generated_assets.h
// (Assets::TITLE_CARDS, beside Assets::TITLE_THEME, whose screens are the cards in the same
// order); firmware only reads them. Pure: no Arduino or hardware includes.

constexpr uint8_t TITLE_NO_DROP = 255;  // dropElement: nothing on this card moves

struct TitleCardDef {
  uint16_t holdMs;      // time the card stays after its entrance, before it fades out
  uint8_t dropElement;  // index of the element that slides in from above, or TITLE_NO_DROP
  uint16_t dropMs;      // length of that slide; 0 when dropElement is TITLE_NO_DROP
  const Step* chime;    // notes (value = Hz, 0 = rest) played when the entrance ends; or nullptr
  uint8_t chimeCount;
};
