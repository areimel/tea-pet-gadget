"""The per-board update.txt that devices read, and the check that firmware.bin matches its version."""
import hashlib
import re

VERSION_CHARS = b"0-9A-Za-z.+_-"


def normalise(version):
    return version if version.startswith("v") else f"v{version}"


def update_txt(version, firmware):
    """Plain `key value` lines (LF) so the firmware needs no JSON library."""
    return ("tea-pet-update 1\n"
            f"version {normalise(version)}\n"
            f"size {len(firmware)}\n"
            f"sha256 {hashlib.sha256(firmware).hexdigest()}\n"
            "file firmware.bin\n")


def embeds_version(firmware, version):
    """True if the image holds the version as its own NUL-terminated string.

    Without this a build whose `git describe` differs from the published version (v0.1.1-5-gabc,
    v0.1.10) would offer itself the same update forever.
    """
    pattern = b"(?<![" + VERSION_CHARS + b"])" + re.escape(normalise(version).encode()) + b"\x00"
    return re.search(pattern, firmware) is not None
