# Tea Pet Gadget

Firmware for the M5Stack Stopwatch that is meant to become a multi-steep tea
timer with a virtual pixel pet for company. The pet idles, watches each
infusion and reacts when the tea is ready. The first pet is Sprout, the
mascot of the Sprout Lands art packs.

## Status

Early. The app draws Sprout idling over a grass background with its name
below, built entirely from the data in `pets/sprout/` and `ui/`. It also logs
button gestures and touch over serial, shows the last one as a status line,
runs a small hardware self-test (beep, brightness, vibration), provisions WiFi
over Improv Serial and accepts OTA updates in development builds. There is no
timer, no tea list and no pet reaction to anything yet.

What is planned, and in what order, is in [PROJECT_PLAN.md](PROJECT_PLAN.md);
the requirements are in [PRD.md](PRD.md).

Hardware behavior is mostly unverified. Booting, board detection, pet loading
and redraw timing have been observed over USB serial; what the screen shows,
and the buttons, touch, sound and vibration, are pending. Both lists are in
[TODO.md](TODO.md).

## Hardware

One target: the M5Stack Stopwatch (ESP32-S3, 16 MB flash, 8 MB PSRAM, round
display, two buttons A and B, touch, speaker, vibration motor, battery). Most
of that list comes from a third-party reference and is unverified; see
[docs/boards.md](docs/boards.md) for what has and has not been observed.

## Quick start

```sh
python3 -m venv .venv                       # Python 3.10 to 3.14
.venv/bin/pip install -r requirements.txt
.venv/bin/pio run -e stopwatch              # build
.venv/bin/pio device list                   # identify the board before flashing
.venv/bin/pio run -e stopwatch -t upload    # flash the device you identified
```

The pinned platform rejects Python 3.15. On Windows use `.venv\Scripts\pio` and
`.venv\Scripts\pip`. The environment that runs PlatformIO must contain PyYAML
(`requirements.txt`).

After an upload the Stopwatch can stay in ROM download mode, and its serial
port can change name. How to recover and what to use instead of `ttyACM`
numbers is in [docs/flashing-and-ota.md](docs/flashing-and-ota.md).

[docs/getting-started.md](docs/getting-started.md) walks through the first
build, the serial log and WiFi.

## Tests

```sh
.venv/bin/pio run -e stopwatch      # the packaging tests need a firmware build
bash scripts/check.sh               # native C++ tests, then Python tests
cd web && npm ci && npm run check && npm test && npm run build
```

Details and CI are in [docs/testing.md](docs/testing.md). Passing tests and
compiles do not prove display, touch, sound, vibration, WiFi, OTA or battery
behavior.

## Configuration

Edit [config.yaml](config.yaml) and rebuild. It holds the project name, WiFi,
OTA and display switches, and button gesture timing. Invalid entries fail the
build with the path of the problem. Never put secrets in it: it is embedded in
published firmware. OTA and development WiFi credentials go in the gitignored
`secrets.yaml` (copy `secrets.example.yaml`). Reference:
[docs/configuration.md](docs/configuration.md).

## Layout

```text
config.yaml              project name, module switches, gesture timing
secrets.example.yaml     template for the gitignored secrets.yaml
platformio.ini           envs: stopwatch (firmware), native (host tests)
boards/boards.yaml       what the Stopwatch has (buttons, display, battery)
src/                     main.cpp wiring and the pet scene
pets/<id>/               one pet: pet.yaml, sprite sheet, background, credits
ui/                      pixel font sheet and font.yaml
lib/sprite               art data layouts, animation stepping, font layout (pure)
lib/core                 Log.h, Every.h (pure)
lib/board                Stopwatch hardware: buttons, touch, sound, vibration, brightness
lib/input                Gesture.h: single, double and long press detection (pure)
lib/store                NVS settings wrapper
lib/improv               Improv Serial codec (pure)
lib/net                  WiFi, Improv handler, OTA
lib/display              display canvas and drawing helpers
scripts/                 config generator, packaging, checks and their tests
test/                    native C++ tests
web/                     Astro site with the browser installer
docs/                    reference docs; docs/archive/ is history only
assets/                  local art packs, gitignored, never committed
PRD.md, PROJECT_PLAN.md  requirements and task list
CREDITS.md               art credits and licence terms
TODO.md                  physical checks, observed and pending
AGENTS.md                working rules for people and agents
```

A pet is a folder: `pets/<id>/pet.yaml` names the sprite sheet, frame size,
scale, background and animations, and the build converts it into firmware
data (see [docs/rendering.md](docs/rendering.md)). A wrong `pet.yaml` fails
the build with the path of the bad key. The planned `lib/timer` and
`teas.yaml` do not exist yet.

## Docs

- [Getting started](docs/getting-started.md)
- [Configuration](docs/configuration.md)
- [Flashing, OTA and releases](docs/flashing-and-ota.md)
- [Modules](docs/modules.md)
- [Board](docs/boards.md)
- [Rendering](docs/rendering.md)
- [Testing](docs/testing.md)
- [docs/archive/](docs/archive/README.md): the starter template this project began from

## Credits

The art comes from the Sprout Lands packs by Cup Nooble, used under their
free non-commercial licence: the mascot and the pixel font from the UI pack,
the background tiles from the Sprites pack. Only the files in use are in this
repository, not the packs. See
[CREDITS.md](CREDITS.md) for the terms; the code licence does not cover the art.

## Licence

The code is MIT licensed, see [LICENSE](LICENSE). Art assets are covered by
their own terms in [CREDITS.md](CREDITS.md).
