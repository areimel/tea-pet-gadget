#pragma once
#if FEATURE_DISPLAY
#include <stdint.h>

#include "Display.h"
#include "Page.h"
#include "UiRenderer.h"
#include "screens/AboutPage.h"
#include "screens/DemoPage.h"
#include "screens/MenuPage.h"
#include "screens/TeaPickerPage.h"
#include "screens/TimerPage.h"

// The UI controller: owns the renderer and the pages, tracks the current page, and routes
// gestures, taps and button actions. Wiring between input and pages only: no drawing, no
// layout (that is the theme).
//
// Buttons: long B goes to the page's onBack(), else back to the Start Menu. Any other
// gesture goes to the page first; if it does not consume it, then on a screen with button
// elements B (single) moves the focus to the next button, wrapping, and A (single) opens
// the focused one. A tap on a button element focuses and opens it.
class App : public PageHost {
 public:
  App();
  void begin(Display& display, const UiTheme& theme, const PetDef& pet, uint32_t now);
  void onGesture(uint8_t button, GestureEvent event, uint32_t now);
  void onTouch(int16_t panelX, int16_t panelY, uint32_t now);  // call on the finger-down edge only
  void update(uint32_t now);  // pages, page switches, redraws
  // A firmware transfer is starting: stop motor and tone, draw the updating screen once.
  void showUpdating(uint32_t now);
  void resume(uint32_t now);  // the transfer failed: show the previous page again
  UiRenderer::Stats takeStats() { return renderer_.takeStats(); }

  void open(PageId id) override { pending_ = id; hasPending_ = true; }  // applied after the callback

 private:
  void switchTo(PageId id, uint32_t now);
  void applyPending(uint32_t now);
  void showScreen(uint32_t now);
  void act(uint8_t action, uint32_t now);
  void openFocused(uint32_t now);
  void moveFocus();
  const UiScreen* screen() const;

  const UiTheme* theme_ = nullptr;
  UiRenderer renderer_;
  PageContext ctx_;
  MenuPage menu_;
  TimerPage timer_;
  TeaPickerPage picker_;
  DemoPage demo_;
  AboutPage about_;
  Page* pages_[uint8_t(PageId::Count)];
  PageId current_ = PageId::Menu;
  PageId pending_ = PageId::Menu;
  bool hasPending_ = false;
  Ui::Screen shown_ = Ui::Screen::Count;  // Count: nothing shown yet, or a redraw is due
  int savedFocus_ = -1;
};
#endif  // FEATURE_DISPLAY
