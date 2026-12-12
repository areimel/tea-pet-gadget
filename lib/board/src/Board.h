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
#if BOARD_HAS_DISPLAY
M5GFX& display();
#endif
}  // namespace board
