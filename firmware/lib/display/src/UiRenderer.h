#pragma once
#if FEATURE_DISPLAY
#include <stdint.h>

#include "Animation.h"
#include "ButtonHints.h"
#include "Display.h"
#include "UiLayout.h"
#include "UiTypes.h"

// Supplies the current text of a value slot (Ui::Slot). May return nullptr (drawn as "").
// The pointer only has to stay valid until the call returns; the renderer copies it, except for
// a Qr element's slot: its text is longer than TEXT_LEN, so the renderer keeps the pointer and
// the text must be constant (valid and unchanged) while the screen is shown.
struct UiSlotSource {
  virtual const char* slotText(uint8_t slot) = 0;
};

// Draws any UiScreen of a UiTheme, with the theme's global layout (button labels and notice)
// over it, onto the Display canvas. Drawing only: no input logic,
// no layout of its own (positions, colours and text all come from the data), no heap
// allocation after begin(). Safe to call before begin() or with no screen shown.
// Dirty-rectangle redraw: see UiRenderer.cpp. Everything here is compiled but its
// on-screen result is not yet observed on hardware.
class UiRenderer {
 public:
  static constexpr int MAX_ELEMENTS = 16;  // elements per screen; extras are ignored
  static constexpr int TEXT_LEN = 24;      // bytes per remembered text, including the NUL

  struct Stats {
    uint32_t frames, avgUs, maxUs;
  };

  // Selects the theme and active pet and starts the pet's idle animation.
  void begin(Display& display, const UiTheme& theme, const PetDef& pet, uint32_t nowMs);
  // Changes the active pet (plays its idle animation); the next update() redraws everything.
  void setPet(const PetDef& pet, uint32_t nowMs);
  // What the global layout says about the buttons; drawn by the next show() or update().
  void setHints(const ButtonHints& hints);
  // Draws `screen` completely and pushes the whole canvas once. Focus = first Button.
  // `movedElement` (if not -1) is drawn at offset (dx, dy) from the start, as if
  // setElementOffset() had been called before the first draw.
  void show(const UiScreen& screen, UiSlotSource& src, uint32_t nowMs, int movedElement = -1, int dx = 0,
            int dy = 0);
  // Redraws and pushes only the rectangles of elements whose content changed.
  void update(UiSlotSource& src, uint32_t nowMs);

  // Plays animation `animationIndex` of the active pet from its start. Out of range is ignored.
  void playAnimation(uint8_t animationIndex, uint32_t nowMs);
  uint8_t animation() const { return anim_; }
  // Moves every Pet element by (dx, dy) canvas pixels from its theme position (a motion such
  // as a hop); drawn on the next update(). (0, 0) is the theme position.
  void setPetOffset(int dx, int dy);
  // Moves element `elementIndex` of the shown screen by (dx, dy) canvas pixels from its theme
  // position (any type; a slide-in, for example); drawn on the next update(). Clamped to
  // +-512, so a sprite can start wholly off the canvas (it is clipped). An index outside the
  // shown screen is ignored. show() resets every such offset to 0. It adds to setPetOffset for
  // a Pet. Only the drawing moves: a Button's touch area stays at its theme position.
  void setElementOffset(int elementIndex, int dx, int dy);
  // Element index of the focused Button, or -1; the change is drawn on the next update().
  void setFocus(int elementIndex);
  int focus() const { return focus_; }
  const UiScreen* screen() const { return screen_; }

  Stats takeStats();  // update() calls that drew something since the last call, then reset

 private:
  bool ready() const { return display_ && display_->ok() && theme_ && pet_ && screen_; }
  int count() const;
  UiRect rectOf(int i) const;         // where element i is now (includes its offset)
  int offsetX(int i) const;           // total offset wanted for element i: its own plus the pet's
  int offsetY(int i) const;
  UiRect drawnRectOf(int i) const;    // where element i was last drawn
  void fetch(UiSlotSource& src, uint32_t nowMs);
  bool changed(int i) const;
  void record(int i);
  void drawAll();
  void redraw(const UiRect& r);
  void restoreBackground(const UiRect& r);
  void drawElement(int i);
  void drawText(const UiElement& e, const FontDef& f, const char* text);
  void drawButton(const UiElement& e, int i);
  void drawSprite(const UiSprite& sp, const UiRect& target, int scale);
  // The global layout, UiRendererOverlay.cpp. Item 0..UI_LABELS-1 is a button label, the
  // rest are the notice lines.
  static constexpr int OVERLAYS = UI_LABELS + UI_NOTICE_LINES;
  UiRect overlayRect(int k) const;
  bool overlayChanged(int k) const;
  void recordOverlay(int k);
  void drawOverlay(int k, const UiRect& clip);
  void drawLabel(const UiButtonLabel& label, const char* text, const UiRect& clip);

  Display* display_ = nullptr;
  const UiTheme* theme_ = nullptr;
  const PetDef* pet_ = nullptr;
  const UiScreen* screen_ = nullptr;
  AnimationPlayer player_;
  uint8_t anim_ = 0;
  int focus_ = -1;
  bool needFull_ = false;
  uint8_t curFrame_ = 0;
  int8_t petDx_ = 0, petDy_ = 0;             // Pet elements: offset wanted now; survives show()
  int16_t elemDx_[MAX_ELEMENTS] = {};        // offset wanted per element (setElementOffset)
  int16_t elemDy_[MAX_ELEMENTS] = {};
  int16_t drawnDx_[MAX_ELEMENTS] = {};       // total offset each element was last drawn with
  int16_t drawnDy_[MAX_ELEMENTS] = {};
  char cur_[MAX_ELEMENTS][TEXT_LEN] = {};    // text each element should show now
  char drawn_[MAX_ELEMENTS][TEXT_LEN] = {};  // text each element was last drawn with
  const char* qrText_[MAX_ELEMENTS] = {};    // Qr: the slot's text, not copied; reset by show()
  uint8_t drawnFrame_[MAX_ELEMENTS] = {};    // Pet: frame last drawn
  bool drawnFocus_[MAX_ELEMENTS] = {};       // Button: focus state last drawn
  char hint_[OVERLAYS][HINT_NOTICE_CHARS + 1] = {};       // text each overlay item should show now
  char drawnHint_[OVERLAYS][HINT_NOTICE_CHARS + 1] = {};  // text it was last drawn with
  uint32_t frames_ = 0, totalUs_ = 0, maxUs_ = 0;
};
#endif  // FEATURE_DISPLAY
