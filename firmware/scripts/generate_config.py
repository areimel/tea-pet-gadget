"""Validate config.yaml and compile it into the firmware's generated header.

Sections live in scripts/config/sections (plus an optional `schema:` module), so
firmware never parses key names, text, or labels.
"""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from config.boards import load_boards, render_board, select_board  # noqa: E402
from config.pets import render_assets  # noqa: E402
from config.teas import render_teas  # noqa: E402
from config.core import (  # noqa: E402
    ConfigError, Context, fields, load_secrets, load_sections, load_yaml, write_if_changed,
)
import yaml  # noqa: E402

# (feature, the feature it needs, warning when dropped)
GATES = [("FEATURE_OTA", "FEATURE_WIFI", "OTA disabled: wifi.enabled is false"),
         ("FEATURE_UPDATE", "FEATURE_WIFI", "updates disabled: wifi.enabled is false"),
         ("FEATURE_UPDATE", "FEATURE_DISPLAY", "updates disabled: no display")]
HEADER = "// Generated from config.yaml. Edit YAML, not this file."


def validate_section(module, data, ctx):
    """The validated value of one config.yaml section (its default when absent)."""
    if module.KEY not in data and module.REQUIRED:
        raise ConfigError(module.KEY, "missing required section")
    return module.validate(data.get(module.KEY, module.DEFAULT), ctx)


def section_features(module, cfg, ctx):
    return getattr(module, "features", lambda c, x: {})(cfg, ctx)


def apply_gates(features, ctx):
    """Drop each feature whose prerequisite is off, with a warning."""
    for flag, needs, warning in GATES:
        if features.get(flag) and not features.get(needs):
            features[flag] = False
            ctx.warnings.append(warning)


def render(data, ctx, base=Path(".")):
    """Return (header text, {FEATURE_*: bool}) for validated `data`."""
    modules = load_sections(data, base)
    fields(data, [], "", [m.KEY for m in modules] + ["schema"])
    features, validated = {}, []
    for module in modules:
        cfg = validate_section(module, data, ctx)
        validated.append((module, cfg))
        features.update(section_features(module, cfg, ctx))
    apply_gates(features, ctx)
    ctx.features = features
    includes = sorted({inc for m, _ in validated for inc in getattr(m, "INCLUDES", ())})
    lines = [HEADER, "#pragma once", *[f"#include {inc}" for inc in includes], "",
             "namespace AppConfig {"]
    for module, cfg in validated:
        lines += module.emit(cfg, ctx)
    lines += ["} // namespace AppConfig", ""]
    return "\n".join(lines), features


def generate(source, destination, ctx):
    """Render `source` into `destination` and the pet, theme, tea and board data next to it; returns the feature flags."""
    source = Path(source)
    try:
        data = load_yaml(source)
        header, features = render(data, ctx, source.parent)
    except (ConfigError, yaml.YAMLError) as exc:
        # load_yaml errors already name the file; print the path once.
        detail = exc.msg if isinstance(exc, ConfigError) and exc.path == str(source) else exc
        raise ConfigError("", f"Invalid {source}: {detail}") from exc
    try:
        assets = render_assets(source.parent, (data.get("ui") or {}).get("theme"))
        teas = render_teas(source.parent)
    except ConfigError as exc:
        raise ConfigError("", exc.msg if exc.path == "" else f"Invalid {exc}") from exc
    try:
        board = render_board(ctx.board)
    except ConfigError as exc:
        raise ConfigError("", f"Invalid boards/boards.yaml ({ctx.board_id}): {exc}") from exc
    write_if_changed(destination, header)
    write_if_changed(Path(destination).parent / "generated_assets.h", assets)
    write_if_changed(Path(destination).parent / "generated_teas.h", teas)
    write_if_changed(Path(destination).parent / "generated_board.h", board)
    return features


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", default="config.yaml")
    parser.add_argument("--board", required=True)
    parser.add_argument("--secrets", default="secrets.yaml")
    parser.add_argument("--output", default="build/generated/generated_config.h")
    args = parser.parse_args()
    try:
        ctx = Context(args.board, select_board(load_boards(Path("boards/boards.yaml")), args.board),
                      load_secrets(args.secrets))
        generate(args.config, args.output, ctx)
    except (OSError, ConfigError) as exc:
        parser.exit(1, f"Configuration error: {exc}\n")
    for warning in ctx.warnings:
        print(f"warning: {warning}")
