"""idle: how long without input (and no tea running) before the screen dims."""
from config.core import fields, integer

KEY, REQUIRED = "idle", False
INCLUDES = ["<stdint.h>"]
DEFAULT = {"timeout_s": 60, "dim_brightness": 8}


def validate(value, ctx):
    value = fields(value, [], KEY, DEFAULT)
    value = {**DEFAULT, **value}
    return {"timeout_s": integer(value["timeout_s"], 10, 3600, "idle.timeout_s"),
            "dim_brightness": integer(value["dim_brightness"], 1, 255, "idle.dim_brightness")}


def emit(cfg, ctx):
    return [f"constexpr uint32_t IDLE_TIMEOUT_MS = {cfg['timeout_s'] * 1000};",
            f"constexpr uint8_t IDLE_DIM_BRIGHTNESS = {cfg['dim_brightness']};"]
