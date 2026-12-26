"""ui: which theme under ui/themes/ the firmware shows. The id is checked against the
theme folders when the assets are generated (scripts/config/ui_emit.py)."""
from config.core import ConfigError, fields
from config.sprites import IDENT

KEY, REQUIRED, DEFAULT = "ui", False, {}


def validate(value, ctx):
    value = fields(value, [], KEY, ["theme"])
    theme = value.get("theme")
    if theme is not None and (not isinstance(theme, str) or not IDENT.match(theme)):
        raise ConfigError("ui.theme", "must be a theme folder name under ui/themes/ "
                                      "(lowercase letters, digits and _)")
    return {"theme": theme}


def emit(cfg, ctx):
    return []
