"""updates: devices fetch official releases from the project's website (no secret needed)."""
import re

from config.core import ConfigError, boolean, cstr, fields, integer

KEY, REQUIRED = "updates", False
DEFAULT = {"enabled": False, "check_hours": 24}
MAX_URL = 160
# scheme://host[:port][/path...]: no credentials, whitespace, query, fragment, quotes or trailing slash.
URL = {"https": re.compile(r"^https://[A-Za-z0-9.-]+(:\d{1,5})?(/[A-Za-z0-9._~%/+-]*[A-Za-z0-9._~%+-])?$"),
       "http": re.compile(r"^http://[A-Za-z0-9.-]+(:\d{1,5})?(/[A-Za-z0-9._~%/+-]*[A-Za-z0-9._~%+-])?$")}


def check_url(value, path, schemes=("https",)):
    """Return `value` if it is an allowed base URL (a folder, no trailing slash), else raise."""
    if (not isinstance(value, str) or len(value) > MAX_URL
            or not any(URL[s].match(value) for s in schemes)):
        raise ConfigError(path, f"must be a {' or '.join(s + '://' for s in schemes)} folder URL of at most "
                                f"{MAX_URL} characters, with no trailing slash, query, fragment, spaces or credentials")
    return value


def validate(value, ctx):
    value = fields(value, [], KEY, ["enabled", "url", "check_hours"])
    enabled = boolean(value.get("enabled", False), "updates.enabled")
    if enabled and "url" not in value:
        raise ConfigError("updates.url", "required when updates.enabled is true")
    url = check_url(value["url"], "updates.url") if "url" in value else None
    hours = integer(value.get("check_hours", DEFAULT["check_hours"]), 1, 168, "updates.check_hours")
    dev_url = ctx.secrets.get("update_url")
    if dev_url:
        dev_url = check_url(dev_url, "secrets.yaml.update_url", ("https", "http"))
    return {"enabled": enabled, "url": dev_url or url, "check_hours": hours}


def features(cfg, ctx):
    # generate_config.render also requires FEATURE_WIFI and FEATURE_DISPLAY before keeping this on.
    return {"FEATURE_UPDATE": cfg["enabled"]}


def emit(cfg, ctx):
    if not ctx.features.get("FEATURE_UPDATE"):
        return []
    return ["#if FEATURE_UPDATE",
            f"constexpr const char* UPDATE_URL = {cstr(cfg['url'] + '/' + ctx.board_id + '/')};",
            f"constexpr uint32_t UPDATE_CHECK_MS = {cfg['check_hours'] * 3600000};",
            "#endif"]
