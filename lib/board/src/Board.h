#pragma once
#include <Arduino.h>

#if BOARD_HAS_DISPLAY
#include <M5GFX.h>
#endif

// Hardware abstraction for the M5Stack Stopwatch (BOARD_DRIVER_M5, from boards/boards.yaml).
// Nothing here blocks on USB serial.
namespace board {
void begin(uint8_t brightness);  // M5.begin; brightness ignored without a display
void update();                   // poll buttons (M5.update)
uint8_t buttonCount();
bool isPressed(uint8_t i);       // false for an out-of-range index
int batteryPercent();            // -1 when the board has no battery gauge
bool charging();
bool touch(int16_t& x, int16_t& y);  // true while a finger is down; panel coordinates
void tone(uint16_t hz, uint16_t ms);  // non-blocking; replaces any tone in progress
void stopTone();
void vibrate(bool on);               // motor on/off; callers own the timing
void setBrightness(uint8_t level);   // 0-255; no-op without a display

// Memory and uptime numbers for the periodic health log line. Bytes unless noted.
struct Health {
  uint32_t freeHeap;      // free internal heap now
  uint32_t minFreeHeap;   // lowest free internal heap since boot
  uint32_t largestBlock;  // largest single allocatable internal block (fragmentation)
  uint32_t freePsram;     // free PSRAM, 0 when there is none
  uint32_t stackFree;     // calling task's stack high-water mark: least free stack ever
  uint32_t uptimeS;       // seconds since boot, from a 64-bit timer (no millis() rollover)
};
Health health();  // call from the loop task so stackFree describes it

// Fixed facts about the chip and the running image, for the About page. Bytes unless noted.
struct DeviceInfo {
  const char* chip;      // e.g. "ESP32-S3"
  uint32_t cpuMhz;       // CPU clock
  uint32_t heapTotal;    // internal heap, same flags as Health::freeHeap (used = total - free)
  uint32_t psramTotal;   // PSRAM, same flags as Health::freePsram; 0 when there is none
  uint32_t flashTotal;   // the fitted flash chip
  uint32_t appUsed;      // size of the running image
  uint32_t appTotal;     // size of the partition the image runs from
};
DeviceInfo deviceInfo();  // reads the image headers from flash: call once per page visit, not per frame

int batteryMillivolts();  // battery voltage in mV; 0 when it cannot be read (no battery or no reply)

// Why the chip last started: "POWER ON", "RESTART", "CRASH", "WATCHDOG", "LOW POWER", "USB",
// "SLEEP" or "OTHER" (at most 9 characters, capitals).
const char* resetReason();

// True when a device acknowledges at this 7-bit address on the internal I2C bus. Call from the
// loop task only. A presence check: it reads no data.
bool i2cPresent(uint8_t address);

#if BOARD_HAS_DISPLAY
M5GFX& display();
#endif
}  // namespace board
