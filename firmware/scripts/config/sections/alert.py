"""alert: how often and how many times the tea-ready alert plays."""
from config.core import fields, integer

KEY, REQUIRED = "alert", False
INCLUDES = ["<stdint.h>"]
DEFAULT = {"repeat_s": 15, "plays": 3}


def validate(value, ctx):
    value = fields(value, [], KEY, DEFAULT)
    value = {**DEFAULT, **value}
    return {"repeat_s": integer(value["repeat_s"], 5, 600, "alert.repeat_s"),
            "plays": integer(value["plays"], 1, 20, "alert.plays")}


def emit(cfg, ctx):
    return [f"constexpr uint32_t ALERT_REPEAT_MS = {cfg['repeat_s'] * 1000};",
            f"constexpr uint8_t ALERT_PLAYS = {cfg['plays']};"]
