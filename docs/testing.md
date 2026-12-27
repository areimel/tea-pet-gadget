# Testing

Run the host checks before every commit that touches logic, then build the
firmware env. Passing tests and compiles do not prove display rendering, touch,
sound, vibration, button identity, WiFi provisioning, OTA or battery runtime;
those are physical checks tracked in [../TODO.md](../TODO.md).

## Commands

Run `pnpm install` once at the repository root before the JavaScript checks.
`pnpm check` there runs everything (`check:firmware`, `check:web`,
`check:desktop`); build the firmware env first.

| Check | Run in | Command | Needs |
|---|---|---|---|
| Native C++ tests | root | `.venv/bin/pio test -d firmware -e native` | tools only |
| Python tests | root | `.venv/bin/python -m unittest discover -s firmware/scripts/tests -v` | a `stopwatch` firmware build first |
| Both | root | `bash firmware/scripts/check.sh` | a `stopwatch` firmware build first |
| Firmware build | root | `.venv/bin/pio run -d firmware -e stopwatch` | tools only |
| List envs | root | `python3 firmware/scripts/list_envs.py` | nothing |
| Site | `web/` | `pnpm check && pnpm test && pnpm build` | Node 24, pnpm |
| Desktop app | `desktop/` | `pnpm typecheck && pnpm test && pnpm test:cli && pnpm build` | Node 24, pnpm, `.venv` with PyYAML |

`firmware/scripts/check.sh` uses the root `.venv/bin` tools when the virtualenv
exists and falls back to tools on `PATH` (as in CI). The packaging tests read the
build output and PlatformIO's esptool, so build the `stopwatch` env first.

## Native tests (`firmware/test/`)

`[env:native]` builds with the host compiler and `-Itest/stubs`, and ignores
`board`, `net`, `display` and `store`. Only pure logic runs there; the pages
and `App` in `firmware/src/` are not built for the host.

| Suite | Covers |
|---|---|
| `test_gesture` | `Gesture`: debounce, double window, one-shot long press, release suppression, `cancel`, `reset` |
| `test_controls` | `controlFor` (`lib/input`): each button and gesture gives the expected control, and hold A and double-click B give none |
| `test_chord` | `Chord` (`lib/input`): both buttons together fire once, re-arm after both are released, and do not fire after a hold has fired |
| `test_every` | `Every`: first call, period, millis wraparound, no burst |
| `test_improv` | Improv codec: round trips, garbage then a frame, bad checksum resync, truncated length, WiFi settings, RPC results (with and without strings) |
| `test_animation` | `AnimationPlayer`: looping, one-shot, large jumps, millis wraparound, restart, call-rate independence, `rebase()` |
| `test_pixel_text` | `PixelText.h`: glyph lookup, widths, height, the glyph bit accessor |
| `test_session` | `Session` (`lib/timer`): start, full session, exact pause and resume, skip, end from each state, last steep, tick-rate independence, the almost-ready event |
| `test_session_edges` | `Session`: millis wraparound during a steep and a pause, no tea, `setTea` mid-session, calls in the wrong state |
| `test_timer_text` | `timertext::`: clock rounding up, minute cap, the label formats |
| `test_ui_layout` | `uilayout::` (`lib/ui`): rectangles, hit testing, focus order, text placement, the nine-slice plan |
| `test_arc_text` | `arctext::sample` (`lib/ui`): orientation, placement, outline and limits of text bent along the rim |
| `test_button_hints` | `buttonhints::noticeLines`: wording, order and limits of the notice |
| `test_pet_state` | `petstate::` (`lib/pet`): each session state and the idle flag give the expected pet state, the almost-ready flag, `resolve` with defined, undefined and invalid states (falls back to idle), state names |
| `test_pet_motion` | `petmotion::` (`lib/pet`): hop and pace offsets stay in bounds, are periodic, and are wrap-safe for large elapsed times |
| `test_step_player` | `StepPlayer` (`lib/alert`): step timing, rate independence, skipping stale steps, replay, stop, empty sequences, and the jingle and vibration data |
| `test_alert_schedule` | `AlertSchedule` (`lib/alert`): the number of plays, one per due time with no burst after a stall, dismiss, restart, wrap |
| `test_idle_timer` | `IdleTimer` (`lib/input`): timeout, wake and postpone on input, busy holding the timer awake, zero timeout, wrap |
| `test_update_version` | `update::parseVersion` and `newer` (`lib/update`): plain, describe (`-N-gHASH`), prerelease and bare-hash versions, overflow, and that only a strictly newer valid version is offered |
| `test_update_release` | `update::parseRelease`: the `update.txt` format, CRLF and a missing final newline, any key order, unknown keys, missing, duplicate or malformed fields, NUL and stray CR, and a zeroed result after a failed parse |
| `test_update_schedule` | `CheckSchedule` (`lib/update`): first check 60 s after online, once per check, retry after an hour on failure, nothing while offline or busy, pending survives a long wait, wrap-safe times |
| `test_info_text` | `infotext::` (`lib/info`): size units and truncation, used-of with a zero total, uptime under and over a day, volts, the battery text, length limits for any input, small buffers |
| `test_install_gate` | `installgate::allowed` (`lib/info`): the battery level an update needs, charging, an unknown level |

Add a suite as `firmware/test/test_<name>/test_main.cpp` with Unity. Files that include
Arduino or hardware headers cannot run here; put the logic in a header with no
Arduino includes and test that. `lib/timer`, `lib/ui`, `lib/pet`, `lib/alert`
and `IdleTimer.h` are built that way.

## Python tests (`firmware/scripts/tests/`)

| File | Covers |
|---|---|
| `test_config_core.py` | YAML loader (duplicate keys), `fields`, `integer`, `cstr`, secrets loading (errors never quote the file), section loading |
| `test_sections.py` | Each built-in section: limits, defaults, errors with paths, feature flags, OTA gating, the `alert` and `idle` limits |
| `test_boards.py` | `boards/boards.yaml` validation (required keys, `screen`, `sensors`, chip and `i2c` rules, errors with key paths), the emitted `generated_board.h` and a host compile of it |
| `test_pets.py` | `pets/<id>/pet.yaml` validation: keys, files, frame and scale rules, palette limits, the `states` block, errors with the file and key path |
| `test_assets.py` | Pet and font conversion to `generated_assets.h` (palettes, frame de-duplication, font bit packing), and a host compile of the header |
| `test_ui.py` | `theme.yaml` validation: key rules, name lookups, text and element rules, the visible-circle and canvas geometry, slices, theme folders and `ui.theme` |
| `test_notice_wording.py` | Every notice line the pages can show fits uncut and has its characters in the notice font |
| `test_ui_layout.py` | The theme's `layout` block: key rules, the visible circle, and elements kept clear of the labels and notice |
| `test_ui_header.py` | The emitted UI header: enums follow `ui_contract.py`, theme constants, solid backgrounds, and a host compile of the real theme |
| `test_teas.py` | `teas.yaml` validation (every limit, duplicates, key paths in errors) and the emitted `generated_teas.h`, including a host compile |
| `test_check_content.py` | `check_content.py`: the JSON and exit codes, errors with file and key path, and that nothing is written |
| `test_version.py` | The `TEAPET_FIRMWARE_VERSION` override and the `v*` tag match |
| `test_packaging.py` | Manifest shape, offsets, NVS-overlap guard, checksums, atomic publish, image validation (fixture in `packaging_support.py`) |
| `test_packaging_secrets.py` | Refusal to package builds with `secrets.yaml` values or OTA, `allow_secrets`, no secret in any packaged `.bin` or `.json` |
| `test_updates.py` | The `updates` section: shipped values, defaults, `check_hours` and `url` limits, `url` required when enabled, `FEATURE_UPDATE` needs WiFi and the display, no secret needed, and `update_url` in `secrets.yaml` (validated, used only when updates are on) |
| `test_packaging_update.py` | `update.txt` exact content, the version normalised to `v`, `index.json` unchanged, `--check-version` passes, rejects missing and near-miss versions, and is off by default |
| `test_platformio_envs.py` | `default_envs` in `platformio.ini` matches `list_envs.py`; aliases and `native` are not packaged |

`support.py`, `pet_support.py`, `ui_support.py` and `packaging_support.py` are
shared fixtures, not tests.

## Site tests (`web/`)

| Script | Does |
|---|---|
| `pnpm check` | `astro check`, type and template check |
| `pnpm test` | `tsx --test tests/*.test.ts`: index validation, the build guard `check-firmware.ts`, paths and hashes |
| `pnpm build` | Verifies a packaged `public/firmware/` if present, then `astro build` |

## Desktop app tests (`desktop/`)

`pnpm test` runs vitest on pure logic (no Electron, DOM, network or serial
port). `pnpm test:e2e` runs Playwright on the built app and needs Xephyr or
Xvfb. None of it opens a device. The script `print_contract.py` is run when the
app's source bundle is built. The shared renderer (`packages/screen`) is tested
by the site's `pnpm test`.

## CI

`.github/workflows/ci.yml` runs on pull requests and pushes to `main`:

| Job | Does |
|---|---|
| `envs` | `firmware/scripts/list_envs.py` lists every `[env:*]` except `native` |
| `build` | Matrix: `pio run -d firmware -e <env>` per env, no `secrets.yaml`, so OTA is off |
| `test` | Builds every env, runs `firmware/scripts/check.sh`, then a packaging dry run into a temp directory |
| `web` | `pnpm check`, `test`, `build` in `web/` |
| `desktop` | Creates `.venv`, then `pnpm test`, `pnpm test:cli` and `pnpm build:release` in `desktop/` |

Tooling comes from the composite action `.github/actions/setup` (Python 3.12,
`firmware/requirements.txt`, a cache of `~/.platformio`, and optionally pnpm,
Node and `pnpm install`). The release and site workflows reuse it.
`.github/workflows/site.yml` checks, tests, builds and deploys the site on every
push to `main`; see
[flashing-and-ota.md](../firmware/docs/flashing-and-ota.md).

## Before you claim something works

- State what ran: the command, the env and the result.
- Report physical checks as pending unless you or the user observed them.
- Do not quote battery life; none has been measured.
