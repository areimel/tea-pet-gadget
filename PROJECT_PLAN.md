# Tea Pet Gadget: Project Plan

Source of truth for what's built and what's next. Requirements live in [PRD.md](PRD.md).
Created 2026-12-11.

## How to use this file

Every session and agent working on this project follows these rules.

1. **Pick work.** Take the first `[ ]` item in the current phase (the first phase that isn't marked complete). Items marked `(parallel-safe)` can be taken while others are in progress. Don't start a new phase until the current phase's **Done when** is met.
2. **Claim before you start.** Change `[ ]` to `[~]` and append `— [<session-tag>] started YYYY-MM-DD`. Commit that change straight away, on its own (`plan: claim 2.3`), and push if the branch is shared, so other agents can see it. Skip any item that's already `[~]`.
3. **Finish.** Change `[~]` to `[x]` and replace the claim note with `— [<session-tag>] <short commit sha or one-line note>`. Commit this tick in the same commit as the work.
4. **Session tag.** Run `claude-session-name` if it exists; otherwise use a short kebab-case slug of the work (for example `auth-setup`). Use the same tag on your commits.
5. **Found new work?** Add it as a new item where it belongs (use `2.3a` to insert, never renumber) instead of quietly doing it. If it changes the requirements, flag it to the user; don't edit PRD.md yourself.
6. **Stuck or abandoning?** Put the item back to `[ ]`, and add a note under it saying why.
7. **Finishing a phase?** Check every **Done when** criterion, then add `✅ YYYY-MM-DD` to the phase heading.
8. **Ending a session?** Add one line to the Progress log: date, tag, what got done, what's next.

Legend: `[ ]` open · `[~]` in progress (claimed) · `[x]` done

Project notes for every item: read `AGENTS.md` first. Flash only a device the user has
named, and record every physical check in `TODO.md` with date, build and observer; a
successful compile proves nothing about the hardware. Do not push unless asked.

---

## Phase 1: Trim and bring-up
**Goal:** Turn the starter template into a Stopwatch-only project and prove the device boots our firmware, so everything later builds on a known-good base.
**Done when:**
- `.venv/bin/pio run -e stopwatch` succeeds and `python scripts/list_envs.py` lists only `stopwatch` (plus `native` for tests).
- `bash scripts/check.sh` passes, and `npm run check`, `npm test` and `npm run build` pass in `web/`.
- No BLE HID, macro-clicker or other-board code, config or docs remain (`grep -ri "macro\|ble_hid\|sticks3"` finds nothing outside archived docs).
- On the device: a test screen is visible, and presses of A and B are logged over serial. Recorded in `TODO.md`.

- [x] 1.1 Add a `stopwatch` env to `platformio.ini` (16 MB flash, `qio_opi`, a 16 MB partition table) and a `stopwatch` row to `boards/boards.yaml`; build it alongside the existing envs — [tea-pet-project-build] env builds; all six envs and check.sh pass
- [x] 1.2 Flash the unmodified default app to the Stopwatch (after identifying the device per `AGENTS.md`) and record what is observed in `TODO.md`: boot log, detected board, display, buttons — [tea-pet-project-build] boots, detects board id 30 (StopWatch); display and buttons pending
- [x] 1.3 Remove the BLE HID module, its config sections (`ble`, `buttons`, `keys`), stubs and tests; reduce `src/main.cpp` and `StatusView` to a boot screen plus button logging — [tea-pet-project-build] BLE removed; boot screen and button logging build, device check pending
- [x] 1.4 Remove `examples/macro-clicker`, its env, schema and tests (parallel-safe) — [tea-pet-project-build] examples/ and macro tests deleted
- [x] 1.5 Remove the `sticks3`, `esp32s3`, `esp32c3` and `esp32` envs and board rows, and the GPIO board driver if nothing uses it; update `scripts/list_envs.py`, its test and the CI workflows — [tea-pet-project-build] only stopwatch and native remain; GPIO driver and BootHold removed
- [x] 1.6 Rewrite `AGENTS.md`, `README.md`, `docs/` and `config.yaml` (project name, comments) for the Tea Pet Gadget; reset `TODO.md` to Stopwatch checks only — [tea-pet-project-build] docs, AGENTS.md, README, TODO and config comments rewritten; template plan and spec archived
- [x] 1.7 Update the web installer copy and fixtures (`web/src/content/site.ts`, `web/tests/fixtures/index.json`) and confirm packaging works for the 16 MB layout without writing inside NVS (parallel-safe) — [tea-pet-project-build] single-board site; 16 MB parts verified clear of NVS (0x9000-0xE000) by test
- [x] 1.8 Add `assets/` to `.gitignore` and add `CREDITS.md` with the Sprout Lands credit and licence terms (parallel-safe) — [tea-pet-project-build] CREDITS.md added; assets/ already ignored
- [x] 1.9 Extend `lib/board` for the Stopwatch: touch read, speaker tone, vibration on/off, brightness; flash and record each as observed or pending in `TODO.md` — [tea-pet-project-build] API added and self-test wired; every hardware check pending the owner

## Phase 2: Asset pipeline spike ✅ 2026-12-12
**Goal:** Resolve the riskiest unknown first: get one pet from `pet.yaml` and PNGs onto the round screen, and settle the canvas, scale and sprite format.
**Done when:**
- The chicken animates on the device over its background, driven only by `pets/chicken/pet.yaml` and its PNGs (observed, in `TODO.md`).
- A deliberately broken `pet.yaml` (unknown key, missing file, frame index out of range) fails `pio run` with the key path; unit tests cover each case.
- The canvas size, scale, safe area, sprite format and measured frame time are written in `docs/rendering.md`, and the matching open question in the PRD is reported to the user as answered.

- [x] 2.1 Extract the frames needed (chicken, cow, emotes, speech bubble, font, UI buttons, tiles for a background) from the zips in `assets/` into `pets/` and `ui/`, with a credit note per folder — [tea-pet-project-build] pets/sprout (mascot sheet, composed 234x234 background) and ui/font.png extracted with credit notes
  - Owner decision 2026-12-11: the first pet is the Sprout Lands mascot (the UI pack's emote sheet, `pets/sprout/`), not the chicken; chicken and cow come later. UI pack frames are committed to the repo (owner's call on the licence question). Read "chicken" in the Phase 2 items and Done-when as "the first pet (`pets/sprout`)". PRD revised to 1.1 for this on 2026-12-11.
  - Only what Phase 2 uses is extracted now: the mascot sheet, the font sheet and a background. Bubble, buttons and icons are extracted in the phase that first draws them.
- [x] 2.2 Spike on the device: draw a scaled sprite sheet frame and a background with M5GFX, try 2x and 3x canvases, measure full and partial redraw time; write findings to `docs/rendering.md` — [tea-pet-project-build] spike measured on device; 234x234 canvas at 2x, indexed sprites, dirty-rect redraw (docs/rendering.md)
- [x] 2.3 Define the `pet.yaml` schema (PRD FR-20 to FR-22) and write `scripts/config/sections/pets.py` with validation and unit tests in `scripts/tests/` — [tea-pet-project-build] pet.yaml schema and validation in scripts/config/pets.py (not sections/: pets are not a config.yaml key), one test per rule
- [x] 2.4 Write the PNG converter (PNG to generated header, transparency handled) and hook it into `scripts/generate_config.py`; add Pillow to `requirements.txt` (parallel-safe) — [tea-pet-project-build] sprites.py and font.py write generated_assets.h; Pillow pinned
- [x] 2.5 Add sprite and animation drawing to `lib/display` (`Sprite`, `Animation` with frames, fps, loop), with the frame-stepping logic pure and host-tested — [tea-pet-project-build] AnimationPlayer (pure, host-tested), SpriteDraw, 234x234 canvas with 2x and dirty-rect push
- [x] 2.6 Add pixel-font text drawing from the UI pack font sheet to `lib/display` (parallel-safe) — [tea-pet-project-build] pixeltext layout (pure, host-tested) and pixelfont drawing with shadow and outline variants
- [x] 2.7 Show the chicken idling over its background on the device from generated data only; record in `TODO.md` — [tea-pet-project-build] Sprout idles from generated data; 8.3 ms per redraw logged on device; what the screen shows is pending the owner

## Phase 3: Tea timer ✅ 2026-12-12
**Goal:** Make the device useful: a full multi-steep session driven by two buttons.
**Done when:**
- `pio test -e native` passes tests for the session state machine covering start, pause, resume, skip, end early, last steep and time accuracy independent of tick rate.
- An invalid `teas.yaml` (empty steeps, zero or negative time, missing name) fails the build with the key path.
- On the device: a tea can be picked and a full session run with buttons only; the selected tea survives a power cycle (observed, in `TODO.md`).

- [x] 3.0a Review the firmware for leaks, long-run faults and common embedded pitfalls; fix what is found (OTA leaves the motor on, loop pacing, memory log line, canvas allocation guard, animation wrap) and list what is deferred — [tea-pet-phase-3-ui] six fixes built and host-tested; no allocation found in the loop path; soak run on the device pending
  - Deferred: WiFi retries every 10 s forever when the access point is gone (add a backoff); `net::updateImprov()` drains Serial in an unbounded loop (a host streaming bytes could starve the loop); stack use of the Improv path is unmeasured (the `health:` line now reports the high-water mark).
- [x] 3.0b Define the UI theme format (`ui/themes/<id>/theme.yaml`: colours, text styles, sprites, screens of elements) and its build step: validation with key paths, `Assets::THEMES`, the `ui.theme` config key, tests; move the font into the theme folder — [tea-pet-phase-3-ui] ui_theme.py, ui_elements.py, ui_emit.py and the contract in ui_contract.py; ui/themes/sprout with button art from the UI pack; one test per rule
- [x] 3.0c Add `lib/ui` (pure layout, hit-test and focus, host-tested) and a generic `UiRenderer` in `lib/display` that draws any theme screen with dirty-rectangle redraw — [tea-pet-phase-3-ui] UiLayout.h (9 host tests) and UiRenderer; compiles, not yet used by the app or seen on the device
- [x] 3.0d Add the page manager (`src/App`) and the Start Menu (Timer, Demo, About): B moves, A opens, a tap opens, long B returns to the menu; replace `PetScene` — [tea-pet-phase-3-ui] src/App, Page.h and MenuPage on UiRenderer; PetScene deleted; an `updating` screen added to the contract for OTA; device check pending
- [x] 3.0e Add the Demo page: A and B step through the active pet's animations, showing the name and position — [tea-pet-phase-3-ui] DemoPage; animation names now emitted into AnimationDef; device check pending
- [x] 3.0f Add the About page: project, version, art credit, battery, WiFi, and the hardware self-test (beep, buzz, brightness, touch) — [tea-pet-phase-3-ui] AboutPage hosts the self-test; device check pending
- [x] 3.1 Write `teas.yaml` with the default teas (ask the user for teas, temperatures and steep times) and `scripts/config/sections/teas.py` with validation and tests — [tea-pet-phase-3-ui] six gongfu defaults (owner's choice) in teas.yaml; scripts/config/teas.py (not sections/: teas are not a config.yaml key) writes generated_teas.h; 28 tests
- [x] 3.2 Write `lib/timer` `Session`: a pure state machine (home, steeping, paused, steep done, between steeps, session done) fed with elapsed milliseconds and button events, emitting timer events; host tests (parallel-safe) — [tea-pet-phase-3-ui] Session.h takes actions (start, togglePause, skip, dismiss, end) and time; 19 host tests; button mapping is 3.3
- [x] 3.3 Map A and B single, double and long presses to session actions through `lib/input/src/Gesture.h`; update the `gestures` config section if needed — [tea-pet-phase-3-ui] TimerPage maps A single/double and long B to Session actions; the gestures config needed no change
- [x] 3.4 Build the home screen and the tea picker screen (name, temperature, steep count) — [tea-pet-phase-3-ui] timer_home and tea_picker screens in the theme; TeaPickerPage shows one tea per view; device check pending
- [x] 3.5 Build the timer and between-steeps screens (remaining time, steep N of M, next steep time) — [tea-pet-phase-3-ui] steeping, steep_done, between and session_done screens; one beep at steep done until 4.4; device check pending
- [x] 3.6 Persist the selected tea with `lib/store` `Settings`, saved on change — [tea-pet-phase-3-ui] Settings("teapet") key tea, written only when the picker changes the selection; out-of-range falls back to 0
- [x] 3.7 Run a full session on the device and record the result in `TODO.md` — [tea-pet-phase-4-reactions] owner reports the session and power cycle done, 2026-12-12 (TODO.md)
  - 2026-12-11 [tea-pet-phase-3-ui]: build `fca3831` is flashed and boots to the Start Menu (serial). The session itself needs button presses, so it is on the owner's checklist in `TODO.md`; tick this when that is done.

## Phase 4: Pet reactions and alerts
**Goal:** Make it a companion: the pet responds to everything the timer does, and "tea's ready" cannot be missed.
**Done when:**
- `pio test -e native` passes tests for the pet state mapper: each timer event and the idle timeout produce the expected pet state, and undefined states fall back to `idle`.
- On the device: starting, nearly finishing and finishing a steep each change the pet visibly; the end of a steep plays the jingle, vibrates and repeats until dismissed; mute silences only the speaker and survives a power cycle (observed, in `TODO.md`).
- With no input the screen dims and the pet sleeps; a button press wakes both.

- [x] 4.1 Write the pure pet state mapper (timer events and idle time in, pet state out) with host tests — [tea-pet-phase-4-reactions] petstate::of and resolve in lib/pet/src/PetState.h (stateless, from the session state); host tests drive a real Session; also the motion, step-player, alert-schedule and idle-timer logic used by 4.3-4.7
- [x] 4.2 Extend the `pet.yaml` schema and generator with `states` (animation, emote, motion) and the fallback rule; update tests (parallel-safe) — [tea-pet-phase-4-reactions] optional `states` block (animation, motion) validated in scripts/config/pet_states.py and emitted as PetDef::states; static_asserts tie the state order to the C++ enum; Sprout's states added; emote is 4.3a
- [x] 4.3 Draw emote bubbles and the `hop` and `pace` motions in the pet scene — [tea-pet-phase-4-reactions] TimerPage plays each pet state's animation and applies its hop or pace through UiRenderer::setPetOffset; emote bubbles moved to 4.3a; device check pending
- [ ] 4.3a Add the `emote` key to `pet.yaml` states and draw emote bubbles (extract the bubble art from the UI pack) when a pet needs them; Sprout uses its own expressions
  - 2026-12-12 [tea-pet-phase-4-reactions]: split out of 4.3 and deferred to Phase 5 (the cow has only idle and walk frames). 4.3 covers animations and the `hop` and `pace` motions.
- [x] 4.4 Play a chiptune jingle from note data through the board speaker without blocking the loop (parallel-safe) — [tea-pet-phase-4-reactions] jingles::TEA_READY note data played by StepPlayer through AlertOutput (src/AlertOutput.cpp), non-blocking; device check pending
- [x] 4.5 Add vibration patterns and the repeating alert with its dismiss and limit — [tea-pet-phase-4-reactions] jingles::BUZZ pattern and AlertSchedule: plays at the end of a steep and every alert.repeat_s until dismissed, alert.plays in total (owner: 15 s, 3); device check pending
- [x] 4.6 Add the mute toggle, its icon and persistence — [tea-pet-phase-4-reactions] double B on Timer home toggles mute (speaker only), saved as Settings("teapet") key mute; shown as the text MUTED (the UI pack has no speaker icon); device check pending
- [x] 4.7 Add idle dimming and pet sleep, never dimming an active countdown below readable — [tea-pet-phase-4-reactions] App owns an IdleTimer: after idle.timeout_s with no input and no busy page the screen dims to idle.dim_brightness and the pet on the timer pages sleeps; the waking press is consumed; a running or paused steep and a sounding alert never dim; device check pending
  - Health review 2026-12-11: until this exists a static picture stays lit on the AMOLED panel indefinitely (burn-in risk on long runs).
- [ ] 4.8 Run a session on the device checking every reaction and alert; record in `TODO.md`
  - 2026-12-12 [tea-pet-phase-4-reactions]: build `e9e8a39` is flashed; boot, the saved mute state and `idle: dim` after 60 s are observed over serial (TODO.md). The reactions, jingle, vibration, mute and wake need eyes, ears and button presses: they are on the owner's checklist in `TODO.md`; tick this and the phase when that is done.

## Phase 5: Second pet and picker
**Goal:** Prove the "pets as data" promise by adding a pet with files only, and let the user choose.
**Done when:**
- The commit that adds the cow touches only `pets/cow/` (and credits): no C++ or Python changes.
- On the device: the picker shows both pets animated with names, the choice applies at once and survives a power cycle (observed, in `TODO.md`).
- Tapping the pet and tapping the timer work, and every action still works with buttons alone.

- [ ] 5.1 Add `pets/cow/` (yaml, sprites, background, credit) using files only; fix the pipeline first, in a separate commit, if anything blocks that
- [ ] 5.2 Build the pet picker screen and its button navigation
- [ ] 5.3 Persist the selected pet id, falling back to the first pet if the saved id no longer exists (parallel-safe)
- [ ] 5.4 Add touch shortcuts: tap the pet for the `poked` reaction, tap the timer to start or pause (parallel-safe)
- [ ] 5.5 Check both pets through a full session on the device; record in `TODO.md`

## Phase 6: Polish, docs and installer
**Goal:** Make the project something that can be handed to someone else.
**Done when:**
- `docs/adding-a-pet.md` exists and a pet can be added by following it alone.
- `README.md` (at or under 250 lines), `AGENTS.md`, `docs/` and the YAML comments match the code; `CREDITS.md` lists every asset with source, author and licence.
- `bash scripts/check.sh` and the `web/` checks pass; the packaged firmware installs from a local build of the web installer (observed, in `TODO.md`).
- Every PRD success metric has been checked by the user, and every open question is answered or explicitly deferred.

- [ ] 6.1 Write `docs/adding-a-pet.md` and `docs/teas.md` with worked examples (parallel-safe)
- [ ] 6.2 Review the look across all screens on the device: alignment in the round safe area, font sizes, colours, transitions; fix what jars
- [x] 6.2a Add a global layout shared by every screen: a curved label at each physical button for its click action, and a notice near the bottom for double-click and hold actions, both following the page's state (requested by the owner ahead of Phase 6) — [global-device-layout] `layout` block in theme.yaml, drawn over every screen by UiRenderer with the words from each page's `hints()`; every screen rearranged around it; the site's device matches; host tests, firmware build and web checks pass; device check pending (TODO.md)
- [x] 6.2b Show device info on the About page: memory, hardware with a sensor presence check and health views, with the self-test on its own view (parallel-safe; requested by the owner) — [about-page-device-info] five theme screens paged by AboutPage (About, Memory, Parts, Health, Test), SelfTest split out, `sensors` and `screen` in boards.yaml, lib/info formats; PRD 1.4 (FR-47); host tests, firmware build and web checks pass; device check pending (TODO.md)
- [x] 6.2c Make the notice near the bottom smaller and its wording friendlier (`Double-Click B: Go Back` instead of `2X B BACK`), on the device and the site (requested by the owner) — [additional-actions-section-text-rework] own 5x9 font with lowercase named by `layout.notice.font`, wording in `ButtonHints.h` and the pages, PRD 1.5; the site matches; host tests, firmware build and web checks pass; device check pending (TODO.md)
- [x] 6.2d Standardize the buttons: the same global actions on every screen (A+B for the Start Menu, hold B back one level) and one rule for per-screen ones (A main, B next, double A extra), so the About Test view no longer traps B (requested by the owner; design in `docs/superpowers/specs/2026-12-19-standard-button-actions-design.md`) — [standard-button-actions] mapping in `Controls.h`, A+B in `Chord.h`, global actions in `App::onControl`, pages supply only main, next and extra; PRD 1.7 (FR-40, FR-45 to FR-48); host tests, firmware build and web checks pass; device check pending (TODO.md)
- [x] 6.2e Add a Website view to the About page with a QR code that opens the project's website (requested by the owner) — [about-screen-qr-code-link] new `qr` theme element drawn by M5GFX from `project.website`; About has seven views, Website second; PRD 1.8; the rendered code decodes on a computer, scanning on the device pending
- [x] 6.2f Add a title sequence at boot: Game Boy style title cards from `title-sequence.yaml` (the ARDA logo, then credits) before the Start Menu, with a logo drop-in, backlight fades, a chime that obeys mute, and any press skipping to the next card (requested by the owner) — [title-sequence-yaml-cards] cards in `title-sequence.yaml` compiled as their own theme (`scripts/config/title.py`), timeline in `lib/title`, `src/TitlePlayer` run by `App`, `UiRenderer::setElementOffset`; PRD 1.9 (FR-49); host tests and firmware build pass; device check pending (TODO.md)
- [ ] 6.3 Update `README.md`, `AGENTS.md` module boundaries and `docs/` to the final structure (parallel-safe)
- [ ] 6.4 Finish the web installer page copy and test an install from a local build
- [x] 6.4a Redesign the website in the device's pixel-game style: home, install and makers pages (parallel-safe; requested by the owner ahead of Phase 6) — [redesign-tea-pet-site] web checks, tests and build pass; pages reviewed in a browser at 375 and 1280 px, light and dark
- [x] 6.4b Add a 3D render of the Stopwatch to the site (three.js, from M5Stack's MIT STL) with the app running on its screen: a reusable STL-to-GLB pipeline for M5Stack devices, a `/three-js-test` reference page, the home hero and a small viewer on the install page; the 2D figure stays as the fallback (parallel-safe; requested by the owner) — [three-js-m5stack-stopwatch-3d-render] web check, tests and build pass; viewed in headless Chromium at 390 and 1280 px (software WebGL), fallback and reduced motion checked; not yet seen on a real GPU or phone
- [x] 6.4c Launch the website on GitHub Pages as release `v0.1.0`: fix CI, enable Pages, cut the first release (requested by the owner; the owner chose to launch before 6.4 and 6.5) — [github-pages-website-launch] CI green again (PlatformIO penv now gets Pillow); Release workflow ran for `v0.1.0`; https://areimel.github.io/tea-pet-gadget/ serves all pages, the GLB, the manifest and all four parts (checked in headless Chromium); install on the device pending
- [~] 6.4d Wireless development upload: password from `secrets.yaml`, proven on the device, and automatic return to the previous firmware when a new one does not start (requested by the owner) — [ota-firmware-updates-plan] started 2026-12-19
- [~] 6.4e Firmware updates from the project site: `update.txt` in each release, a daily check with a Start Menu hint, and an About view that installs on a double-click (requested by the owner; design in `docs/superpowers/specs/2026-12-19-ota-updates-design.md`) — [ota-firmware-updates-plan] started 2026-12-19
- [ ] 6.5 Resolve the UI pack licence question with the user (ask the author, or swap the UI art) before any public release
- [ ] 6.6 Walk through the PRD success metrics with the user and record the outcome in the Progress log

## Phase 7: Desktop app (Tea Pet Studio)
**Goal:** Let someone who does not code install the firmware, change the teas, the pet and the theme, and put their own build on the device, from one desktop app (PRD FR-80 to FR-89). Design: `docs/superpowers/specs/2026-12-26-desktop-app-design.md`.
**Done when:**
- `pnpm typecheck`, `pnpm test` and `pnpm test:e2e` pass in `desktop/`; `bash scripts/check.sh` and the `web/` checks still pass; CI runs the desktop checks.
- No validation limit, screen list, offset or coordinate is copied into `desktop/`: each comes from its source of truth.
- On a computer with no Python or PlatformIO: the app installs the tools, builds from edited teas and the build is installed on the device (observed, in `TODO.md`).
- The official release is installed on the device from the app, and saved settings survive (observed, in `TODO.md`).

- [x] 7.1 Copy the Electron app template into `desktop/`, rebrand it and remove the demos that are not needed — [electron-firmware-editor-app] Tea Pet Studio with five empty sections (Device, Teas, Pets, Themes, Build) and the IPC contracts for flashing, tools, content and builds; demos, widgets, tray and the SQLite store removed; typecheck, 963 tests and both builds pass; the app has not been run by a person
- [x] 7.2 Device page: find the Stopwatch, check the chip, install the official release from the project site with the web installer's safety rules — [electron-firmware-editor-app] esptool-js over Web Serial, port allowed only for USB id 303a:1001, chip, image header, flash size and NVS overlap checked before any write, four separate parts, erase only when ticked and confirmed, watchdog reset ported from esptool; host tests pass and Electron lists the plugged-in device; no port opened and nothing written to a device yet (7.9)
- [x] 7.3 Build engine: the tool installer, the workspace of firmware source plus the user's content, validation through the Python validators, the build, and export and import of content — [electron-firmware-editor-app] run for real on Linux outside the GUI: tools installed in about 3.5 min (6.6 GB on disk after the first build), stock content validated, a bad tea name reported at `teas[0].name`, first build 85 s, rebuild 10 s, updates off compiled, image `v0.1.0-84-g79f2513-custom` verified at offsets 0x0, 0x8000, 0xe000, 0x10000; not flashed; packs and the `.deb` not tried; Windows and macOS untested (7.10)
- [x] 7.4 Move the site's screen renderer to a package that `web/` and `desktop/` share — [electron-firmware-editor-app] `packages/screen/`, imported by relative path; it now parses every theme screen with each element at its YAML index and draws sprites, buttons, any pet state and motion; the site's draw calls for the steeping screen are identical to before; web check, 64 tests and build pass
- [x] 7.5 Teas editor — [electron-firmware-editor-app] list with add, duplicate, delete and reorder, name, temperature and per-steep fields that keep the file's comments, validator messages beside the field, a tea picker preview; unit tests and a browser harness with a fake main process pass; not yet used inside the running app
- [x] 7.6 Pet editor — [electron-firmware-editor-app] name, frame size and scale, replace the sheet and background, build animations by clicking frames on the sheet grid with a live player, map each pet state to an animation and a movement, preview on any theme screen that shows the pet; unit tests and a browser harness with a fake main process pass; picking a picture through the file dialog and the running app are not yet tried
- [x] 7.7 Theme editor with a live preview — [electron-firmware-editor-app] select, drag and nudge elements on a live preview of each screen, edit colours, text styles and the button label and notice layout; a save changes only the edited lines of theme.yaml; unit tests and a browser harness with a fake main process pass; adding or removing elements, fonts and sprites are not in this version; not yet used inside the running app
- [x] 7.8 Desktop checks in CI, `desktop/README.md`, and `AGENTS.md`, `README.md` and `docs/` updated for the app (parallel-safe) — [electron-firmware-editor-app] `desktop` job in ci.yml (test and release build; not yet run on GitHub), `desktop/README.md` and `AGENTS.md` rewritten, `docs/desktop-app.md` added, root docs updated, Python range corrected to 3.11 to 3.14, the owner's desktop checklist added to `TODO.md`
- [ ] 7.9 On a real device and a clean computer: install the official release, then build and install an edited version; record in `TODO.md`
- [ ] 7.10 Build the Windows and macOS installers on those systems and try them; record in `TODO.md`
- [x] 7.11 Command line, foundations: one host seam so the app and a CLI share the engine wiring, the page-only edit, install and preview logic moved to `shared/`, locks that hold across processes, and the `tea-pet` command framework (registry, parsing, `--json`, exit codes). Design: `docs/superpowers/specs/2026-12-26-desktop-cli-design.md` — [add-tea-pet-cli] `electron/features/host.ts` and `engine.ts` shared by the app and the CLI, `shared/edits`, `shared/flash`, `shared/preview`, lock files for content, checking and builds or tools changes, the app watches content, settings and the work lock; `cli/` framework with 1484 unit tests passing in all; the app was not driven by a person after the refactor
- [x] 7.12 Command line, commands: everything the app does (content, teas, pets, themes, packs, tools, build, firmware, device, settings, update, data) — [add-tea-pet-cli] 83 commands in 16 groups; each mirrors the app's own handler; tested on temporary data folders with fakes for tools, builds, downloads and the device; `device ports` listed the plugged-in Stopwatch without opening it; no port was opened and nothing was written to a device
- [x] 7.13 Command line, for AI assistants: `tea-pet guide`, `tea-pet preview` (a screen as PNG) and `tea-pet mcp` — [add-tea-pet-cli] `guide` (text, markdown, JSON) and the MCP server are made from the command declarations; `preview` draws with `packages/screen` on `@napi-rs/canvas` and the pictures were looked at; the built server answered initialize, tools/list and tools/call under node and under the app's binary in Node mode; no real assistant has connected
- [x] 7.14 Command line, shipping: bundled with the app, the `tea-pet` wrapper in the `.deb`, release check and CI — [add-tea-pet-cli] `build/tea-pet` is installed by the `.deb` as `/usr/bin/tea-pet`, the native packages are unpacked from the asar, the release check runs the bundle in Node mode, CI runs `pnpm test:cli`; from an extracted `.deb` with no display the wrapper ran version, tea add, preview, device ports and the MCP server (start-up about 85 ms); the `.deb` was not installed, and the Windows and macOS wrappers are untested
- [x] 7.15 Command line, documentation: a website page and `llms.txt` generated from the command registry, a section in the app's Settings, and the repository docs — [add-tea-pet-cli] `pnpm docs:cli` writes `web/src/content/cli-reference.json` and `web/public/llms.txt` from the declarations (a test fails when stale), the site has a Command line page, Settings has a Command line section (how to run it, what to tell an assistant, MCP settings per client), README, AGENTS and docs updated, PRD 1.11 (FR-90 to FR-94)
- [~] 7.16 Command line, testing: unit and end-to-end tests, a run on the real tools, review and a start-up time pass; device install stays pending in `TODO.md` — [add-tea-pet-cli] started 2026-12-26

---

## Progress log
| Date | Session | Done | Next |
|---|---|---|---|
| 2026-12-11 | tea-pet-gadget-planning | Plan created | 1.1 |
| 2026-12-11 | tea-pet-project-build | Phase 1 items 1.1-1.9 and Phase 2 items 2.1-2.7 built and flashed; serial evidence in TODO.md. First pet changed to the Sprout mascot (owner decision). Neither phase is marked complete: the on-device checks by eye, ear and hand are pending the owner (TODO.md, Pending) | Owner's device checklist, then PRD revision for FR-16, then 3.1 |
| 2026-12-11 | tea-pet-phase-3-ui | PRD 1.2 (Start Menu, UI themes). Items 3.0a-3.0f and 3.1-3.6 built: health fixes, theme pipeline and generic renderer, page manager with Start Menu, Demo and About, teas.yaml, Session, timer pages, saved tea. Flashed `fca3831`; boot and a 35-minute idle soak observed over serial (steady heap) | Owner's checklist in TODO.md (pages, taps, beep, buzz, a full session = 3.7), then mark Phases 1-3 and start 4.1 |
| 2026-12-12 | tea-pet-phase-3-ui | Owner checked build `fca3831`: Start Menu and Demo look right, the beep, buzz and brightness self-test passes (TODO.md). Phase 2 marked complete (the first pet animates on the device from its YAML). PR #3 open. Phase 1 still needs the button presses seen in the serial log; Phase 3 still needs 3.7 | Owner: run a full tea session and a power cycle (3.7, TODO.md), which completes Phase 3; then Phase 4 from 4.1 (pure pet state mapper) |
| 2026-12-12 | tea-pet-phase-4-reactions | Owner reported 3.7 done: Phase 3 marked complete. Items 4.1-4.7 built: pet state mapper and `states` in pet.yaml, hop and pace motions, jingle and vibration with the repeating alert (owner: every 15 s, 3 plays), mute (double B, saved), idle dimming and pet sleep; new `alert` and `idle` config sections; 4.3a added (emote bubbles, deferred). Flashed `e9e8a39`; boot and `idle: dim` observed over serial. PRD not edited: FR-31's repeat rule and the jingle-as-note-data question are now answered and want a deliberate revision | Owner: the Phase 4 checklist in TODO.md (4.8), which completes Phase 4; then Phase 5 from 5.1 (the cow, files only) with 4.3a |
| 2026-12-12 | redesign-tea-pet-site | Item 6.4a: website rebuilt as home, install and makers pages in the device's style; teas and the pet are read from `teas.yaml` and `pets/sprout/` at build time. Install from the page is still untried on the device | 6.4 (install test on hardware) |
| 2026-12-17 | three-js-m5stack-stopwatch-3d-render | Item 6.4b: three.js Stopwatch render with the live app screen on the home hero and install page, `/three-js-test/` reference page, reusable STL-to-GLB pipeline (`web/models/`, `npm run models`), theme-driven screen canvas shared with the 2D device | Owner: look at the render on a real GPU and phone; then 6.4 (install test on hardware) |
| 2026-12-17 | github-pages-website-launch | Item 6.4c: fixed CI (failing since 2026-12-12: PlatformIO penv lacked Pillow), enabled Pages with a `v*` tag rule, released `v0.1.0`; site live at https://areimel.github.io/tea-pet-gadget/. The owner chose to launch before 6.4 (install test) and 6.5 (UI pack licence), which stay open | Owner: install from the live site and record it in TODO.md (6.4); 6.5 |
| 2026-12-18 | global-device-layout | Item 6.2a: global layout on every screen (curved button labels, notice for double and long presses), PRD 1.3 (FR-48), design in `docs/superpowers/specs/`. Not flashed | Owner: flash and go through the global layout items in TODO.md; then 4.8 and 5.1 |
| 2026-12-18 | about-page-device-info | Item 6.2b: the About page shows memory, parts (with a presence check of the motion sensor and clock chip) and health in paged views, self-test on its own view, PRD 1.4 (FR-47), design in `docs/superpowers/specs/`. Not flashed | Owner: flash and go through the About items in TODO.md with the global layout ones; then 4.8 and 5.1 |
| 2026-12-19 | additional-actions-section-text-rework | Item 6.2c: the notice is smaller and worded in plain language (`Double-Click B: Go Back`) on the device and the site, PRD 1.5 (FR-42, FR-48), design in `docs/superpowers/specs/`. Not flashed | Owner: flash and check the small text is readable, with the global layout items in TODO.md; then 4.8 and 5.1 |
| 2026-12-19 | ota-firmware-updates-plan | Items 6.4d and 6.4e built, not ticked: wireless development upload, releases that update from the project site, return to the previous firmware after a bad start, PRD 1.6 (FR-70 to FR-74). Host tests, builds and web checks pass; build `ffe7fc7` boots on the device (serial). Nothing tested over WiFi: the device has no credentials yet | Owner: connect the device to WiFi; then the update checks in TODO.md, before releasing v0.1.1 |
| 2026-12-19 | standard-button-actions | Item 6.2d: one button rule for every screen (A main, B next, double A extra, hold B back, A+B Start Menu), PRD 1.7, design in `docs/superpowers/specs/`. Not flashed | Owner: flash and go through the Standard buttons items in TODO.md with the global layout ones; then 4.8 and 5.1 |
| 2026-12-19 | about-screen-qr-code-link | Item 6.2e: a Website view with a QR code, second on the About page, PRD 1.8, design in `docs/superpowers/specs/`. Host tests, builds and web checks pass, and the rendered code decodes on a computer. Not flashed | Owner: flash and scan the code with a phone (TODO.md) |
| 2026-12-21 | title-sequence-yaml-cards | Item 6.2f: a title sequence at start (the ARDA logo dropping in with a chime, then credits) from `title-sequence.yaml`, PRD 1.9 (FR-49), design in `docs/superpowers/specs/`. Host tests and builds pass. Not flashed | Owner: flash and go through the Title sequence items in TODO.md; then 4.8 and 5.1 |
| 2026-12-26 | electron-firmware-editor-app | Phase 7 items 7.1 to 7.8: the desktop app Tea Pet Studio in `desktop/` (Device, Teas, Pets, Themes, Build), `packages/screen` shared with the site, `scripts/check_content.py` and `print_contract.py`, PRD 1.10 (FR-80 to FR-89), design in `docs/superpowers/specs/`. Desktop: 1222 unit tests and 39 end-to-end tests pass, the `.deb` builds; a real tool install and firmware build ran on Linux outside the GUI. Nothing was installed on a device, and Windows and macOS are untried | Owner: the Desktop app checklist in `TODO.md` (7.9), starting with installing the official release from the app; then 7.10 |
