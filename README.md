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
  starts the next steep. The number of repeats is set in `firmware/config.yaml`. After
  the last steep an all-done screen waits for A. B (before a session) opens the
  tea picker: B next tea, A select (remembered across restarts), hold B back.
  Double-click A on the home screen mutes or unmutes the sound (remembered;
  MUTED is shown). Hold B ends a running session, and A+B ends it at once.
- **The pet:** Sprout watches while tea brews, hops when tea is ready and
  sleeps when nothing runs. Which animation and motion each state uses is the
  `states` block of `firmware/pets/sprout/pet.yaml`.
- **Idle:** after a while with no button press or touch (set in `firmware/config.yaml`),
  the screen dims. On the timer pages the pet sleeps too. The press or touch that
  wakes it does nothing else.
- **Start:** a title sequence plays before the Start Menu: the ARDA logo with a
  chime (silent on mute), then the credits. A press skips to the next card. The
  cards are in [title-sequence.yaml](firmware/title-sequence.yaml); see
  [firmware/docs/title-sequence.md](firmware/docs/title-sequence.md).
- **Demo:** A replays the current animation, B plays the next one.
- **About:** seven views, B for the next one (wrapping): project name, version,
  battery and WiFi; a QR code that opens the project website; the update view
  (installed and new version; A checks, and double-click A installs when a newer
  release is known); memory; chip, screen and sensors, with whether the BMI270
  and RX8130 answer on I2C; uptime, lowest memory, battery voltage and reset
  reason; and the hardware test view (A runs beep, buzz and brightness in turn).
- The teas are in [teas.yaml](firmware/teas.yaml). Every screen's look (colours, text,
  buttons, positions) is a theme in `firmware/ui/themes/`, changed without touching
  code: see [firmware/docs/ui.md](firmware/docs/ui.md).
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
[firmware/docs/boards.md](firmware/docs/boards.md) for what has and has not been observed.

## Quick start

```sh
python3 -m venv .venv                       # Python 3.11 to 3.14; if python3 is newer: python3.12 -m venv .venv
.venv/bin/pip install -r firmware/requirements.txt
.venv/bin/pio run -d firmware -e stopwatch  # build
.venv/bin/pio device list                   # identify the board before flashing
.venv/bin/pio run -d firmware -e stopwatch -t upload    # flash the device you identified
```

The pinned platform rejects Python 3.15, and the pinned Pillow needs 3.11. On Windows use `.venv\Scripts\pio` and
`.venv\Scripts\pip`. The environment that runs PlatformIO must contain PyYAML
(`firmware/requirements.txt`).

After an upload the Stopwatch can stay in ROM download mode, and its serial
port can change name. How to recover and what to use instead of `ttyACM`
numbers is in [firmware/docs/flashing-and-ota.md](firmware/docs/flashing-and-ota.md).

[firmware/docs/getting-started.md](firmware/docs/getting-started.md) walks through the first
build, the serial log and WiFi.

## Tests

```sh
pnpm install                                  # once, at the repository root
.venv/bin/pio run -d firmware -e stopwatch    # the packaging tests need a firmware build
pnpm check                                    # firmware, site and desktop checks
```

Details and CI are in [docs/testing.md](docs/testing.md). Passing tests and
compiles do not prove display, touch, sound, vibration, WiFi, OTA, updates or battery
behavior.

## Configuration

Edit [config.yaml](firmware/config.yaml) and rebuild. It holds the project name and website, WiFi,
OTA, updates and display switches, button gesture timing, the alert and idle timing and
which UI theme to use. Invalid entries fail the
build with the path of the problem. Never put secrets in it: it is embedded in
published firmware. OTA and development WiFi credentials go in the gitignored
`firmware/secrets.yaml` (copy `firmware/secrets.example.yaml`). The gitignored
`firmware/secrets.yaml` and `firmware/platformio_override.ini` are read from `firmware/`; git does not
move ignored files, so a copy left at the repository root is silently unused (OTA or development WiFi
then stays off) and should be moved into `firmware/`. Reference:
[firmware/docs/configuration.md](firmware/docs/configuration.md).

## Repository layout

- `firmware/`: the PlatformIO project, its YAML content, art, host tools and [docs](firmware/docs/modules.md).
- `web/`: the Astro site (home, browser installer, makers, desktop app and command line pages).
- `desktop/`: Tea Pet Studio, the desktop app; `desktop/cli/` is `tea-pet`.
- `packages/`: shared code, `screen/` (draws the screens on a canvas) and `brand/` (app names and links).
- `docs/`: cross-project docs; `docs/archive/` is history only.

A pet is a folder: `firmware/pets/<id>/pet.yaml` names the sprite sheet, frame size,
scale, background and animations, and says which animation and motion show
each pet state (`states`). The build converts it into firmware data (see
[firmware/docs/rendering.md](firmware/docs/rendering.md) and [firmware/docs/configuration.md](firmware/docs/configuration.md)). A theme is a folder too:
`firmware/ui/themes/<id>/theme.yaml` places every piece of text, button and image on
every screen, and `ui.theme` in `firmware/config.yaml` picks it ([firmware/docs/ui.md](firmware/docs/ui.md)).
`firmware/teas.yaml` lists the teas and their steep times. A mistake in any of them
fails the build with the file and the path of the bad key.

## Website

Live at <https://areimel.github.io/tea-pet-gadget/>, with the browser installer
for the latest release. `web/` is the Astro site. The home and install pages show the device in 3D
(three.js), with the pet running on its screen and the 2D device as the
fallback. `/three-js-test/` is an unlisted reference page for the 3D device.
The 3D model is made from M5Stack's STL by `pnpm models` (from `web/`),
which writes the committed `web/public/models/<id>.glb`; see
[web/models/README.md](web/models/README.md).

## Docs

Firmware docs are in `firmware/docs/`, the rest in `docs/`.

- [Getting started](firmware/docs/getting-started.md)
- [Configuration](firmware/docs/configuration.md)
- [Flashing, updates and releases](firmware/docs/flashing-and-ota.md)
- [Modules](firmware/docs/modules.md)
- [Desktop app](docs/desktop-app.md)
- [UI themes](firmware/docs/ui.md)
- [Title sequence](firmware/docs/title-sequence.md)
- [Board](firmware/docs/boards.md)
- [Rendering](firmware/docs/rendering.md)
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
