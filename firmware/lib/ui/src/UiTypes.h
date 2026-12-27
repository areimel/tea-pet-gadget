#pragma once
#include <stdint.h>

#include "SpriteTypes.h"

// Plain data layouts for a compiled-in UI theme. The build step (scripts/config/ui*.py)
// validates ui/themes/<id>/theme.yaml and writes constants of these types into
// generated_assets.h; firmware only reads them. Pure: no Arduino or hardware includes.
//
// Screens, value slots and actions are numbered by the contract in
// scripts/config/ui_contract.py, which also emits the matching enums (Ui::Screen,
// Ui::Slot, Ui::Action). The types here carry them as plain uint8_t.

constexpr uint8_t UI_NONE = 255;  // "no style / sprite / slot / action"

enum class UiElementType : uint8_t { Text, Pet, Sprite, Button, Qr };
enum class UiAlign : uint8_t { Left, Center, Right };

struct UiRect {
  int16_t x, y, w, h;  // canvas pixels, top-left origin
};

struct UiTextStyle {
  uint16_t color;    // RGB565
  uint16_t outline;  // RGB565; used when hasOutline
  bool hasOutline;   // one text-scale pixel on every side
  uint8_t scale;     // integer font scale, at least 1
};

// A theme image. Index 0 of the sheet's palette is transparent. When any border is
// non-zero the sprite is a nine-slice: the corners keep their size, the edges and the
// centre are tiled to fill the element's rectangle.
struct UiSprite {
  SpriteSheet sheet;  // frameCount is 1 for a single image
  uint8_t left, top, right, bottom;
};

struct UiElement {
  UiElementType type;
  // Text, Sprite, Button, Qr: the rectangle the element owns, worked out at build time
  // (for Text it already includes the reserved width and the outline margin).
  // Pet: (x, y) is the bottom-centre anchor and w, h are 0; the rectangle depends on
  // the active pet and comes from uilayout::rect().
  UiRect rect;
  UiAlign align;        // Text and Button label: placement inside rect
  uint8_t style;        // Text, Button: index into UiTheme::styles; else UI_NONE
  uint8_t sprite;       // Sprite, Button: index into UiTheme::sprites; else UI_NONE
  uint8_t focusSprite;  // Button: sprite drawn while it has the focus
  const char* text;     // literal text or button label; nullptr when `slot` supplies it
  uint8_t slot;         // Ui::Slot whose current value is the text; UI_NONE for a literal.
                        // Qr: the slot's text is the content of the code, and must be constant
  uint8_t action;       // Button: Ui::Action sent when opened; else UI_NONE
  uint8_t scale;        // Pet: 0 means the pet's own scale. Sprite: integer scale
};

struct UiScreen {
  const UiElement* elements;  // drawn in order; later elements are on top
  uint8_t count;
  bool petBackground;  // true: the active pet's background image; false: bgColor
  uint16_t bgColor;    // RGB565
};

constexpr uint8_t UI_LABELS = 2;        // button A, button B
constexpr uint8_t UI_NOTICE_LINES = 2;

// The label beside a physical button: text bent along the rim (ArcText.h), read clockwise.
struct UiButtonLabel {
  int16_t angle;  // centre of the text, degrees clockwise from 12 o'clock
  uint8_t style;  // index into UiTheme::styles; always scale 1
  UiRect rect;    // everything the widest allowed label can touch, outline included
};

// What every screen shares, drawn over its elements. The text is not theme data: it comes
// from the page's ButtonHints (ButtonHints.h).
struct UiGlobalLayout {
  int16_t radius;                  // of the labels' baseline, from the screen centre
  UiButtonLabel labels[UI_LABELS];
  FontDef noticeFont;              // often a smaller one than UiTheme::font
  UiElement notice[UI_NOTICE_LINES];  // Text elements without text or slot, top line first
};

struct UiTheme {
  const char* id;    // folder name under ui/themes/
  const char* name;  // shown to the user
  FontDef font;
  const UiTextStyle* styles;
  uint8_t styleCount;
  const UiSprite* sprites;
  uint8_t spriteCount;
  const UiScreen* screens;  // indexed by Ui::Screen; every theme defines every screen
  uint8_t screenCount;
  UiGlobalLayout layout;
};
