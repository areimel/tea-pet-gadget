"""update.txt and --check-version in the packager."""
import hashlib
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from packaging_support import CHIP_IDS, PackagingCase, synthetic_image  # noqa: E402
import package_firmware  # noqa: E402


class UpdateFileTests(PackagingCase):
    def set_firmware(self, payload):
        image = synthetic_image(CHIP_IDS["ESP32-S3"], payload)
        (self.root / ".pio/build/stopwatch/firmware.bin").write_bytes(image)
        return image

    def test_update_txt_exact(self):
        self.package()
        firmware = (self.output / "stopwatch/firmware.bin").read_bytes()
        expected = ("tea-pet-update 1\nversion v1.0.0\n"
                    f"size {len(firmware)}\nsha256 {hashlib.sha256(firmware).hexdigest()}\n"
                    "file firmware.bin\n")
        self.assertEqual((self.output / "stopwatch/update.txt").read_bytes(), expected.encode())

    def test_version_without_v_is_normalised(self):
        package_firmware.package(self.root, self.output, "1.2.3", "a" * 40, platformio_dir=self.core,
                                 env_options=self.options, envs=["stopwatch"])
        text = (self.output / "stopwatch/update.txt").read_text()
        self.assertEqual(text.splitlines()[1], "version v1.2.3")

    def test_index_json_unchanged_by_update_file(self):
        index = self.package()
        self.assertEqual(index["schemaVersion"], 2)
        self.assertNotIn("update", str(index["boards"][0]["parts"]))

    def test_check_version_passes(self):
        self.set_firmware(b"junk\0v1.0.0\0more")
        self.package(check_version=True)
        self.assertTrue((self.output / "stopwatch/update.txt").is_file())

    def test_check_version_rejects_missing_and_near_misses(self):
        for payload in (b"nothing here", b"\0v1.0.0-5-gabc123\0", b"\0v1.0.00\0", b"\0v1.0.10\0",
                        b"\0v1.0.0x", b"\0xv1.0.0\0", b"\0v0.9.0\0", b"\0v1.0.0-dirty\0"):
            self.set_firmware(payload)
            with self.assertRaisesRegex(ValueError, "v1.0.0") as caught:
                self.package(check_version=True)
            self.assertIn("stopwatch", str(caught.exception))
            self.assertFalse(self.output.exists(), payload)

    def test_check_version_off_by_default(self):
        self.set_firmware(b"\0v9.9.9\0")
        self.package()
        self.assertTrue((self.output / "stopwatch/update.txt").is_file())

    def test_embeds_version_helper(self):
        from update_manifest import embeds_version
        self.assertTrue(embeds_version(b"\x01v0.1.1\0", "v0.1.1"))
        self.assertTrue(embeds_version(b"v0.1.1\0", "0.1.1"))
        self.assertFalse(embeds_version(b"\0v0.1.10\0", "v0.1.1"))
        self.assertFalse(embeds_version(b"\0v0.1.1-5-gabc\0", "v0.1.1"))


if __name__ == "__main__":
    unittest.main()
