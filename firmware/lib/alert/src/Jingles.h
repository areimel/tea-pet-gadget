#pragma once
#include "StepPlayer.h"

// Alert sounds and patterns as data for StepPlayer. Pure: no hardware includes.
namespace jingles {

constexpr uint16_t G5 = 784;
constexpr uint16_t C5 = 523;
constexpr uint16_t E5 = 659;
constexpr uint16_t C6 = 1047;
constexpr uint16_t E6 = 1319;
constexpr uint16_t G6 = 1568;
constexpr uint16_t C7 = 2093;

// "Tea is ready": an upward arpeggio that resolves. Total 1500 ms, 9 notes.
inline constexpr Step TEA_READY[] = {
    {C5, 120}, {E5, 120}, {G5, 120}, {C6, 160}, {0, 60},
    {E6, 120}, {G6, 160}, {0, 60},   {C7, 580},
};
inline constexpr uint8_t TEA_READY_COUNT = sizeof(TEA_READY) / sizeof(TEA_READY[0]);

// Vibration: three pulses (value 1 = motor on). Total 1000 ms.
inline constexpr Step BUZZ[] = {{1, 180}, {0, 120}, {1, 180}, {0, 120}, {1, 400}};
inline constexpr uint8_t BUZZ_COUNT = sizeof(BUZZ) / sizeof(BUZZ[0]);

}  // namespace jingles
