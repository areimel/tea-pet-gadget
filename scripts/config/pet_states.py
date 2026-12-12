"""The optional `states` block of pet.yaml: which animation and motion show each pet state.

The order of STATES is the numbering of `PetState` and the order of MOTIONS is the numbering of
`PetMotion` in lib/sprite/src/SpriteTypes.h. `state_asserts` emits static_asserts that tie the two,
so a list that drifts from the enum fails the firmware build."""
from config.core import ConfigError, fields

STATES = ["idle", "brewing", "almost_ready", "tea_ready", "session_done", "sleeping", "poked"]
MOTIONS = ["none", "hop", "pace"]


def camel(name):
    return "".join(part.capitalize() for part in name.split("_"))


def load_states(states, anim_names):
    """Validate the raw `states` value (None when absent). Returns len(STATES) entries, each None
    (state not defined, the firmware falls back to idle) or {"animation": index, "motion": name}."""
    result = [None] * len(STATES)
    if states is None:
        return result
    if not isinstance(states, dict):
        raise ConfigError("states", "must be a mapping of state name to {animation, motion}")
    for key, value in states.items():
        path = f"states.{key}"
        if key not in STATES:
            raise ConfigError(path, f"unknown state; the states are {', '.join(STATES)}")
        value = fields(value, ["animation"], path, ["motion"])
        anim = value["animation"]
        if not isinstance(anim, str) or anim not in anim_names:
            raise ConfigError(f"{path}.animation", f"unknown animation {anim!r}; "
                                                   f"this pet defines {', '.join(anim_names)}")
        motion = value.get("motion", "none")
        if motion not in MOTIONS:
            raise ConfigError(f"{path}.motion", f"must be one of {', '.join(MOTIONS)}")
        result[STATES.index(key)] = {"animation": anim_names.index(anim), "motion": motion}
    return result


def emit_states(pet_id, states):
    lines = [f"inline constexpr PetStateDef {pet_id}_states[] = {{"]
    for name, entry in zip(STATES, states):
        anim = "PET_ANIM_NONE" if entry is None else str(entry["animation"])
        motion = camel(entry["motion"] if entry else "none")
        lines.append(f"    {{{anim}, PetMotion::{motion}}},  // {name}")
    lines.append("};")
    return lines


def state_asserts():
    lines = [f'static_assert(uint8_t(PetState::{camel(n)}) == {i}, "pet state order");' for i, n in enumerate(STATES)]
    lines.append(f'static_assert(PET_STATE_COUNT == {len(STATES)}, "pet state count");')
    lines += [f'static_assert(uint8_t(PetMotion::{camel(n)}) == {i}, "pet motion order");' for i, n in enumerate(MOTIONS)]
    lines.append(f'static_assert(uint8_t(PetMotion::Count) == {len(MOTIONS)}, "pet motion count");')
    return lines
