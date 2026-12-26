#pragma once
#include <stdint.h>

#include "TitleTypes.h"

// Timeline of the boot-time title sequence. Pure: no Arduino or hardware includes. Each card runs
// FadeIn (fadeMs, brightness 0 -> 255), Drop (dropMs, only when the card has a drop element), Hold
// (holdMs) and FadeOut (fadeMs, 255 -> 0). After the last card's FadeOut comes Reveal (fadeMs,
// 0 -> 255) with card() == count: the caller shows the Start Menu when takeCardChanged() reports
// that change. When Reveal ends active() is false and brightness() is 255.
//
// Elapsed time is a wrap-safe uint32 difference from the start of the current phase, and update()
// carries excess time into the next phase, so timing does not drift with the loop rate. A jump of
// any size ends in finitely many steps. The cards must outlive the sequence.
//
// With fadeMs == 0 the fade phases have zero length (hard cuts). GUARANTEE: even when the Reveal
// is zero-length (so active() is already false when the caller looks), takeCardChanged() still
// returns true once with card() == count, so the caller always gets to show the menu.
class TitleSequence {
 public:
  void start(const TitleCardDef* cards, uint8_t count, uint16_t fadeMs, uint32_t nowMs) {
    cards_ = cards;
    count_ = cards ? count : 0;
    fadeMs_ = fadeMs;
    card_ = 0;
    changed_ = false;
    chime_ = false;
    if (count_ == 0) {
      phase_ = Phase::Idle;
      return;
    }
    changed_ = true;
    enter(Phase::FadeIn, nowMs);
    update(nowMs);
  }

  // Advances through every phase whose time has passed (several, if time jumped).
  void update(uint32_t nowMs) {
    while (phase_ != Phase::Idle) {
      const uint32_t len = phaseLength();
      if (uint32_t(nowMs - phaseStart_) < len) break;
      advance(phaseStart_ + len);
    }
    lastNow_ = nowMs;
    updateBrightness();
  }

  // A press or touch: jump to the start of the next card's FadeIn (or to Reveal after the last).
  // Does nothing during Reveal or when inactive. An untaken chime is dropped.
  void skip(uint32_t nowMs) {
    if (phase_ == Phase::Idle || phase_ == Phase::Reveal) return;
    chime_ = false;
    nextCard(nowMs);
    update(nowMs);
  }

  bool active() const { return phase_ != Phase::Idle; }
  uint8_t card() const { return card_; }  // == count during (and after) the reveal
  bool revealing() const { return phase_ == Phase::Reveal; }

  // Fraction of the normal backlight level: 0..255.
  uint8_t brightness() const { return brightness_; }

  // Y offset of the card's drop element now. `distance` is how far above its resting place it
  // starts (positive canvas pixels). -distance during FadeIn, easing out (quadratic) to 0 at the
  // end of Drop; 0 in every other phase, when inactive and for a card without a drop.
  int16_t dropOffsetY(int16_t distance) const {
    if (distance <= 0 || !hasDrop()) return 0;
    if (phase_ == Phase::FadeIn) return int16_t(-distance);
    if (phase_ != Phase::Drop) return 0;
    const int64_t len = cards_[card_].dropMs;
    const int64_t left = len - int64_t(elapsed(lastNow_));
    return int16_t(-(int64_t(distance) * left * left / (len * len)));
  }

  // True once each time card() changed (the first card and the reveal included). Changes that
  // happen between two calls are merged into one report; read card() for the latest.
  bool takeCardChanged() {
    const bool c = changed_;
    changed_ = false;
    return c;
  }

  // True once when the card's entrance ends (the start of Hold), if it has a chime.
  bool takeChime() {
    const bool c = chime_;
    chime_ = false;
    return c;
  }

 private:
  enum class Phase : uint8_t { Idle, FadeIn, Drop, Hold, FadeOut, Reveal };

  bool hasDrop() const {
    return phase_ != Phase::Idle && phase_ != Phase::Reveal && card_ < count_ &&
           cards_[card_].dropElement != TITLE_NO_DROP && cards_[card_].dropMs > 0;
  }

  uint32_t elapsed(uint32_t nowMs) const { return uint32_t(nowMs - phaseStart_); }

  uint32_t phaseLength() const {
    switch (phase_) {
      case Phase::FadeIn:
      case Phase::FadeOut:
      case Phase::Reveal:
        return fadeMs_;
      case Phase::Drop:
        return cards_[card_].dropMs;
      case Phase::Hold:
        return cards_[card_].holdMs;
      default:
        return 0;
    }
  }

  void enter(Phase p, uint32_t startMs) {
    phase_ = p;
    phaseStart_ = startMs;
    lastNow_ = startMs;
    updateBrightness();
    if (p == Phase::Hold && cards_[card_].chime && cards_[card_].chimeCount > 0) chime_ = true;
  }

  void nextCard(uint32_t startMs) {
    card_++;
    changed_ = true;
    enter(card_ >= count_ ? Phase::Reveal : Phase::FadeIn, startMs);
  }

  // The current phase has run its full length and ended at `endMs`.
  void advance(uint32_t endMs) {
    switch (phase_) {
      case Phase::FadeIn:
        if (hasDrop()) enter(Phase::Drop, endMs);
        else enter(Phase::Hold, endMs);
        break;
      case Phase::Drop:
        enter(Phase::Hold, endMs);
        break;
      case Phase::Hold:
        enter(Phase::FadeOut, endMs);
        break;
      case Phase::FadeOut:
        nextCard(endMs);
        break;
      default:  // Reveal done
        phase_ = Phase::Idle;
        brightness_ = 255;
        break;
    }
  }

  void updateBrightness() {
    const uint32_t len = phaseLength();
    const uint32_t e = elapsed(lastNow_);
    const uint32_t frac = (len == 0 || e >= len) ? 255 : e * 255 / len;
    switch (phase_) {
      case Phase::FadeIn:
      case Phase::Reveal:
        brightness_ = uint8_t(frac);
        break;
      case Phase::FadeOut:
        brightness_ = uint8_t(255 - frac);
        break;
      default:
        brightness_ = 255;
        break;
    }
  }

  const TitleCardDef* cards_ = nullptr;
  uint8_t count_ = 0;
  uint16_t fadeMs_ = 0;
  uint8_t card_ = 0;
  Phase phase_ = Phase::Idle;
  uint32_t phaseStart_ = 0;
  uint32_t lastNow_ = 0;
  uint8_t brightness_ = 255;
  bool changed_ = false;
  bool chime_ = false;
};
