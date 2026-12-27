#pragma once
#include <stdint.h>

// New firmware that arrived over WiFi is on trial until it has shown it works. While on trial
// the loop watchdog runs, so a hang restarts the device; any restart during the trial makes the
// bootloader go back to the previous firmware. A USB flash is never on trial.
namespace bootguard {
void begin();                              // end of setup()
void update(uint32_t now, bool healthy);   // every loop; ends the trial after 10 s of healthy loops
bool onTrial();                            // do not start anything that blocks the loop for seconds
}  // namespace bootguard
