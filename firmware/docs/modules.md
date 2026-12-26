# Modules

Each directory under `lib/` is a PlatformIO library with its public headers in
`lib/<name>/src/`. `src/main.cpp` wires them together; the headers are the
authoritative API. Modules planned but not built (emote bubbles, the pet picker,
touch shortcuts, a second pet) are listed in [PROJECT_PLAN.md](../../PROJECT_PLAN.md)
and not described here.

Paths here are relative to `firmware/`, except root folders such as `.venv/`
and `web/`. Commands run from the repository root.

## Feature gating

`config.yaml` drives three flags, emitted as compiler defines (0 or 1) by
`scripts/platformio_config.py`:

| Flag | On when |
|---|---|
| `FEATURE_WIFI` | `wifi.enabled` |
| `FEATURE_OTA` | `ota.enabled`, `wifi.enabled` and a password; see [flashing-and-ota.md](flashing-and-ota.md#wireless-upload-development) |
| `FEATURE_UPDATE` | `updates.enabled`, `wifi.enabled` and the display; see [flashing-and-ota.md](flashing-and-ota.md#updates-from-the-site) |
| `FEATURE_DISPLAY` | `display.enabled` and the board has a display |

Every optional module wraps its whole source in `#if FEATURE_<X>`, so a disabled
module compiles to nothing regardless of PlatformIO's library finder mode. App
code guards each use the same way, as `src/main.cpp` does. Do not call an
optional module from always-on code without a guard.

## Always-on modules

| Module | Header | API |
|---|---|---|
| `lib/core` | `Log.h` | `LOG_E/W/I/D(fmt, ...)` print `[E]`..`[D]` lines to `Serial`; `LOG_LEVEL` 0-4, default 3 |
| `lib/core` | `Every.h` | `Every(periodMs)`; `due(now)` is true on the first call, then once per period; wrap-safe, never bursts |
| `lib/board` | `Board.h` | `board::begin(brightness)`, `update()`, `buttonCount()`, `isPressed(i)`, `batteryPercent()` (-1 if none), `charging()`, `touch(x, y)`, `tone(hz, ms)`, `stopTone()`, `vibrate(on)`, `setBrightness(level)`, `health()`, `deviceInfo()`, `batteryMillivolts()`, `resetReason()`, `i2cPresent(addr)` and `display()` when `BOARD_HAS_DISPLAY` |
| `lib/input` | `Gesture.h` | `Gesture(debounce, doubleMs, longMs)`; `update(raw, now)` returns `NONE`, `SINGLE`, `DOUBLE` or `HOLD`; `setAssigned`, `reset`, `cancel`, `pressed`, `holdFired` |
| `lib/input` | `Controls.h` | `Control` enum (`None`, `Primary`, `Next`, `Extra`, `Back`, `Home`) and `controlFor(button, gesture)`: the only place that maps a button and a gesture to a meaning |
| `lib/input` | `Chord.h` | `Chord`: fires once when both buttons are down together, and re-arms after both are released. It does not fire if a hold already fired |
| `lib/input` | `IdleTimer.h` | `IdleTimer(timeoutMs)` (0 = never idle); `reset(now)` on input; `update(now, busy)` returns `idle()`. A busy page counts as activity, and once idle the state stays latched |
| `lib/info` | `InfoText.h` | `infotext::size`, `usedOf`, `uptime`, `volts` and `battery` format the About page texts into caller buffers; each result is at most 12 characters (`usedOf` 14). Pure |
| `lib/store` | `Settings.h` | `Settings(ns)`; `getU8(key, def)`; `putU8(key, v)` skips the write when unchanged |
| `lib/timer` | `Session.h` | `Session`: the tea session state machine over a `TeaDef` (`Idle`, `Steeping`, `Paused`, `SteepDone`, `Between`, `Done`); `setTea`, `start`, `togglePause`, `skip`, `dismiss`, `end`, `update(now)` (returns a `SessionEvent`), `remainingMs(now)`, `almostReady()` (set by the almost-ready event, kept after the steep ends). Time is a wrap-safe `uint32` difference, independent of the update rate |
| `lib/timer` | `Tea.h`, `TimerText.h` | `TeaDef` (name, temperature, steep seconds; filled from `teas.yaml`); `timertext::clock`, `steep`, `steeps`, `temp`, `position` format slot text (`0:25`, `STEEP 2/6`, `7 STEEPS`, `95C`, `2/6`) |
| `lib/pet` | `PetState.h` | `petstate::of(session, almostReady, asleep)` gives the `PetState` (`Idle`, `Brewing`, `AlmostReady`, `TeaReady`, `SessionDone`, `Sleeping`); `resolve(pet, state)` gives the animation and motion from the pet's `states`, falling back to the idle entry and then to the pet's idle animation; `name(state)` for the log |
| `lib/pet` | `PetMotion.h` | `petmotion::offset(motion, elapsedMs)`: the `dx`, `dy` offset in canvas pixels for `Hop` (a 6 px hop every 600 ms) and `Pace` (8 px either side, every 2.4 s), `None` is zero |
| `lib/alert` | `StepPlayer.h` | `StepPlayer`: plays a `Step` sequence (`value`, `ms`) without blocking; `play`, `update(now, out)` returns each new step once, `stop`, `active`. Used for the melody (value = Hz, 0 = rest) and the vibration (1 = on) |
| `lib/alert` | `AlertSchedule.h` | `AlertSchedule`: `start(now, repeatMs, plays)`, `update(now)` returns true once per due play, `dismiss`, `active`, `played`, `plays`. A stalled loop counts one play, not a burst |
| `lib/alert` | `Jingles.h` | `jingles::TEA_READY` (the melody, 1.5 s) and `BUZZ` (the three-pulse vibration, 1 s), with their counts |
| `lib/title` | `TitleTypes.h` | `TitleCardDef`: the timing of one title card (hold, drop element and its time, chime notes). The build writes these as `Assets::TITLE_CARDS` |
| `lib/title` | `TitleSequence.h` | `TitleSequence`: `start(cards, count, fadeMs, now)`, `update(now)`, `skip(now)`, `brightness()`, `card()`, `revealing()`, `active()`, `dropOffsetY(distance)`, `takeCardChanged()` and `takeChime()`. Each card fades in, drops, holds and fades out; then the Start Menu fades in. Pure. See [title-sequence.md](title-sequence.md) |
| `lib/update` | `UpdateVersion.h` | `update::parseVersion(text)` reads `vX.Y.Z`, `vX.Y.Z-N-gHASH` and prerelease strings into `Version`; `newer(candidate, installed)` is true only for a strictly newer valid version |
| `lib/update` | `UpdateRelease.h` | `update::parseRelease(text, len, out)` parses the `update.txt` release file (format in the header); a missing, duplicate or malformed field fails |
| `lib/update` | `UpdateSchedule.h` | `CheckSchedule(intervalMs)`: `due(now, online, busy)` is true once per check, `finished(now, ok)` schedules the next (one hour after a failure). The first check is 60 s after the device first comes online |
| `lib/ui` | `UiTypes.h`, `UiLayout.h` | `UiTheme`, `UiScreen`, `UiElement` and friends: the layout of compiled theme data. `uilayout::` rectangles, hit testing, focus order, text placement and the nine-slice plan |
| `lib/improv` | `Improv.h` | Improv Serial codec: `ImprovParser::feed`, `improvFrame`, `improvRpcResult`, `improvWifiSettings` |

Notes:

- `board::health()` returns a `Health` struct (free heap, lowest free heap,
  largest free block, free PSRAM, the loop task's least free stack, uptime in
  seconds from a 64-bit timer). `main.cpp` logs it once a minute as a
  `health:` line over serial only; call it from the loop task.
- `board` has one driver, `BoardM5.cpp` (`BOARD_DRIVER_M5`, built on
  M5Unified). It does not wait for USB serial.
- `touch(x, y)` returns true while a finger is down, in panel coordinates.
  `tone(hz, ms)` is non-blocking and replaces any tone in progress;
  `stopTone()` ends it. `vibrate(on)` switches the motor; the caller owns the
  timing. `setBrightness(level)` takes 0-255 and does nothing without a
  display. These exist in code; their hardware behavior is pending
  ([TODO.md](../../TODO.md)).
- `Gesture` is header-only with no Arduino includes. A press is always
  classified; whether it maps to an action is the caller's decision. After
  changing assignments or the link state, call `reset()` or `cancel()`.
- `Settings` opens and closes the NVS namespace on every call: read-only for
  `getU8` (a missing namespace returns `def` and is not created), read-write for
  `putU8`. The tea picker stores the selected tea index with it
(namespace `teapet`, key `tea`). The timer page stores the mute flag the same way
(key `mute`, 1 when muted). No other setting is stored yet.
- `ImprovParser` ignores non-Improv bytes, resyncs after a bad checksum or a
  truncated frame, and has no Arduino dependency.

## Optional modules

### `lib/net`: WiFi, Improv, OTA, updates (`FEATURE_WIFI`, `FEATURE_OTA`, `FEATURE_UPDATE`)

Declared in `Net.h`, namespace `net`:

| Call | Behavior |
|---|---|
| `beginWifi(hostname, devSsid, devPass)` | Station mode; stored credentials win, dev credentials are used only when none are stored and are kept in RAM (never written to flash); with neither, no connection is attempted |
| `updateWifi(now)` | Non-blocking; while not connected and credentials are configured, retries every 10 s (the framework also auto-reconnects) |
| `wifiState()`, `ipAddress()` | `NoCredentials` (no SSID in the STA config), `Connecting` or `Connected`; `""` when not connected |
| `beginImprov(firmware, version, chip, deviceName)` | Registers the info reported over Improv and announces state |
| `updateImprov()` | Drains `Serial`, answers Improv RPCs and provisions WiFi; call from `loop()` |
| `beginOta(hostname, password, onStart = nullptr)`, `updateOta()` | ArduinoOTA. `updateOta()` runs a whole transfer inline; `onStart()` runs once as it begins. Success restarts the device; on failure `updateOta()` returns |

Improv shares the log port, so log text and frames can interleave and
non-Improv bytes are ignored. Provisioning is non-blocking: it is advanced only
by `updateImprov()`, allows a connection attempt 15 s, persists the new
credentials only after a successful connection, and restores the previous
credentials on failure. A successful provision answers with an RPC result that
has no redirect URL, because the device serves no web page.

The loop does not run during an OTA transfer. The app's `onStart` hook calls
`App::showUpdating()`, which switches the motor and any tone off (the code
that would time them out does not run during the transfer), tells the current
page to `silence()`, and draws the theme's `updating` screen once. Button
presses during the transfer are never read. If the transfer fails, the app
resets its gesture state and `App::resume()` shows the previous page again.
The on-device behavior is pending ([TODO.md](../../TODO.md)).

`Updater.h` (namespace `updater`, `FEATURE_UPDATE`) checks for and installs
releases in a background task, so the loop keeps running during the network
calls. Called only from the loop:

| Call | Behavior |
|---|---|
| `begin(baseUrl, installedVersion, checkIntervalMs)` | Sets the release folder (ends in `/`) and the running version; both strings must outlive the updater |
| `update(now, busy)` | Starts the periodic check when due, never while `busy` |
| `check()`, `install()` | Look now, or install the release found; each returns false when offline or already working |
| `state()`, `available()`, `installing()`, `received()`, `total()` | `Idle`, `Checking`, `UpToDate`, `Available`, `CheckFailed`, `Installing` or `InstallFailed`; the offered version (`v0.1.1`); install progress in bytes |

The download goes to the spare app slot with `Update`. The slots switch only
after the size and SHA-256 from `update.txt` match; any failure leaves the
running firmware alone.

### `lib/display`: `Display` (`FEATURE_DISPLAY`)

Built on M5GFX. It draws; apps decide what to show. The size comes from the
panel handle; nothing is hard-coded.

| Call | Behavior |
|---|---|
| `begin(gfx, brightness)` | Creates a canvas half the panel size (234x234, PSRAM first) and clears the panel; call after `board::begin` |
| `canvas()`, `width()`, `height()` | The off-screen `M5Canvas` to compose on, in canvas pixels |
| `push()` | Copy the whole canvas to the panel at 2x |
| `push(x, y, w, h)` | Copy one canvas rectangle; use it for anything that animates |

`Theme.h` holds the palette. `Draw.{h,cpp}` are built-in-font text helpers
(namespace `draw`). `SpriteDraw.{h,cpp}` draws palette-indexed frames at
integer scale and restores background rectangles; `PixelFont.{h,cpp}`
(namespace `pixelfont`) draws a compiled-in pixel font, plain, shadowed or
outlined. Both read the data layouts in `lib/sprite/src/SpriteTypes.h`, which
`generated_assets.h` fills from `pets/` and `ui/themes/` at build time.

`UiRenderer.{h,cpp}`, `UiRendererDraw.cpp` and `UiRendererOverlay.cpp` draw any `UiScreen` of the active
theme (`UiTheme`, from `lib/ui`) over the active pet. `begin(display, theme,
pet, now)`, `show(screen, source, now)` draws a screen completely and pushes
it once, `update(source, now)` redraws and pushes only the rectangles of
elements whose text, pet frame, pet offset or focus changed, `setFocus`,
`playAnimation`, `setPet`, `setPetOffset(dx, dy)` (moves the pet element from
its theme position, for a hop or pace; both the old and new spot are redrawn),
`setElementOffset(index, dx, dy)` (moves any one element by an offset, for the
title card's drop; the offset is per element and resets on `show()`). Text comes from a `UiSlotSource` (`slotText(slot)`), which every page
is. `setHints(hints)` gives the words of the theme's global layout, drawn over
every screen: the bent button labels (`ArcText.h`) and the notice lines. It draws and has no layout or input logic of its own. How a theme is
written is in [ui.md](ui.md). Its on-screen result is not yet observed.

`lib/sprite` is pure and host-tested: `Animation.h` (`AnimationPlayer`,
stepped by elapsed milliseconds; `rebase()` keeps elapsed time away from the
`uint32` wrap), `PixelText.h` (glyph lookup, fixed-pitch widths, the bit
accessor) and `SpriteTypes.h`.

Canvas size, safe area and measured timings are in [rendering.md](rendering.md).

## App and pages (`src/`, `FEATURE_DISPLAY`)

`src/` is the application; `lib/` stays reusable.

| File | Role |
|---|---|
| `main.cpp` | Wiring only: board, gestures and touch into `App`; serial logs; WiFi, Improv, OTA and updates; the `health:` line |
| `BootGuard.{h,cpp}` | The trial of new firmware that arrived over WiFi: `begin()`, `update(now, healthy)` (ends the trial after 10 s of healthy loops), `onTrial()`. See [flashing-and-ota.md](flashing-and-ota.md#trial-and-rollback) |
| `Page.h` | `Page`: one controller for one or more theme screens. It names its screen (`screen()`), supplies slot text (`slotText`), says what its buttons do now (`hints`) and reacts to `onPrimary` (A), `onNext` (B), `onExtra` (double-click A), `onBack` (hold B), `onAction`, `onTouch`, `update`, `enter`, `leave` and `silence`. `busy()` (default false) keeps the screen bright and the pet awake while it is true. `PageHost::open(id)` switches pages after the callback returns. `PageContext::asleep` says the idle dimming is on. No drawing, no coordinates |
| `App.{h,cpp}` | Owns the `UiRenderer` and the pages; plays the title sequence first, from `begin()`, and while it plays sends every press to `skip` instead of the page, reports `busy()` and ends it on a firmware transfer; routes input through `onControl(Control, now)`. `Home` (A+B) opens the Start Menu from any page. `Back` (hold B) goes to the page's `onBack()`, else back to the Start Menu. `Primary`, `Next` and `Extra` go to the page's `onPrimary`, `onNext` and `onExtra`. A tap on a button on a screen with buttons opens it, and B moves the focus. Idle: an `IdleTimer` after `idle.timeout_s` with no input, while the page is not `busy()`, dims the screen to `idle.dim_brightness` and sets `asleep`; the input that wakes it is not passed on. It passes the page's `hints()` to the renderer, adding what it handles itself: the default words `Go Back` and `A+B: Main Menu`, and `OPEN` and `NEXT` on screens with buttons. Leaving TimerPage ends its session. `showUpdating()` and `resume()` for OTA |
| `screens/MenuPage.h` | Start Menu (`menu` screen): Timer, Demo, About |
| `TitlePlayer.{h,cpp}` | Plays the title sequence on the board: turns `TitleSequence` into renderer, backlight and tone calls. `App` starts it from `begin()` (see the `App` row) |
| `AlertOutput.{h,cpp}` | The tea-ready alert on the board: `start(now)`, `dismiss()`, `update(now)` and `ringing()`. Each play (from `AlertSchedule`, `alert.repeat_s` apart, `alert.plays` times) is the jingle through `board::tone` and the vibration pattern through `board::vibrate`, both stepped by `StepPlayer`. `setMuted` silences the speaker only; the vibration still plays |
| `screens/TimerPage.{h,cpp}` | Runs a `Session` for the selected tea and picks the screen from its state (`timer_home`, `steeping`, `steep_done`, `between`, `session_done`). A starts, pauses, resumes and dismisses; B opens the tea picker before a session; double-click A toggles mute (saved) on the home screen and skips the steep while one runs; hold B ends a session. Leaving the page ends its session. A finished steep starts the `AlertOutput`. `busy()` is true while a steep runs or pauses or the alert rings. The pet follows the session: `petstate::of` gives the state, `resolve` gives its animation and motion, and `setPetOffset` moves it; the pet sleeps when `asleep` and nothing runs. `AlmostReady` is only read by the pet |
| `screens/TeaPickerPage.{h,cpp}` | One tea per view from `Teas::TEAS`: B next, A selects (saved to NVS only when it changes), hold B goes back to the Timer home without changing |
| `screens/DemoPage.{h,cpp}` | A replays the current animation of the pet, B plays the next one, with its name and position |
| `screens/AboutPage.{h,cpp}` | Seven views, each a theme screen (`about`, `about_website`, `about_update`, `about_memory`, `about_parts`, `about_health`, `about_test`). B goes to the next view, wrapping (there is no previous). The website view's QR code is the constant `website` slot (`AppConfig::WEBSITE`). The fixed facts and the I2C presence check (`board::i2cPresent`, BMI270 and RX8130) are read on entering the page; the changing ones (memory, uptime, battery) once a second. On the Test view input goes to `SelfTest` |
| `screens/SelfTest.{h,cpp}` | The hardware self-test on the last About view. `runNext()` runs the next test in turn: beep, buzz (150 ms), brightness (full, then the configured level on leaving the view); `nextLabel` names the one A will run next (`BEEP`, `BUZZ`, `BRIGHT`). A tap shows `TOUCH`. The last test or touch is the `status` slot |
| `screens/UpdateView.{h,cpp}` | The About update view: the new release and the state of the check. Opening it checks once; A checks again; double-click A installs when a newer release is known. `InstallGate.h` in `lib/info` refuses an install on a low battery. It also words the Start Menu hint |

Every page and the screens exist in code; whether they work on the device is
pending ([TODO.md](../../TODO.md)). The pet reacts only on the timer pages: it
idles on the others, except that Demo plays its animations. The timer page sets
the pet's animation and motion from `pets/<id>/pet.yaml` (`states`) and goes
back to the idle animation when it is left.

## Outside the firmware

| Module | Role |
|---|---|
| `packages/screen` | Draws the firmware's screens on a canvas from theme and pet data, with the arithmetic of `lib/ui`, `lib/sprite`, `lib/pet` and `TimerText.h`. Used by `web/` and `desktop/`; [README](../../packages/screen/README.md) |
| `scripts/check_content.py` | The build's validators over a project, as JSON; writes nothing |
| `scripts/print_contract.py` | The UI and pet contract as JSON, for editors |
| `desktop/` | Tea Pet Studio: installs, edits content, builds; [desktop-app.md](../../docs/desktop-app.md) |

A change to the layout or text arithmetic of the firmware needs the same change
in `packages/screen`.

## Dependency direction

`main.cpp` depends on `App`, `board`, `input`, `net` and `core`. `App` owns the
pages and the `UiRenderer`; pages depend on `Page.h`, `board`, `store`,
`lib/info`, `lib/timer`, `lib/pet`, `lib/alert`, `AlertOutput` and the generated data, and
never draw. `UiRenderer` depends on `Display`, `lib/ui` and `lib/sprite`.
`lib/ui`, `lib/timer`, `lib/pet`, `lib/alert`, `lib/title`, `lib/sprite`, `input`,
`improv`, `info` and `update` are pure (no Arduino headers) and run under `pio test -e native`. `Display` and `net` do not depend on each other. `board`,
`input`, `store`, `core`, `improv` and `info` know nothing about the optional modules.
Keep it that way.

## Adding a module

1. Create `lib/<name>/src/<Name>.h` (and `.cpp`).
2. If it is optional, add a section module under `scripts/config/sections/` that
   returns a `FEATURE_<X>` flag from `features()`, and wrap the `.cpp` in
   `#if FEATURE_<X>`.
3. If it is pure logic, add `test/test_<name>/test_main.cpp`; if it touches the
   hardware, add it to `lib_ignore` of `[env:native]` in `platformio.ini`.
4. Keep every file at or under 300 lines.
