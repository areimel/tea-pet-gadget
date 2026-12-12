# Remaining physical checks

Target: M5Stack Stopwatch only. Every checklist item below is pending. The
firmware compiles and the host tests pass, which says nothing about the
display, buttons, touch, sound, vibration, WiFi, OTA or battery. The
observations so far are recorded under [Observed](#observed). Mark an item done
only with a date, the build and who observed it. Never claim battery life.

Before any flashing: identify the device (prefer its `/dev/serial/by-id/`
path), confirm the chip and flash size match the env, and close serial
monitors. Port names are examples. After an upload the board can stay in ROM
download mode; see [docs/flashing-and-ota.md](docs/flashing-and-ota.md#after-an-upload-download-mode).

## Observed

- 2026-12-11, M5Stack Stopwatch (ESP32-S3 rev v0.2, 16 MB flash, 8 MB embedded
  PSRAM per esptool `flash-id`; USB `303a:1001`), env `stopwatch`, build
  `73e8085`, unmodified default app, observed by Claude over USB serial: the
  app boots from flash, M5GFX autodetect reports board id 30
  (`board_M5StopWatch`) on four consecutive boots (the template's Stick-S3
  check restarts three times, as expected, then continues), then prints
  `ESP32 Starter 73e8085 on M5Stack Stopwatch (2 buttons)`,
  `BLE advertising: ESP32 Starter`, `wifi: no credentials`, an Improv frame and
  `battery 100% charging=1`. Display and buttons were not observed.
- 2026-12-11, same device, observed by Claude: after a `pio run -t upload` (or
  any esptool run ending in "Hard resetting via RTS pin") the board sits in ROM
  download mode (`boot:0x3 ... waiting for download`). Running
  `esptool --after watchdog-reset chip-id` returns it to the app; the port then
  re-enumerates and its name can change (`/dev/ttyACM0` became `/dev/ttyACM1`),
  so use the `/dev/serial/by-id/` path.
- 2026-12-11, same device, env `stopwatch`, build `6c6aed6` (BLE, the example app
  and other boards removed), observed by Claude over USB serial: boots and
  prints `Tea Pet Gadget 6c6aed6 on M5Stack Stopwatch (2 buttons)`,
  `wifi: no credentials; provision via Improv`, an Improv frame and
  `battery 100% charging=1`. The boot screen and buttons were not observed.

## Pending

Boot app and self-test:

- [ ] Boot screen is visible and inside the round screen.
- [ ] A and B indicators light while pressed, and serial logs down, up, single,
  double and long for each button.
- [ ] Touch is logged over serial (`touch x=.. y=..`, `touch up`) and shown on
  the screen.
- [ ] A single press beeps.
- [ ] B single press vibrates briefly.
- [ ] A long press toggles brightness between the configured level and full.
- [ ] Battery percentage and charging indicator are plausible.

Connectivity and install:

- [ ] WiFi provisioning with Improv Serial from the web installer and from a
  serial client: success persists across reboot, a wrong password leaves the
  previous credentials working, and the 15 s timeout reports failure.
- [ ] Dev WiFi credentials from `secrets.yaml` are used only when none are
  stored, and never overwrite Improv-provisioned credentials.
- [ ] OTA (development build with `ota_password`): upload over `espota` works,
  a wrong password is rejected, `UPDATING` shows on the display and the device
  resumes normal input after a failed transfer.
- [ ] Release build confirmed to have OTA off.
- [ ] USB upload with `pio run -e stopwatch -t upload` keeps stored WiFi
  credentials.
- [ ] Web installer: a normal install keeps NVS (WiFi credentials survive),
  choosing erase removes them, and the Improv prompt appears when
  `wifi.enabled` is true.
- [ ] Download-mode quirk: a short power-button press returns the board to the
  app after an upload (unverified; the watchdog-reset recovery is observed).

Site:

- [ ] Rendered site checked on desktop and phone widths with a real packaged
  release, in light and dark mode.
- [ ] Release workflow run on a real tag: assets attached, Pages deployed.

## Known limitations

- Hardware facts other than those under Observed come from a third-party
  reference (see the table in [docs/boards.md](docs/boards.md)).
- Release and CI builds have no OTA; OTA exists only for development builds.
- No OTA rollback.
- No battery-life measurement exists.
