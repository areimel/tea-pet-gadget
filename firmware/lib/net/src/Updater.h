#pragma once
#include <stdint.h>

#if FEATURE_UPDATE
// Finds and installs official releases from the project's site. Network work runs in a
// background task, so the loop keeps going; everything here is called from the loop only.
namespace updater {
enum class State : uint8_t {
  Idle,           // not checked yet
  Checking,
  UpToDate,
  Available,      // available() names the release
  CheckFailed,
  Installing,     // received() of total(); success restarts the device
  InstallFailed,  // the running firmware is untouched
};

// baseUrl: the folder holding update.txt and the firmware, ending in '/'. Both strings must
// outlive the updater.
void begin(const char* baseUrl, const char* installedVersion, uint32_t checkIntervalMs);
// Every loop. Starts the periodic check, but not while `busy`.
void update(uint32_t now, bool busy);

bool check();    // look now; false when offline or already working
bool install();  // install available(); false when there is none, offline or already working

State state();
const char* available();  // newer release found, e.g. "v0.1.1"; "" when none. Kept during a later check
bool installing();
uint32_t received();
uint32_t total();
}  // namespace updater
#endif
