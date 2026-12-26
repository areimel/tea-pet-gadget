# Tea Pet Gadget

Firmware for the M5Stack Stopwatch: a multi-steep tea timer with a virtual
pixel pet for company. The first pet is Sprout, the mascot of the Sprout Lands
art packs.

## Status

Early. The device starts on a Start Menu with three buttons: Timer, Demo and
About. B moves the highlight, A opens the highlighted page, and a tap opens a
button. A and B pressed together go to the Start Menu from any screen, and a
hold of B goes back one level. On every screen a label on the rim beside each
button says what it does now, and a notice near the bottom lists the
double-click and hold actions.

- **Timer:** shows the selected tea. A starts a steep, A pauses and resumes,
  double-click A skips to the end of the steep. When a steep ends a tea-ready
  jingle and a vibration play; they repeat until A dismisses them, and A then
  starts the next steep. The number of repeats is set in `config.yaml`. After
  the last steep an all-done screen waits for A. B (before a session) opens the
  tea picker: B next tea, A select (remembered across restarts), hold B back.
  Double-click A on the home screen mutes or unmutes the sound (remembered;
  MUTED is shown). Hold B ends a running session, and A+B ends it at once.
- **The pet:** Sprout watches while tea brews, hops when tea is ready and
  sleeps when nothing runs. Which animation and motion each state uses is the
  `states` block of `pets/sprout/pet.yaml`.
- **Idle:** after a while with no button press or touch (set in `config.yaml`),
  the screen dims. On the timer pages the pet sleeps too. The press or touch that
  wakes it does nothing else.
- **Start:** a title sequence plays before the Start Menu: the ARDA logo with a
  chime (silent on mute), then the credits. A press skips to the next card. The
  cards are in [title-sequence.yaml](title-sequence.yaml); see
  [docs/title-sequence.md](docs/title-sequence.md).
- **Demo:** A replays the current animation, B plays the next one.
- **About:** seven views, B for the next one (wrapping): project name, version,
  battery and WiFi; a QR code that opens the project website; the update view
  (installed and new version; A checks, and double-click A installs when a newer
  release is known); memory; chip, screen and sensors, with whether the BMI270
  and RX8130 answer on I2C; uptime, lowest memory, battery voltage and reset
  reason; and the hardware test view (A runs beep, buzz and brightness in turn).
- The teas are in [teas.yaml](teas.yaml). Every screen's look (colours, text,
  buttons, positions) is a theme in `ui/themes/`, changed without touching
  code: see [docs/ui.md](docs/ui.md).
- Also: WiFi provisioning over Improv Serial, wireless upload for development,
  updates from the project site in release builds, and a `health:` log line a
  minute (memory and uptime, serial only).

Not built yet: emote bubbles, a pet picker, a second pet, and touch on the pet
(tapping it does nothing yet). What is planned, and in what order, is in
[PROJECT_PLAN.md](PROJECT_PLAN.md); the requirements are in [PRD.md](PRD.md).

Hardware behavior is mostly unverified. The device has been seen to boot this
firmware to the Start Menu and log `health:` lines over USB serial, and the
owner has seen the earlier pet screen look right. How the new pages look, touch
taps, the jingle, the vibration, mute, idle dimming, the pet's reactions and a
timer session have not been observed. The lists are in [TODO.md](TODO.md).

## Desktop app

Tea Pet Studio, in `desktop/`, is a desktop app for people who do not code. It
installs the firmware over USB, edits the teas, pets and themes, builds your own
firmware and installs it. A build of your own does not update itself over WiFi.
How to install it is on the [Desktop app page](https://areimel.github.io/tea-pet-gadget/studio/).
It also has a command line, `tea-pet`, for developers and AI assistants
([Command line page](https://areimel.github.io/tea-pet-gadget/cli/)).
Neither has installed anything on a device yet, and nobody has used the editors
in the running app. See [desktop/README.md](desktop/README.md) and
[docs/desktop-app.md](docs/desktop-app.md).

## Hardware

One target: the M5Stack Stopwatch (ESP32-S3, 16 MB flash, 8 MB PSRAM, round
display, two buttons A and B, touch, speaker, vibration motor, battery). Most
of that list comes from a third-party reference and is unverified; see
[docs/boards.md](docs/boards.md) for what has and has not been observed.

## Quick start

```sh
python3 -m venv .venv                       # Python 3.11 to 3.14
.venv/bin/pip install -r requirements.txt
.venv/bin/pio run -e stopwatch              # build
.venv/bin/pio device list                   # identify the board before flashing
.venv/bin/pio run -e stopwatch -t upload    # flash the device you identified
```

The pinned platform rejects Python 3.15, and the pinned Pillow needs 3.11. On Windows use `.venv\Scripts\pio` and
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
cd desktop && pnpm install && pnpm typecheck && pnpm test && pnpm test:cli && pnpm build
```

Details and CI are in [docs/testing.md](docs/testing.md). Passing tests and
compiles do not prove display, touch, sound, vibration, WiFi, OTA, updates or battery
behavior.

## Configuration

Edit [config.yaml](config.yaml) and rebuild. It holds the project name and website, WiFi,
OTA, updates and display switches, button gesture timing, the alert and idle timing and
which UI theme to use. Invalid entries fail the
build with the path of the problem. Never put secrets in it: it is embedded in
published firmware. OTA and development WiFi credentials go in the gitignored
`secrets.yaml` (copy `secrets.example.yaml`). Reference:
[docs/configuration.md](docs/configuration.md).

## Layout

```text
config.yaml              project name and website, module switches, gesture timing
secrets.example.yaml     template for the gitignored secrets.yaml
platformio.ini           envs: stopwatch (firmware), native (host tests)
boards/boards.yaml       what the Stopwatch has (buttons, display, battery, sensors)
teas.yaml                the tea presets
src/                     main.cpp wiring, App, Page.h and screens/ (the pages)
pets/<id>/               one pet: pet.yaml, sprite sheet, background, credits
ui/themes/<id>/          one UI theme: theme.yaml, font, button art, credits
lib/sprite               art data layouts, animation stepping, font layout (pure)
lib/pet                  pet state mapping and motion offsets (pure)
lib/alert                alert steps, repeat schedule and jingle data (pure)
lib/core                 Log.h, Every.h (pure)
lib/board                Stopwatch hardware: buttons, touch, sound, vibration, brightness
lib/input                Gesture, Controls (buttons to meanings), Chord (A+B), IdleTimer (pure)
lib/store                NVS settings wrapper
lib/improv               Improv Serial codec (pure)
lib/net                  WiFi, Improv handler, OTA, updater (Updater.cpp)
lib/update               update version, release file and check schedule (pure)
lib/display              display canvas, drawing helpers and the theme renderer
lib/ui                   theme data layouts and layout logic (pure)
lib/timer                tea session state machine and text formats (pure)
lib/info                 About page text formats (pure)
scripts/                 config generator, packaging, checks and their tests
test/                    native C++ tests
web/                     Astro site: home, browser installer, makers and command line pages
desktop/                 Tea Pet Studio, the desktop app; desktop/cli is tea-pet
packages/screen/         draws the screens on a canvas, for the site and the app
docs/                    reference docs; docs/archive/ is history only
assets/                  local art packs, gitignored, never committed
PRD.md, PROJECT_PLAN.md  requirements and task list
CREDITS.md               art credits and licence terms
TODO.md                  physical checks, observed and pending
AGENTS.md                working rules for people and agents
```

A pet is a folder: `pets/<id>/pet.yaml` names the sprite sheet, frame size,
scale, background and animations, and says which animation and motion show
each pet state (`states`). The build converts it into firmware data (see
[docs/rendering.md](docs/rendering.md) and [docs/configuration.md](docs/configuration.md)). A theme is a folder too:
`ui/themes/<id>/theme.yaml` places every piece of text, button and image on
every screen, and `ui.theme` in `config.yaml` picks it ([docs/ui.md](docs/ui.md)).
`teas.yaml` lists the teas and their steep times. A mistake in any of them
fails the build with the file and the path of the bad key.

## Website

Live at <https://areimel.github.io/tea-pet-gadget/>, with the browser installer
for the latest release. `web/` is the Astro site. The home and install pages show the device in 3D
(three.js), with the pet running on its screen and the 2D device as the
fallback. `/three-js-test/` is an unlisted reference page for the 3D device.
The 3D model is made from M5Stack's STL by `npm run models` (from `web/`),
which writes the committed `web/public/models/<id>.glb`; see
[web/models/README.md](web/models/README.md).

## Docs

- [Getting started](docs/getting-started.md)
- [Configuration](docs/configuration.md)
- [Flashing, updates and releases](docs/flashing-and-ota.md)
- [Modules](docs/modules.md)
- [Desktop app](docs/desktop-app.md)
- [UI themes](docs/ui.md)
- [Title sequence](docs/title-sequence.md)
- [Board](docs/boards.md)
- [Rendering](docs/rendering.md)
- [Testing](docs/testing.md)
- [docs/archive/](docs/archive/README.md): the starter template this project began from

## Credits

The art comes from the Sprout Lands packs by Cup Nooble, used under their
free non-commercial licence: the mascot, the pixel font and the button art from the UI pack,
the background tiles from the Sprites pack. Only the files in use are in this
repository, not the packs. See
[CREDITS.md](CREDITS.md) for the terms; the code licence does not cover the art.

## Licence

The code is MIT licensed, see [LICENSE](LICENSE). Art assets are covered by
their own terms in [CREDITS.md](CREDITS.md).
