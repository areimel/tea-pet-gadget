#include "UpdateView.h"
#if FEATURE_DISPLAY
#include <stdio.h>
#include <string.h>

#include "Board.h"
#include "InstallGate.h"
#include "Log.h"
#if FEATURE_UPDATE
#include "Net.h"
#include "Updater.h"
#endif

#if FEATURE_UPDATE
namespace {
bool online() { return net::wifiState() == WifiState::Connected; }

// The text of the release the updater offers; "" when there is none.
bool known() { return updater::available()[0] != '\0'; }
bool working() {
  return updater::state() == updater::State::Checking || updater::state() == updater::State::Installing;
}
}  // namespace

void UpdateView::enter(uint32_t now) {
  (void)now;
  batteryLow_ = false;
  wasOnline_ = online();
  retry_ = false;
  if (!working() && !updater::check()) retry_ = true;  // offline: try again when WiFi connects
  refresh();
}

void UpdateView::update(uint32_t now) {
  (void)now;
  const bool on = online();
  if (retry_ && on && !wasOnline_ && !working()) {
    retry_ = false;
    updater::check();
  }
  wasOnline_ = on;
  refresh();
}

bool UpdateView::canCheck() const { return !working(); }
bool UpdateView::canInstall() const { return !working() && known(); }

void UpdateView::check() {
  if (!canCheck()) return;
  batteryLow_ = false;
  if (!updater::check()) retry_ = true;  // offline: try again when WiFi connects
  refresh();
}

void UpdateView::install() {
  if (!canInstall()) return;
  batteryLow_ = false;
  if (!installgate::allowed(board::batteryPercent(), board::charging())) {
    batteryLow_ = true;
    LOG_I("update: install refused, battery %d", board::batteryPercent());
  } else {
    LOG_I("update: install %s", updater::available());
    updater::install();
  }
  refresh();
}

void UpdateView::refresh() {
  new_[0] = '\0';
  if (known()) snprintf(new_, sizeof new_, "NEW %s", updater::available());
  const char* s;
  switch (updater::state()) {
    case updater::State::Checking: s = "CHECKING"; break;
    case updater::State::UpToDate: s = "UP TO DATE"; break;
    case updater::State::Available: s = "UPDATE READY"; break;
    case updater::State::Installing: s = "INSTALLING"; break;
    case updater::State::InstallFailed: s = "INSTALL FAILED"; break;
    case updater::State::CheckFailed: s = online() ? "CHECK FAILED" : "NO WIFI"; break;
    default: s = online() ? "NOT CHECKED" : "NO WIFI"; break;
  }
  if (batteryLow_ && known() && !working()) s = "BATTERY TOO LOW";
  strlcpy(status_, s, sizeof status_);
}

void UpdateView::hintText(char* out, unsigned n) {
  out[0] = '\0';
  if (known() && updater::state() != updater::State::Installing) {
    snprintf(out, n, "UPDATE %s", updater::available());
  }
}

#else  // no updater: the view only says so

void UpdateView::enter(uint32_t now) { (void)now; refresh(); }
void UpdateView::update(uint32_t now) { (void)now; }
bool UpdateView::canCheck() const { return false; }
bool UpdateView::canInstall() const { return false; }
void UpdateView::check() {}
void UpdateView::install() {}
void UpdateView::refresh() { strlcpy(status_, "UPDATES OFF", sizeof status_); }
void UpdateView::hintText(char* out, unsigned n) { (void)n; out[0] = '\0'; }
#endif  // FEATURE_UPDATE
#endif  // FEATURE_DISPLAY
