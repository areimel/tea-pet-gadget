// Boot app: shows a boot screen, logs button presses and gestures, provisions WiFi over
// Improv Serial and optionally accepts OTA updates.
#include <Arduino.h>

#include "Board.h"
#include "Every.h"
#include "Gesture.h"
#include "Log.h"
#include "generated_config.h"
#if FEATURE_WIFI
#include "Net.h"
#endif
#if FEATURE_DISPLAY
#include "BootScreen.h"
#include "Display.h"
#endif

namespace {
constexpr uint8_t kMaxButtons = 2;  // A and B

struct Button {
  Gesture gesture{AppConfig::DEBOUNCE_MS, AppConfig::DOUBLE_CLICK_MS, AppConfig::LONG_PRESS_MS};
  bool wasPressed = false;
} buttons[kMaxButtons];
uint8_t buttonCount = 0;
Every batteryTimer(30000);
constexpr uint32_t kVibrateMs = 150;
bool vibrating = false;
uint32_t vibrateStart = 0;
bool brightFull = false;  // A long press toggles between the configured level and 255
bool touching = false;
#if FEATURE_DISPLAY
Display display;
BootModel shown;
BootModel current;
#endif

const char* gestureName(GestureEvent e) {
  return e == GestureEvent::SINGLE ? "single" : e == GestureEvent::DOUBLE ? "double" : "long";
}

// Hardware self-test: A single = beep, A long = brightness toggle, B single = buzz.
void selfTest(uint8_t i, GestureEvent event) {
  if (i == 0 && event == GestureEvent::SINGLE) {
    board::tone(880, 120);
  } else if (i == 0 && event == GestureEvent::HOLD) {
    brightFull = !brightFull;
    board::setBrightness(brightFull ? 255 : AppConfig::DISPLAY_BRIGHTNESS);
    LOG_I("brightness %d", brightFull ? 255 : int(AppConfig::DISPLAY_BRIGHTNESS));
  } else if (i == 1 && event == GestureEvent::SINGLE) {
    board::vibrate(true);
    vibrating = true;
    vibrateStart = millis();
    LOG_I("vibrate");
  }
}

void updateSelfTest(uint32_t now) {
  if (vibrating && now - vibrateStart >= kVibrateMs) {
    board::vibrate(false);
    vibrating = false;
  }
  int16_t x = 0, y = 0;
  const bool down = board::touch(x, y);
  if (down && !touching) LOG_I("touch x=%d y=%d", x, y);
  if (!down && touching) LOG_I("touch up");
  touching = down;
#if FEATURE_DISPLAY
  current.touching = down;
  if (down) {
    current.hasTouch = true;
    current.tx = x;
    current.ty = y;
  }
#endif
}

void onButton(uint8_t i, GestureEvent event) {
  Button& b = buttons[i];
  const bool pressed = b.gesture.pressed();
  if (pressed != b.wasPressed) {
    b.wasPressed = pressed;
    LOG_I("button %c %s", 'A' + i, pressed ? "down" : "up");
#if FEATURE_DISPLAY
    current.held[i] = pressed;
#endif
  }
  if (event == GestureEvent::NONE) return;
  LOG_I("button %c %s", 'A' + i, gestureName(event));
#if FEATURE_DISPLAY
  snprintf(current.last, sizeof current.last, "%c %s", 'A' + i, gestureName(event));
#endif
  selfTest(i, event);
}

void readBattery() {
  const int percent = board::batteryPercent();
  if (percent >= 0) LOG_I("battery %d%% charging=%d", percent, board::charging());
}

#if FEATURE_DISPLAY
void refreshScreen() {
  if (current != shown) drawBoot(display, shown = current);
}
#endif

#if FEATURE_OTA
bool otaStarted = false;  // set by the start hook; still set after updateOta() only if the transfer failed
// Runs inside updateOta() as a transfer begins; the loop does not run until it fails or restarts.
void onOtaStart() {
  otaStarted = true;
#if FEATURE_DISPLAY
  current.updating = true;
  refreshScreen();
#endif
}
#endif

void resetGestures(uint32_t now) {
  for (uint8_t i = 0; i < buttonCount; ++i) {
    buttons[i].gesture.setAssigned(true, true);  // detect double and long presses too
    buttons[i].gesture.reset(board::isPressed(i), now);
    buttons[i].wasPressed = false;
  }
}
}  // namespace

void setup() {
  Serial.begin(115200);  // never wait for a USB serial host
  board::begin(AppConfig::DISPLAY_BRIGHTNESS);
  buttonCount = board::buttonCount() < kMaxButtons ? board::buttonCount() : kMaxButtons;
  LOG_I("%s %s on %s (%u buttons)", AppConfig::PROJECT_NAME, FIRMWARE_VERSION, BOARD_LABEL, board::buttonCount());
#if FEATURE_DISPLAY
  display.begin(board::display(), AppConfig::DISPLAY_BRIGHTNESS);
  refreshScreen();
#endif
#if FEATURE_WIFI
  net::beginWifi(AppConfig::WIFI_HOSTNAME, AppConfig::DEV_WIFI_SSID, AppConfig::DEV_WIFI_PASSWORD);
  net::beginImprov(AppConfig::PROJECT_NAME, FIRMWARE_VERSION, ESP.getChipModel(), AppConfig::PROJECT_NAME);
#endif
#if FEATURE_OTA
  net::beginOta(AppConfig::WIFI_HOSTNAME, AppConfig::OTA_PASSWORD, onOtaStart);
#endif
  board::update();
  resetGestures(millis());
  batteryTimer.due(millis());  // first reading happens here, the next one 30 s later
  readBattery();
}

void loop() {
#if FEATURE_OTA
  net::updateOta();  // a transfer runs inline; success restarts, so returning after a start means it failed
  if (otaStarted) {
    otaStarted = false;
    board::update();
    resetGestures(millis());  // input during the transfer is discarded
#if FEATURE_DISPLAY
    current.updating = false;
#endif
  }
#endif
  board::update();
  const uint32_t now = millis();
#if FEATURE_WIFI
  net::updateWifi(now);
  net::updateImprov();
#endif
  for (uint8_t i = 0; i < buttonCount; ++i) {
    const GestureEvent event = buttons[i].gesture.update(board::isPressed(i), now);
    onButton(i, event);
  }
  updateSelfTest(now);
  if (batteryTimer.due(now)) readBattery();
#if FEATURE_DISPLAY
  refreshScreen();
#endif
  delay(1);
}
