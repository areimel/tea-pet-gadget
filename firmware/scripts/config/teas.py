"""Validate teas.yaml and emit generated_teas.h (Teas::TEAS, Teas::TEA_COUNT)."""
import re

from config.core import ConfigError, cstr, fields, integer, is_printable
from config.sprites import c_array, in_file, read_yaml

FILE = "teas.yaml"
HEADER = "// Generated from teas.yaml. Edit that, not this file."
NAME_OK = re.compile(r"[A-Za-z0-9 ]+\Z")
MAX_TEAS, MAX_NAME, MAX_STEEPS, MAX_SECONDS = 32, 12, 20, 3600


def load_name(name, path):
    if (not isinstance(name, str) or not 1 <= len(name) <= MAX_NAME or not is_printable(name)
            or not name.strip() or not NAME_OK.match(name)):
        raise ConfigError(path, f"must be 1 to {MAX_NAME} characters: letters, digits and spaces, "
                                "not blank")
    return name


def load_tea(tea, index):
    path = f"teas[{index}]"
    tea = fields(tea, ["name", "temp_c", "steeps"], path)
    steeps = tea["steeps"]
    if not isinstance(steeps, list) or not 1 <= len(steeps) <= MAX_STEEPS:
        raise ConfigError(f"{path}.steeps", f"must be a list of 1 to {MAX_STEEPS} steep times in seconds")
    return {"name": load_name(tea["name"], f"{path}.name"),
            "temp": integer(tea["temp_c"], 40, 100, f"{path}.temp_c"),
            "steeps": [integer(s, 1, MAX_SECONDS, f"{path}.steeps[{i}]") for i, s in enumerate(steeps)]}


def load_teas(base):
    """Read and validate <base>/teas.yaml; returns a list of {name, temp, steeps}."""
    with in_file(FILE):
        data = fields(read_yaml(base, FILE), ["teas"], "")
        teas = data["teas"]
        if not isinstance(teas, list) or not 1 <= len(teas) <= MAX_TEAS:
            raise ConfigError("teas", f"must be a list of 1 to {MAX_TEAS} teas")
        loaded, seen = [], {}
        for i, tea in enumerate(teas):
            loaded.append(load_tea(tea, i))
            key = loaded[-1]["name"].lower()
            if key in seen:
                raise ConfigError(f"teas[{i}].name", f"duplicate of teas[{seen[key]}].name "
                                                     "(names are compared ignoring case)")
            seen[key] = i
    return loaded


def render_teas(base):
    """Validate `<base>/teas.yaml` and return the text of generated_teas.h."""
    teas = load_teas(base)
    lines = [HEADER, "#pragma once", '#include "Tea.h"', "", "namespace Teas {"]
    for i, t in enumerate(teas):
        lines += c_array("uint16_t", f"tea{i}_steeps", t["steeps"], 16)
    lines.append("inline constexpr TeaDef TEAS[] = {")
    lines += [f"    {{{cstr(t['name'])}, {t['temp']}, tea{i}_steeps, {len(t['steeps'])}}},"
              for i, t in enumerate(teas)]
    lines += ["};", f"inline constexpr uint8_t TEA_COUNT = {len(teas)};", "} // namespace Teas", ""]
    return "\n".join(lines)
