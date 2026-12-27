"""The `updates` config section: validation, gating and emitted constants."""
import copy
import unittest

from support import make_ctx, default_config
from config.core import ConfigError, load_secrets
from generate_config import render


class UpdatesSectionTests(unittest.TestCase):
    def setUp(self):
        self.data = default_config()

    def rejected(self, **values):
        data = copy.deepcopy(self.data)
        data["updates"] = {"enabled": True, "url": "https://example.github.io/fw", **values}
        with self.assertRaises(ConfigError) as caught:
            render(data, make_ctx())
        return str(caught.exception)

    def test_shipped_config_enables_updates(self):
        header, features = render(self.data, make_ctx())
        self.assertTrue(features["FEATURE_UPDATE"])
        self.assertIn("#if FEATURE_UPDATE", header)
        self.assertIn('UPDATE_URL = "https://areimel.github.io/tea-pet-gadget/firmware/stopwatch/";', header)
        self.assertIn("constexpr uint32_t UPDATE_CHECK_MS = 86400000;", header)

    def test_defaults_when_section_missing(self):
        del self.data["updates"]
        header, features = render(self.data, make_ctx())
        self.assertFalse(features["FEATURE_UPDATE"])
        self.assertNotIn("UPDATE_URL", header)
        self.assertNotIn("UPDATE_CHECK_MS", header)

    def test_check_hours_converted(self):
        self.data["updates"]["check_hours"] = 168
        header, _ = render(self.data, make_ctx())
        self.assertIn("UPDATE_CHECK_MS = 604800000;", header)
        self.data["updates"]["check_hours"] = 1
        header, _ = render(self.data, make_ctx())
        self.assertIn("UPDATE_CHECK_MS = 3600000;", header)

    def test_check_hours_out_of_range(self):
        for bad in (0, 169, -1, 1.5, True, "24"):
            self.assertIn("updates.check_hours", self.rejected(check_hours=bad))

    def test_url_required_when_enabled(self):
        self.data["updates"] = {"enabled": True}
        with self.assertRaises(ConfigError) as caught:
            render(self.data, make_ctx())
        self.assertIn("updates.url", str(caught.exception))

    def test_url_not_required_when_disabled(self):
        self.data["updates"] = {"enabled": False}
        header, features = render(self.data, make_ctx())
        self.assertFalse(features["FEATURE_UPDATE"])
        self.assertNotIn("UPDATE_URL", header)

    def test_bad_urls(self):
        for bad in ("http://example.com/fw", "ftp://example.com", "example.com/fw", "https://",
                    "https://example.com/fw/", "https://example.com/fw?x=1", "https://example.com/fw#top",
                    "https://user:pw@example.com/fw", "https://example.com/my fw", "https://example.com/f\"w",
                    "https://example.com/" + "a" * 200, "", 5, None):
            self.assertIn("updates.url", self.rejected(url=bad), repr(bad))

    def test_unknown_key(self):
        self.assertIn("updates.extra", self.rejected(extra=1))

    def test_needs_wifi(self):
        self.data["wifi"]["enabled"] = False
        ctx = make_ctx()
        header, features = render(self.data, ctx)
        self.assertFalse(features["FEATURE_UPDATE"])
        self.assertNotIn("UPDATE_URL", header)
        self.assertIn("updates disabled: wifi.enabled is false", ctx.warnings)

    def test_needs_display(self):
        self.data["display"]["enabled"] = False
        ctx = make_ctx()
        header, features = render(self.data, ctx)
        self.assertFalse(features["FEATURE_UPDATE"])
        self.assertNotIn("UPDATE_URL", header)
        self.assertIn("updates disabled: no display", ctx.warnings)

    def test_needs_no_secret(self):
        ctx = make_ctx(secrets={})
        _, features = render(self.data, ctx)
        self.assertTrue(features["FEATURE_UPDATE"])
        self.assertFalse(features["FEATURE_OTA"])
        self.assertEqual(ctx.warnings, ["OTA disabled: no ota_password in secrets.yaml"])

    def test_secrets_update_url_overrides(self):
        for url in ("http://192.168.1.20:8000/fw", "https://dev.example.com/x"):
            header, _ = render(self.data, make_ctx(secrets={"update_url": url}))
            self.assertIn(f'UPDATE_URL = "{url}/stopwatch/";', header)
            self.assertNotIn("areimel.github.io/tea-pet-gadget/firmware", header)

    def test_secrets_update_url_validated(self):
        for bad in ("ftp://x/y", "http://x/y/", "http://x/y z", "http://u@x/y"):
            with self.assertRaises(ConfigError) as caught:
                render(self.data, make_ctx(secrets={"update_url": bad}))
            self.assertIn("update_url", str(caught.exception))

    def test_secrets_update_url_ignored_when_disabled(self):
        self.data["updates"]["enabled"] = False
        header, _ = render(self.data, make_ctx(secrets={"update_url": "http://x/y"}))
        self.assertNotIn("UPDATE_URL", header)

    def test_secrets_file_accepts_update_url(self):
        import tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "secrets.yaml"
            path.write_text("update_url: http://localhost:8000/firmware\n", encoding="utf-8")
            self.assertEqual(load_secrets(path), {"update_url": "http://localhost:8000/firmware"})

    def test_example_secrets_do_not_redirect_updates(self):
        import tempfile
        from pathlib import Path
        from support import ROOT
        text = (ROOT / "secrets.example.yaml").read_text(encoding="utf-8")
        self.assertIn("update_url", text)
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "secrets.yaml"
            path.write_text(text, encoding="utf-8")
            self.assertNotIn("update_url", load_secrets(path))


if __name__ == "__main__":
    unittest.main()
