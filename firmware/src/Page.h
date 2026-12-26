#pragma once
#if FEATURE_DISPLAY
#include <stdint.h>

#include "ButtonHints.h"
#include "Controls.h"
#include "SpriteTypes.h"
#include "UiRenderer.h"
#include "generated_assets.h"

// A page is a controller for one or more theme screens: it supplies the text of the screen's
// value slots and reacts to input. No drawing calls and no coordinates here: where things are
// on screen is ui/themes/<id>/theme.yaml, drawn by the generic UiRenderer.
//
// The buttons mean the same everywhere. Global (the app, not a page): hold B is Back (onBack()),
// A+B together is Home (the Start Menu). Per screen: A is the main action (onPrimary()), B moves
// to the next item (onNext()), double-click A is the one extra action (onExtra()).

enum class PageId : uint8_t { Menu, Timer, TeaPicker, Demo, About, Count };

// How a page asks the app to switch pages. The switch happens after the current callback
// returns, so a page may call it from anywhere and then just return.
class PageHost {
 public:
  virtual void open(PageId id) = 0;
};

// What a page needs from the app. The pet is the active pet; it is set before any page runs.
struct PageContext {
  UiRenderer& renderer;
  PageHost& host;
  const PetDef* pet = nullptr;
  uint8_t tea = 0;  // index of the selected tea in Teas::TEAS; shared by the timer pages
  bool asleep = false;  // no input for a while: the screen is dimmed and the pet should sleep
};

// NVS namespace of the remembered choices (the tea, mute).
constexpr const char* kSettingsNamespace = "teapet";

// True when `slot` (as the renderer passes it) is `which`.
inline bool isSlot(uint8_t slot, Ui::Slot which) { return slot == uint8_t(which); }

class Page : public UiSlotSource {
 public:
  // The theme screen this page wants shown now. The app calls renderer.show() whenever it
  // changes (and when the page is entered), so a page may switch screens by returning another.
  virtual Ui::Screen screen() const = 0;

  // What each button does now, for the labels and notice every screen shares. Read on every
  // update, so it may follow the page's state; keep it in step with onPrimary(), onNext(),
  // onExtra() and onBack(). The app fills in what it handles itself: OPEN / NEXT on screens with
  // buttons, and Go Back for hold B and the A+B line on every page but the Start Menu.
  virtual ButtonHints hints() const { return {}; }

  virtual void enter(uint32_t now) { (void)now; }  // became the current page
  virtual void leave(uint32_t now) { (void)now; }  // about to stop being current; switch outputs off
  // A: the screen's main action. Return true to consume it; otherwise the app opens the
  // focused button on screens with buttons.
  virtual bool onPrimary(uint32_t now) { (void)now; return false; }
  // B: the next item. Return true to consume it; otherwise the app moves the focus to the next
  // button, wrapping, on screens with buttons.
  virtual bool onNext(uint32_t now) { (void)now; return false; }
  // Double-click A: the screen's one extra action, if it has one.
  virtual void onExtra(uint32_t now) { (void)now; }
  // A button element was opened (focused + A, or tapped). Return true when the page handled
  // the action itself; otherwise the app maps OpenTimer/OpenDemo/OpenAbout/Back to pages.
  virtual bool onAction(Ui::Action action, uint32_t now) {
    (void)action; (void)now;
    return false;
  }
  // Hold B (Back). Return true when handled (for example ending a running session and staying
  // on the page, or going up to another page); false lets the app go to the Start Menu.
  virtual bool onBack(uint32_t now) { (void)now; return false; }
  // A tap that hit no button, in canvas pixels, on the finger-down edge only.
  virtual void onTouch(int x, int y, uint32_t now) { (void)x; (void)y; (void)now; }
  virtual void update(uint32_t now) { (void)now; }  // every loop tick while current
  // True while the page must stay bright and awake (a countdown or an alert): the app does
  // not dim the screen or put the pet to sleep while this holds.
  virtual bool busy() const { return false; }
  virtual void silence() {}                          // outputs back to normal (OTA starting, or the screen about to dim)

  // Text of a slot; "" for slots the page does not own (never nullptr). At most 20 characters.
  const char* slotText(uint8_t slot) override {
    (void)slot;
    return "";
  }
};
#endif  // FEATURE_DISPLAY
