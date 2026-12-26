# Tea Pet Gadget

Firmware for the M5Stack Stopwatch: a multi-steep tea timer with a virtual pixel pet. It began as an ESP32
starter template (see `docs/archive/`); its keyboard feature, example app and other boards were removed. What
is built today is a Start Menu (Timer, Demo, About) drawn by a generic renderer from UI themes in
`ui/themes/`, a tea timer with a tea picker over the presets in `teas.yaml`, a tea-ready alert (a jingle and
vibration, repeated until dismissed) with a mute toggle, the first pet, Sprout (the Sprout Lands mascot),
reacting to the timer from `pets/sprout/` data, dimming and sleeping when idle, a title sequence at start
(cards from `title-sequence.yaml`), button and touch logging, About pages (device facts, a website QR code,
updates, self-test), WiFi provisioning over Improv Serial, development OTA and updates from the project site
(release builds). The website also shows a 3D preview of the device with the pet running on its screen. A
desktop app, Tea Pet Studio (`desktop/`), installs the firmware over USB, edits teas, pets and themes and
builds a user's own firmware, from its window or its command line, `tea-pet`; its screen renderer,
`packages/screen/`, is shared with the website. Everything else is planned: see `PROJECT_PLAN.md`. The alert,
mute, idle, pet, title sequence, OTA and update paths, and the standard buttons (A+B, hold B), are built and
host-tested but not yet observed on the device; neither is anything the app or `tea-pet` installs on a device
(`tea-pet` has only listed a plugged-in one), and the editors have not been used by a person in the running
app.

## Working agreements

- Keep the app small and readable, prefer clear modules over extra features, and do not add network services,
  runtime configuration systems or captive portals without a request. The only runtime configuration is WiFi
  credentials provisioned over Improv Serial, plus the remembered tea and mute choices (and, once built, the
  remembered pet). The desktop app changes nothing in the firmware.
- `PRD.md` is the fixed requirements document. Change it only by deliberate revision (bump its version and add
  a revision-history line); never edit it as a side effect of other work.
- `PROJECT_PLAN.md` is the task list. Follow its rules: take the first open item, claim it (`[~]`) in its own
  commit before starting, tick it (`[x]`) in the commit that does the work, add new work as a new item instead
  of doing it silently, and add a Progress log line when a session ends.
- Targets are the envs in `platformio.ini`: `stopwatch` (firmware) and `native` (host tests), on the pinned
  pioarduino platform (Arduino-ESP32 3.3.x), M5Unified and M5GFX. Do not bump pins without a build of every
  env.
- The Python virtual environment must use Python 3.11 to 3.14. The pinned platform rejects 3.15 (observed);
  the pinned Pillow needs 3.11.
- Preserve user changes. Do not push commits unless requested. Use a TODO list and focused local commits with
  descriptive titles and bodies. Keep parallel workstreams on distinct files and coordinate shared interfaces.

## Sources of truth

| Fact | Lives in | Never also in |
|---|---|---|
| Requirements and goals | `PRD.md` | code comments, README |
| Task status and order | `PROJECT_PLAN.md` | commit messages, README |
| Project name, module switches, gesture timing, alert and idle timing, UI theme | `config.yaml` | firmware, web copy, generated headers (`generated_config.h` is generated, ignored) |
| Website address (`project.website`) | `config.yaml` (`project.website`) | docs copies, firmware |
| Version | git tag or `--version`; fallback `git describe --tags --always`, then `0.0.0-dev` | `config.yaml` |
| Build facts: board, partitions, flash, memory type | `platformio.ini` | `boards/boards.yaml` |
| Board capabilities: label, chip, buttons, display, battery, driver, screen, sensors | `boards/boards.yaml` | `platformio.ini` |
| Bootloader offset | `BOOTLOADER_OFFSET` in `scripts/firmware_images.py` (0x0 for the ESP32-S3) | elsewhere |
| OTA password, dev WiFi credentials, dev update URL (`update_url`) | gitignored `secrets.yaml` | `config.yaml`, tests, fixtures, manifests, `index.json` |
| Update site URL and check interval | `config.yaml` (`updates`) | `update.txt`, manifests, web copy |
| Site project copy | `firmware/index.json` (from `config.yaml`), then `web/src/content/site.ts` | duplicated literals |
| UI look and layout: colours, text styles, sprites, font, the global layout, position of every element on every screen | `ui/themes/<id>/theme.yaml` | C++, docs copies of coordinates |
| Words of the button labels and notice | the page's `hints()` in `src/screens/` | `theme.yaml` |
| UI contract: the screens, value slots and button actions a theme may use | `scripts/config/ui_contract.py` | `theme.yaml`, C++ enums (emitted from it), docs copies of the lists |
| Teas: names, temperatures, steep times | `teas.yaml` | firmware, docs copies |
| Title cards: order, look, timing, chime | `title-sequence.yaml` (images in `title/`) | firmware, `theme.yaml`, docs copies |
| Pet looks and reactions: animation and motion per pet state | `pets/<id>/pet.yaml` (`states`) | firmware, docs copies |
| Physical observations | `TODO.md` | README, docs |
| 3D device look (materials, lights, camera presets) | `web/src/lib/device3d/look.ts` | scene modules, docs copies |
| Device 3D models (STL source, parts, discs) | `web/models/<id>/model.yaml` | `web/public/models/*.glb` (generated), code |
| Art credits and licence terms | `CREDITS.md` | elsewhere |
| The device's USB id | `desktop/shared/firmware/usbId.ts` (observed: `TODO.md`, `docs/boards.md`); the udev rule in `desktop/build/` is a copy checked by a test | other code |
| Desktop IPC channels | `desktop/shared/ipc/*.ts` | handlers or page code |
| `tea-pet` commands: names, arguments, help | the declarations in `desktop/cli/commands/` | docs copies of the list; `web/src/content/cli-reference.json` and `web/public/llms.txt` are generated (`pnpm docs:cli`) |
| Desktop app identity: name, ids, repository, links | `desktop/shared/brand.ts` (`package.json` and `electron-builder.yml` copies are tested) | other code |
| The app's private Python and hashed lock files | `desktop/resources/python/` (from `requirements.txt`) | TypeScript |
| Screen drawing and timer texts shared by site and app | `packages/screen/` | `web/`, `desktop/` copies |
| Release tags | firmware `vX.Y.Z`; desktop app `desktop-vX.Y.Z` | |

## Global constraints

- **No secrets** in `config.yaml`, tests, fixtures, manifests or `index.json`. `config.yaml` is embedded in
  published firmware and text in it is public.
- **OTA scope:** wireless upload (`FEATURE_OTA`) only when `ota.enabled`, `wifi.enabled` and an `ota_password`
  in `secrets.yaml` all hold; CI and release builds have no secrets file, so OTA is off. Updates
  (`FEATURE_UPDATE`) need `updates.enabled`, WiFi and the display, hold no secret and are in releases. They
  are HTTPS plus SHA-256, not signed: a device installs only from `updates.url`.
- **Release version:** `firmware.bin` must embed its tag (`--check-version`), or devices offer themselves the
  same update forever.
- **Gating:** every optional module's `.cpp` is wrapped in `#if FEATURE_<X>` (`FEATURE_WIFI`, `FEATURE_OTA`,
  `FEATURE_UPDATE`, `FEATURE_DISPLAY`). Do not rely on `lib_ldf_mode`. `FEATURE_DISPLAY` also needs a board
  with a display.
- **Serial:** never block waiting for USB serial. Improv Serial shares the log port and must tolerate
  non-Improv bytes.
- **Reflash safety:** the web installer must never write inside the NVS partition. Parts stay separate
  (bootloader, partitions, boot_app0, firmware); no merged image; `new_install_prompt_erase: true`.
- **File size:** every source file stays at or under 300 lines (README at or under 250). Anything repeated
  three or more times becomes a shared helper or component.
- **Art licensing:** the Sprout Lands packs are free for non-commercial use and may not be redistributed as
  packs. The pack zips live in `assets/`, which is gitignored and never committed; only the files the project
  uses are extracted (today: the mascot sheet, the font and the two button images from the UI pack, in
  `ui/themes/sprout/`, and a background composed from Sprites pack tiles). Whether UI pack art may sit in a
  public repo is an open question in `PRD.md` section 15; the owner chose to commit it meanwhile. `title/`
  holds the ARDA logo, the agency's mark, used with the owner's permission; it is not covered by the code
  licence. `CREDITS.md` holds the credit and the licence terms; keep it current with every asset added. The
  project is non-commercial.
- **Hardware claims:** report hardware behavior as pending unless observed. A compile or a passing host test
  is not an observation. Make no battery life claims.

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
- `web/` is the independent Astro site with five pages: home, install, makers, the desktop app (`/studio/`) and
  the command line (`/cli/`). It reads the packaged `index.json` and its own `src/content/*.ts` copy. At build
  time, through `src/lib/device.ts`, it also reads `teas.yaml` and the site pet's `pet.yaml` and art. It does not
  duplicate `config.yaml`, teas or pet data.
- `packages/screen/`: draws the firmware's screens on a canvas from parsed theme and pet objects (the same
  layout, font and timer texts as the firmware), for the site, the app and `tea-pet preview`; no dependencies.
  `web/src/lib/theme.ts` reads the active theme from `ui/themes/<id>/`; `web/src/lib/screen/` re-exports the
  package and adds the steeping countdown. `web/src/components/DeviceScreen.astro` takes its layout from the
  same reader.
- `scripts/check_content.py` (the build's validators over a project, as JSON; writes nothing) and
  `scripts/print_contract.py` (the UI and pet contract as JSON) serve the desktop app.
- `desktop/`: the Electron app. Sections Device, Teas, Pets, Themes, Build. It ships the tracked firmware
  source, keeps the user's edits apart from it, and builds with updates and OTA off, only the chosen pet, and
  a `-custom` version. It never takes a `config.yaml` from a user or a pack. `desktop/cli/` is `tea-pet`, the
  same engine without a window (under the app's binary in Node mode), sharing the app's user data folder; the
  engine gets its folders and events from a `Host` (`electron/features/host.ts`), never from Electron. Its
  rules: `desktop/AGENTS.md`; its relation to the firmware: `docs/desktop-app.md`.
- `web/src/lib/device3d/`: the three.js viewer. `look.ts` holds the scene's materials, lights, tone mapping
  and camera presets; `viewer.ts` builds the renderer and scene, `model.ts` loads the GLB, `screenFeed.ts`
  draws the screen texture, and `registry.ts` and `input.ts` are its API and gestures.
  `web/src/components/Device3D.astro` shows it on the home hero and on the install page, with the 2D device as
  the fallback (no WebGL, an error, or before the first frame). `/three-js-test/` is an unlisted reference
  page for it.
- `web/scripts/models/` and `web/models/<id>/model.yaml`: a reusable STL-to-GLB pipeline for M5Stack devices.
  `model.yaml` gives the source URL and sha256, the orientation, the STL parts to keep and the generated discs
  (screen, mask, glass, interior); `build-model.ts` validates it, downloads the STL to the gitignored
  `web/models/.cache/` and writes the committed `web/public/models/<id>.glb`. Adding a device needs no code
  change; the steps are in `web/models/README.md`.

Planned, not yet existing (see `PROJECT_PLAN.md` for order and "done when"): emote bubbles (plan 4.3a), the
pet picker, remembering the pet, touch shortcuts (tap the pet for `poked`, tap the timer to start or pause;
`poked` is defined in `states` but nothing triggers it yet), and a second pet (chicken or cow). Do not
describe these as existing until they are built. Hold A is reserved for the pet picker; nothing else may use
it. The app also has no title card editor or 3D preview.

## Build and validation

Create a Python 3.11 to 3.14 virtual environment and install `requirements.txt` into it. Use `.venv/bin/pio
run -e stopwatch` for a firmware build and `.venv/bin/pio device list` to identify serial devices. On Windows
the same tools are `.venv\Scripts\pio` and `.venv\Scripts\python`. The PlatformIO Python environment must
contain PyYAML and Pillow for the pre-build generator (on this machine that was `~/.platformio/penv`, not
`.venv`).

- Logic changes: `.venv/bin/pio test -e native` and `.venv/bin/python -m unittest discover -s scripts/tests
  -v`, or both with `bash scripts/check.sh`. Build the firmware env first; the packaging tests use
  PlatformIO's esptool.
- Build every env you could have affected (`python scripts/list_envs.py` lists them) and verify a build after
  integration.
- Web changes: `npm ci`, `npm run check`, `npm test` and `npm run build` in `web/`. A change in
  `packages/screen/` is a web and a desktop change.
- Desktop changes: `pnpm install`, `pnpm typecheck`, `pnpm test`, `pnpm test:cli` and `pnpm build` in
  `desktop/` (Node 24; needs `.venv` with PyYAML). After changing a `tea-pet` command or its guide, run
  `pnpm docs:cli` there and commit the two generated web files.
- Web model changes: after editing `web/models/<id>/model.yaml` or the pipeline, run `npm run models` in
  `web/` (or `npx tsx scripts/models/build-model.ts <id>`) and commit the regenerated
  `web/public/models/<id>.glb` with the change.
- Windows has no native compiler by default: use WSL or `docker run --rm -v "${PWD}:/src" -w /src gcc:14 sh -c
  "..."`.
- Keep the README, `docs/`, `config.yaml` comments and the validation limits in `scripts/config/sections/*.py`
  aligned. Do not copy a limit into docs without checking the code.
- Do not claim a successful compile proves display rendering, touch, sound, vibration, button identity, WiFi
  provisioning, OTA, updates or battery runtime.

## Flashing safety

Before flashing, reidentify the intended USB device and verify its chip and flash identity. Flash only within
the user's authorization. Port names are examples, not stable device identifiers. Close serial monitors before
uploading. Never run erase, upload or `espota` against a device the user has not named. Report physical checks
as pending unless observed or confirmed by the user, and record them in `TODO.md` with date, build and
observer.

Observed on the Stopwatch (2026-12-11, recorded in `TODO.md`):

- After `pio run -t upload`, or any esptool run that ends with "Hard resetting via RTS pin", the board stays
  in ROM download mode. Return it to the app with `esptool --port <port> --after watchdog-reset chip-id`.
- The port re-enumerates and its `/dev/ttyACM*` name can change. Use the `/dev/serial/by-id/` path instead of
  a `ttyACM` number.

## CodeGraph

In repositories indexed by CodeGraph (a `.codegraph/` directory exists at the repo root), reach for it BEFORE grep/find or reading files when you need to understand or locate code:

- **MCP tool** (when available): `codegraph_explore` answers most code questions in one call — the relevant symbols' verbatim source plus the call paths between them, including dynamic-dispatch hops grep can't follow. Name a file or symbol in the query to read its current line-numbered source. If it's listed but deferred, load it by name via tool search.
- **Shell** (always works): `codegraph explore "<symbol names or question>"` prints the same output.

If there is no `.codegraph/` directory, skip CodeGraph entirely — indexing is the user's decision.
<!-- CODEGRAPH_END -->
