#pragma once
#if FEATURE_DISPLAY
#include <stdint.h>

// The About update view (Ui::Screen::AboutUpdate): what is installed, the newest release found
// and the state of the check: A checks again, double A installs a release that is known. Split
// out of AboutPage like SelfTest. Without FEATURE_UPDATE it only says UPDATES OFF and does
// nothing.
class UpdateView {
 public:
  // The view was opened: starts a check unless a job is running. When the device is offline the
  // check is retried once, when WiFi connects while the view stays open.
  void enter(uint32_t now);
  void update(uint32_t now);  // every tick; refreshes the texts and runs that one retry
  bool canCheck() const;    // A: look for a release (not while checking or installing)
  bool canInstall() const;  // double A: a release is known and nothing is running
  void check();             // does what canCheck() allows
  void install();           // does what canInstall() allows

  const char* newText() const { return new_; }  // NEW V0.1.1, or empty
  const char* status() const { return status_; }

  // For the Start Menu: UPDATE V0.1.1 when a newer release is known, else empty.
  static void hintText(char* out, unsigned n);

 private:
  void refresh();

  bool retry_ = false;      // a check is wanted as soon as WiFi connects
  bool wasOnline_ = false;  // WiFi state at the last update, to see the connect edge
  bool batteryLow_ = false; // the last install was refused for the battery
  char new_[20] = "", status_[20] = "";
};
#endif  // FEATURE_DISPLAY
