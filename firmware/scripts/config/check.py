"""Validate every content file of a project, each on its own, without writing anything.

The validators stay the only definition of what is valid: this module calls them one file at a
time and turns each ConfigError into {file, keyPath, message}."""
from contextlib import contextmanager
from pathlib import Path

from config import font as fontmod
from config.boards import render_board
from config.core import ConfigError, Context, fields, load_secrets, load_sections
from config.pets import load_pet
from config.sprites import check_count, check_id, list_ids, read_yaml, require_pillow
from config.teas import FILE as TEAS, load_teas
from config.title import FILE as TITLE, load_title
from config.ui_emit import pet_fit, resolve_active
from config.ui_theme import load_theme
from generate_config import apply_gates, section_features, validate_section

CONFIG, SECRETS, BOARDS = "config.yaml", "secrets.yaml", "boards/boards.yaml"


def locate(exc, base, unit):
    """(file, keyPath, message) of `exc`, raised while checking the file `unit`."""
    file, key = exc.file or unit, exc.key
    if key.startswith(SECRETS):
        file = SECRETS
    for name in (str(base / file), file):
        if key == name or key.startswith(name + "."):
            key = key[len(name):].lstrip(".")
            break
    return file, key, exc.detail


class Report:
    def __init__(self, base):
        self.base, self.errors, self.warnings = Path(base), [], []

    def add(self, file, key, message):
        error = {"file": file, "keyPath": key, "message": message}
        if error not in self.errors:
            self.errors.append(error)

    @contextmanager
    def unit(self, file):
        """Record what goes wrong in the block against `file` and carry on."""
        try:
            yield
        except ConfigError as exc:
            self.add(*locate(exc, self.base, file))
        except OSError as exc:
            self.add(file, "", f"cannot read: {exc.strerror or exc}")


def check_boards(report):
    """Check every board row; returns one row for the config checks ({} when there is none)."""
    boards = {}
    with report.unit(BOARDS):
        data = read_yaml(report.base, BOARDS)
        if not isinstance(data, dict) or not data:
            raise ConfigError("", "must be a mapping of board id to board")
        boards = data
    for board_id, row in boards.items():
        with report.unit(BOARDS):
            if not isinstance(row, dict):
                raise ConfigError(board_id, "must be a mapping")
            try:
                render_board(row)
            except ConfigError as exc:
                raise ConfigError(f"{board_id}.{exc.path}" if exc.path else board_id, exc.msg) from None
    first = next(iter(boards.items()), ("", {}))
    return first if isinstance(first[1], dict) else (first[0], {})


def check_config(report, board_id, board):
    """Check secrets.yaml and each config.yaml section; returns ui.theme (None: the default,
    False: unknown because of an error)."""
    secrets, data, modules, theme = {}, None, [], False
    with report.unit(SECRETS):
        secrets = load_secrets(report.base / SECRETS)
    ctx = Context(board_id, board, secrets)
    with report.unit(CONFIG):
        data = read_yaml(report.base, CONFIG)
        modules = load_sections(data, report.base)
    with report.unit(CONFIG):
        if modules:
            fields(data, [], "", [m.KEY for m in modules] + ["schema"])
    features = {}
    for module in modules if isinstance(data, dict) else []:
        with report.unit(CONFIG):
            cfg = validate_section(module, data, ctx)
            features.update(section_features(module, cfg, ctx))
            if module.KEY == "ui":
                theme = cfg["theme"]
    apply_gates(features, ctx)
    report.warnings += ctx.warnings
    return theme


def check_folders(report, subdir, noun, marker):
    """The ids under `subdir`/ that can be checked further."""
    good = []
    with report.unit(subdir):
        ids = list_ids(report.base, subdir, noun, marker)
        check_count(ids, subdir, noun)
        for item in ids:
            with report.unit(f"{subdir}/{item}"):
                check_id(report.base, subdir, noun, marker, item)
                good.append(item)
    return good


def check_pets(report):
    """Returns what theme validation needs of every pet that loads."""
    fit, broken = [], []
    for pet_id in check_folders(report, "pets", "pet", "pet.yaml"):
        before = len(fit)
        with report.unit(f"pets/{pet_id}/pet.yaml"):
            fit.append(pet_fit(load_pet(report.base, pet_id)))
        if len(fit) == before:
            broken.append(pet_id)
    if broken:
        report.warnings.append(f"themes were not checked for the size of these pets: {', '.join(broken)}")
    return fit


def check_themes(report, fit, chosen):
    """Check every theme, then the title cards, which borrow the chosen theme's font."""
    fonts = {}
    ids = check_folders(report, "ui/themes", "theme", "theme.yaml")
    for theme_id in ids:
        # The font on its own first, so a broken theme.yaml does not hide a broken font.
        with report.unit(f"ui/themes/{theme_id}/font.yaml"):
            fonts[theme_id] = fontmod.load_font(report.base, theme_id)
        with report.unit(f"ui/themes/{theme_id}/theme.yaml"):
            load_theme(report.base, theme_id, fit)
    active = None
    with report.unit(CONFIG):
        if ids and chosen is not False:
            active = resolve_active(ids, chosen)
    if not (report.base / TITLE).is_file():
        return
    if active not in fonts:
        report.warnings.append(f"{TITLE} was not checked: it needs the font of the active theme")
        return
    with report.unit(TITLE):
        load_title(report.base, {"id": active, "font": fonts[active], "fit": fit})


def check_project(base):
    """Returns (errors, warnings) for the project at `base`."""
    require_pillow()
    report = Report(base)
    theme = check_config(report, *check_boards(report))
    with report.unit(TEAS):
        load_teas(report.base)
    check_themes(report, check_pets(report), theme)
    return report.errors, report.warnings
