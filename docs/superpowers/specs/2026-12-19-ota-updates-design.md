# OTA firmware updates: design

Plan items 6.4d and 6.4e, approved by the owner on 2026-12-19.

## Context

The Stopwatch has to be plugged in for every firmware change, and owners can only update it through a USB cable and a desktop browser. Two outcomes are wanted:

1. **Development:** flash over WiFi from this machine.
2. **Production:** owners install official releases over WiFi, from the device itself.

**Today:** password-protected WiFi upload (ArduinoOTA) exists in `lib/net/src/Ota.cpp` but has never run on hardware. It is compiled out because there is no `secrets.yaml`. Releases ship without it, since the password would be public.

**Decided by the owner**
- Production means official releases only. No on-device editing, no uploads of other people's builds.
- The device downloads from the GitHub Pages site over HTTPS. Not chosen: GitHub Releases (zipped assets, redirects, no gain) and a device-hosted upload page (open port, per-device password, blocked by browsers from an HTTPS page).
- It checks about once a day and shows a hint on the Start Menu. Installing always needs a button press.

**Not included:** signed releases, downgrades, release channels, forced updates. A hijacked GitHub account could publish a bad release; HTTPS plus a checksum does not protect against that.

## What the owner sees

```
Start Menu                 About, view 2 of 6          While installing
 [TIMER][DEMO][ABOUT]       VERSION v0.1.0              UPDATING
 UPDATE v0.1.1              NEW v0.1.1                  0.6M OF 1.3M
                            Double-Click A: Install     DO NOT POWER OFF
```

Two changes from the earlier sketch: progress is in megabytes because the pixel font has no `%`, and install is a double-click because single A already means NEXT in About.

## Design

### Release file
- `scripts/package_firmware.py` also writes `stopwatch/update.txt`: format line, version, size, SHA-256 and file name of `firmware.bin`. Plain `key value` lines, so the firmware needs no JSON library.
- The release workflow fails if the version inside `firmware.bin` differs from the tag. Otherwise a device would offer itself the same update forever.

### Config
- New `updates` section in `config.yaml` (`scripts/config/sections/updates.py`): `enabled`, `url` (HTTPS only), `check_hours` (default 24).
- Emits `FEATURE_UPDATE`, which needs WiFi and the display. It is separate from `FEATURE_OTA` and holds no secret, so release builds include it.
- Optional `update_url` in `secrets.yaml` points a development build at a local HTTP server for testing. The packager already refuses any build with `secrets.yaml` values.

### Firmware
- **`lib/update` (new, pure, host-tested):** version parsing and comparison (including `v0.1.0-5-gabc` development builds), the `update.txt` parser, and the check schedule (a minute after WiFi connects, then every `check_hours`; retry after an hour on failure). Only a strictly newer version is offered; an unreadable version is never offered anything.
- **`lib/net/src/Updater.{h,cpp}` (new):** checks and installs in a background task, so the pet and countdown don't freeze during network calls. Uses `NetworkClientSecure` with the built-in certificate bundle, `HTTPClient` and `Update`. Streams to the spare app slot, and switches slots only after size and SHA-256 match. Any failure leaves the running firmware alone.
- **`src/screens/UpdateView.{h,cpp}` (new):** the About update view, split out like `SelfTest`. States: checking, up to date, new version, no WiFi, battery low, failed.
- **`App` and `main.cpp`:** no checks while `Page::busy()`. During an install, input is ignored, dimming is off, and ArduinoOTA and Improv are paused. Install is refused at a known battery level under 30% unless charging.
- **Rollback:** override the framework's weak `verifyRollbackLater()` (C linkage). Mark the new firmware good only after the display has started and the loop has run for 10 seconds. The loop watchdog is on until then, so a hang also restarts into the old version. Cutting power in those 10 seconds also goes back to the old version. Applies to development uploads too.
- **UI contract and theme:** new screen `about_update`; new slots for the hint, update status and progress. Add them to `scripts/config/ui_contract.py`, `ui/themes/sprout/theme.yaml` and the test fixture in `scripts/tests/pet_support.py`. `updating` gains the progress line, used by both kinds of update.

### Development upload
- When `upload_protocol = espota`, `scripts/platformio_config.py` passes the password from `secrets.yaml`, so it lives in one place. If PlatformIO sets its flags too late for that, fall back to `upload_flags` in the override file.
- Add a ready-to-uncomment block to `platformio_override.ini.example`.
- Document the likely first failure: the device connects back to this computer, so a firewall can block it.

### Documents
- `CLAUDE.md`: add the owner's versioning rule. A new release raises the third number (`v0.1.0` to `v0.1.1`). Raise the second or first number only when the owner says so.
- `PRD.md` 1.6: new update requirements, the runtime integration, release builds with updates, and the open question on WiFi and OTA in releases answered.
- `AGENTS.md`, `docs/flashing-and-ota.md`, `docs/configuration.md`, `docs/modules.md`, `docs/ui.md`, `docs/testing.md`, `README.md`, `TODO.md`, and `web/src/content/install.ts` (it says releases have no OTA). `AGENTS.md` is at 290 of 300 lines, so trim as well as add.

## Verification

**On this computer**
- `.venv/bin/pio run -e stopwatch` without `secrets.yaml` (`FEATURE_UPDATE` on, `FEATURE_OTA` off), then with it (both on).
- `bash scripts/check.sh`, then in `web/`: `npm run check`, `npm test`, `npm run build`.
- Package a build made without secrets and compare `update.txt` with `firmware.bin`.

**On the device.** The owner has plugged in the Stopwatch and cleared it for flashing and testing (2026-12-19). Before each USB flash I confirm the port by its `/dev/serial/by-id/` path and check the chip and flash size; afterwards I use the watchdog reset to leave download mode. No flash erase, so saved settings and WiFi stay. Each result goes in `TODO.md` with date, build and observer. I can read the serial log; the owner confirms what is on the screen and presses the buttons.

Steps 1 and 2 run straight after commit 5, so wireless upload is proven before the rest is built and later flashes can use it. Steps 3 to 5 run after commit 9. USB stays connected throughout as the recovery path.

1. I create `secrets.yaml` with a random upload password. You add your WiFi details, or set up WiFi from the browser installer.
2. Upload over WiFi. Then try a wrong password (rejected) and an interrupted transfer (the device carries on).
3. Serve a test release from this computer: hint, install, progress, restart.
4. Serve one with a wrong checksum (refused) and one that deliberately crashes at start (returns to the old version).
5. Run a steep during a check: the countdown and pet stay smooth, and `health:` shows no memory loss.

**After release**
- Pushing a `v0.1.1` tag is your call. It makes `update.txt` live, and only then can the real HTTPS path be confirmed.
- v0.1.0 devices need one USB or browser install to gain the updater.
- The UI art licence question (plan 6.5) is still open, and each release publishes that art again.
