#include "Updater.h"

#if FEATURE_WIFI && FEATURE_UPDATE
#include <Arduino.h>
#include <HTTPClient.h>
#include <NetworkClientSecure.h>
#include <SHA2Builder.h>
#include <Update.h>
#include <WiFi.h>

#include <atomic>
#include <memory>
#include <new>

#include "Log.h"
#include "UpdateRelease.h"
#include "UpdateSchedule.h"
#include "UpdateVersion.h"

// One short-lived task does one job (a check or an install) and reports through `result`.
// `found` belongs to the task while a job runs and to the loop otherwise.
namespace {
constexpr uint32_t kTaskStack = 12288;  // a TLS handshake needs most of it; the spare is logged
constexpr size_t kMaxInfo = 512;        // update.txt
constexpr size_t kChunk = 4096;
constexpr uint32_t kStallMs = 15000;    // give up when no data arrives for this long
constexpr uint16_t kHttpTimeoutMs = 10000;

enum class Result : uint8_t { Pending, Newer, NotNewer, Failed };

const char* base = "";
const char* installed = "";
update::CheckSchedule schedule(0);
updater::State current = updater::State::Idle;
bool working = false, installJob = false;
char newest[sizeof(update::Release::version)] = "";

update::Release found;
std::atomic<Result> result{Result::Pending};
std::atomic<uint32_t> got{0}, expected{0};

// One HTTP GET with a known length. HTTPS checks the server against the built-in root
// certificates; plain http:// is only possible in a development build (secrets.yaml update_url).
class Download {
 public:
  bool open(const char* file) {
    const String url = String(base) + file;
    if (url.startsWith("https://")) {
      auto* tls = new (std::nothrow) NetworkClientSecure();
      if (tls) tls->useBuiltinCACertBundle();
      client_.reset(tls);
    } else {
      client_.reset(new (std::nothrow) NetworkClient());
    }
    if (!client_) return false;
    http_.setReuse(false);
    http_.setConnectTimeout(kHttpTimeoutMs);
    http_.setTimeout(kHttpTimeoutMs);
    if (!http_.begin(*client_, url)) return false;
    const int code = http_.GET();
    if (code != HTTP_CODE_OK) LOG_E("update: %s: http %d", file, code);
    return code == HTTP_CODE_OK;
  }
  int size() { return http_.getSize(); }

  // Reads up to n bytes; 0 when the server went quiet or closed the connection.
  size_t read(uint8_t* out, size_t n) {
    NetworkClient& in = http_.getStream();
    const uint32_t since = millis();
    while (millis() - since < kStallMs) {
      const int waiting = in.available();
      if (waiting > 0) {
        const int r = in.read(out, size_t(waiting) < n ? size_t(waiting) : n);
        if (r > 0) return size_t(r);
      } else if (!in.connected()) {
        return 0;
      }
      delay(2);
    }
    return 0;
  }
  ~Download() { http_.end(); }

 private:
  std::unique_ptr<NetworkClient> client_;  // declared first: outlives http_
  HTTPClient http_;
};

bool fetchRelease(update::Release& out) {
  Download d;
  if (!d.open("update.txt")) return false;
  const int size = d.size();
  char text[kMaxInfo];
  if (size <= 0 || size_t(size) > sizeof text) return false;
  size_t have = 0;
  while (have < size_t(size)) {
    const size_t r = d.read(reinterpret_cast<uint8_t*>(text) + have, size - have);
    if (!r) return false;
    have += r;
  }
  if (update::parseRelease(text, have, out)) return true;
  LOG_E("update: update.txt is not valid");
  return false;
}

// Writes the spare app slot. The device only switches to it in Update.end(), after the checks.
bool writeFirmware(const update::Release& release) {
  Download d;
  if (!d.open(release.file)) return false;
  if (d.size() < 0 || uint32_t(d.size()) != release.size) {
    LOG_E("update: size %d, expected %u", d.size(), unsigned(release.size));
    return false;
  }
  std::unique_ptr<uint8_t[]> buffer(new (std::nothrow) uint8_t[kChunk]);
  if (!buffer || !Update.begin(release.size, U_FLASH)) return false;
  SHA256Builder hash;
  hash.begin();
  uint32_t done = 0;
  while (done < release.size) {
    const size_t left = release.size - done;
    const size_t r = d.read(buffer.get(), left < kChunk ? left : kChunk);
    if (!r || Update.write(buffer.get(), r) != r) {
      LOG_E("update: stopped at %u of %u", unsigned(done), unsigned(release.size));
      Update.abort();
      return false;
    }
    hash.add(buffer.get(), r);
    done += r;
    got = done;
  }
  hash.calculate();
  if (!hash.toString().equalsIgnoreCase(release.sha256)) {
    LOG_E("update: checksum does not match");
    Update.abort();
    return false;
  }
  if (Update.end()) return true;
  LOG_E("update: %s", Update.errorString());
  return false;
}

Result runJob(bool install) {
  if (!fetchRelease(found)) return Result::Failed;
  if (!update::newer(found.version, installed)) return Result::NotNewer;
  if (!install) return Result::Newer;
  LOG_I("update: installing %s", found.version);
  expected = found.size;
  if (!writeFirmware(found)) return Result::Failed;
  LOG_I("update: done, restarting");
  delay(500);
  ESP.restart();
  return Result::Failed;  // not reached
}

void task(void* arg) {
  const Result r = runJob(arg != nullptr);
  LOG_I("update: task stack free %u", unsigned(uxTaskGetStackHighWaterMark(nullptr)));
  result = r;
  vTaskDelete(nullptr);
}

bool start(bool install) {
  if (working || WiFi.status() != WL_CONNECTED) return false;
  result = Result::Pending;
  got = 0;
  expected = 0;
  // Core 0: the loop and the screen run on core 1.
  if (xTaskCreatePinnedToCore(task, "update", kTaskStack, install ? &found : nullptr, 1, nullptr, 0) != pdPASS) {
    LOG_E("update: no memory for the task");
    return false;
  }
  working = true;
  installJob = install;
  current = install ? updater::State::Installing : updater::State::Checking;
  return true;
}

void finish(Result r, uint32_t now) {
  using updater::State;
  working = false;
  schedule.finished(now, r != Result::Failed);
  if (r == Result::Newer) {
    strlcpy(newest, found.version, sizeof newest);
    current = State::Available;
    LOG_I("update: %s available", newest);
  } else if (r == Result::NotNewer) {
    newest[0] = '\0';
    current = State::UpToDate;
    LOG_I("update: up to date");
  } else {
    current = installJob ? State::InstallFailed : State::CheckFailed;
    LOG_I("update: %s failed", installJob ? "install" : "check");
  }
}
}  // namespace

namespace updater {

void begin(const char* baseUrl, const char* installedVersion, uint32_t checkIntervalMs) {
  base = baseUrl;
  installed = installedVersion;
  schedule = update::CheckSchedule(checkIntervalMs);
}

void update(uint32_t now, bool busy) {
  if (working) {
    const Result r = result;
    if (r != Result::Pending) finish(r, now);
    return;
  }
  if (schedule.due(now, WiFi.status() == WL_CONNECTED, busy) && !start(false)) schedule.finished(now, false);
}

bool check() { return start(false); }
bool install() { return newest[0] && start(true); }

State state() { return current; }
const char* available() { return newest; }
bool installing() { return current == State::Installing; }
uint32_t received() { return got; }
uint32_t total() { return expected; }

}  // namespace updater
#endif
