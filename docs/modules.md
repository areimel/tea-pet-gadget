# Modules

Each directory under `lib/` is a PlatformIO library with its public headers in
`lib/<name>/src/`. `src/main.cpp` wires them together; the headers are the
authoritative API. Modules planned but not built (`lib/timer`, pet state
mapping, the sprite pipeline) are listed in
[../PROJECT_PLAN.md](../PROJECT_PLAN.md) and not described here.

## Feature gating

`config.yaml` drives three flags, emitted as compiler defines (0 or 1) by
`scripts/platformio_config.py`:

| Flag | On when |
|---|---|
| `FEATURE_WIFI` | `wifi.enabled` |
| `FEATURE_OTA` | `ota.enabled`, `wifi.enabled` and a password; see [flashing-and-ota.md](flashing-and-ota.md#ota-development-only) |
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
| `lib/board` | `Board.h` | `board::begin(brightness)`, `update()`, `buttonCount()`, `isPressed(i)`, `batteryPercent()` (-1 if none), `charging()`, `touch(x, y)`, `tone(hz, ms)`, `stopTone()`, `vibrate(on)`, `setBrightness(level)`, and `display()` when `BOARD_HAS_DISPLAY` |
| `lib/input` | `Gesture.h` | `Gesture(debounce, doubleMs, longMs)`; `update(raw, now)` returns `NONE`, `SINGLE`, `DOUBLE` or `HOLD`; `setAssigned`, `reset`, `cancel`, `pressed`, `holdFired` |
| `lib/store` | `Settings.h` | `Settings(ns)`; `getU8(key, def)`; `putU8(key, v)` skips the write when unchanged |
| `lib/improv` | `Improv.h` | Improv Serial codec: `ImprovParser::feed`, `improvFrame`, `improvRpcResult`, `improvWifiSettings` |

Notes:

- `board` has one driver, `BoardM5.cpp` (`BOARD_DRIVER_M5`, built on
  M5Unified). It does not wait for USB serial.
- `touch(x, y)` returns true while a finger is down, in panel coordinates.
  `tone(hz, ms)` is non-blocking and replaces any tone in progress;
  `stopTone()` ends it. `vibrate(on)` switches the motor; the caller owns the
  timing. `setBrightness(level)` takes 0-255 and does nothing without a
  display. These exist in code; their hardware behavior is pending
  ([../TODO.md](../TODO.md)).
- `Gesture` is header-only with no Arduino includes. A press is always
  classified; whether it maps to an action is the caller's decision. After
  changing assignments or the link state, call `reset()` or `cancel()`.
- `Settings` opens and closes the NVS namespace on every call: read-only for
  `getU8` (a missing namespace returns `def` and is not created), read-write for
  `putU8`. The boot app does not use it yet.
- `ImprovParser` ignores non-Improv bytes, resyncs after a bad checksum or a
  truncated frame, and has no Arduino dependency.

## Optional modules

### `lib/net`: WiFi, Improv, OTA (`FEATURE_WIFI`, `FEATURE_OTA`)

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

The loop does not run during an OTA transfer. The app's `onStart` hook marks
the pet scene's status line as updating and draws it once; button presses during the
transfer are never read. If the transfer fails, the app resets its gesture
state and carries on.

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
(namespace `pixelfont`) draws the compiled-in pixel font, plain, shadowed or
outlined. Both read the data layouts in `lib/sprite/src/SpriteTypes.h`, which
`generated_assets.h` fills from `pets/` and `ui/` at build time.

`lib/sprite` is pure and host-tested: `Animation.h` (`AnimationPlayer`,
stepped by elapsed milliseconds) and `PixelText.h` (glyph lookup, fixed-pitch
widths, the bit accessor).

`src/PetScene.{h,cpp}` is the current screen: the first pet's idle animation
over its background, its name and one status line. After the first full draw
it redraws and pushes only the rectangles that changed. Keep input logic out
of scenes. Canvas size, safe area and measured timings are in
[rendering.md](rendering.md); how the screen looks is a pending check.

## Dependency direction

`main.cpp` depends on every module. `Display`, `PetScene` and `net` do not
depend on each other except `PetScene -> Display`. `board`, `input`,
`store`, `core` and `improv` know nothing about the optional modules. Keep it
that way: pure logic stays free of Arduino headers so it runs under
`pio test -e native`.

## Adding a module

1. Create `lib/<name>/src/<Name>.h` (and `.cpp`).
2. If it is optional, add a section module under `scripts/config/sections/` that
   returns a `FEATURE_<X>` flag from `features()`, and wrap the `.cpp` in
   `#if FEATURE_<X>`.
3. If it is pure logic, add `test/test_<name>/test_main.cpp`; if it touches the
   hardware, add it to `lib_ignore` of `[env:native]` in `platformio.ini`.
4. Keep every file at or under 300 lines.
