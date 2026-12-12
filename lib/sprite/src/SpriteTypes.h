#pragma once
#include <stdint.h>

// Plain data layouts for compiled-in art. The build step (scripts/config) writes
// constants of these types into generated_assets.h; firmware only reads them.
// Pure: no Arduino or hardware includes, so host tests can use them.

// Palette-indexed pixels. `palette` holds RGB565 colours; in a SpriteSheet index 0
// is transparent, in an Image every index is opaque.
struct SpriteSheet {
  const uint8_t* pixels;    // frameCount frames, each frameW * frameH bytes, row-major
  const uint16_t* palette;  // paletteSize RGB565 entries
  uint16_t frameW, frameH;
  uint16_t frameCount;  // only the frames some animation uses are stored
  uint16_t paletteSize;
};

struct Image {
  const uint8_t* pixels;  // w * h bytes, row-major
  const uint16_t* palette;
  uint16_t w, h;
  uint16_t paletteSize;
};

struct AnimationDef {
  const char* name;       // lowercase identifier from pet.yaml, e.g. "cheer"
  const uint8_t* frames;  // indexes into SpriteSheet frames, in play order
  uint8_t frameCount;     // at least 1
  uint8_t fps;            // at least 1
  bool loop;              // false: hold the last frame when finished
};

struct PetDef {
  const char* id;    // folder name under pets/
  const char* name;  // shown to the user
  SpriteSheet sheet;
  uint8_t scale;  // canvas pixels per sprite pixel
  Image background;
  const AnimationDef* animations;
  uint8_t animationCount;
  uint8_t idle;  // index into animations; every pet defines `idle`
};

// Fixed-cell bitmap font. Glyph i draws the character chars[i].
struct FontDef {
  const uint8_t* bits;  // glyphCount glyphs; each is cellH rows of ceil(cellW / 8) bytes, MSB = leftmost pixel
  const char* chars;    // glyphCount characters, NUL-terminated
  uint8_t cellW, cellH;
  uint8_t glyphCount;
};
