#pragma once
#if FEATURE_DISPLAY
#include <stdint.h>

#include "Display.h"
#include "IdleTimer.h"
#include "Page.h"
#include "TitlePlayer.h"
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
// Buttons arrive as controls (lib/input Controls.h). Back (hold B) goes to the page's onBack(),
// else to the Start Menu. Home (A+B) goes to the Start Menu from anywhere; leaving the page
// ends what it runs. Primary (A) and Next (B) go to the page first; if it does not consume
// them, then on a screen with button elements Next moves the focus to the next button,
// wrapping, and Primary opens the focused one. Extra (double A) goes to the page. A tap on a
// button element focuses and opens it.
//
// Idle: after config.yaml `idle.timeout_s` with no input, and while the page is not busy(), the
// screen dims to `idle.dim_brightness` and PageContext::asleep is set (the pet sleeps). The
// control or touch that wakes it is not passed on to the page.
//
// Title sequence: when the build has title cards (title-sequence.yaml), begin() plays them
// (TitlePlayer, on the title theme) before the Start Menu. A press or touch skips to the next
// card and is passed to no page. When the timeline reaches the reveal, the real theme and the
// Start Menu are shown and the player keeps fading the backlight up over them; idle dimming
// waits until it has finished. busy() is true meanwhile, and showUpdating() ends it at once.
class App : public PageHost {
 public:
  App();
  void begin(Display& display, const UiTheme& theme, const PetDef& pet, uint8_t brightness, uint32_t now);
  void onControl(Control control, uint32_t now);  // any completed press, even an unassigned one, wakes
  void onTouch(int16_t panelX, int16_t panelY, uint32_t now);  // call on the finger-down edge only
  void update(uint32_t now);  // pages, page switches, redraws
  // A firmware transfer is starting: stop motor and tone, draw the updating screen.
  void showUpdating(uint32_t now);
  // During a transfer, in place of update(): how far it is, in bytes. Keeps the screen awake.
  void updateProgress(uint32_t now, uint32_t done, uint32_t total);
  bool busy() const { return title_.active() || pages_[uint8_t(current_)]->busy(); }
  void resume(uint32_t now);  // the transfer failed: show the previous page again
  UiRenderer::Stats takeStats() { return renderer_.takeStats(); }

  void open(PageId id) override { pending_ = id; hasPending_ = true; }  // applied after the callback

 private:
  // The updating screen's only value; the page behind it is not asked for anything.
  struct UpdatingSlots : UiSlotSource {
    char progress[16] = "";
    const char* slotText(uint8_t slot) override { return isSlot(slot, Ui::Slot::Progress) ? progress : ""; }
  };

  void enterMenu(uint32_t now);  // real theme, Start Menu shown; the title (if any) is over
  void switchTo(PageId id, uint32_t now);
  void applyPending(uint32_t now);
  void showScreen(uint32_t now);
  ButtonHints hints() const;  // the page's, plus the generic button behaviour
  void act(uint8_t action, uint32_t now);
  void openFocused(uint32_t now);
  void moveFocus();
  bool wake(uint32_t now);  // input arrived: true when it only woke the screen (consume it)
  void setAsleep(bool asleep);
  const UiScreen* screen() const;

  const UiTheme* theme_ = nullptr;
  Display* display_ = nullptr;
  TitlePlayer title_;
  bool menuUp_ = false;  // the real theme and a page screen are in the renderer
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
  UpdatingSlots updating_;
  IdleTimer idle_;
  uint8_t brightness_ = 0;  // the awake brightness, from begin()
};
#endif  // FEATURE_DISPLAY
