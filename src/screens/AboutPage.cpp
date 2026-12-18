#include "AboutPage.h"
#if FEATURE_DISPLAY
#include <stdio.h>
#include <string.h>

#include "Board.h"
#include "GestureName.h"
#include "Log.h"
#include "generated_config.h"
#if FEATURE_WIFI
#include "Net.h"
#endif

namespace {
constexpr uint32_t kVibrateMs = 150;
}

ButtonHints AboutPage::hints() const {
  ButtonHints h;
  h.a.click = "BEEP";
  h.a.hold = "LIGHT";
  h.b.click = "BUZZ";
  return h;
}

void AboutPage::enter(uint32_t now) {
  refreshTimer_.due(now);
  refresh();
}

void AboutPage::leave(uint32_t now) {
  (void)now;
  silence();
}

void AboutPage::silence() {
  board::vibrate(false);
  vibrating_ = false;
}

void AboutPage::setStatus(const char* text) { strlcpy(status_, text, sizeof status_); }

bool AboutPage::onGesture(uint8_t button, GestureEvent event, uint32_t now) {
  char text[sizeof status_];
  snprintf(text, sizeof text, "%c %s", 'A' + button, gestureName(event));
  setStatus(text);  // every gesture shows, as the hardware check of button identity needs
  if (button == 0 && event == GestureEvent::SINGLE) {
    board::tone(880, 120);
  } else if (button == 0 && event == GestureEvent::HOLD) {
    brightFull_ = !brightFull_;
    const int level = brightFull_ ? 255 : int(AppConfig::DISPLAY_BRIGHTNESS);
    board::setBrightness(uint8_t(level));
    LOG_I("brightness %d", level);
  } else if (button == 1 && event == GestureEvent::SINGLE) {
    board::vibrate(true);
    vibrating_ = true;
    vibrateStart_ = now;
    LOG_I("vibrate");
  }
  return true;
}

void AboutPage::onTouch(int x, int y, uint32_t now) {
  (void)x; (void)y; (void)now;
  setStatus("TOUCH");
}

void AboutPage::update(uint32_t now) {
  if (vibrating_ && now - vibrateStart_ >= kVibrateMs) silence();
  if (refreshTimer_.due(now)) refresh();
}

// Battery and WiFi texts; the gauge is read here, not on every redraw check.
void AboutPage::refresh() {
  const int percent = board::batteryPercent();
  if (percent >= 0) snprintf(battery_, sizeof battery_, "BATTERY %d", percent);
  else strlcpy(battery_, "NO BATTERY", sizeof battery_);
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
  if (isSlot(slot, Ui::Slot::Project)) return AppConfig::PROJECT_NAME;
  if (isSlot(slot, Ui::Slot::Version)) return FIRMWARE_VERSION;
  if (isSlot(slot, Ui::Slot::Battery)) return battery_;
  if (isSlot(slot, Ui::Slot::Wifi)) return wifi_;
  if (isSlot(slot, Ui::Slot::Status)) return status_;
  return "";
}
#endif  // FEATURE_DISPLAY
