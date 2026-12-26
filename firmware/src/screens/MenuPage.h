#pragma once
#if FEATURE_DISPLAY
#include "Page.h"
#include "UpdateView.h"

// Start Menu (Ui::Screen::Menu). Focus movement and opening are the app's generic button
// behaviour, so this page names its screen and supplies the update hint (empty unless a newer
// release is known).
class MenuPage : public Page {
 public:
  Ui::Screen screen() const override { return Ui::Screen::Menu; }
  const char* slotText(uint8_t slot) override {
    if (!isSlot(slot, Ui::Slot::UpdateHint)) return "";
    UpdateView::hintText(hint_, sizeof hint_);
    return hint_;
  }

 private:
  char hint_[20] = "";
};
#endif  // FEATURE_DISPLAY
