"""Validate a project's content files and print one JSON object; nothing is written.

    python scripts/check_content.py [--project DIR]     (DIR defaults to this firmware folder)

stdout: {"ok": bool, "errors": [{"file", "keyPath", "message"}], "warnings": [str]}
  file     project-relative path, e.g. teas.yaml or pets/sprout/pet.yaml (a folder such as
           pets/Bad when the folder itself is wrong)
  keyPath  e.g. teas[2].name; "" when the error is about the whole file or folder. A problem
           with an image carries the key that names it, e.g. sprite.sheet.
Exit code: 0 ok, 1 validation errors, 2 usage or internal error (one error with file "").

A `schema:` module named by the project's config.yaml is Python and is run, as in a build."""
import argparse
import json
import sys
from contextlib import redirect_stdout
from pathlib import Path

sys.dont_write_bytecode = True  # not even __pycache__ may appear in the project
SCRIPTS = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS))


class UsageError(Exception):
    pass


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise UsageError(message)


def run(argv):
    parser = Parser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--project", default=SCRIPTS.parent, type=Path, metavar="DIR")
    project = parser.parse_args(argv).project.resolve()
    if not project.is_dir():
        raise UsageError(f"--project: {project} is not a folder")
    with redirect_stdout(sys.stderr):  # stdout carries the JSON only
        from config.check import check_project
        return check_project(project)


def main(argv=None):
    warnings = []
    try:
        errors, warnings = run(argv)
        code = 1 if errors else 0
    except UsageError as exc:
        errors, code = [str(exc)], 2
    except SystemExit as exc:
        if exc.code in (0, None):  # --help
            raise
        errors, code = [str(exc)], 2  # config.core raises this when PyYAML is missing
    except Exception as exc:  # noqa: BLE001 -- the caller always gets JSON
        errors, code = [f"internal error: {type(exc).__name__}: {exc}"], 2
    if code == 2:
        errors = [{"file": "", "keyPath": "", "message": errors[0]}]
    print(json.dumps({"ok": code == 0, "errors": errors, "warnings": warnings}))
    return code


if __name__ == "__main__":
    sys.exit(main())
