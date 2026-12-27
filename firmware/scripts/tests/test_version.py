"""firmware_version: the TEAPET_FIRMWARE_VERSION override and the v* tag match."""
import os
import shutil
import subprocess
import tempfile
import unittest
from unittest import mock

import support  # noqa: F401 -- import path
from config.boards import VERSION_ENV, firmware_version
from config.core import ConfigError


class VersionTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = tmp.name
        env = mock.patch.dict(os.environ, {"GIT_CEILING_DIRECTORIES": os.path.dirname(self.base)})
        env.start()
        self.addCleanup(env.stop)
        os.environ.pop(VERSION_ENV, None)

    def git(self, *args):
        subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false",
                        "-c", "tag.gpgsign=false", *args], cwd=self.base, check=True, capture_output=True)

    def tagged_repo(self, *tags):
        if not shutil.which("git"):
            self.skipTest("no git")
        self.git("init", "-q")
        self.git("commit", "-q", "--allow-empty", "-m", "one")
        for tag in tags:
            self.git("tag", tag)

    def test_no_git(self):
        self.assertEqual(firmware_version(self.base), "0.0.0-dev")

    def test_override_accepted(self):
        for value in ("v0.1.0", "v0.1.0-custom", "v12.0.3-rc.1-x", "v1.0.0-" + "a" * 33):
            os.environ[VERSION_ENV] = value
            self.assertEqual(firmware_version(self.base), value)

    def test_override_rejected(self):
        for value in ("junk", "0.1.0", "v0.1", "v0.1.0-", "v0.1.0+x", "v0.1.0 ", "v0.1.0\n",
                      'v0.1.0-"', "desktop-v0.1.0", "v1.0.0-" + "a" * 34):
            os.environ[VERSION_ENV] = value
            with self.assertRaises(ConfigError, msg=repr(value)) as caught:
                firmware_version(self.base)
            self.assertIn(VERSION_ENV, str(caught.exception))

    def test_override_wins_over_git(self):
        self.tagged_repo("v9.9.9")
        self.assertEqual(firmware_version(self.base), "v9.9.9")
        os.environ[VERSION_ENV] = "v0.1.0-custom"
        self.assertEqual(firmware_version(self.base), "v0.1.0-custom")

    def test_desktop_tags_are_ignored(self):
        self.tagged_repo("desktop-v3.0.0")
        self.assertRegex(firmware_version(self.base), r"\A[0-9a-f]{7,}\Z")
        self.git("tag", "v0.2.0")
        self.assertEqual(firmware_version(self.base), "v0.2.0")


if __name__ == "__main__":
    unittest.main()
