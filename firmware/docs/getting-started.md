# Getting started

Build the app for the Stopwatch, read its serial log, exercise the hardware
self-test and join WiFi. What follows is what the code is written to do; apart
from one boot of an earlier build, none of it has been observed on a device
(see [TODO.md](../../TODO.md)).

Without a toolchain of your own, the desktop app can install and build the
firmware ([desktop-app.md](../../docs/desktop-app.md)); it has not been tried on a device.

Paths here are relative to `firmware/`, except root folders such as `.venv/`
and `web/`. Commands run from the repository root.

## 1. Set up tools

```sh
python3 -m venv .venv                        # Python 3.11 to 3.14; if python3 is newer: python3.12 -m venv .venv
.venv/bin/pip install -r firmware/requirements.txt   # PlatformIO, PyYAML and Pillow
```

The pinned platform rejects Python 3.15 (observed), and the pinned Pillow needs
3.11 or newer. On Windows the same tools
are `.venv\Scripts\pio` and `.venv\Scripts\pip`. The generator runs inside
PlatformIO's own Python, so PyYAML must be installed in the environment that
provides `pio`. The first build downloads the pinned pioarduino platform
(Arduino-ESP32 3.3.x), M5Unified and M5GFX.

## 2. Build

```sh
.venv/bin/pio run -d firmware -e stopwatch
```

Each build validates `config.yaml`, writes
`.pio/build/stopwatch/generated/generated_config.h` and prints warnings such as
`warning: OTA disabled: no ota_password in secrets.yaml`. A configuration error
stops the build with `Configuration error:` and the path of the bad key. Never
edit or commit the generated header.

## 3. Flash and watch the log

Identify the device first. Port names are examples, not stable identifiers.

```sh
.venv/bin/pio device list
.venv/bin/pio run -d firmware -e stopwatch -t upload
.venv/bin/pio device monitor -d firmware
```

Close the serial monitor before uploading. To set the port without editing
`platformio.ini`, copy `platformio_override.ini.example` to
`platformio_override.ini` (gitignored) and set `upload_port` and
`monitor_port`; prefer the `/dev/serial/by-id/` path. After an upload the
Stopwatch can stay in ROM download mode: see
[flashing-and-ota.md](flashing-and-ota.md#after-an-upload-download-mode).

The firmware never waits for a USB serial host. The log prints at 115200 baud,
for example `[I] Tea Pet Gadget <version> on M5Stack Stopwatch (2 buttons)`.
Levels are set with `-DLOG_LEVEL=n` (0 off to 4 debug, default 3).

## 4. Use the app

The device starts on the Start Menu with three buttons: Timer, Demo and About.
B moves the highlight, A opens the highlighted page, and a tap on a button opens
it. Two things work on every screen: pressing A and B together goes to the Start
Menu (and ends a running tea session at once), and holding B goes back one
level. Serial logs every button down and up, each gesture, the A+B chord,
touch down (with coordinates) and up, page changes, timer events and, once a
minute, a `health:` line (memory and uptime).

Every screen says what the buttons do now: a label bent along the rim beside each
button (A upper left, B upper right) for a single press, and a notice near the
bottom for the double-click and hold actions (`Double-Click A: Mute`,
`Hold B: Go Back`). `A+B: Main Menu` is the last notice line, left out when the
other two take both lines. B has no double-click, so a click of B acts when it is
released.

Per screen, A is the main action, B moves to the next item (wrapping), and
double-click A is the screen's one extra action. Holding A does nothing, and two
quick clicks of B are two steps.

| Screen | A | B | Double-click A | Hold B |
|---|---|---|---|---|
| Start Menu | Open the highlighted page | Next item | - | - |
| Timer, no session | Start | Open the tea picker | Mute or unmute (remembered; shows MUTED) | Go back to the Start Menu |
| Tea picker | Select the tea (remembered) | Next tea | - | Go back to Timer, no change |
| Steeping or paused | Pause or resume | - | Skip to the end of the steep | End the session |
| Steep done, all done | OK | - | - | End the session |
| Between steeps | Start the next steep | - | - | End the session |
| Demo | Replay this animation | Next animation | - | Go back to the Start Menu |
| About views (About, Website, Memory, Parts, Health) | - | Next view, wrapping | - | Go back to the Start Menu |
| About, Update view | Check | Next view | Install (only when a newer release is known) | Go back to the Start Menu |
| About, Test view | Run the next test: beep, buzz (150 ms), brightness (full, then back to the configured level on leaving). A touch shows TOUCH | Next view, wrapping past Test | - | Go back to the Start Menu |

Parts checks once per visit whether the BMI270 and RX8130 answer on I2C. The
About views are seven in all, wrapping from Test to About. The Website view
shows a QR code of the project website, meant for a phone camera to scan. Scanning
on the device is a pending check ([TODO.md](../../TODO.md)).

The teas come from `teas.yaml` ([configuration.md](configuration.md#teasyaml)).
At the end of a steep the device plays a jingle and vibrates. They repeat until
A dismisses them (the repeat gap and count are in `config.yaml`, `alert`). After
a while without input the screen dims and the pet on the timer pages sleeps
(`idle` in `config.yaml`). The pages exist in code; their on-screen look, touch,
the jingle, the vibration, mute, idle dimming, the pet's reactions and a full
timer session are pending checks (see [TODO.md](../../TODO.md)).

## 5. Join WiFi

With `wifi.enabled: true`, WiFi can be provisioned over USB with Improv Serial.
This works from the web installer right after install, or from any Improv
client on the serial port. Provisioning is non-blocking: the handler is
advanced by `net::updateImprov()` from the main loop, gives a connection
attempt 15 seconds, saves the new credentials only after the connection
succeeds, and restores the previous ones when it fails. Improv frames share the
log port; other bytes are ignored.

For development you can instead set `wifi_ssid` and `wifi_password` in
`secrets.yaml` (copy `secrets.example.yaml`). They are used only when the device
has no stored credentials; stored credentials always win. Dev credentials are
kept in RAM only, so they never overwrite credentials saved by Improv. With
neither, the device makes no connection attempt and waits for Improv (the log
says `wifi: no credentials; provision via Improv`). While credentials are
configured but not connected, the app retries every 10 s.

Both `secrets.yaml` and `platformio_override.ini` (gitignored) are read from this folder (`firmware/`), not
from the repository root. Git does not move ignored files, so a copy left at the repository root is silently
unused (OTA or development WiFi then stays off); move it into `firmware/`.

## 6. Edit the config

Change `config.yaml` (project name, modules, gesture timing) and rebuild. Keys
are in [configuration.md](configuration.md). To keep several configs, set
`custom_config = my-config.yaml` for an env in `platformio_override.ini`.

## Next

- Wireless upload and site updates: [flashing-and-ota.md](flashing-and-ota.md).
- See what is planned: [PROJECT_PLAN.md](../../PROJECT_PLAN.md).
