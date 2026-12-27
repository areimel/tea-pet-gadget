#pragma once
#include <stdint.h>
#include "SpriteTypes.h"
#include "Session.h"

// Pure mapping from the tea session to what the pet does. No Arduino or hardware
// includes; host-tested.
namespace petstate {

// `almostReady` only matters while Steeping (Session keeps it set after SteepDone).
// `asleep` only matters while nothing is running (Idle, Paused, Between).
inline PetState of(SessionState session, bool almostReady, bool asleep) {
  switch (session) {
    case SessionState::Steeping: return almostReady ? PetState::AlmostReady : PetState::Brewing;
    case SessionState::SteepDone: return PetState::TeaReady;
    case SessionState::Done: return PetState::SessionDone;
    default: return asleep ? PetState::Sleeping : PetState::Idle;
  }
}

inline bool valid(const PetDef& pet, const PetStateDef& d) {
  return d.animation != PET_ANIM_NONE && d.animation < pet.animationCount;
}

// A state the pet does not define (or defines badly) falls back to idle's entry,
// then to the pet's idle animation with no motion.
inline PetStateDef resolve(const PetDef& pet, PetState state) {
  if (pet.states) {
    uint8_t i = uint8_t(state);
    if (i < PET_STATE_COUNT && valid(pet, pet.states[i])) return pet.states[i];
    const PetStateDef& idle = pet.states[uint8_t(PetState::Idle)];
    if (valid(pet, idle)) return idle;
  }
  return PetStateDef{pet.idle, PetMotion::None};
}

inline const char* name(PetState s) {
  switch (s) {
    case PetState::Idle: return "idle";
    case PetState::Brewing: return "brewing";
    case PetState::AlmostReady: return "almost_ready";
    case PetState::TeaReady: return "tea_ready";
    case PetState::SessionDone: return "session_done";
    case PetState::Sleeping: return "sleeping";
    case PetState::Poked: return "poked";
    default: return "?";
  }
}

}  // namespace petstate
