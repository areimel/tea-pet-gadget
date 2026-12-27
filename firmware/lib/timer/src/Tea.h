#pragma once
#include <stdint.h>

// One tea preset, compiled in from teas.yaml (generated_teas.h: Teas::TEAS,
// Teas::TEA_COUNT). Pure data: no Arduino or hardware includes.
struct TeaDef {
  const char* name;       // shown to the user
  uint8_t tempC;          // water temperature in degrees Celsius
  const uint16_t* steeps; // steep durations in seconds, in order
  uint8_t steepCount;     // at least 1
};
