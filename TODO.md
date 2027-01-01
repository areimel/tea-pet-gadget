# Remaining physical checks

Target: M5Stack Stopwatch only. Every checklist item below is pending. The firmware compiles and the
host tests pass, which says nothing about the display, buttons, touch, sound, vibration, WiFi, OTA
or battery. The observations so far are recorded under [Observed](#observed). Mark an item done only
with a date, the build and who observed it. Never claim battery life.

Before any flashing: identify the device (prefer its `/dev/serial/by-id/` path), confirm the chip
and flash size match the env, and close serial monitors. Port names are examples. After an upload
the board can stay in ROM download mode; see
[firmware/docs/flashing-and-ota.md](firmware/docs/flashing-and-ota.md#after-an-upload-download-mode).

## Observed

- 2026-12-11, M5Stack Stopwatch (ESP32-S3 rev v0.2, 16 MB flash, 8 MB embedded PSRAM per esptool
  `flash-id`; USB `303a:1001`), env `stopwatch`, build `73e8085`, unmodified default app, observed
  by Claude over USB serial: the app boots from flash, M5GFX autodetect reports board id 30
  (`board_M5StopWatch`) on four consecutive boots (the template's Stick-S3 check restarts three
  times, as expected, then continues), then prints `ESP32 Starter 73e8085 on M5Stack Stopwatch (2
  buttons)`, `BLE advertising: ESP32 Starter`, `wifi: no credentials`, an Improv frame and `battery
  100% charging=1`. Display and buttons were not observed.
- 2026-12-11, same device, observed by Claude: after a `pio run -t upload` (or any esptool run
  ending in "Hard resetting via RTS pin") the board sits in ROM download mode (`boot:0x3 ... waiting
  for download`). Running `esptool --after watchdog-reset chip-id` returns it to the app; the port
  then re-enumerates and its name can change (`/dev/ttyACM0` became `/dev/ttyACM1`), so use the
  `/dev/serial/by-id/` path.
- 2026-12-11, same device, env `stopwatch`, build `6c6aed6` (BLE, the example app and other boards
  removed), observed by Claude over USB serial: boots and prints `Tea Pet Gadget 6c6aed6 on M5Stack
  Stopwatch (2 buttons)`, `wifi: no credentials; provision via Improv`, an Improv frame and `battery
  100% charging=1`. The boot screen and buttons were not observed.
- 2026-12-11, same device, rendering spike (not in the repo), observed by Claude over USB serial:
  M5GFX reports the panel as 468x468 at 16 bits with 7.9 MB PSRAM free; a full-screen push takes
  about 31 ms and a 192x192 partial push about 6 ms. Full table in
  [docs/rendering.md](firmware/docs/rendering.md).
- 2026-12-11, same device, env `stopwatch`, build `b123009` plus the pet scene, observed by Claude
  over USB serial: boots, prints `pet Sprout (sprout): 7 animations, 19 frames`, and reports `scene:
  10 redraws, avg 8272 us, max 8308 us` every 5 s (the idle animation at 2 fps, each redraw
  restoring the background, drawing the frame and pushing a 96x96 canvas rectangle). What the screen
  shows was not observed.
- 2026-12-11, same device, pet scene build (branch `phase-1-2-build`, merged as `aab3d9c`), observed
  by the owner: Sprout is on the grass background and the screen looks right. Flicker, the status
  line, touch, sound and vibration were not reported.
- 2026-12-11, same device, env `stopwatch`, build `310a397` (Start Menu, Demo, About; Timer still a
  placeholder), observed by Claude over USB serial: boots, prints `page: menu` and `pet Sprout
  (sprout): 7 animations, 19 frames`. A 35-minute idle soak on the Start Menu (no button presses,
  WiFi not provisioned) logged 35 `health:` lines, all identical: `heap free 248356 min 246720
  largest 204788 psram 7821796 stack free 5676`. No button, touch or page-change line appeared, so
  the pages were not exercised. Opening the serial port restarts the board (`rst:0x15
  (USB_UART_CHIP_RESET)`).
- 2026-12-11, same device, build `fca3831` (timer pages added), observed by Claude over USB serial:
  boots, prints `timer: tea Green (1/6)` and `page: menu`; two `health:` lines a minute apart are
  identical (`heap free 248196 min 246560`). Nothing on the screen was observed.
- 2026-12-12, same device, build `fca3831`, observed by the owner, reported as: "The menu and demo
  pages look right on the device. Physical tests pass." Recorded as: the Start Menu and Demo pages
  look right, and the hardware self-test on the About page (beep, buzz, brightness) passes. The
  report did not mention the timer pages, a full session, the saved tea, the About page's text,
  touch taps or the serial log of button presses, so those stay pending.

- 2026-12-12, same device, build `fca3831` or later (the owner did not name the build), observed by
  the owner, reported as: "Already done it - tests pass, looks good at this stage." in answer to
  whether a full tea session and a power cycle had been run (PROJECT_PLAN 3.7). Recorded as: a full
  session with buttons only works and the selected tea survives a power cycle. The report gave no
  detail on the timer screens' layout, pause, skip or ending a session early, so the layout item
  stays pending.

- 2026-12-12, same device (identified by `flash-id`: ESP32-S3 rev v0.2, 16 MB, MAC
  `cc:68:c7:8b:ea:34`), env `stopwatch`, build `e9e8a39` (Phase 4: pet reactions, alert, mute, idle
  dimming), observed by Claude over USB serial: boots and prints `timer: tea Black (4/6)`, `mute:
  off`, `page: menu` and `pet Sprout (sprout): 8 animations, 19 frames`; with no input `idle: dim`
  is logged 60 s after boot; the `health:` line at 60 s reads `heap free 248056 min 246420 largest
  204788 psram 7821796`, unchanged from boot. No button was pressed, so no `pet:`, `alert:` or
  `mute:` line beyond boot was seen, and nothing on the screen, speaker or motor was observed.

- 2026-12-12, same device, build `e9e8a39`, observed by the owner: the screen is mostly black; it
  flashes for a moment when a button is pressed, then goes dark again; the normal brightness (64) is
  too dark. Cause found on the host (a wake stamped later than the loop's clock made the idle timer
  dim again at once) and fixed in `0afb429`; the default brightness is 160 from `93cda28`.
- 2026-12-12, same device, build `93cda28`, observed by Claude over USB serial: boots to `page:
  menu`. Whether the screen now stays lit after a press, and whether 160 is bright enough, is
  pending the owner.

- 2026-12-18, same device (identified by `flash-id`: ESP32-S3 rev v0.2, 16 MB, MAC
  `cc:68:c7:8b:ea:34`), env `stopwatch`, build `v0.1.0-19-ga269d3a` (the global layout and the About
  page's device info), observed by Claude over USB serial: boots to `page: menu` with `timer: tea
  White (2/6)` and `mute: off`, then `idle: dim`; the `health:` line at boot reads `heap free 247608
  min 245972 largest 204788 psram 7821796 stack free 5676`. No button was pressed and nothing on the
  screen was observed.

- 2026-12-19, same device (port by-id, chip, flash size and MAC confirmed), env `stopwatch`, build
  `v0.1.0-35-gffe7fc7` with `ota_password` set (wireless upload, updates, boot trial), observed by
  Claude over USB serial: boots to `page: menu` with `wifi: no credentials`; `health:` at boot reads
  `heap free 237448 min 237428 largest 196596 psram 7821592 stack free 5672`. WiFi, buttons and the
  screen were not observed. PlatformIO's `~/.platformio/penv/bin/esptool` works; the `.venv` command
  documented before fails with a missing module.

- 2026-12-19, same device (port by-id, chip, flash size and MAC confirmed), env `stopwatch`, build
  `v0.1.0-43-g2f32cbf` (standard buttons, PROJECT_PLAN 6.2d). The owner tried the buttons and
  reported that they all work (as a whole, not step by step). The serial log of that try shows: B
  through About `1/6` to `6/6` and back to `1/6`; the self-test's beep, `vibrate` and `brightness
  255` / `160` in turn; hold B from About to the menu; `buttons A+B` from Timer home and while the
  alert rang (`timer: session ended`), each straight to `page: menu`; pause and resume. It shows no
  double-click, tea picker, hold B in a session, A+B during a countdown or dimmed screen, so those
  stay pending below.

- 2026-12-25, same device (port by-id, chip, flash size and MAC confirmed), env `stopwatch`, build
  `v0.1.0-58-g0de9820` (title sequence), flashed over USB from `v0.1.0-49-g59871a5`, observed by
  Claude over USB serial: boots, prints `title: 2 cards`, then `page: menu` and `title: done` about
  6 s later, with no restart in two minutes. The upload kept the stored tea (`Oolong (3/6)`) and
  `mute: off`; no WiFi credentials were stored, so keeping those is still unobserved. `health:` free
  heap reads 237064 at boot and 224204 at both 60 s and 120 s: a single drop of about 13 KB that
  build `-49` did not show (237124 at 60 s); cause not confirmed. No button was pressed, and the
  screen and the chime were not observed.

- 2026-12-26, no device flashed, branch `feat/electron-app` (desktop app, Linux x64), observed by an
  automated run in a Claude Code session, not by a person using the app:
  - The tool installer's small stage (private Python 3.13 with PyYAML and Pillow) installed in about
    10 s, 117 MB.
  - The full stage (PlatformIO and the firmware's tools) installed in 191 s. The tools took 3.5 GB
    after install and 6.6 GB after the first build.
  - A first build with packaging took 85 s; a rebuild with no changes 10 s. The firmware compiled
    with updates off and contained the version `v0.1.0-84-g79f2513-custom`. The image set passed the
    app's verification (offsets 0x0, 0x8000, 0xe000, 0x10000).
  - `check_content.py` passed on stock content and reported a too-long tea name at `teas[0].name`.
  - In Electron 45 with the app's scheme, session lock-down and CSP, `navigator.serial` exists and a
    plugged-in Stopwatch (USB `303a:1001`) was listed and selected. No port was opened.
  - The site's checks pass after the renderer moved to `packages/screen`.

- 2026-12-26, same device plugged in, branch `feat/electron-app` at `abfa01e` (the `tea-pet` command
  line, Linux x64), observed by the build agent in a Claude Code session: `tea-pet device ports`
  listed the device without opening it. No port was opened and nothing was written.
- 2026-12-26, no device involved, same branch at `5ae1ba7` (Linux x64), observed by the build agent in a
  Claude Code session, on a temporary data folder: `tea-pet tools install full` set up the tools
  (170 s, 3.5 GB), `build run` built `v0.1.0-104-g6f26e9e-custom` from edited teas (79 s; a rebuild
  14 s) with four parts at the expected offsets, `firmware fetch` saved the official `v0.1.0`, and
  `content validate` reported a too-long tea name at `teas[0].name` with exit code 3. The build was
  not installed on a device.
- 2026-12-26, no device involved, `main` at `088f675` (Linux x64), observed by the build agent: the first
  app release, `desktop-v0.1.0`, was published. `pnpm typecheck` and `pnpm test` (1561 tests) passed and
  `pnpm dist` wrote `tea-pet-studio_0.1.0_amd64.deb` (122 MB), which holds `/usr/bin/tea-pet` and the udev
  rule. The file downloaded again with the website's `curl -fLO` line matched `SHA256SUMS`, and the firmware
  release `v0.1.0` kept the "Latest" mark. Not observed: installing the package (`apt install` was not run),
  starting the installed app, its updater, and anything on a device.
- 2026-12-26, branch `feat/monorepo-rebuild` (item 7.18), observer: Claude Code session
  `electron-desktop-monorepo-architecture`, on the owner's Linux computer. The firmware project was moved into
  `firmware/`. With the same version string, source path and build time, `firmware.bin` and `firmware.elf` built
  from `main` and from the branch were byte-identical; the generated headers, compiler defines, package file
  list, manifest and flash offsets matched. `pnpm check` passed (229 native, 317 Python, 72 site, 1564 app and
  115 command line tests) and so did the 41 Playwright specs of the app; a fresh clone passed the site and app
  checks. The app's bundled source kept its 136 paths, and the stock hashes of the Sprout pet and theme equal
  those computed from `main`. All six site pages were looked at in Chromium at desktop and phone width with no
  console errors or failed requests, and the 3D device and pet animated. Not observed: any workflow on GitHub
  (`ci.yml` with its path filters, `release.yml` with the new paths, the new `release-desktop.yml`), a build with
  `secrets.yaml` or OTA on from the new place, the old released app reading data after an upgrade in its window,
  Windows and macOS, and anything on a device (nothing was flashed).
- 2026-12-26, pull request 17 (`feat/monorepo-rebuild` at `e4f6bc3`), observed by the same session with
  `gh pr checks`: the new `ci.yml` ran on GitHub for the first time and `changes`, `envs`, `build (stopwatch)`,
  `test`, `web`, `desktop` and `ci-ok` all passed. Every area was checked because the pull request touches
  `.github/`. Not observed there: `release.yml` and `release-desktop.yml`, which wait for a tag.
- 2026-12-27, no device involved, `main` at `486d256` (item 6.4f), observed by Claude Code session
  `deploy-site-on-main` with `gh`, `curl` and headless Chromium: CI passed on `main` after the merges of pull
  requests 17 and 18. The new `site.yml` deployed the site on the push to `main`. `release.yml` ran for `v0.1.1`
  from `firmware/` with pnpm and published `index.json` and `stopwatch.zip`, marked "Latest"; its site deploy
  reported success, but the live site kept the earlier build for over 10 minutes (actions/deploy-pages issue
  383). Running `site.yml` by hand on the same commit published it: `index.json`, `manifest.json` and
  `update.txt` say `v0.1.1`, the four parts match their SHA-256, and the five pages load at 1280 and 390 px
  with no console errors or failed requests. Not observed: `release.yml` starting `site.yml` and waiting for
  the live version (changed after this release), and anything on a device.

## Pending

Repository layout (item 7.18), for the owner. Nothing below has been observed:

- [x] CI on GitHub after the merge to `main` (a push, compared with the commit before it). Done 2026-12-27
  (see Observed).
- [x] `release.yml` on the next firmware tag: builds from `firmware/`, publishes the site with pnpm. Done
  2026-12-27 with `v0.1.1`; the site needed a second run (see Observed).
- [ ] `release.yml` on the firmware tag after `v0.1.1`: its `site` job starts `site.yml` and ends once the live
  site serves the new version.
- [ ] `release-desktop.yml` on the next `desktop-vX.Y.Z` tag: builds the `.deb`, writes `SHA256SUMS`, publishes
  with firmware keeping the "Latest" mark.
- [ ] A wireless (OTA) build from `firmware/` with `firmware/secrets.yaml` in place.

Command line (`tea-pet`, build `abfa01e` or later), for the owner. Nothing below has been observed;
the tests use a fake port and fake tools:

- [ ] `device info --yes`: the port opens through `serialport`, the chip and flash size are read, and
  the watchdog restart returns the device to the app.
- [ ] `device install --fetch --yes`: the official release is written and verified with `esptool-js`
  over the serial shim, the device restarts, and the saved WiFi, tea and mute settings survive.
- [ ] `device install --source local --yes` installs your own build.
- [ ] `device install --erase --yes` removes the saved settings.
- [ ] Unplugging the device during a write: the command says so and a second install works.
- [ ] Ctrl+C during a write: the port is closed and a second install works.
- [ ] `tools install`, `build run` and `firmware fetch` run for real through the command line.
- [ ] After installing the `.deb`, `tea-pet` runs from `/usr/bin` with no display, and opens the port
  without the `dialout` group.
- [ ] The Windows and macOS wrappers.
- [ ] A real AI assistant connected with `tea-pet mcp config` uses the tools and asks before `yes`.
- [ ] `update install` from a terminal: the `pkexec` password prompt and the install.
- [ ] With the app open and in use, change content, settings, tools and a build with `tea-pet`: the
  window follows and no unsaved edit is lost.
- [ ] Settings > Command line: the command shown runs when pasted.

Desktop app (Tea Pet Studio), for the owner:

- [ ] Install the official release from the app: the port opens, the chip is identified, the parts
  are written and verified, and the saved WiFi, tea and mute settings survive.
- [ ] The watchdog reset returns the device to the app after an install.
- [ ] An install with "Erase everything first" removes the saved settings.
- [ ] Edit a tea, build, install the build; the tea is on the device.
- [ ] The device's About pages show updates off and the `-custom` version.
- [ ] Use each editor once in the running app: add a tea; replace a pet picture through the file
  dialog; drag a theme element; save; see a validator message beside its field.
- [ ] Use the Build and Device sections in the running app.
- [ ] Save content to a file and load it again from the Build section, with the real file dialogs.
- [ ] Install the `.deb`; USB access works without the `dialout` group.
- [ ] Quit during a build and during a tool install.
- [ ] Windows and macOS builds.
- [ ] Measure the tool download size (about 750 MB is an estimate).

Desktop app redesign (branch `feat/desktop-redesign`), for the owner. All pending: the new screens
have been seen only in first-paint captures, and nothing was tried on a device:

- [ ] Pending: "Build and install" on Home with a real device: the port is asked for on the click,
  stays held through the build, and the install follows.
- [ ] Pending: after the port goes stale during a build (unplug and replug), "Install now" installs.
- [ ] Pending: the install record after an install from the app and after `tea-pet device install`:
  Home's change list and the footer's "Last installed from this app" agree with what was written.
- [ ] Pending: the footer's "Device plugged in by USB" on first launch, on plug and on unplug
  (Linux).
- [ ] Pending: the same footer states on Windows and macOS.
- [ ] Pending: the virtual gadget compared with the real device through a full session (screens,
  button words, double-click and hold, pet reactions, alert repeats, dimming).
- [ ] Pending: a person uses every redesigned screen in the running app (Home, Teas, Pets, Themes,
  Build, Device, Help, Settings, the sidebar open and closed, the keyboard shortcuts).

Pages (build `fca3831` or later). Serial lines to expect are in backticks:

- [x] Start Menu: grass background, `TEA PET` title and three buttons (TIMER, DEMO, ABOUT) inside
  the round screen; one button looks selected. B moves the selection, A opens it (`page: demo` and
  so on), a tap on a button opens it, and a long press of B returns to the menu from every page
  (`page: menu`). Done 2026-12-12, build `fca3831`, observed by the owner.
- [x] Demo: A shows the next animation and B the previous one, through all seven, with the name and
  position under the pet (`demo: cheer 4/7`); no flicker, tearing or leftover pixels when the text
  changes. Done 2026-12-12, build `fca3831`, observed by the owner.
- [ ] About: each of the seven views (About, Website, Update, Memory, Parts, Health, Test) is
  readable and inside the round screen; the first still shows `ART: CUP NOOBLE`.
- [ ] About: B pages through the views and wraps from `7/7` back to `1/7` (there is no previous
  view); the index reads `1/7` to `7/7` (`about: view 2/7`), and the B label reads NEXT.
- [ ] About Parts shows `BMI270 OK` and `RX8130 OK` (serial: `about: BMI270 found` and `about:
  RX8130 found`).
- [ ] About Memory and Health figures agree with the `health:` serial line.
- [ ] Opening About has no visible stall.
- [ ] About Test: the A label names each test in turn (BEEP, BUZZ, BRIGHT) and A runs it; a touch
  shows `TOUCH`.
- [ ] About, second view (WEBSITE): on the Website view the code opens the home page when scanned
  with an iPhone and with an Android phone, at normal and at dimmed brightness.
- [ ] Title sequence (build with `title: 2 cards` in the serial log at start): the ARDA logo card,
  then the credits card, then the Start Menu (`title: done`, then `page: menu`); both cards are
  readable and inside the round screen.
- [ ] Title sequence: the logo slides down from above the screen and settles without flicker,
  tearing or leftover pixels, and is never seen at rest first.
- [ ] Title sequence: cards change with a smooth fade of the backlight; note whether brightness 0 is
  fully dark on this panel.
- [ ] Title sequence: the two-note chime plays when the logo settles, and does not play after muting
  on the Timer home page and restarting.
- [ ] Title sequence: a press of A, of B, and a touch each skip to the next card; the press that
  skips the last card does not open or move anything on the menu.
- [ ] Title sequence: the screen does not dim while it plays, and the Start Menu is at normal
  brightness afterwards.
- [x] About, A single press beeps. Done 2026-12-12, build `fca3831`, observed by the owner.
- [x] About, B single press vibrates briefly. Done 2026-12-12, build `fca3831`, observed by the
  owner.
- [x] About, A long press toggles brightness between the configured level and full. Done 2026-12-12,
  build `fca3831`, observed by the owner.
- [ ] Serial logs down, up, single, double-click and hold for each button (B has no double-click),
  and `touch x=.. y=..` / `touch up` (Phase 1 done-when).
- [ ] Battery percentage and charging indicator are plausible.
- [ ] Timer home: Sprout, the tea name and the button labels. B opens the tea picker; B steps
  through the six teas, A selects one (`timer: tea Oolong (3/6)`), hold B leaves without changing
  it.
- [x] The selected tea is still selected after a power cycle. Done 2026-12-12, observed by the
  owner.
- [x] A full session with buttons only (PROJECT_PLAN 3.7): A starts steep 1 (`timer: steep 1/6
  started 15s`), the countdown is large and readable and counts in real seconds, A pauses and
  resumes, double A skips, one beep at the end of each steep, A dismisses and starts the next, the
  last steep ends in the session-done screen, long B ends a session early. Done 2026-12-12, observed
  by the owner (reported as a whole, not step by step).
- [ ] Global layout, every page: a label bent along the rim beside each button, A (yellow) upper
  left and B (blue) upper right, readable against the grass; the notice lines near the bottom
  (`Double-Click A: Skip`, `Hold B: End Session`) are whole and inside the round screen; titles,
  countdown and Sprout do not touch either.
- [ ] Global layout follows the state: `PAUSE` and `RESUME` swap with A, the notice's `Mute` and
  `Unmute` swap with double-click A, and no pixels of the old word stay behind, also while Sprout
  hops on the tea-ready screen. Note the `scene:` redraw times.
- [ ] The notice's small font (5x9, capitals half the height of the other text; PROJECT_PLAN 6.2c)
  is easy to read at arm's length, on every screen and over Sprout.
- [ ] Tea picker: Sprout is at scale 1 there since the global layout; check it does not look lost.
- [ ] Layout of every timer screen: nothing overlaps the pet, nothing is cut off by the round edge.
- [ ] A soak with the Demo page open (an animation running) for 30 minutes or more shows steady
  `health:` numbers.

Standard buttons (PROJECT_PLAN 6.2d, build `2f32cbf` or later). Checked items above that mention
other buttons (Demo, the self-test, long B to the menu) are older builds:

- [ ] A+B returns to the Start Menu from every screen. Mid-steep it logs `timer: session ended`;
  while the alert rings it stops; from a dimmed screen it only wakes the screen. Serial shows
  `buttons A+B`, with no stray A or B action. Seen 2026-12-19 from Timer home and while the alert
  rang; the rest is pending.
- [ ] Hold B goes back one level everywhere: it ends a running session, goes from the tea picker to
  Timer home, and otherwise goes to the Start Menu. Seen 2026-12-19 from About; the rest is pending.
- [x] B pages through all six About views and past Test (wrapping to About). Done 2026-12-19, build
  `2f32cbf`, observed by the owner and in the serial log.
- [x] About Test: A runs BEEP, BUZZ (150 ms) and BRIGHT in turn. Leaving the view restores the
  normal brightness. Done 2026-12-19, build `2f32cbf`, reported by the owner; the three tests are in
  the serial log.
- [ ] Mute and skip on double-click A: double-click A mutes on Timer home and skips while a steep
  runs. Hold A does nothing.
- [ ] Quick B taps each move one item (no wait for a double-click).

Pet reactions and alerts (build `e9e8a39` or later, PROJECT_PLAN 4.8):

- [ ] Timer, steep running: Sprout changes from idling to watching (a blink and an ear twitch now
  and then; `pet: brewing`), and to the alert face for the last 10 s of a steep longer than 10 s
  (`pet: almost_ready`).
- [ ] End of a steep: Sprout cheers and hops (`pet: tea_ready`) with no leftover pixels or flicker
  around it; the jingle plays and the motor buzzes three pulses (`alert: play 1/3`), again 15 s and
  30 s later, then stops; A stops it at once. The jingle is loud enough to notice.
- [ ] After the last steep Sprout shows hearts (`pet: session_done`).
- [ ] Mute: double-click A on Timer home shows `MUTED` under the tea name (`mute: on`); the next
  alert vibrates without sound (`alert: play 1/3 (muted)`); `MUTED` is still shown after a power
  cycle; double-click A again turns sound back on.
- [ ] After a press wakes the dimmed screen it stays bright for another 60 s (the fix in `0afb429`),
  and brightness 160 is comfortable.
- [ ] Idle: 60 s after the last press, on Timer home, the screen dims and Sprout sleeps (`idle:
  dim`, `pet: sleeping`); a press brightens it and wakes Sprout without doing anything else (`idle:
  wake`); a running or paused steep never dims; the dimmed screen is still readable enough to find
  the device.

Connectivity and install:

- [ ] WiFi provisioning with Improv Serial from the web installer and from a serial client: success
  persists across reboot, a wrong password leaves the previous credentials working, and the 15 s
  timeout reports failure.
- [ ] Dev WiFi credentials from `secrets.yaml` are used only when none are stored, and never
  overwrite Improv-provisioned credentials.
- [ ] Wireless upload (`stopwatch_ota`): an upload works, a wrong password is rejected, the updating
  screen shows the bytes received, the motor and tone stop, and the device resumes the previous page
  after a broken transfer.
- [ ] After a wireless upload: `boot: new firmware on trial`, then `accepted` 10 s later; a build
  that crashes at start returns to the previous one.
- [ ] About, third view (UPDATE): reads well, `NO WIFI` when offline, checks when opened; A checks
  again, and `Double-Click A: Install` shows and installs only when a newer release is known.
- [ ] Update from a local server (`update_url`): the Start Menu hint, install, progress and restart
  work; a wrong checksum is refused and the app carries on.
- [ ] A steep running during a check stays smooth, and `health:` is steady after several checks;
  `update: task stack free` leaves a margin.
- [ ] Install is refused under 30% battery when not charging.
- [ ] From release v0.1.1 on: a check against the live site over HTTPS works, and the release build
  rejects a wireless upload (nothing listens).
- [ ] USB upload with `pio run -d firmware -e stopwatch -t upload` keeps stored WiFi credentials.
- [ ] Web installer: a normal install keeps NVS (WiFi credentials survive), choosing erase removes
  them, and the Improv prompt appears when `wifi.enabled` is true.
- [ ] Download-mode quirk: a short power-button press returns the board to the app after an upload
  (unverified; the watchdog-reset recovery is observed).

Site:

- [ ] Rendered site checked on desktop and phone widths with a real packaged release, in light and
  dark mode.
- [x] Release workflow run on a real tag: assets attached, Pages deployed. Observed 2026-12-17,
  `v0.1.0`, by Claude (github-pages-website-launch): Release has `index.json` and `stopwatch.zip`;
  the live site serves every page, the GLB, the manifest and all four parts. Not a device check.
- [ ] Install `v0.1.0` onto the Stopwatch from the live site
  (https://areimel.github.io/tea-pet-gadget/install/): the device boots to the Start Menu
  afterwards. Owner to test.

## Known limitations

- Hardware facts other than those under Observed come from a third-party reference (see the table in
  [firmware/docs/boards.md](firmware/docs/boards.md)).
- Release and CI builds have no wireless upload; they update from the project site.
- Releases are not signed: HTTPS and a checksum protect the download only.
- No battery-life measurement exists.
