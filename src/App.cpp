#include "App.h"
#if FEATURE_DISPLAY
#include "Board.h"
#include "InfoText.h"
#include "Log.h"
#include "UiLayout.h"
#include "generated_config.h"

namespace {
const char* const kPageNames[] = {"menu", "timer", "tea", "demo", "about"};
static_assert(sizeof kPageNames / sizeof kPageNames[0] == size_t(PageId::Count), "page names");
}  // namespace

App::App() : ctx_{renderer_, *this}, timer_(ctx_), picker_(ctx_), demo_(ctx_), idle_(AppConfig::IDLE_TIMEOUT_MS) {
  pages_[uint8_t(PageId::Menu)] = &menu_;
  pages_[uint8_t(PageId::Timer)] = &timer_;
  pages_[uint8_t(PageId::TeaPicker)] = &picker_;
  pages_[uint8_t(PageId::Demo)] = &demo_;
  pages_[uint8_t(PageId::About)] = &about_;
}

void App::begin(Display& display, const UiTheme& theme, const PetDef& pet, uint8_t brightness, uint32_t now) {
  theme_ = &theme;
  display_ = &display;
  brightness_ = brightness;
  idle_.reset(now);
  ctx_.pet = &pet;
  ctx_.tea = TeaPickerPage::load();
  timer_.load();
  menuUp_ = false;
  if (Assets::TITLE_CARD_COUNT > 0) {
    LOG_I("title: %u cards", unsigned(Assets::TITLE_CARD_COUNT));
    renderer_.begin(display, Assets::TITLE_THEME, pet, now);
    title_.begin(renderer_, Assets::TITLE_THEME, Assets::TITLE_CARDS, Assets::TITLE_CARD_COUNT,
                 Assets::TITLE_FADE_MS, brightness, timer_.muted(), now);
  }
  if (!title_.active()) enterMenu(now);
}

void App::enterMenu(uint32_t now) {
  renderer_.begin(*display_, *theme_, *ctx_.pet, now);
  menuUp_ = true;
  idle_.reset(now);
  current_ = PageId::Menu;
  hasPending_ = false;
  LOG_I("page: %s", kPageNames[uint8_t(current_)]);
  pages_[uint8_t(current_)]->enter(now);
  showScreen(now);
}

const UiScreen* App::screen() const {
  const uint8_t s = uint8_t(pages_[uint8_t(current_)]->screen());
  return theme_ && s < theme_->screenCount ? &theme_->screens[s] : nullptr;
}

ButtonHints App::hints() const {
  ButtonHints h = pages_[uint8_t(current_)]->hints();
  const UiScreen* s = screen();
  if (s && uilayout::firstFocus(*s) >= 0) {
    if (!h.a.click) h.a.click = "OPEN";
    if (!h.b.click) h.b.click = "NEXT";
  }
  if (current_ != PageId::Menu) {
    if (!h.b.hold) h.b.hold = "Go Back";
    h.both = "Main Menu";
  }
  return h;
}

// Draws the current page's screen completely (focus on its first button).
void App::showScreen(uint32_t now) {
  Page& page = *pages_[uint8_t(current_)];
  shown_ = page.screen();
  renderer_.setHints(hints());
  if (const UiScreen* s = screen()) renderer_.show(*s, page, now);
}

void App::switchTo(PageId id, uint32_t now) {
  if (id >= PageId::Count) return;
  pages_[uint8_t(current_)]->leave(now);
  current_ = id;
  LOG_I("page: %s", kPageNames[uint8_t(id)]);
  pages_[uint8_t(id)]->enter(now);
  showScreen(now);
}

void App::applyPending(uint32_t now) {
  if (!hasPending_) return;
  hasPending_ = false;
  switchTo(pending_, now);
}

bool App::wake(uint32_t now) {
  idle_.reset(now);
  if (!ctx_.asleep) return false;
  setAsleep(false);
  return true;
}

void App::setAsleep(bool asleep) {
  if (asleep == ctx_.asleep) return;
  if (asleep) pages_[uint8_t(current_)]->silence();  // it must not think its brightness still holds
  ctx_.asleep = asleep;
  board::setBrightness(asleep ? AppConfig::IDLE_DIM_BRIGHTNESS : brightness_);
  LOG_I("idle: %s", asleep ? "dim" : "wake");
}

void App::update(uint32_t now) {
  if (title_.active()) {
    if (title_.update(now)) {  // the reveal begins: the Start Menu appears under the fade-up
      enterMenu(now);
      LOG_I("title: done");
    }
    if (!menuUp_) return;
  }
  Page& page = *pages_[uint8_t(current_)];
  // A steep ending while dimmed wakes it too. The title owns the backlight until it has finished.
  if (!title_.active()) setAsleep(idle_.update(now, page.busy()));
  page.update(now);
  applyPending(now);
  Page& cur = *pages_[uint8_t(current_)];
  if (cur.screen() != shown_) showScreen(now);  // the page moved to another screen
  renderer_.setHints(hints());
  renderer_.update(cur, now);
}

void App::act(uint8_t action, uint32_t now) {
  if (action >= uint8_t(Ui::Action::Count)) return;
  const Ui::Action a = Ui::Action(action);
  if (pages_[uint8_t(current_)]->onAction(a, now)) return;
  switch (a) {
    case Ui::Action::OpenTimer: open(PageId::Timer); break;
    case Ui::Action::OpenDemo: open(PageId::Demo); break;
    case Ui::Action::OpenAbout: open(PageId::About); break;
    case Ui::Action::Back: open(PageId::Menu); break;
    default: break;
  }
}

void App::openFocused(uint32_t now) {
  const UiScreen* s = screen();
  const int f = renderer_.focus();
  if (!s || f < 0 || f >= s->count) return;
  if (s->elements[f].type == UiElementType::Button && s->elements[f].action != UI_NONE)
    act(s->elements[f].action, now);
}

void App::moveFocus() {
  if (const UiScreen* s = screen()) renderer_.setFocus(uilayout::nextFocus(*s, renderer_.focus()));
}

void App::onControl(Control control, uint32_t now) {
  if (title_.active()) return title_.skip(now);
  if (wake(now)) return;
  Page& page = *pages_[uint8_t(current_)];
  switch (control) {
    case Control::Back:
      if (!page.onBack(now) && current_ != PageId::Menu) open(PageId::Menu);
      break;
    case Control::Home:
      if (current_ != PageId::Menu) open(PageId::Menu);
      break;
    case Control::Primary:
      if (!page.onPrimary(now)) {
        const UiScreen* s = screen();
        if (s && uilayout::firstFocus(*s) >= 0) openFocused(now);
      }
      break;
    case Control::Next:
      if (!page.onNext(now)) {
        const UiScreen* s = screen();
        if (s && uilayout::firstFocus(*s) >= 0) moveFocus();
      }
      break;
    case Control::Extra: page.onExtra(now); break;
    default: break;
  }
  applyPending(now);
}

void App::onTouch(int16_t panelX, int16_t panelY, uint32_t now) {
  if (title_.active()) return title_.skip(now);
  if (wake(now)) return;
  const int x = panelX / Display::ZOOM, y = panelY / Display::ZOOM;
  const UiScreen* s = screen();
  const int hit = s ? uilayout::hitTest(*s, x, y) : -1;
  if (hit >= 0 && hit < UiRenderer::MAX_ELEMENTS) {
    renderer_.setFocus(hit);
    openFocused(now);
  } else {
    pages_[uint8_t(current_)]->onTouch(x, y, now);
  }
  applyPending(now);
}

void App::showUpdating(uint32_t now) {
  title_.finish();
  if (!menuUp_) enterMenu(now);  // resume() needs the real theme and a page screen
  wake(now);
  board::vibrate(false);  // nothing times these out during the transfer
  board::stopTone();
  updating_.progress[0] = '\0';
  Page& page = *pages_[uint8_t(current_)];
  page.silence();
  savedFocus_ = renderer_.focus();
  renderer_.setHints({});  // the buttons do nothing during a transfer
  if (theme_ && uint8_t(Ui::Screen::Updating) < theme_->screenCount)
    renderer_.show(theme_->screens[uint8_t(Ui::Screen::Updating)], updating_, now);
  shown_ = Ui::Screen::Updating;  // a later update() redraws the page's own screen
}

void App::updateProgress(uint32_t now, uint32_t done, uint32_t total) {
  idle_.reset(now);
  if (total) infotext::usedOf(updating_.progress, sizeof updating_.progress, done, total);
  renderer_.update(updating_, now);
}

void App::resume(uint32_t now) {
  wake(now);
  hasPending_ = false;
  showScreen(now);
  if (savedFocus_ >= 0) renderer_.setFocus(savedFocus_);
  savedFocus_ = -1;
}
#endif  // FEATURE_DISPLAY
