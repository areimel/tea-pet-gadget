#include "Board.h"
#if BOARD_DRIVER_M5
#include <M5Unified.h>
#include <esp_heap_caps.h>
#include <esp_image_format.h>
#include <esp_ota_ops.h>
#include <esp_system.h>
#include <esp_timer.h>
#include "Log.h"

namespace {
// M5GFX autodetect probes the board over I2C and may miss it on some resets, reporting
// another board with the wrong display, button and power mapping. A restart re-runs the probe; the counter survives it in RTC memory and
// bounds the retries so a genuinely different board still boots, with a warning.
constexpr uint32_t kRetryMagic = 0xB0A2D000;
constexpr uint32_t kMaxDetectRetries = 3;
RTC_NOINIT_ATTR uint32_t detectRetries;

void checkDetectedBoard() {
  const bool counting = (detectRetries & 0xFFFFFF00) == kRetryMagic;
  const uint32_t tries = counting ? (detectRetries & 0xFF) : 0;
  if (M5.getBoard() == m5::board_t::board_M5StopWatch) {
    if (tries) LOG_I("Stopwatch detected after %u restart(s)", unsigned(tries));
    detectRetries = 0;
    return;
  }
  LOG_W("expected Stopwatch, detected M5 board id %d", int(M5.getBoard()));
  if (tries >= kMaxDetectRetries) {
    detectRetries = 0;
    return;
  }
  detectRetries = kRetryMagic | (tries + 1);
  ESP.restart();
}
}  // namespace

namespace board {
void begin(uint8_t brightness) {
  auto cfg = M5.config();
  cfg.internal_spk = true;  // ES8311 + AW8737A via M5Unified's Stopwatch enable callback
  cfg.internal_mic = false;
  cfg.internal_imu = false;
  cfg.internal_rtc = false;
  cfg.output_power = false;
  M5.begin(cfg);
#if BOARD_HAS_DISPLAY
  M5.Display.setBrightness(brightness);
#else
  (void)brightness;
#endif
  M5.Speaker.setVolume(160);
  // Callers own debounce; M5Unified only supplies the current button state.
  M5.BtnA.setDebounceThresh(0);
  M5.BtnB.setDebounceThresh(0);
  checkDetectedBoard();
}

void update() { M5.update(); }
uint8_t buttonCount() { return 2; }

bool isPressed(uint8_t i) {
  return i == 0 ? M5.BtnA.isPressed() : i == 1 ? M5.BtnB.isPressed() : false;
}

int batteryPercent() {
  const int level = M5.Power.getBatteryLevel();
  return level > 100 ? 100 : level;
}

bool charging() { return M5.Power.isCharging() == m5::Power_Class::is_charging; }

bool touch(int16_t& x, int16_t& y) {
  if (M5.Touch.getCount() == 0) return false;
  const auto& t = M5.Touch.getDetail(0);
  if (!t.isPressed()) return false;
  x = t.x;
  y = t.y;
  return true;
}

void tone(uint16_t hz, uint16_t ms) { M5.Speaker.tone(hz, ms, -1, true); }
void stopTone() { M5.Speaker.stop(); }

// M5Unified drives the Stopwatch motor through IO expander PWM1 on IO9 (Power_Class.inl).
void vibrate(bool on) { M5.Power.setVibration(on ? 255 : 0); }

void setBrightness(uint8_t level) {
#if BOARD_HAS_DISPLAY
  M5.Display.setBrightness(level);
#else
  (void)level;
#endif
}

Health health() {
  Health h;
  h.freeHeap = heap_caps_get_free_size(MALLOC_CAP_INTERNAL | MALLOC_CAP_8BIT);
  h.minFreeHeap = heap_caps_get_minimum_free_size(MALLOC_CAP_INTERNAL | MALLOC_CAP_8BIT);
  h.largestBlock = heap_caps_get_largest_free_block(MALLOC_CAP_INTERNAL | MALLOC_CAP_8BIT);
  h.freePsram = heap_caps_get_free_size(MALLOC_CAP_SPIRAM);
  h.stackFree = uxTaskGetStackHighWaterMark(nullptr);  // bytes on ESP32 FreeRTOS
  h.uptimeS = uint32_t(esp_timer_get_time() / 1000000);
  return h;
}

DeviceInfo deviceInfo() {
  DeviceInfo d = {};
  d.chip = ESP.getChipModel();
  d.cpuMhz = ESP.getCpuFreqMHz();
  d.heapTotal = heap_caps_get_total_size(MALLOC_CAP_INTERNAL | MALLOC_CAP_8BIT);
  d.psramTotal = heap_caps_get_total_size(MALLOC_CAP_SPIRAM);
  d.flashTotal = ESP.getFlashChipSize();
  if (const esp_partition_t* app = esp_ota_get_running_partition()) {
    d.appTotal = app->size;
    // Not ESP.getSketchSize(): that hashes the whole image, which would stall the loop.
    const esp_partition_pos_t pos = {app->address, app->size};
    esp_image_metadata_t meta;
    if (esp_image_get_metadata(&pos, &meta) == ESP_OK) d.appUsed = meta.image_len;
  }
  return d;
}

// M5Unified reads the Stopwatch battery from the M5PM1 power chip (the board's PMIC); its failure
// value is 0, and there is no separate no-battery signal, so 0 means unreadable or absent.
int batteryMillivolts() { return M5.Power.getBatteryVoltage(); }

const char* resetReason() {
  switch (esp_reset_reason()) {
    case ESP_RST_POWERON: return "POWER ON";
    case ESP_RST_SW: return "RESTART";
    case ESP_RST_PANIC: return "CRASH";
    case ESP_RST_INT_WDT:
    case ESP_RST_TASK_WDT:
    case ESP_RST_WDT: return "WATCHDOG";
    case ESP_RST_BROWNOUT: return "LOW POWER";
    case ESP_RST_USB: return "USB";
    case ESP_RST_DEEPSLEEP: return "SLEEP";
    default: return "OTHER";
  }
}

bool i2cPresent(uint8_t address) { return M5.In_I2C.scanID(address); }

#if BOARD_HAS_DISPLAY
M5GFX& display() { return M5.Display; }
#endif
}  // namespace board
#endif  // BOARD_DRIVER_M5
