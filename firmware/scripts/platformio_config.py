"""PlatformIO pre-script: validate config.yaml in PlatformIO's own Python process
and expose the board table, feature flags and generated header to the build."""
import importlib.util
import subprocess
import sys
from pathlib import Path

Import("env")  # noqa: F821 -- provided by PlatformIO/SCons


def import_python():
    """The interpreter whose site-packages this process imports from. pioarduino puts its
    ~/.platformio/penv first on sys.path (and drops the system site-packages) before this
    script runs, while sys.executable and $PYTHONEXE can still name the system Python."""
    for entry in sys.path:
        site = Path(entry)
        if site.name != "site-packages":
            continue
        for root in (site.parents[1], site.parents[2]):  # Lib/site-packages, lib/pythonX.Y/...
            if (root / "pyvenv.cfg").is_file():
                for exe in (root / "bin/python", root / "Scripts/python.exe"):
                    if exe.is_file():
                        return str(exe)
        break
    return sys.executable


def ensure_generator_deps(requirements):
    """Install the pinned PyYAML and Pillow where this process imports from, when missing:
    a fresh machine or CI runner creates the platform's penv without them."""
    wanted = {"pyyaml": "yaml", "pillow": "PIL"}
    pins = [line.strip() for line in requirements.read_text().splitlines()
            if line.split("==")[0].strip().lower() in wanted]
    missing = [pin for pin in pins if importlib.util.find_spec(wanted[pin.split("==")[0].lower()]) is None]
    if missing:
        python = import_python()
        print(f"Installing {' '.join(missing)} into {python}")
        # The platform makes the penv with uv, which leaves pip out; its uv sits beside python.
        uv = Path(python).with_name("uv.exe" if sys.platform == "win32" else "uv")
        cmd = ([str(uv), "pip", "install", f"--python={python}"] if uv.is_file()
               else [python, "-m", "pip", "install"])
        subprocess.check_call([*cmd, "--quiet", *missing])
        importlib.invalidate_caches()


if env["PIOPLATFORM"] != "native":  # noqa: F821
    project_dir = Path(env.subst("$PROJECT_DIR"))  # noqa: F821
    ensure_generator_deps(project_dir / "requirements.txt")
    sys.path.insert(0, str(project_dir / "scripts"))
    from config.boards import board_defines, firmware_version, load_boards, select_board
    from config.core import ConfigError, Context, load_secrets
    from generate_config import generate

    board_id = env.GetProjectOption("custom_board", env["PIOENV"])  # noqa: F821
    config_path = project_dir / env.GetProjectOption("custom_config", "config.yaml")  # noqa: F821
    out_dir = Path(env.subst("$BUILD_DIR")) / "generated"  # noqa: F821
    try:
        ctx = Context(board_id, select_board(load_boards(project_dir / "boards/boards.yaml"), board_id),
                      load_secrets(project_dir / "secrets.yaml"))
        features = generate(config_path, out_dir / "generated_config.h", ctx)
        version = firmware_version(project_dir)
    except (OSError, ConfigError) as exc:
        raise SystemExit(f"Configuration error: {exc}") from exc
    for warning in ctx.warnings:
        print(f"warning: {warning}")
    # Wireless upload: the password stays in secrets.yaml only (PlatformIO adds UPLOAD_FLAGS to espota's).
    if env.GetProjectOption("upload_protocol", "") == "espota" and ctx.secrets.get("ota_password"):  # noqa: F821
        env.Append(UPLOAD_FLAGS=[f"--auth={ctx.secrets['ota_password']}"])  # noqa: F821
    strings, plain = board_defines(board_id, ctx.board, features, version)
    env.Append(  # noqa: F821
        CPPPATH=[str(out_dir)],
        CPPDEFINES=[(k, env.StringifyMacro(v)) for k, v in strings] + plain,  # noqa: F821
    )
