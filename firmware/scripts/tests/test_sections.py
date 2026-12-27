import copy
import unittest

from support import make_ctx, default_config
from config.core import ConfigError
from generate_config import render


class SectionTests(unittest.TestCase):
    def setUp(self):
        self.data = default_config()

    def rejected(self, section, key, value, fragment=None):
        data = copy.deepcopy(self.data)
        data[section][key] = value
        with self.assertRaises(ConfigError) as caught:
            render(data, make_ctx())
        self.assertIn(f"{section}.{key}", str(caught.exception))
        if fragment:
            self.assertIn(fragment, str(caught.exception))

    def test_default_renders(self):
        header, features = render(self.data, make_ctx())
        self.assertIn("#pragma once", header)
        self.assertIn("namespace AppConfig {", header)
        self.assertIn('PROJECT_NAME = "Tea Pet Gadget"', header)
        self.assertIn("DISPLAY_BRIGHTNESS = 160;", header)
        self.assertIn('WIFI_HOSTNAME = "tea-pet"', header)
        self.assertIn('DEV_WIFI_SSID = ""', header)
        self.assertEqual(features["FEATURE_DISPLAY"], True)
        self.assertEqual(features["FEATURE_OTA"], False)  # no secrets

    def test_optional_sections_default(self):
        for key in ("wifi", "ota", "display", "gestures", "alert", "idle"):
            del self.data[key]
        header, features = render(self.data, make_ctx())
        self.assertIn("LONG_PRESS_MS = 650;", header)
        self.assertIn("ALERT_REPEAT_MS = 15000;", header)
        self.assertIn("ALERT_PLAYS = 3;", header)
        self.assertIn("IDLE_TIMEOUT_MS = 60000;", header)
        self.assertIn("IDLE_DIM_BRIGHTNESS = 8;", header)
        self.assertEqual(features["FEATURE_WIFI"], False)

    def test_alert_and_idle_custom_values(self):
        self.data["alert"] = {"repeat_s": 5, "plays": 20}
        self.data["idle"] = {"timeout_s": 3600, "dim_brightness": 255}
        header, _ = render(self.data, make_ctx())
        self.assertIn("constexpr uint32_t ALERT_REPEAT_MS = 5000;", header)
        self.assertIn("constexpr uint8_t ALERT_PLAYS = 20;", header)
        self.assertIn("constexpr uint32_t IDLE_TIMEOUT_MS = 3600000;", header)
        self.assertIn("constexpr uint8_t IDLE_DIM_BRIGHTNESS = 255;", header)

    def test_alert_and_idle_partial_keys_take_defaults(self):
        self.data["alert"] = {"plays": 1}
        self.data["idle"] = {"timeout_s": 10}
        header, _ = render(self.data, make_ctx())
        self.assertIn("ALERT_REPEAT_MS = 15000;", header)
        self.assertIn("ALERT_PLAYS = 1;", header)
        self.assertIn("IDLE_TIMEOUT_MS = 10000;", header)
        self.assertIn("IDLE_DIM_BRIGHTNESS = 8;", header)

    def test_alert_and_idle_bounds(self):
        self.rejected("alert", "repeat_s", 4)
        self.rejected("alert", "repeat_s", 601)
        self.rejected("alert", "plays", 0)
        self.rejected("alert", "plays", 21)
        self.rejected("idle", "timeout_s", 9)
        self.rejected("idle", "timeout_s", 3601)
        self.rejected("idle", "dim_brightness", 0)
        self.rejected("idle", "dim_brightness", 256)

    def test_alert_and_idle_reject_non_integers(self):
        self.rejected("alert", "repeat_s", 15.0, "between 5 and 600")
        self.rejected("alert", "plays", "3", "between 1 and 20")
        self.rejected("idle", "timeout_s", True, "between 10 and 3600")
        self.rejected("idle", "dim_brightness", 8.5, "between 1 and 255")

    def test_alert_and_idle_reject_unknown_keys(self):
        self.data["alert"] = {"repeat_s": 15, "volume": 3}
        with self.assertRaises(ConfigError) as caught:
            render(self.data, make_ctx())
        self.assertIn("alert.volume", str(caught.exception))
        self.data["alert"] = {"repeat_s": 15}
        self.data["idle"] = {"sleep_s": 60}
        with self.assertRaises(ConfigError) as caught:
            render(self.data, make_ctx())
        self.assertIn("idle.sleep_s", str(caught.exception))

    def test_bounds(self):
        self.rejected("project", "name", "")
        self.rejected("project", "name", "x" * 33)
        self.rejected("wifi", "hostname", "-bad")
        self.rejected("wifi", "hostname", "a" * 33)
        self.rejected("wifi", "hostname", "has_underscore")
        self.rejected("display", "brightness", 0)
        self.rejected("display", "brightness", 256)
        self.rejected("gestures", "debounce_ms", 0)
        self.rejected("gestures", "double_click_ms", 49)
        self.rejected("gestures", "long_press_ms", 99)

    def test_website_is_checked(self):
        self.assertIn('WEBSITE = "https://areimel.github.io/tea-pet-gadget"', render(self.data, make_ctx())[0])
        self.rejected("project", "website", "http://example.com", "https://")
        self.rejected("project", "website", "https://example.com/", "no trailing slash")
        self.rejected("project", "website", "https://" + "a" * 43 + ".io", "at most 53")  # 54 characters
        self.data["project"]["website"] = "https://" + "a" * 42 + ".io"  # 53 characters
        render(self.data, make_ctx())

    def test_website_is_required(self):
        del self.data["project"]["website"]
        with self.assertRaises(ConfigError) as caught:
            render(self.data, make_ctx())
        self.assertIn("website", str(caught.exception))

    def test_updates_url_is_under_the_website(self):
        config = default_config()
        self.assertTrue(config["updates"]["url"].startswith(config["project"]["website"] + "/"))

    def test_gesture_ordering_message_unchanged(self):
        self.data["gestures"] = {"debounce_ms": 100, "double_click_ms": 80, "long_press_ms": 650}
        with self.assertRaises(ConfigError) as caught:
            render(self.data, make_ctx())
        self.assertIn("Gesture timing must satisfy debounce_ms < double_click_ms < long_press_ms",
                      str(caught.exception))

    def test_display_feature_needs_board_display(self):
        ctx = make_ctx()
        ctx.board = {**ctx.board, "display": False}
        _, features = render(self.data, ctx)
        self.assertFalse(features["FEATURE_DISPLAY"])

    def test_removed_sections_are_unknown(self):
        for key in ("ble", "buttons"):
            with self.subTest(key=key):
                self.data[key] = {}
                with self.assertRaises(ConfigError) as caught:
                    render(self.data, make_ctx())
                self.assertIn(key, str(caught.exception))
                del self.data[key]

    def test_disabled_features(self):
        self.data["wifi"]["enabled"] = False
        _, features = render(self.data, make_ctx(secrets={"ota_password": "pw"}))
        self.assertFalse(features["FEATURE_WIFI"])
        self.assertFalse(features["FEATURE_OTA"])  # OTA needs WiFi

    def test_ota_with_password(self):
        ctx = make_ctx(secrets={"ota_password": 'p"w'})
        header, features = render(self.data, ctx)
        self.assertTrue(features["FEATURE_OTA"])
        self.assertIn("#if FEATURE_OTA", header)
        self.assertIn('OTA_PASSWORD = "p\\"w"', header)

    def test_ota_without_password(self):
        ctx = make_ctx(secrets={})
        header, features = render(self.data, ctx)
        self.assertFalse(features["FEATURE_OTA"])
        self.assertNotIn("OTA_PASSWORD", header)
        self.assertIn("OTA disabled: no ota_password in secrets.yaml", ctx.warnings)

    def test_ota_forced_off_without_wifi_emits_no_password(self):
        self.data["wifi"]["enabled"] = False
        ctx = make_ctx(secrets={"ota_password": "pw"})
        header, features = render(self.data, ctx)
        self.assertFalse(features["FEATURE_OTA"])
        self.assertNotIn("OTA_PASSWORD", header)
        self.assertIn("OTA disabled: wifi.enabled is false", ctx.warnings)

    def test_dev_wifi_from_secrets(self):
        header, _ = render(self.data, make_ctx(secrets={"wifi_ssid": "net", "wifi_password": "pw"}))
        self.assertIn('DEV_WIFI_SSID = "net"', header)
        self.assertIn('DEV_WIFI_PASSWORD = "pw"', header)


if __name__ == "__main__":
    unittest.main()
