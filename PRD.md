# Tea Pet Gadget: Product Requirements

| | |
|---|---|
| Version | 1.11 |
| Date | 2026-12-26 |
| Status | Approved for build |
| Plan | [PROJECT_PLAN.md](PROJECT_PLAN.md) |

> This document is the fixed reference for what we are building and why. Change it only by deliberate revision: bump the version and add a line under Revision history. Day-to-day progress lives in PROJECT_PLAN.md.

Items marked **(assumption)** were proposed during planning and not decided by the
owner; they are listed again in section 14 so they can be confirmed or changed.

## 1. Overview

Tea Pet Gadget is firmware for the M5Stack Stopwatch that turns it into a multi-steep
tea timer with a virtual pet for company. The pet has no needs of its own: it idles,
watches each infusion, celebrates when the tea is ready and dozes off when ignored. It
looks and sounds like a lo-fi Game Boy-era game, and each pet is a folder of data and
sprites, so adding a pet needs no firmware code. The first pet is Sprout, the Sprout
Lands mascot.

A desktop app, Tea Pet Studio (`desktop/`), goes with it: it installs the firmware and
lets people who do not code change the teas, the pet and the look of the screens, then
builds their version and puts it on the device.

## 2. Problem & motivation

Gongfu-style brewing means a series of short infusions (20 s, 25 s, 35 s, ...) whose
times change with every steep and every tea. A phone timer handles this badly: it needs
re-entering each steep, pulls attention to a screen full of other things, and does not
belong on a tea table. The owner has a Stopwatch device and wants a small, charming,
single-purpose object instead. The "tea pet" (a clay figure kept on the tea tray) is the
inspiration: this one is animated and reacts to the brew.

## 3. Goals

- A whole multi-steep session can be run with two buttons: open the Timer from the
  Start Menu, pick a tea, press A for each infusion.
- The pet visibly reacts to every timer event (start, running, nearly done, ready,
  session finished, long idle).
- "Tea's ready" is impossible to miss: chiptune jingle, vibration and a pet celebration,
  with a mute toggle that keeps vibration and the screen alert.
- Adding a pet is files only: a new `pets/<id>/` folder plus a rebuild, with no C++
  changes. A wrong `pet.yaml` fails the build with the path of the bad key.
- Adding or changing a tea is one edit to `teas.yaml`.
- The UI reads as one consistent retro pixel-art game on the round screen.
- Re-skinning the UI is files only: a theme folder `ui/themes/<id>/` holds the colours,
  text styles, UI sprites and the layout of every screen. A wrong `theme.yaml` fails the
  build with the path of the bad key.
- Someone who does not code can change the teas, the pet and the theme in the desktop
  app and put the result on their device, without a terminal or a text editor.

## 4. Non-goals

- A Tamagotchi: no hunger, mood, growth, death or persistent pet state.
- Brew history, statistics or streaks.
- Editing teas or pets on the device.
- A phone app, cloud sync or accounts.
- Loading pet packs without reflashing (possible later; see section 16).
- Supporting boards other than the M5Stack Stopwatch.

## 5. Anti-goals

- Missing a steep because the alert was too quiet, too short or the screen was asleep.
- Needing touch for any core action (hands are often wet).
- Needing to edit C++ to add a pet or a tea.
- Losing the selected pet, tea or mute setting on power-off.
- Committing asset files the licence does not let us redistribute.
- A UI that looks like a default embedded menu rather than a game.

## 6. Users & personas

- **Primary: the owner, at the tea table.** Brews multi-steep tea, has one hand busy,
  glances at the device rather than studying it. Needs the next countdown to be one
  press away and the alert to be clear.
- **Secondary (later): pet authors.** Developers comfortable with a text editor and a
  sprite sheet who want to add a pet. Need a documented folder format and clear build
  errors.
- **Later: other Stopwatch owners** who flash a release from the web installer. Not
  served in v1 beyond keeping the installer working.
- **Casual makers (desktop app).** Stopwatch owners who want their own teas, pet or
  colours but do not code. Need forms and a preview instead of YAML, plain error
  messages, and one button that builds and installs.

## 7. Key user flows / stories

0. **Start Menu.** The device starts with a short title sequence (title cards such as a
   logo and credits; any press or touch skips to the next card), then shows a menu with three buttons: Timer, Demo and
   About. B moves the highlight, A opens the highlighted page, and tapping a button on
   the touch screen opens it directly. Pressing A and B together returns to the menu
   from any page (ending a running session); long B goes back one level.
1. **Brew a session.** Open Timer; the pet idles on the Timer home page with the last
   tea shown. Press A: steep 1 counts down and the pet watches. At zero: jingle,
   vibration, celebration. Press A to dismiss; the screen shows "Steep 2 · 0:25". Press
   A again when the water is on. Repeat. After the last steep the pet does a
   "session done" reaction and the device returns home.
2. **Pick a tea.** Press B on the Timer home page: one tea per view with its
   temperature and number of steeps. B shows the next tea, A selects it, long B goes
   back without changing. The choice is remembered.
3. **Pause, skip, stop.** During a countdown A pauses and resumes, double A skips to the
   end of this steep, long B ends the session and stays on the Timer home page.
4. **Mute.** Double A on the Timer home page toggles sound. A speaker icon shows the state.
   Vibration and the screen alert stay on.
5. **Change pet.** Long A on the Timer home page opens the pet picker: each pet shown
   animated with its name. The choice is remembered.
6. **Leave it alone.** After a period with no timer and no input the screen dims and
   the pet sleeps; any button wakes both.
7. **Add a pet (author).** Copy a pet folder, replace the PNGs, edit `pet.yaml`,
   rebuild, flash. The new pet appears in the picker.
8. **Touch extras.** Tap the pet for a small reaction; tap the timer to start or pause;
   tap any on-screen button.
9. **Demo.** Open Demo from the Start Menu: B shows the pet's next animation, A
   plays the current one again, with the animation's name and position (`3/7`) on screen.
10. **About.** Open About from the Start Menu: project name, version, art credit,
    battery and WiFi state. B shows the next view, wrapping: the website QR code, update,
    memory, parts, health, and the hardware self-test. On the update view A checks and double A
    installs; on the self-test A runs the tests in turn (beep, buzz, brightness).
11. **Re-skin (author).** Copy a theme folder, change colours, sprites or element
    positions in `theme.yaml`, set `ui.theme` in `config.yaml`, rebuild, flash.

The buttons follow one rule on every screen (owner, 2026-12-19):

| Input | Kind | Meaning |
|---|---|---|
| A and B together | Global | Start Menu, from anywhere; ends a running session at once |
| Long B | Global | Back one level; during a session, end it |
| A | Per screen | The screen's main action |
| B | Per screen | Next item, wrapping |
| Double A | Per screen | The screen's one extra action |

Double B is not used. Long A is kept for the pet picker (flow 5).

Home and timer screens (round display, content inside the centred safe square):

```
  START            TEAS     PAUSE
      .-----------.             .-----------.
    /   Oolong  [♪] \         /   Steep 2/6   \
   |                 |       |                 |
   |      (pet)      |       |      0:25       |
   |                 |       |      (pet)      |
    \               /         \               /
      '-----------'             '-----------'
  Double-Click A: Mute      Double-Click A: Skip
  Hold B: Go Back           Hold B: End Session
```

The two lines under each drawing are the notice; on the device they sit inside the
circle, below the pet.

## 8. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| **Timer** | | |
| FR-1 | A tea preset has a name, a water temperature and an ordered list of steep durations in seconds | MVP |
| FR-2 | Teas are defined in `teas.yaml`, validated at build time; about six teas ship by default **(assumption)** | MVP |
| FR-3 | A session steps through the steeps of the selected tea, one countdown per steep, started by the user each time | MVP |
| FR-4 | The timer screen shows the remaining time, the steep number and the steep count | MVP |
| FR-5 | A countdown can be paused, resumed, skipped and the session ended early | MVP |
| FR-6 | Countdown accuracy does not depend on frame rate or screen state (uses elapsed time, not ticks) | MVP |
| FR-7 | The between-steeps screen shows the next steep's duration and the tea's temperature | MVP |
| FR-8 | Extra steeps past the end of the list (repeat the last time plus a fixed step) | Later |
| **Pet** | | |
| FR-10 | One pet is active at a time and is drawn on the home and timer screens | MVP |
| FR-11 | Pet states: `idle`, `brewing`, `almost_ready`, `tea_ready`, `session_done`, `sleeping`, `poked` | MVP |
| FR-12 | Timer events and idle time map to pet states through pure, host-tested logic | MVP |
| FR-13 | A state is an animation plus an optional emote bubble and an optional motion (`hop`, `pace`) **(assumption)** | MVP |
| FR-14 | A state the pet does not define falls back to `idle` | MVP |
| FR-15 | The pet picker lists every compiled-in pet, animated, with its name | MVP |
| FR-16 | The first pet is Sprout, the Sprout Lands mascot (`pets/sprout`), whose sheet has expressive animations (idle, blink, ear twitch, heart, cheer, surprised, sleep). A second pet (chicken or cow) is added later with files only | MVP |
| FR-17 | Per-pet jingle | Later |
| **Pet profiles** | | |
| FR-20 | A pet is a folder `pets/<id>/` holding `pet.yaml`, a sprite sheet PNG, a background PNG and a credit note | MVP |
| FR-21 | `pet.yaml` defines the name, sheet, frame size, scale, background and named animations (frames, fps, loop), and the mapping from pet state to animation, emote and motion | MVP |
| FR-22 | A Python build step validates every pet (unknown keys, missing files, frame indexes out of range, sheet size not a multiple of the frame size) and reports the key path | MVP |
| FR-23 | The build step converts PNGs to firmware data; the firmware parses no YAML, JSON or PNG | MVP |
| FR-24 | `docs/adding-a-pet.md` explains the format with a worked example | MVP |
| **Alerts** | | |
| FR-30 | At the end of a steep: a chiptune jingle, a vibration pattern and the `tea_ready` reaction; the screen returns to full brightness | MVP |
| FR-31 | The alert repeats at intervals until dismissed, up to a limit **(assumption)** | MVP |
| FR-32 | Mute silences the speaker only; the state is shown on screen and remembered | MVP |
| **Controls and UI** | | |
| FR-40 | Every MVP action is reachable with buttons A and B through single, double and long presses, following the one rule in section 7: global actions (A and B together, long B) mean the same on every screen, and a screen supplies only its main, next and extra actions | MVP |
| FR-41 | Touch adds shortcuts (tap pet, tap timer) and is never required | MVP |
| FR-42 | All text and UI use the theme's pixel fonts (the main one, and a smaller one for the notice of FR-48) and UI sprites; pixel art is drawn at integer scale only, except button labels, which are bent along the rim (FR-48) | MVP |
| FR-43 | Content stays inside the round screen's safe area; button labels (FR-48) may use the rim outside the safe square, inside the visible circle | MVP |
| FR-44 | After inactivity the screen dims and the pet sleeps; a session in progress never dims below readable | MVP |
| FR-45 | After the title sequence (FR-49) the device shows a Start Menu with Timer, Demo and About; B moves the highlight, A opens, a tap opens, and pressing A and B together returns to the menu from any page | MVP |
| FR-46 | The Demo page steps through every animation of the active pet with B (next, wrapping), and A plays the current one again, showing its name and position | MVP |
| FR-47 | The About page has seven views, paged with B (next, wrapping): project name, version, art credit, battery and WiFi state; a QR code, second, that opens the project website; firmware updates (FR-71); memory used and fitted; the chip, screen and sensors, saying whether the motion sensor and clock chip answer; health figures for developers; and the hardware self-test, where A runs the tests in turn and B still pages | MVP |
| FR-48 | A global layout is shared by every screen: a label curved along the rim beside each physical button (A upper left, B upper right) names its single-press action, and a notice near the bottom lists its double-press, hold and A+B actions in plain words (`Hold B: Go Back`), as many as fit its two lines, A+B last. Both follow the current page and state | MVP |
| FR-49 | At start a title sequence plays before the Start Menu: title cards listed in `title-sequence.yaml` (text, images and the pet, with their own colours), shown in order with a backlight fade between them. A card may have one element drop in from the top and a chime, which is silent while mute is on. Any press or touch skips to the next card and does nothing else. The build validates the file like a theme (FR-62) and the generic renderer draws the cards (FR-63); adding, changing or removing a card needs no C++ or Python change, and an empty list turns the sequence off | MVP |
| **UI themes** | | |
| FR-60 | A theme is a folder `ui/themes/<id>/` holding `theme.yaml`, the font and the UI sprite PNGs, with a credit note | MVP |
| FR-61 | `theme.yaml` defines named colours, text styles, sprites, the global layout (FR-48) and, for every screen the firmware has, a list of elements (text, pet, sprite, button, QR code) with positions | MVP |
| FR-62 | The build step validates every theme (unknown keys, missing screens, unknown value slots or actions, missing files, elements outside the visible circle) and reports the key path; the firmware parses no YAML | MVP |
| FR-63 | The firmware draws every screen with one generic renderer from the theme data; no screen layout, colour or text position is hard-coded in C++ | MVP |
| FR-64 | Adding a theme needs no C++ or Python change; `ui.theme` in `config.yaml` selects the active one | MVP |
| FR-65 | Choosing a theme on the device | Later |
| **State** | | |
| FR-50 | The selected pet, selected tea and mute state are saved when they change and restored at boot | MVP |
| FR-51 | A session interrupted by power-off is not resumed | MVP |
| **Firmware updates** | | |
| FR-70 | While on WiFi the device looks for a newer official release on the project site about once a day, never during a session, and shows a hint on the Start Menu when there is one | MVP |
| FR-71 | The About update view shows the installed version and the newest release, and installs it on a double-click of A. Nothing installs without a button press | MVP |
| FR-72 | A download is installed only if its size and SHA-256 match the published ones; any failure leaves the running firmware in place. An install does not start on a low battery unless charging | MVP |
| FR-73 | New firmware that does not start properly is replaced by the previous version at the next restart | MVP |
| FR-74 | Development builds also accept a password-protected upload over the local network | MVP |
| **Desktop app (Tea Pet Studio)** | | |
| FR-80 | The app installs the official release on a connected Stopwatch: it checks the chip first, writes the same separate parts as the web installer, never writes inside saved settings (NVS) and offers a full erase only as an explicit choice | MVP |
| FR-81 | The app edits the teas: add, remove, reorder, name, temperature and steep times | MVP |
| FR-82 | The app edits a pet: import a sprite sheet and a background, set the frame size and scale, define animations by picking frames, preview them, and map pet states to an animation and a motion. A new pet is a new folder | MVP |
| FR-83 | The app edits a theme: colours, text styles and the position of elements on each screen, on a live preview of the round screen with the safe area shown | MVP |
| FR-84 | The app's rules are the firmware's rules: it checks content with the same validators the build uses and shows their messages beside the field. It holds no second copy of the limits | MVP |
| FR-85 | The app builds firmware from the user's content on their own computer. It downloads the build tools itself on first use, into its own folder, and shows progress; the user installs nothing by hand | MVP |
| FR-86 | The app installs the build it made, with the same safety rules as FR-80 | MVP |
| FR-87 | The user's content can be exported to one file and imported again, so a pet or theme can be shared. The app ships only art that is already in the repository | MVP |
| FR-88 | A device running a user's own build is not silently replaced by an official update | MVP |
| FR-89 | Editing title cards, and a 3D preview of the device, in the app | Later |
| FR-90 | The app has a command line, `tea-pet`, installed with it, that does everything the app's window does (content, tools, build, firmware, install, packs, settings, the app's own update), so an AI assistant or a developer can use the app without the window. It needs no display and nothing else installed | MVP |
| FR-91 | The command line and the window are one app: the same engine, validators, bundled source and data folder. Either may be used while the other is open without losing a change, and the window shows what the command line changed | MVP |
| FR-92 | Every command can answer in JSON with a fixed envelope and exit codes, and never asks a question when there is no terminal. A command that deletes, replaces or writes to the device does nothing without an explicit yes | MVP |
| FR-93 | For AI assistants: one guide that explains the tool and lists every command, a server for the Model Context Protocol offering the same commands as tools, and any device screen drawn to a picture so an edit can be seen | MVP |
| FR-94 | The commands are described in one place; the help, the guide, the assistant tools, the website's reference and the app's own help are made from it | MVP |

Example `pets/sprout/pet.yaml` (the `states` block is the planned shape, not final keys):

```yaml
name: Sprout
sprite: { sheet: sprites.png, frame: [32, 32], scale: 3 }
background: background.png
animations:
  idle:  { frames: [5, 6], fps: 2, loop: true }
  blink: { frames: [15, 16, 17, 18], fps: 8 }
  alert: { frames: [55, 56], fps: 4, loop: true }
  cheer: { frames: [30, 31], fps: 4, loop: true }
  heart: { frames: [20, 21], fps: 3, loop: true }
  sleep: { frames: [65, 66], fps: 1, loop: true }
states:
  idle:         { animation: idle }
  brewing:      { animation: blink }
  almost_ready: { animation: alert }
  tea_ready:    { animation: cheer, motion: hop }
  session_done: { animation: heart }
  sleeping:     { animation: sleep }
```

## 9. Non-functional requirements

- **Platform:** M5Stack Stopwatch only, plus the `native` host-test env.
- **Timing:** the alert fires within 0.5 s of the true end of a steep.
- **Smoothness:** pet animation and the countdown update without visible flicker or
  tearing. The target frame rate is set by the rendering spike.
- **Robustness:** power can vanish at any moment (the power button gives the firmware
  no warning), so nothing may depend on a clean shutdown.
- **Battery:** no runtime claims. Idle dimming exists; automatic deep sleep is not in v1.
- **Build safety:** every invalid `pet.yaml` or `teas.yaml` fails the build; none reaches
  the device.
- **Code rules (from `AGENTS.md`):** source files at or under 300 lines, optional modules
  gated by `FEATURE_<X>`, hardware touched only in `lib/board`, pure logic host-tested,
  no secrets in `config.yaml`, hardware behaviour reported as pending until observed.
- **Licensing:** every committed asset has its source, author and licence recorded.

## 10. Tech stack & architecture

- **PlatformIO on the pinned pioarduino platform (Arduino-ESP32 3.3.x)**: already set
  up, tested and wired into CI in this repo.
- **M5Unified 0.2.29 and M5GFX 0.2.36** (already pinned): support the Stopwatch as
  `board_M5StopWatch` from 0.2.19 / 0.2.26, covering display, touch, buttons, speaker,
  vibration and power.
- **Python build tooling** (`scripts/generate_config.py`, `scripts/config/`): extended
  with sections for pets and teas and a PNG converter. Pillow is the expected new
  dependency for reading PNGs **(assumption)**.
- **Unity host tests** (`native` env) for the timer session and pet state logic.
- **Astro web installer** (`web/`): kept, with its copy updated.
- **Desktop app** (`desktop/`): Electron, React and TypeScript, from the owner's app
  template. It runs the Python tooling and PlatformIO as they are; the firmware does
  not change for it. Linux first; Windows and macOS builds are configured and untested.

```
teas.yaml ─┐
ui/themes/*┤
pets/*/ ───┼─► scripts/config (validate, convert) ─► generated headers
config.yaml┘                                              │
                                                          ▼
 lib/board (buttons, touch, speaker, vibration) ─► src/main.cpp (wiring)
 lib/input Gesture ─► lib/timer Session (pure) ─► pet state mapper (pure)
                                                          │
                 lib/ui (layout, focus) + lib/display (UI renderer) ◄─┘
                              src/App + pages (menu, timer, demo, about)
 lib/store Settings ◄─ selected pet, tea, mute
```

Removed from the template: BLE HID keyboard, the macro-clicker example, and the
`sticks3`, `esp32s3`, `esp32c3` and `esp32` envs. Kept: WiFi provisioning, OTA (for
wireless flashing during development), the web installer, the config generator,
`Gesture.h`, `Settings`, `Log.h` and `Every.h`.

**Hardware** (from a third-party reference repo; treat as unverified until observed):

| Part | Detail |
|---|---|
| SoC | ESP32-S3R8, 16 MB flash, 8 MB octal PSRAM. The screen stays dark unless the memory type is `qio_opi` |
| Display | 1.75" round AMOLED, CO5300 over QSPI, 466x466, RGB565 |
| Touch | CST820, single point |
| Buttons | A (yellow, G2), B (blue, G1). The power button is on the PMIC and cannot be read |
| Sound | ES8311 codec and AW8737A amp, used as an I2S speaker by M5Unified |
| Other | Vibration motor (IO expander), BMI270 motion sensor, RX8130 clock, 450 mAh battery |
| Quirks | Opening the serial port can park the board in download mode; a short power press recovers it |

Open choices: the logical canvas size and scale, and whether sprites are stored as
RGB565 or palette-indexed; both are settled by the asset pipeline spike.

## 11. Data & integrations

- **Stored on the device (NVS, via `lib/store`):** selected pet id, selected tea index,
  mute flag, plus the template's WiFi credentials. Nothing else.
- **Compiled in:** pets, teas, UI themes (sprites, font, screen layouts), jingle notes.
- **Integrations:** the project's own GitHub Pages site, read over HTTPS for firmware
  releases (FR-70); the device sends nothing about itself. Otherwise WiFi is used only for
  Improv provisioning and wireless upload during development.
- **Secrets:** OTA password and dev WiFi credentials stay in the gitignored
  `secrets.yaml`, as in the template. Release builds have no upload password, so they
  cannot be uploaded to; they update from the project site (FR-70).
- **Art:** Sprout Lands "Sprites - Basic pack" and "UI Pack - Basic pack" by Cup Nooble,
  downloaded by the owner to `assets/` (zips, not committed). The first pet's sprite
  sheet (the mascot's emote animations) and the pixel font come from the UI pack; its
  background is composed from Sprites pack tiles. Licence: modification
  allowed, non-commercial use only, credit required, no NFT or AI-training use, the pack
  itself may not be redistributed. The Sprites pack readme allows open-source projects
  that carry a credit note and the licence terms.

## 12. Success metrics

Checked by the owner on the device at the end of the build:

- A six-steep session is completed using buttons only, with no missed alert.
- The alert is noticed from across the room with sound on, and from the table when muted.
- A third pet is added by someone following `docs/adding-a-pet.md` without touching C++.
- Breaking a `pet.yaml` on purpose fails the build with a message naming the key.
- After a week of real use the owner still reaches for it instead of a phone timer.

## 13. Milestones

- **Device alive:** trimmed firmware boots on the Stopwatch and draws to the screen.
- **First pet on screen:** one pet animates from its YAML and PNGs alone.
- **First usable:** a full multi-steep session works with buttons.
- **Companion complete:** the pet reacts to every timer event, with sound and vibration.
- **Pets as data proven:** a second pet is added with files only and can be picked.
- **Ready to share:** docs, credits and installer are in order.

## 14. Risks & assumptions

| Risk | Impact | Mitigation |
|---|---|---|
| Hardware facts come from a third-party repo and are unverified | Bring-up surprises (pins, memory, partitions) | Device bring-up is the first phase; record observations in `TODO.md` |
| The mascot sheet is a head-and-shoulders portrait with no walking frames; the free chicken and cow sheets have only idle and walk frames | Motions such as `pace` may not suit the mascot; later pets' reactions may look thin | The mascot's own expressions carry its reactions; other pets compose states from animation + emote + motion; more frames can be added later as data |
| Pixel art on a round 466 px screen | Cropped corners, awkward layout | Rendering spike early; safe-area rule (FR-43) |
| Full-screen redraws over QSPI may be slow | Choppy animation | Measure in the spike; redraw only changed regions if needed |
| UI pack licence forbids redistribution "even if modified" | Cannot publish the repo with those sprites | Open question below; keep zips out of git |
| Serial port can park the board in download mode | Confusing dev loop | Document the recovery; prefer OTA once WiFi is provisioned |
| Trimming the template breaks CI, tests or the web site | Lost time early | Trim in small commits, run `scripts/check.sh` after each |
| The desktop app's first build downloads 1 to 2 GB of build tools | A casual user gives up while waiting, or has no room | Say the size before starting, show progress, resume a failed download; installing the official release needs none of it |

Assumptions made during planning, to confirm:

- Teas live in a separate `teas.yaml`, with about six defaults.
- The first pet is the Sprout Lands mascot (decided by the owner, 2026-12-11); chicken and cow from the Sprites pack come later.
- Pet states are composed from animation, emote and motion, with fallback to `idle`.
- The button mapping in section 7 beyond the Start Menu.
- The alert repeats until dismissed, up to a limit.
- The selected pet, tea and mute state are the only things persisted.
- Pillow is acceptable as a build-time Python dependency.
- Raw zips stay untracked (`assets/` gitignored); only the frames in use are committed.

## 15. Open questions

| Question | Owner | Needed by |
|---|---|---|
| Does the UI pack licence allow its sprites in a public open-source repo? The owner chose to commit the mascot sheet and font meanwhile (2026-12-11). Ask Cup Nooble or swap the art | Owner | Before a release |
| Which default teas, temperatures and steep times? | Owner | Tea timer phase |
| Logical canvas size and scale; RGB565 or indexed sprites? | Builder | End of the asset pipeline spike |
| Which backgrounds, and are they built from the pack's tilesets? | Owner + builder | Asset pipeline spike |
| Jingle: composed as note data, or a short sample? | Builder | Reactions and alerts phase |
| Is the official SDL simulator worth adopting for desktop UI preview? | Builder | After first usable |

## 16. Out of scope

- Pet needs, moods, growth or any persistent pet state.
- Brew history, statistics, streaks.
- On-device tea or pet editing.
- Runtime pet packs loaded from storage without reflashing.
- Phone app, Bluetooth features, cloud anything.
- Other boards.
- Signed releases, downgrades and release channels. HTTPS and a checksum protect a
  download, not against someone who can publish to the repository.
- Use of the motion sensor, clock chip (time of day) or microphone. The About page only
  lists them and checks that the first two answer (FR-47); it takes no readings.
- Automatic deep sleep and any battery-life claim.
- Commercial use (ruled out by the art licence).
- For the desktop app: a build service in the cloud, signed or notarised installers,
  and a store of shared packs.

## Revision history
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-11 | Initial PRD |
| 1.1 | 2026-12-11 | The first pet is the Sprout Lands mascot (`pets/sprout`) instead of the chicken; chicken and cow come later. Updated FR-16, the example `pet.yaml`, the art note, one risk, one assumption and the UI pack licence question |
| 1.2 | 2026-12-11 | Owner request: Start Menu with Timer, Demo and About pages (FR-45 to FR-47); UI themes as data (FR-60 to FR-65) and a re-skin goal; button mapping revised (B moves, A opens, long B back; tea picker shows one tea per view; mute moves to double B); architecture diagram and compiled-in data updated |
| 1.3 | 2026-12-18 | Owner request: a global layout on every screen with curved button labels and an action notice (new FR-48); FR-42 and FR-43 allow the bent labels on the rim; FR-61 and the screen sketch updated |
| 1.4 | 2026-12-18 | Owner request: the About page shows device info (memory, parts with a presence check, health) in paged views, and the self-test has its own view (FR-47); the out-of-scope sensor line clarified |
| 1.5 | 2026-12-19 | Owner request: the notice is set in a smaller pixel font and worded in plain language (FR-42, FR-48, the screen sketch) |
| 1.6 | 2026-12-19 | Owner request: firmware updates over WiFi (FR-70 to FR-74). Releases update themselves from the project site after a button press; wireless upload stays development-only. Answers the open question on WiFi and OTA in releases. FR-47 gains an update view |
| 1.7 | 2026-12-19 | Owner request: one button rule for every screen, with global actions (A and B together for the Start Menu, long B back one level) and per-screen ones (A main, B next, double A extra). Mute moves to double A; Demo and About lose "previous"; the self-test runs its tests in turn with A. Updated flows 0, 3, 4, 9 and 10, the screen sketch, FR-40 and FR-45 to FR-48 |
| 1.8 | 2026-12-19 | Owner request: a second About view with a QR code that opens the project website (FR-47, FR-61, flow 10) |
| 1.9 | 2026-12-21 | Owner request: a title sequence at start, in the style of a handheld game, with cards from `title-sequence.yaml` (new FR-49; FR-45 and flow 0 updated) |
| 1.10 | 2026-12-26 | Owner request: a desktop app, Tea Pet Studio, that installs the firmware and lets people who do not code edit teas, pets and themes, then builds and installs their version (new FR-80 to FR-89; overview, goals, personas, tech stack, one risk and out of scope updated). The firmware does not change for it |
| 1.11 | 2026-12-26 | Owner request: a command line for the desktop app, so users and developers can use it with AI assistants, with every feature of the app available from it (new FR-90 to FR-94). The firmware does not change for it |
