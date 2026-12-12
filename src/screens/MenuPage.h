#pragma once
#if FEATURE_DISPLAY
#include "Page.h"

// Start Menu (Ui::Screen::Menu). Focus movement and opening are the app's generic button
// behaviour, so this page only names its screen.
class MenuPage : public Page {
 public:
  Ui::Screen screen() const override { return Ui::Screen::Menu; }
};
#endif  // FEATURE_DISPLAY
