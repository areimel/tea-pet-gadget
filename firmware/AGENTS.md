# Firmware rules

The PlatformIO project for the M5Stack Stopwatch. Paths here are relative to `firmware/`; root files are
written `../`. The commands are run from the repository root, where the Python `.venv/` is (`assets/` is there
too). The repository's rules in `../AGENTS.md` apply as well: sources of truth, global constraints and
flashing safety. **Never flash, erase or upload to a device the user has not named.**

## Targets

- Targets are the envs in `platformio.ini`: `stopwatch` (firmware) and `native` (host tests), on the pinned
  pioarduino platform (Arduino-ESP32 3.3.x), M5Unified and M5GFX. Do not bump pins without a build of every
  env.
- The Python virtual environment must use Python 3.11 to 3.14. The pinned platform rejects 3.15 (observed);
  the pinned Pillow needs 3.11.

## Constraints

- **OTA scope:** wireless upload (`FEATURE_OTA`) only when `ota.enabled`, `wifi.enabled` and an `ota_password`
  in `secrets.yaml` all hold; CI and release builds have no secrets file, so OTA is off. Updates
  (`FEATURE_UPDATE`) need `updates.enabled`, WiFi and the display, hold no secret and are in releases. They
  are HTTPS plus SHA-256, not signed: a device installs only from `updates.url`.
- **Gating:** every optional module's `.cpp` is wrapped in `#if FEATURE_<X>` (`FEATURE_WIFI`, `FEATURE_OTA`,
  `FEATURE_UPDATE`, `FEATURE_DISPLAY`). Do not rely on `lib_ldf_mode`. `FEATURE_DISPLAY` also needs a board
  with a display.
- **Serial:** never block waiting for USB serial. Improv Serial shares the log port and must tolerate
  non-Improv bytes.

## Module boundaries

Built today:

- `scripts/generate_config.py` plus `scripts/config/core.py` and `scripts/config/sections/*.py` validate YAML
  and compile values into `generated_config.h`; firmware never parses key names or text. Each section exports
  `KEY`, `REQUIRED`, `DEFAULT`, `INCLUDES`, `validate(value, ctx)`, `emit(cfg, ctx)` and optionally
  `features(cfg, ctx)`. Unknown keys are errors reported with the key path. `scripts/platformio_config.py`
  runs it before each build and defines the `BOARD_*` and `FEATURE_*` compiler defines.
  `scripts/config/boards.py` validates `boards/boards.yaml` and writes `generated_board.h` (`BoardInfo`) next
  to `generated_config.h`.
- `lib/core`: `Log.h` and `Every.h`. Pure, no hardware.
- `lib/board`: `Board.h` with `BoardM5.cpp` (the only driver, selected by `BOARD_DRIVER_M5`). The only place
  that touches buttons, touch, the speaker, the vibration motor, brightness, battery, the I2C bus or the M5
  display handle. API: `begin`, `update`, `buttonCount`, `isPressed`, `batteryPercent`, `charging`, `touch(x,
  y)`, `tone(hz, ms)`, `stopTone()`, `vibrate(on)`, `setBrightness(level)`, `health()` (heap, PSRAM, stack and
  uptime numbers for the periodic `health:` log line), `deviceInfo()` (chip, memory and image sizes for
  About), `batteryMillivolts()`, `resetReason()`, `i2cPresent(addr)` and `display()`. Hardware behavior of
  touch, tone, vibration and I2C is pending.
- `lib/info/src/InfoText.h`: pure, header-only, host-tested. Formats the About page's sizes, used-of-total,
  uptime, volts and battery texts. No Arduino or hardware includes.
- `lib/input/src/Gesture.h`: pure, header-only, host-tested; no Arduino or hardware includes. `Controls.h`
  holds the `Control` enum and `controlFor(button, gesture)`, the only place that maps buttons to meanings.
  `Chord.h` fires once when both buttons are down together (A+B), re-arms after both are released, and does
  not fire after a hold has fired. `IdleTimer.h` is the inactivity detector behind the idle dimming (busy
  counts as activity).
- `lib/store`: `Settings` wraps NVS (Preferences) and skips unchanged writes.
- `lib/improv`: pure Improv Serial codec, host-tested.
- `lib/net`: WiFi, Improv Serial handler and ArduinoOTA. Improv is non-blocking and advanced by
  `net::updateImprov()`: 15 s connection timeout, credentials persisted only after success, previous
  credentials restored on failure. `Updater.{h,cpp}` checks and installs releases in the background; the spare
  slot is switched to only after size and SHA-256 match. `FEATURE_WIFI`, `FEATURE_OTA`, `FEATURE_UPDATE`.
- `lib/update`: pure, header-only, host-tested. `UpdateVersion.h` (parsing and `newer`), `UpdateRelease.h`
  (the `update.txt` parser), `UpdateSchedule.h`.
- `src/BootGuard.{h,cpp}`: the trial of firmware that arrived over WiFi. It lasts until 10 s of healthy loops;
  the loop watchdog is on meanwhile, and any restart in that time goes back to the previous firmware. USB
  flashes are not on trial.
- `lib/sprite`: pure, header-only, host-tested. `SpriteTypes.h` is the layout of generated art data (including
  `PetState`, `PetMotion` and `PetStateDef`), `Animation.h` steps animations by elapsed time, `PixelText.h`
  does font layout.
- `lib/timer`: pure, header-only, host-tested; no Arduino or hardware includes. `Session.h` is the tea session
  state machine (it also keeps the almost-ready flag the pet reads), `Tea.h` the `TeaDef` layout,
  `TimerText.h` the slot text formats.
- `lib/pet`: pure, header-only, host-tested. `PetState.h` maps the session state and the idle flag to a pet
  state and resolves it against the pet's `states` (an undefined state falls back to idle's entry, then to the
  pet's idle animation). `PetMotion.h` gives the hop and pace offsets from the time since the motion began.
- `lib/alert`: pure, header-only, host-tested. `StepPlayer.h` plays a timed sequence of steps without blocking
  (melody or vibration), `AlertSchedule.h` is the repeat rule (plays, gap, until dismissed), `Jingles.h` the
  data for the tea-ready melody and the vibration pattern.
- `lib/title`: pure, header-only, host-tested. `TitleSequence.h` is the timeline of the title cards (fade in,
  drop, hold, fade out, then the reveal of the Start Menu, with skip), `TitleTypes.h` the `TitleCardDef`
  layout.
- `lib/ui`: pure, header-only, host-tested. `UiTypes.h` is the layout of compiled theme data, `UiLayout.h`
  rectangles, hit testing, focus order, text placement and the nine-slice plan. `ButtonHints.h` is what the
  two buttons do now, the `both` word for A+B and the wording of the notice, `ArcText.h` samples text bent
  along the rim.
- `lib/display` (`Display.h`: 234x234 canvas pushed at 2x, whole or by rectangle; `SpriteDraw`, `PixelFont`,
  `Draw`, `Theme.h`) and `UiRenderer`: the generic renderer that draws any theme screen from data, with no
  layout or input logic. It draws the global layout (button labels and notice) over every screen, using the
  words from `setHints`. `UiRenderer::setPetOffset` moves the pet (hop or pace) and redraws its old and new
  place; `UiRenderer::setElementOffset` does the same for any one element (the title card's drop).
  `FEATURE_DISPLAY`. Rendering rules: `docs/rendering.md`.
- `src/App.{h,cpp}`, `src/Page.h` and `src/screens/*`: the UI controller and the pages (Menu, Timer, Tea
  picker, Demo, About). A page names its theme screen, supplies slot text, says what its buttons do now
  (`hints()`; keep it in step with its input handling) and reacts to `onPrimary` (A), `onNext` (B), `onExtra`
  (double-click A) and `onBack` (hold B); it has no drawing calls and no coordinates. `App::onControl` routes
  controls, taps and button actions: `Home` (A+B) goes to the Start Menu from any page, `Back` (hold B) goes
  to the page's `onBack()` and else to the Start Menu, and the app adds the default hint words (`Go Back`,
  `A+B: Main Menu`). It plays the title sequence first, from `begin()`: while it plays, every press or touch
  goes to `TitlePlayer` as a skip and is not passed on, the app reports busy (no dimming, no update install),
  and a firmware transfer ends it. Leaving TimerPage ends its session. It shows the `updating` screen during
  an install (motor and tone stopped). `FEATURE_DISPLAY`. Idle: after `idle.timeout_s` with no input, and
  while the page's `busy()` is false, `App` dims the screen to `idle.dim_brightness` and sets
  `PageContext::asleep`; the input that wakes it is consumed. `Page::busy()` is true while a steep runs or
  pauses or the alert rings.
- `src/AlertOutput.{h,cpp}`: the tea-ready alert on the board. Each play is the jingle (unless muted) and the
  vibration pattern, repeated by `AlertSchedule` until dismissed or the `alert.plays` limit. Mute silences the
  speaker only. Owned by `TimerPage`.
- `src/TitlePlayer.{h,cpp}`: turns `TitleSequence` into renderer, backlight and tone calls for the title cards
  at start: the drop, the fades and the chime (silent while mute is on). Owned by `App`.
- `src/screens/TimerPage`: the tea timer. It shows the timer screens, starts the alert at the end of a steep
  and handles mute (double-click A on the home screen, saved in NVS). It also drives the pet: the state from
  `petstate::of`, the animation and motion from the pet's `states`, and the pet sleeps when `asleep`.
- `pets/<id>/` (`pet.yaml`, sprite sheet, background, credit note): art as data. `scripts/config/pets.py` and
  `sprites.py` validate them and write `generated_assets.h` (`Assets::PETS`, `PET_COUNT`) on every build;
  firmware parses no YAML or PNG. The optional `states` block maps each pet state (idle, brewing,
  almost_ready, tea_ready, session_done, sleeping, poked) to an animation and a motion (none, hop, pace);
  `scripts/config/pet_states.py` validates it and emits the table, with static asserts that tie its order to
  the `PetState` and `PetMotion` enums. Adding a pet must need no C++ or Python change.
- `ui/themes/<id>/` (`theme.yaml`, `font.yaml` and an optional second font for the notice, named by
  `layout.notice.font`, font sheets, sprite PNGs, credit note): the UI as data, selected by `ui.theme` in
  `config.yaml`. `scripts/config/ui_theme.py`, `ui_elements.py`, `ui_layout.py`, `ui_emit.py` and `font.py`
  validate them against `ui_contract.py` and add `Assets::THEMES`, `ACTIVE_THEME` and the enums `Ui::Screen`,
  `Ui::Slot` and `Ui::Action` to `generated_assets.h`. Adding a theme needs no C++ or Python change; adding a
  screen, slot or action is a firmware change (contract plus a page). Reference: `docs/ui.md`.
- `teas.yaml` and `scripts/config/teas.py`: the tea presets, validated on every build into `generated_teas.h`
  (`Teas::TEAS`, `TEA_COUNT`). The stored choices are the selected tea index and the mute flag (NVS namespace
  `teapet`, keys `tea` and `mute`).
- `title-sequence.yaml` (pictures in `title/`) and `scripts/config/title.py`: the title cards shown at start,
  validated on every build with the theme's own validators and written as `Assets::TITLE_THEME`,
  `TITLE_CARDS`, `TITLE_CARD_COUNT` and `TITLE_FADE_MS` in `generated_assets.h`. An empty `cards` list or no
  file turns the sequence off. Adding or changing a card needs no C++ or Python change. Reference:
  `docs/title-sequence.md`.
- `config.yaml` sections `alert` (repeat gap and number of plays of the alert) and `idle` (timeout and dimmed
  brightness), validated by `scripts/config/sections/alert.py` and `idle.py` like the others.
- `src/main.cpp`: wiring only: board -> gestures and touch -> `App`, plus the serial logs (buttons, touch,
  battery, a `health:` line a minute), WiFi, OTA and updates. The About pages are seven views (`about`,
  `about_website`, `about_update`, `about_memory`, `about_parts`, `about_health`, `about_test`); the last is
  the hardware self-test (`SelfTest`: A runs beep, buzz (150 ms) and brightness in turn, its label naming the
  next one; a touch shows TOUCH; B goes on to the next view, wrapping past Test).
- `scripts/package_firmware.py` and `scripts/firmware_images.py`: read build outputs, validate images and the
  NVS-overlap guard, write ESP Web Tools manifests and `index.json`.
- `scripts/check_content.py` (the build's validators over a project, as JSON; writes nothing) and
  `scripts/print_contract.py` (the UI and pet contract as JSON) serve the desktop app.

Planned, not yet existing (see `../PROJECT_PLAN.md` for order and "done when"): emote bubbles (plan 4.3a), the
pet picker, remembering the pet, touch shortcuts (tap the pet for `poked`, tap the timer to start or pause;
`poked` is defined in `states` but nothing triggers it yet), and a second pet (chicken or cow). Do not
describe these as existing until they are built. Hold A is reserved for the pet picker; nothing else may use
it.

## Build and validation

Create a Python 3.11 to 3.14 virtual environment at the repository root (`.venv/`) and install
`firmware/requirements.txt` into it. Use `.venv/bin/pio run -d firmware -e stopwatch` for a firmware build and
`.venv/bin/pio device list` to identify serial devices. On Windows the same tools are `.venv\Scripts\pio` and
`.venv\Scripts\python`. The PlatformIO Python environment must contain PyYAML and Pillow for the pre-build
generator (on this machine that was `~/.platformio/penv`, not `.venv`).

- Logic changes: `.venv/bin/pio test -d firmware -e native` and `.venv/bin/python -m unittest discover -s
  firmware/scripts/tests -v`, or both with `bash firmware/scripts/check.sh`. Build the firmware env first; the
  packaging tests use PlatformIO's esptool.
- Build every env you could have affected (`python firmware/scripts/list_envs.py` lists them) and verify a
  build after integration.
- Windows has no native compiler by default: use WSL or `docker run --rm -v "${PWD}:/src" -w /src gcc:14 sh -c
  "..."`.
- Keep the README, `docs/`, `../docs/`, `config.yaml` comments and the validation limits in
  `scripts/config/sections/*.py` aligned. Do not copy a limit into docs without checking the code.

## The Stopwatch

Observed on the Stopwatch (2026-12-11, recorded in `../TODO.md`):

- After `pio run -d firmware -t upload`, or any esptool run that ends with "Hard resetting via RTS pin", the
  board stays in ROM download mode. Return it to the app with `esptool --port <port> --after watchdog-reset
  chip-id`.
- The port re-enumerates and its `/dev/ttyACM*` name can change. Use the `/dev/serial/by-id/` path instead of
  a `ttyACM` number.
