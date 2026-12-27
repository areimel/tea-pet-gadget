#include "TitlePlayer.h"
#if FEATURE_DISPLAY
#include "Board.h"

void TitlePlayer::begin(UiRenderer& renderer, const UiTheme& titleTheme, const TitleCardDef* cards,
                        uint8_t count, uint16_t fadeMs, uint8_t brightness, bool muted, uint32_t now) {
  renderer_ = &renderer;
  theme_ = &titleTheme;
  cards_ = cards;
  brightness_ = brightness;
  muted_ = muted;
  applied_ = -1;
  menuSignaled_ = false;
  seq_.start(cards, count, fadeMs, now);
  started_ = seq_.active();
  if (!started_) return;
  applyBrightness();  // dark before the first card is drawn
  update(now);
}

void TitlePlayer::applyBrightness() {
  const int level = brightness_ * seq_.brightness() / 255;
  if (level == applied_) return;
  applied_ = level;
  board::setBrightness(uint8_t(level));
}

// The drop starts with the element wholly above the canvas: its resting bottom edge is the distance.
int TitlePlayer::dropOffset(const UiScreen& screen, const TitleCardDef& card) const {
  if (card.dropElement == TITLE_NO_DROP || card.dropElement >= screen.count) return 0;
  const UiRect& r = screen.elements[card.dropElement].rect;
  return seq_.dropOffsetY(int16_t(r.y + r.h));
}

// Draws the current card completely, its drop element already where the timeline has it.
void TitlePlayer::showCard(uint32_t now) {
  const UiScreen& screen = theme_->screens[seq_.card()];
  const TitleCardDef& card = cards_[seq_.card()];
  renderer_->setHints({});
  renderer_->show(screen, slots_, now, card.dropElement == TITLE_NO_DROP ? -1 : card.dropElement, 0,
                  dropOffset(screen, card));
}

bool TitlePlayer::update(uint32_t now) {
  if (!started_) return false;
  seq_.update(now);
  bool menu = false;
  if (seq_.takeCardChanged()) {
    if (seq_.card() >= theme_->screenCount) menu = true;  // the reveal: the caller shows the menu
    else showCard(now);
  }
  if (!menu && !menuSignaled_ && seq_.card() < theme_->screenCount) {
    const TitleCardDef& card = cards_[seq_.card()];
    if (card.dropElement != TITLE_NO_DROP)
      renderer_->setElementOffset(card.dropElement, 0, dropOffset(theme_->screens[seq_.card()], card));
    if (seq_.takeChime() && !muted_) chime_.play(card.chime, card.chimeCount, now);
    renderer_->update(slots_, now);
  } else if (menu) {
    menuSignaled_ = true;
  }
  Step step;
  if (chime_.update(now, step)) {
    if (step.value) board::tone(step.value, step.ms);
    else board::stopTone();
  }
  applyBrightness();
  if (!seq_.active() && menuSignaled_) started_ = false;
  return menu;
}

void TitlePlayer::skip(uint32_t now) {
  if (!started_) return;
  if (chime_.active()) {
    chime_.stop();
    board::stopTone();
  }
  seq_.skip(now);
}

void TitlePlayer::finish() {
  if (!started_) return;
  chime_.stop();
  board::stopTone();
  started_ = false;
  board::setBrightness(brightness_);
  applied_ = brightness_;
}
#endif  // FEATURE_DISPLAY
