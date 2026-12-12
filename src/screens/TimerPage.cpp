#include "TimerPage.h"
#if FEATURE_DISPLAY

const char* TimerPage::slotText(uint8_t slot) {
  if (isSlot(slot, Ui::Slot::TeaName) || isSlot(slot, Ui::Slot::PetName)) return ctx_.pet->name;
  if (isSlot(slot, Ui::Slot::Status)) return "COMING SOON";
  return "";
}
#endif  // FEATURE_DISPLAY
