#include "AboutPage.h"
#if FEATURE_DISPLAY
#include <stdio.h>
#include <string.h>

#include "InfoText.h"
#include "Log.h"
#include "TimerText.h"
#include "generated_board.h"
#include "generated_config.h"
#if FEATURE_WIFI
#include "Net.h"
#endif

namespace {
// The views in paging order. The update view is second, the self-test last.
constexpr Ui::Screen kViews[] = {Ui::Screen::About, Ui::Screen::AboutUpdate,
                                 Ui::Screen::AboutMemory, Ui::Screen::AboutParts,
                                 Ui::Screen::AboutHealth, Ui::Screen::AboutTest};
constexpr uint8_t kViewCount = sizeof kViews / sizeof kViews[0];

// "BMI270 OK" when the part answers at one of its addresses, else "NOT FOUND".
void checkPart(char* out, size_t n, const BoardInfo::Part& part) {
  bool found = false;
  for (uint8_t i = 0; i < part.i2cCount && !found; ++i) found = board::i2cPresent(part.i2c[i]);
  if (found) snprintf(out, n, "%s OK", part.chip);
  else strlcpy(out, "NOT FOUND", n);
  LOG_I("about: %s %s", part.chip, found ? "found" : "not found");
}
}  // namespace

Ui::Screen AboutPage::screen() const { return kViews[view_]; }
bool AboutPage::testing() const { return kViews[view_] == Ui::Screen::AboutTest; }
bool AboutPage::updating() const { return kViews[view_] == Ui::Screen::AboutUpdate; }

ButtonHints AboutPage::hints() const {
  ButtonHints h;
  if (testing()) {
    h = SelfTest::hints();
    h.b.twice = "Go Back";
  } else {
    h.a.click = "NEXT";
    h.b.click = "PREV";
    if (updating()) {
      const char* word = update_.action();
      if (word) h.a.twice = word;
    }
  }
  return h;
}

void AboutPage::enter(uint32_t now) {
  view_ = 0;
  readFixed();
  step(0, now);
}

void AboutPage::leave(uint32_t now) {
  (void)now;
  silence();
}

void AboutPage::step(int delta, uint32_t now) {
  silence();
  view_ = uint8_t((view_ + delta + kViewCount) % kViewCount);
  timertext::position(index_, sizeof index_, uint8_t(view_ + 1), kViewCount);
  test_.begin();
  if (updating()) update_.enter(now);
  refreshTimer_.due(now);
  refresh();
  LOG_I("about: view %s", index_);
}

bool AboutPage::onGesture(uint8_t button, GestureEvent event, uint32_t now) {
  if (testing()) {
    if (button == 1 && event == GestureEvent::DOUBLE) step(-1, now);
    else test_.onGesture(button, event, now);
  } else if (updating() && button == 0 && event == GestureEvent::DOUBLE) {
    update_.onDoubleA(now);
  } else if (event == GestureEvent::SINGLE && button <= 1) {
    step(button == 0 ? 1 : -1, now);
  }
  return true;
}

void AboutPage::onTouch(int x, int y, uint32_t now) {
  (void)x; (void)y; (void)now;
  if (testing()) test_.onTouch();
}

void AboutPage::update(uint32_t now) {
  test_.update(now);
  if (updating()) update_.update(now);
  if (refreshTimer_.due(now)) refresh();
}

// What cannot change while the page is open.
void AboutPage::readFixed() {
  info_ = board::deviceInfo();
  snprintf(chip_, sizeof chip_, "%s %uMHZ", info_.chip, unsigned(info_.cpuMhz));
  infotext::usedOf(app_, sizeof app_, info_.appUsed, info_.appTotal);
  char size[8];
  infotext::size(size, sizeof size, info_.flashTotal);
  snprintf(flash_, sizeof flash_, "%s FITTED", size);
  checkPart(motion_, sizeof motion_, BoardInfo::MOTION);
  checkPart(clock_, sizeof clock_, BoardInfo::CLOCK);
}

// What changes; read here, not on every redraw check.
void AboutPage::refresh() {
  const board::Health h = board::health();
  infotext::usedOf(ram_, sizeof ram_, info_.heapTotal - h.freeHeap, info_.heapTotal);
  infotext::usedOf(psram_, sizeof psram_, info_.psramTotal - h.freePsram, info_.psramTotal);
  infotext::uptime(uptime_, sizeof uptime_, h.uptimeS);
  infotext::size(ramLow_, sizeof ramLow_, h.minFreeHeap);
  infotext::size(ramBlock_, sizeof ramBlock_, h.largestBlock);
  infotext::size(stack_, sizeof stack_, h.stackFree);
  infotext::volts(volts_, sizeof volts_, board::batteryMillivolts());
  infotext::battery(battery_, sizeof battery_, board::batteryPercent(), board::charging());
#if FEATURE_WIFI
  switch (net::wifiState()) {
    case WifiState::Connected: strlcpy(wifi_, net::ipAddress(), sizeof wifi_); break;
    case WifiState::Connecting: strlcpy(wifi_, "CONNECTING", sizeof wifi_); break;
    default: strlcpy(wifi_, "NO WIFI", sizeof wifi_); break;
  }
#else
  strlcpy(wifi_, "WIFI OFF", sizeof wifi_);
#endif
}

const char* AboutPage::slotText(uint8_t slot) {
  switch (Ui::Slot(slot)) {
    case Ui::Slot::AboutIndex: return index_;
    case Ui::Slot::Project: return AppConfig::PROJECT_NAME;
    case Ui::Slot::Version: return FIRMWARE_VERSION;
    case Ui::Slot::Battery: return battery_;
    case Ui::Slot::Wifi: return wifi_;
    case Ui::Slot::Ram: return ram_;
    case Ui::Slot::Psram: return psram_;
    case Ui::Slot::App: return app_;
    case Ui::Slot::Flash: return flash_;
    case Ui::Slot::Chip: return chip_;
    case Ui::Slot::Screen: return BoardInfo::SCREEN;
    case Ui::Slot::Touch: return BoardInfo::TOUCH.chip;
    case Ui::Slot::Motion: return motion_;
    case Ui::Slot::Clock: return clock_;
    case Ui::Slot::Microphone: return BoardInfo::MICROPHONE.chip;
    case Ui::Slot::Uptime: return uptime_;
    case Ui::Slot::RamLow: return ramLow_;
    case Ui::Slot::RamBlock: return ramBlock_;
    case Ui::Slot::Stack: return stack_;
    case Ui::Slot::Volts: return volts_;
    case Ui::Slot::Reset: return board::resetReason();
    case Ui::Slot::Status: return test_.status();
    case Ui::Slot::UpdateNew: return update_.newText();
    case Ui::Slot::UpdateStatus: return update_.status();
    default: return "";
  }
}
#endif  // FEATURE_DISPLAY
