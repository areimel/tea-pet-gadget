#include "BootGuard.h"

#include <Arduino.h>
#include <esp_ota_ops.h>

#include "Log.h"

// Overrides the framework's weak hook, which would otherwise accept new firmware before setup().
extern "C" bool verifyRollbackLater() { return true; }

namespace {
constexpr uint32_t kTrialMs = 10000;
bool trial = false;
uint32_t startedMs = 0;
}  // namespace

namespace bootguard {

void begin() {
  esp_ota_img_states_t state;
  trial = esp_ota_get_state_partition(esp_ota_get_running_partition(), &state) == ESP_OK &&
          state == ESP_OTA_IMG_PENDING_VERIFY;
  if (!trial) return;
  startedMs = millis();
  enableLoopWDT();
  LOG_I("boot: new firmware on trial");
}

void update(uint32_t now, bool healthy) {
  if (!trial) return;
  if (!healthy) {
    startedMs = now;
    return;
  }
  if (now - startedMs < kTrialMs) return;
  trial = false;
  disableLoopWDT();
  if (esp_ota_mark_app_valid_cancel_rollback() == ESP_OK) LOG_I("boot: new firmware accepted");
  else LOG_E("boot: could not accept the new firmware");
}

bool onTrial() { return trial; }

}  // namespace bootguard
