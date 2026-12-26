"""Base class for UI theme tests: a temp folder with the `tiny` pet, font and fixture theme."""
import copy
import tempfile
import unittest
from pathlib import Path

from pet_support import THEME, make_font, make_pet, make_theme
from config.core import ConfigError
from config.pets import render_assets

PREFIX = "ui/themes/tiny/theme.yaml: "


class ThemeTestCase(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = Path(tmp.name)
        make_pet(self.base)
        make_font(self.base)

    def theme(self, mutate=None, **kwargs):
        data = copy.deepcopy(THEME)
        if mutate:
            mutate(data)
        return make_theme(self.base, theme=data, **kwargs)

    def menu(self, mutate):
        """Change the elements of the menu screen; `mutate` gets the element list."""
        self.theme(lambda d: mutate(d["screens"]["menu"]["elements"]))

    def fails(self, *fragments, active=None):
        with self.assertRaises(ConfigError) as caught:
            render_assets(self.base, active)
        for fragment in fragments:
            self.assertIn(fragment, str(caught.exception))
        return str(caught.exception)

    def element_fails(self, index, change, path, *fragments):
        def mutate(els):
            els[index].update(change)
        self.menu(mutate)
        self.fails(f"{PREFIX}screens.menu.elements[{index}]" + (f".{path}" if path else ":"), *fragments)
