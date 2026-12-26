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

// What the pet is doing. The order is the index into PetDef::states and must match
// STATES in scripts/config/pet_states.py (the generated header static_asserts it).
enum class PetState : uint8_t { Idle, Brewing, AlmostReady, TeaReady, SessionDone, Sleeping, Poked, Count };
constexpr uint8_t PET_STATE_COUNT = uint8_t(PetState::Count);
constexpr uint8_t PET_ANIM_NONE = 255;  // PetStateDef::animation: the pet does not define this state

// A movement of the whole pet on top of its animation (lib/pet/src/PetMotion.h).
enum class PetMotion : uint8_t { None, Hop, Pace, Count };

// How a pet shows one PetState, from the `states` block of pet.yaml.
struct PetStateDef {
  uint8_t animation;  // index into PetDef::animations, or PET_ANIM_NONE
  PetMotion motion;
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
  const PetStateDef* states;  // PET_STATE_COUNT entries indexed by PetState; never nullptr in generated data
};

// Fixed-cell bitmap font. Glyph i draws the character chars[i].
struct FontDef {
  const uint8_t* bits;  // glyphCount glyphs; each is cellH rows of ceil(cellW / 8) bytes, MSB = leftmost pixel
  const char* chars;    // glyphCount characters, NUL-terminated
  uint8_t cellW, cellH;
  uint8_t glyphCount;
};
