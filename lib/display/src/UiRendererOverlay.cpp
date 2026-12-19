#include "UiRenderer.h"
#if FEATURE_DISPLAY
#include <string.h>

#include "ArcText.h"

// The global layout: what every screen shares, drawn over its elements. Two labels bent along
// the rim beside the buttons and the notice lines near the bottom. Where they are is theme
// data (UiTheme::layout); the words are the page's ButtonHints.

using namespace uilayout;

void UiRenderer::setHints(const ButtonHints& hints) {
  const char* clicks[UI_LABELS] = {hints.a.click, hints.b.click};
  char lines[UI_NOTICE_LINES][HINT_NOTICE_CHARS + 1];
  buttonhints::noticeLines(hints, lines);
  for (int k = 0; k < UI_LABELS; ++k) strlcpy(hint_[k], clicks[k] ? clicks[k] : "", HINT_LABEL_CHARS + 1);
  for (int k = 0; k < UI_NOTICE_LINES; ++k) strlcpy(hint_[UI_LABELS + k], lines[k], sizeof hint_[0]);
}

UiRect UiRenderer::overlayRect(int k) const {
  const UiGlobalLayout& l = theme_->layout;
  return k < UI_LABELS ? l.labels[k].rect : l.notice[k - UI_LABELS].rect;
}

bool UiRenderer::overlayChanged(int k) const { return strcmp(hint_[k], drawnHint_[k]) != 0; }

void UiRenderer::recordOverlay(int k) { memcpy(drawnHint_[k], hint_[k], sizeof hint_[k]); }

// Draws item k where it meets `clip`, which is also the canvas clip rectangle.
void UiRenderer::drawOverlay(int k, const UiRect& clip) {
  if (!hint_[k][0] || !intersects(overlayRect(k), clip)) return;
  if (k < UI_LABELS) drawLabel(theme_->layout.labels[k], hint_[k], clip);
  else drawText(theme_->layout.notice[k - UI_LABELS], theme_->layout.noticeFont, hint_[k]);
}

void UiRenderer::drawLabel(const UiButtonLabel& label, const char* text, const UiRect& clip) {
  if (label.style >= theme_->styleCount) return;
  const UiTextStyle& st = theme_->styles[label.style];
  const arctext::Arc arc{&theme_->font, text, label.angle * float(M_PI) / 180.0f,
                         float(theme_->layout.radius), st.hasOutline};
  const UiRect r = intersection(label.rect, clip);
  M5Canvas& c = display_->canvas();
  for (int y = r.y; y < r.y + r.h; ++y)
    for (int x = r.x; x < r.x + r.w; ++x) {
      const arctext::Pixel p = arctext::sample(arc, x, y);
      if (p != arctext::Pixel::None) c.drawPixel(x, y, p == arctext::Pixel::Ink ? st.color : st.outline);
    }
}
#endif  // FEATURE_DISPLAY
