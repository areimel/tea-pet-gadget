#include "TeaPickerPage.h"
#if FEATURE_DISPLAY
#include "Log.h"
#include "Settings.h"
#include "TimerText.h"
#include "generated_teas.h"

namespace {
constexpr const char* kKey = "tea";

void logTea(uint8_t index) {
  LOG_I("timer: tea %s (%u/%u)", Teas::TEAS[index].name, unsigned(index) + 1, unsigned(Teas::TEA_COUNT));
}
}  // namespace

uint8_t TeaPickerPage::load() {
  Settings settings(kSettingsNamespace);
  uint8_t index = settings.getU8(kKey, 0);
  if (index >= Teas::TEA_COUNT) index = 0;
  logTea(index);
  return index;
}

ButtonHints TeaPickerPage::hints() const {
  ButtonHints h;
  h.a.click = "PICK";
  h.b.click = "NEXT";
  h.b.hold = "Go Back";
  return h;
}

void TeaPickerPage::enter(uint32_t now) {
  (void)now;
  view_ = ctx_.tea < Teas::TEA_COUNT ? ctx_.tea : 0;
}

bool TeaPickerPage::onGesture(uint8_t button, GestureEvent event, uint32_t now) {
  (void)now;
  if (event != GestureEvent::SINGLE) return false;
  if (button == 1) {
    view_ = uint8_t((view_ + 1) % Teas::TEA_COUNT);
    return true;
  }
  if (button != 0) return false;
  if (view_ != ctx_.tea) {  // write only when the choice changes
    ctx_.tea = view_;
    Settings(kSettingsNamespace).putU8(kKey, view_);
  }
  logTea(view_);
  ctx_.host.open(PageId::Timer);
  return true;
}

bool TeaPickerPage::onBack(uint32_t now) {
  (void)now;
  ctx_.host.open(PageId::Timer);
  return true;
}

const char* TeaPickerPage::slotText(uint8_t slot) {
  const TeaDef& tea = Teas::TEAS[view_];
  if (isSlot(slot, Ui::Slot::TeaName)) return tea.name;
  if (isSlot(slot, Ui::Slot::TeaTemp)) {
    timertext::temp(temp_, sizeof temp_, tea.tempC);
    return temp_;
  }
  if (isSlot(slot, Ui::Slot::TeaSteeps)) {
    timertext::steeps(steeps_, sizeof steeps_, tea.steepCount);
    return steeps_;
  }
  if (isSlot(slot, Ui::Slot::TeaIndex)) {
    timertext::position(index_, sizeof index_, uint8_t(view_ + 1), Teas::TEA_COUNT);
    return index_;
  }
  return "";
}
#endif  // FEATURE_DISPLAY
