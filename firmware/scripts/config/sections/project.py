"""project: name shown in the UI, serial log and installer page; the website the About QR code opens."""
from config.core import ConfigError, cstr, fields, is_printable
from config.sections.updates import check_url

KEY, REQUIRED, DEFAULT = "project", True, None
MAX_NAME = 32
# The About page shows the website as a QR code of version 3 (29 modules, drawn 3 px each); at
# error correction L that version holds 53 bytes, and a longer address would need a bigger code.
MAX_WEBSITE = 53


def _text(value, path, limit):
    if not isinstance(value, str) or len(value) > limit:
        raise ConfigError(path, f"must be text of at most {limit} characters")
    return value


def validate(value, ctx):
    value = fields(value, ["name", "website"], KEY, ["tagline", "description"])
    name = value["name"]
    if not isinstance(name, str) or not 1 <= len(name.strip()) <= MAX_NAME or not is_printable(name):
        raise ConfigError("project.name", f"must be 1-{MAX_NAME} printable ASCII characters")
    website = check_url(value["website"], "project.website")
    if len(website) > MAX_WEBSITE:
        raise ConfigError("project.website", f"must be at most {MAX_WEBSITE} characters (the QR code holds no more)")
    return {"name": name.strip(), "website": website,
            "tagline": _text(value.get("tagline", ""), "project.tagline", 120),
            "description": _text(value.get("description", ""), "project.description", 500)}


def emit(cfg, ctx):
    return [f"constexpr const char* PROJECT_NAME = {cstr(cfg['name'])};",
            f"constexpr const char* WEBSITE = {cstr(cfg['website'])};"]
