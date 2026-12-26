// Wiring only: board -> gestures -> App (pages drawn by the theme renderer), plus the serial
// logs, WiFi provisioning over Improv Serial and optional OTA. Pages: src/screens/.
#include <Arduino.h>

#include "Board.h"
#include "BootGuard.h"
#include "Chord.h"
#include "Controls.h"
#include "Every.h"
#include "Gesture.h"
#include "GestureName.h"
#include "Log.h"
#include "generated_config.h"
#if FEATURE_WIFI
#include "Net.h"
#endif
#if FEATURE_UPDATE
#include "Updater.h"
#endif
#if FEATURE_DISPLAY
#include "Display.h"
#include "App.h"
#include "generated_assets.h"
#endif

namespace {
constexpr uint8_t kMaxButtons = 2;  // A and B

struct Button {
  Gesture gesture{AppConfig::DEBOUNCE_MS, AppConfig::DOUBLE_CLICK_MS, AppConfig::LONG_PRESS_MS};
  bool wasPressed = false;
} buttons[kMaxButtons];
Chord chord;  // A and B together: the Start Menu
uint8_t buttonCount = 0;
Every batteryTimer(30000);
Every healthTimer(60000);
constexpr uint32_t kLoopPaceMs = 5;  // loop period; gesture debounce is 25 ms, M5Unified polls touch at most every 4 ms
bool touching = false;
#if FEATURE_DISPLAY
Display display;
App app;
Every statsTimer(5000);
#endif

// Logs finger down/up with panel coordinates; the app gets the finger-down edge.
// `now` is the loop's one clock reading: input and app.update() must share it, or the app's
// timers see time run backwards (a log line between two millis() calls takes milliseconds).
void updateTouch(uint32_t now) {
  int16_t x = 0, y = 0;
  const bool down = board::touch(x, y);
  const bool edge = down && !touching;
  if (edge) LOG_I("touch x=%d y=%d", x, y);
  if (!down && touching) LOG_I("touch up");
  touching = down;
#if FEATURE_DISPLAY
  if (edge) app.onTouch(x, y, now);
#endif
}

// Logs a button's down and up edges.
void logEdges(uint8_t i) {
  Button& b = buttons[i];
  const bool pressed = b.gesture.pressed();
  if (pressed == b.wasPressed) return;
  b.wasPressed = pressed;
  LOG_I("button %c %s", 'A' + i, pressed ? "down" : "up");
}

// A gesture means what controlFor() says it means; the app decides what that does here.
void onButton(uint8_t i, GestureEvent event, uint32_t now) {
  if (event == GestureEvent::NONE) return;
  LOG_I("button %c %s", 'A' + i, gestureName(event));
#if FEATURE_DISPLAY
  app.onControl(controlFor(i, event), now);
#else
  (void)now;
#endif
}

// One tick of both buttons. The gestures update first, then the chord: when A and B are down
// together, and until both are up again, the gestures are cancelled and their events dropped,
// so neither also fires its own control.
void updateButtons(uint32_t now) {
  GestureEvent events[kMaxButtons] = {};
  for (uint8_t i = 0; i < buttonCount; ++i) {
    events[i] = buttons[i].gesture.update(board::isPressed(i), now);
    logEdges(i);
  }
  const bool fired = buttonCount == kMaxButtons && chord.update(buttons[0].gesture, buttons[1].gesture);
  if (chord.latched()) {
    for (Button& b : buttons) b.gesture.cancel();
    if (!fired) return;
    LOG_I("buttons A+B");
#if FEATURE_DISPLAY
    app.onControl(Control::Home, now);
#endif
    return;
  }
  for (uint8_t i = 0; i < buttonCount; ++i) onButton(i, events[i], now);
}

void readBattery() {
  const int percent = board::batteryPercent();
  if (percent >= 0) LOG_I("battery %d%% charging=%d", percent, board::charging());
}

// One line a minute so a long run shows leaks, fragmentation or stack growth in the log.
void logHealth() {
  const board::Health h = board::health();
  LOG_I("health: up %us heap free %u min %u largest %u psram %u stack free %u", unsigned(h.uptimeS),
        unsigned(h.freeHeap), unsigned(h.minFreeHeap), unsigned(h.largestBlock), unsigned(h.freePsram),
        unsigned(h.stackFree));
}

#if FEATURE_DISPLAY
void refreshScreen(uint32_t now) {
  app.update(now);
  if (!statsTimer.due(now)) return;
  const UiRenderer::Stats s = app.takeStats();
  if (s.frames) LOG_I("scene: %u redraws, avg %u us, max %u us", unsigned(s.frames), unsigned(s.avgUs), unsigned(s.maxUs));
}
#endif

#if FEATURE_OTA
bool otaStarted = false;  // set by the start hook; still set after updateOta() only if the transfer failed
// Runs inside updateOta() as a transfer begins; the loop does not run until it fails or restarts.
void onOtaStart() {
  otaStarted = true;
#if FEATURE_DISPLAY
  app.showUpdating(millis());  // stops the motor and tone (the loop that times them out does not run) and says UPDATING
#else
  board::vibrate(false);
  board::stopTone();
#endif
}
#if FEATURE_DISPLAY
void onOtaProgress(uint32_t done, uint32_t total) { app.updateProgress(millis(), done, total); }
#endif
#endif

#if FEATURE_UPDATE
bool installShown = false;

void resetGestures(uint32_t now);

// A release installs in the background while this shows its progress and drops all input.
// Returns true while that lasts. Success restarts the device; a failure goes back to the page.
bool updateInstall(uint32_t now) {
  updater::update(now, app.busy() || bootguard::onTrial());
  if (updater::installing()) {
    if (!installShown) app.showUpdating(now);
    installShown = true;
    app.updateProgress(now, updater::received(), updater::total());
    return true;
  }
  if (installShown) {
    installShown = false;
    resetGestures(now);
    app.resume(now);
  }
  return false;
}
#endif

void resetGestures(uint32_t now) {
  for (uint8_t i = 0; i < buttonCount; ++i) {
    buttons[i].gesture.setAssigned(i == 0, true);  // only A has a double click; B's click fires at once
    buttons[i].gesture.reset(board::isPressed(i), now);
    buttons[i].wasPressed = false;
  }
  chord.reset();
}
}  // namespace

void setup() {
  Serial.begin(115200);  // never wait for a USB serial host
  // A host that is attached but not reading would otherwise stall each log line for up to 20 x 100 ms
  // (HWCDC::write). Now at most 20 x 5 ms; output is dropped, not queued, past that.
  Serial.setTxTimeoutMs(5);
  board::begin(AppConfig::DISPLAY_BRIGHTNESS);
  buttonCount = board::buttonCount() < kMaxButtons ? board::buttonCount() : kMaxButtons;
  LOG_I("%s %s on %s (%u buttons)", AppConfig::PROJECT_NAME, FIRMWARE_VERSION, BOARD_LABEL, board::buttonCount());
#if FEATURE_DISPLAY
  display.begin(board::display(), AppConfig::DISPLAY_BRIGHTNESS);
  app.begin(display, Assets::THEMES[Assets::ACTIVE_THEME], Assets::PETS[0], AppConfig::DISPLAY_BRIGHTNESS, millis());
  LOG_I("pet %s (%s): %u animations, %u frames", Assets::PETS[0].name, Assets::PETS[0].id,
        unsigned(Assets::PETS[0].animationCount), unsigned(Assets::PETS[0].sheet.frameCount));
#endif
#if FEATURE_WIFI
  net::beginWifi(AppConfig::WIFI_HOSTNAME, AppConfig::DEV_WIFI_SSID, AppConfig::DEV_WIFI_PASSWORD);
  net::beginImprov(AppConfig::PROJECT_NAME, FIRMWARE_VERSION, ESP.getChipModel(), AppConfig::PROJECT_NAME);
#endif
#if FEATURE_OTA
  net::beginOta(AppConfig::WIFI_HOSTNAME, AppConfig::OTA_PASSWORD, onOtaStart);
#if FEATURE_DISPLAY
  net::onOtaProgress(onOtaProgress);
#endif
#endif
#if FEATURE_UPDATE
  updater::begin(AppConfig::UPDATE_URL, FIRMWARE_VERSION, AppConfig::UPDATE_CHECK_MS);
#endif
  board::update();
  resetGestures(millis());
  batteryTimer.due(millis());  // first reading happens here, the next one 30 s later
  readBattery();
  healthTimer.due(millis());
  logHealth();
  bootguard::begin();
}

void loop() {
#if FEATURE_OTA
  if (!bootguard::onTrial()) net::updateOta();  // a transfer runs inline; success restarts, so returning after a start means it failed
  if (otaStarted) {
    otaStarted = false;
    board::update();
    resetGestures(millis());  // input during the transfer is discarded
#if FEATURE_DISPLAY
    app.resume(millis());  // the previous page again
#endif
  }
#endif
  board::update();
  const uint32_t now = millis();
#if FEATURE_UPDATE
  if (updateInstall(now)) {
    delay(kLoopPaceMs);
    return;
  }
#endif
#if FEATURE_WIFI
  net::updateWifi(now);
  net::updateImprov();
#endif
  updateButtons(now);
  updateTouch(now);
  if (batteryTimer.due(now)) readBattery();
  if (healthTimer.due(now)) logHealth();
#if FEATURE_DISPLAY
  refreshScreen(now);
  bootguard::update(now, display.ok());
#else
  bootguard::update(now, true);
#endif
  delay(kLoopPaceMs);
}
