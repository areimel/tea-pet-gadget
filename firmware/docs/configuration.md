# Configuration

Edit `config.yaml`, then rebuild. The generator
(`scripts/generate_config.py`, run by `scripts/platformio_config.py` before
every build) validates the file and compiles it into
`.pio/build/<env>/generated/generated_config.h` (namespace `AppConfig`) plus
`FEATURE_*` and `BOARD_*` compiler defines. Firmware never parses key names,
text or labels.

Paths here are relative to `firmware/`, except root folders such as `.venv/`
and `web/`. Commands run from the repository root.

Rules:

- Unknown keys, duplicate keys and wrong types are errors, reported with the
  path, for example `display.brigthness: unknown field`.
- Never put secrets in `config.yaml`. It is embedded in the firmware and in the
  published `index.json` (in the repository, `web/public/firmware/index.json`).
- Keys marked "required" must be present; every other section may be omitted
  and takes its default.
- A top-level `schema: <path.py>` adds project-specific sections; see
  [Custom sections](#custom-sections).

## Keys

Each section is its own module in `scripts/config/sections/`.

| Key | Required | Default | Limits | Effect |
|---|---|---|---|---|
| `project.name` | yes | none | 1-32 printable ASCII characters (trimmed) | `AppConfig::PROJECT_NAME`; shown in the log and installer |
| `project.tagline` | no | `""` | text, at most 120 characters | Site only |
| `project.description` | no | `""` | text, at most 500 characters | Site only |
| `project.website` | yes | none | `https://` URL, at most 53 characters, no trailing slash | `AppConfig::WEBSITE`; the address the About website QR code opens (see [ui.md](ui.md)) |
| `wifi.enabled` | no | `false` | boolean | Sets `FEATURE_WIFI`; also enables Improv in the web installer |
| `wifi.hostname` | no | `esp32-device` | RFC 1123 label, 1-32 letters, digits or hyphens | `AppConfig::WIFI_HOSTNAME`; also the OTA hostname |
| `ota.enabled` | no | `false` | boolean | Requests `FEATURE_OTA`; see [OTA gating](#ota-gating) |
| `updates.enabled` | no | `false` | boolean | Requests `FEATURE_UPDATE`; see [Updates](#updates) |
| `updates.url` | yes, when enabled | none | `https://` folder URL, at most 160 characters, no trailing slash, query, fragment or credentials | `AppConfig::UPDATE_URL` (the URL plus the board id); the site folder the release files are served from |
| `updates.check_hours` | no | `24` | integer 1-168 | `AppConfig::UPDATE_CHECK_MS` (hours × 3600000): time between checks after a success |
| `display.enabled` | no | `false` | boolean | `FEATURE_DISPLAY`, only on boards with a display |
| `display.brightness` | no | `160` | integer 1-255 | `AppConfig::DISPLAY_BRIGHTNESS` |
| `gestures.debounce_ms` | no | `25` | integer 1-100 | Button debounce |
| `gestures.double_click_ms` | no | `250` | integer 50-1000 | Window for a second press of A (B has no double-click) |
| `gestures.long_press_ms` | no | `650` | integer 100-10000 | Hold time: hold B goes back a level (hold A is reserved) |
| `alert.repeat_s` | no | `15` | integer 5-600 | `AppConfig::ALERT_REPEAT_MS` (seconds × 1000): gap between repeats of the tea-ready alert while not dismissed |
| `alert.plays` | no | `3` | integer 1-20 | `AppConfig::ALERT_PLAYS`: how many times the alert plays in total, including the first |
| `idle.timeout_s` | no | `60` | integer 10-3600 | `AppConfig::IDLE_TIMEOUT_MS` (seconds × 1000): input-free time, with no steep running or paused and no alert ringing, before the screen dims and the pet sleeps |
| `idle.dim_brightness` | no | `8` | integer 1-255 | `AppConfig::IDLE_DIM_BRIGHTNESS`: screen brightness while dimmed |
| `ui.theme` | no | the first folder under `ui/themes/` | a theme folder name: lowercase letters, digits and `_`; checked against the folders at build time | Selects the theme for every screen; see [ui.md](ui.md) |
| `schema` | no | none | path to a `.py` file relative to the config | Adds sections |

`gestures` must satisfy `debounce_ms < double_click_ms < long_press_ms`.

The shipped `config.yaml` has `wifi`, `ota`, `updates` and `display` enabled, which is more
than the section defaults. Disabling a module removes its code from the build.
The generator also reads `gestures` for the button timing the boot app uses.

## Data outside config.yaml

`config.yaml` holds switches and numbers. Content lives in its own files, each
validated on every build with errors that name the file and key path:

| Data | Where | Reference |
|---|---|---|
| Pets | `pets/<id>/pet.yaml`, the sprite sheet and the background, and the pet's `states` | [below](#petyaml), [rendering.md](rendering.md) |
| UI themes: colours, styles, sprites, font, the layout of every screen | `ui/themes/<id>/theme.yaml`, `font.yaml` and PNGs | [ui.md](ui.md) |
| Teas | `teas.yaml` | [below](#teasyaml) |
| Title cards shown at start | `title-sequence.yaml`, pictures in `title/` | [title-sequence.md](title-sequence.md) |

Adding a pet or a theme needs no C++ or Python change. The generated headers
(`generated_assets.h`, `generated_teas.h`, next to `generated_config.h`) are
not edited.

## teas.yaml

A mapping with one key, `teas`: a list of 1 to 32 teas, shown in file order.
Rules are in `scripts/config/teas.py`; the file's own comments say the same.

| Key | Rule |
|---|---|
| `name` | 1 to 12 characters: letters, digits and spaces, not blank. Unique ignoring case. Drawn in capitals |
| `temp_c` | integer, 40 to 100 (degrees Celsius) |
| `steeps` | list of 1 to 20 integers, each 1 to 3600 (seconds), one per infusion |

Unknown keys are errors, for example `teas.yaml: teas[2].steeps[0]: ...`. The
build writes `generated_teas.h` (`Teas::TEAS`, `Teas::TEA_COUNT`). The selected
tea's index is stored in NVS (namespace `teapet`, key `tea`); if the list
shrinks so the stored index is out of range, the first tea is used. The mute
flag is stored in the same namespace (key `mute`).

## pet.yaml

`pets/<id>/pet.yaml` names the sprite sheet, the frame size, the scale, the
background and the animations (see the comments in `pets/sprout/pet.yaml`). An
optional `states` block says which animation and motion show each pet state.
`scripts/config/pet_states.py` checks it on every build.

| State | When |
|---|---|
| `idle` | Home, paused, or between steeps with the screen awake. Also the fallback for any state left out |
| `brewing` | A steep is counting down |
| `almost_ready` | The last part of a steep (the session's almost-ready flag) |
| `tea_ready` | A steep has ended (the alert is due) |
| `session_done` | The last steep has ended |
| `sleeping` | Home or between steeps with the screen dimmed by idle |
| `poked` | Defined, but nothing triggers it yet (touch on the pet is planned) |

Each entry is `{ animation: <name>, motion: <name> }`:

- `animation` is required and must be one of the pet's `animations`.
- `motion` is optional: `none` (the default), `hop` or `pace`.

Example from `pets/sprout/pet.yaml`:

```yaml
states:
  brewing:      { animation: watch }
  tea_ready:    { animation: cheer, motion: hop }
  sleeping:     { animation: sleep }
```

Unknown state names, unknown animations and unknown motions are errors, reported
with the file and path, for example `pets/sprout/pet.yaml: states.tea_ready.motion:
must be one of none, hop, pace`. A pet with no `states` block shows its `idle` animation in
every state. The state names and motion names must match the firmware's enums
(`PetState`, `PetMotion` in `lib/sprite/src/SpriteTypes.h`); the build checks
that they agree.

## OTA gating

OTA needs `ota.enabled`, `wifi.enabled` and an `ota_password` in
`secrets.yaml`; the conditions and warnings are in
[flashing-and-ota.md](flashing-and-ota.md#wireless-upload-development).

## Updates

`updates.enabled` requests `FEATURE_UPDATE`, which also needs `wifi.enabled` and
`display.enabled`; otherwise the build prints a warning and leaves it out. The
section holds no secret, so release builds include it. The device checks `url`
for `update.txt` and the firmware. The behavior is in
[flashing-and-ota.md](flashing-and-ota.md#updates-from-the-site).

## secrets.yaml

Copy `secrets.example.yaml` to `secrets.yaml` (gitignored). Only these keys are
accepted, each a string; anything else is an error.

| Key | Use |
|---|---|
| `ota_password` | ArduinoOTA password; emitted as `AppConfig::OTA_PASSWORD` only when OTA is on |
| `update_url` | Development only: `https://` or `http://` folder that replaces `updates.url`; checked whenever it is set; used only when updates are enabled |
| `wifi_ssid` | Development WiFi, used only if the device has no stored credentials |
| `wifi_password` | Same |

`DEV_WIFI_SSID` and `DEV_WIFI_PASSWORD` are empty strings when unset. These
values are compiled into your local firmware image, so do not publish a binary
built with them. The packager reads `secrets.yaml` only to render the config for
comparison and writes none of it to a manifest or `index.json`. It refuses to
package when `secrets.yaml` sets any value or OTA is compiled in, because
`firmware.bin` then holds them in plaintext; `--allow-secrets` overrides that
for a deliberate local package
([flashing-and-ota.md](flashing-and-ota.md#package-locally)). A malformed
`secrets.yaml` is reported by line and column only, never with its text.

## Per-env overrides

Set these in `platformio_override.ini` (gitignored; see
`platformio_override.ini.example`) or in an env section:

| Option | Default | Meaning |
|---|---|---|
| `custom_board` | the env name | Row of `boards/boards.yaml` to use |
| `custom_config` | `config.yaml` | Config file for this env |

## Custom sections

A `schema:` module is loaded after the built-in sections and follows the same
contract as `scripts/config/sections/*.py`:

| Name | Meaning |
|---|---|
| `KEY`, `REQUIRED`, `DEFAULT` | Top-level key, whether it must be present, value used when absent |
| `INCLUDES` | C++ includes added to the generated header |
| `validate(value, ctx)` | Return the validated value or raise `ConfigError(path, message)` |
| `emit(cfg, ctx)` | Return lines placed inside `namespace AppConfig` |
| `features(cfg, ctx)` | Optional; return `{FEATURE_X: bool}` |

`ctx` has `board_id`, `board`, `secrets`, `warnings` and `features`. Helpers
(`fields`, `integer`, `boolean`, `cstr`, `ConfigError`) are in
`scripts/config/core.py`. Pets, themes, teas and the title cards are not config
sections: they are read from their own files by `scripts/config/pets.py`,
`ui_theme.py`, `teas.py` and `title.py` (see above and
[title-sequence.md](title-sequence.md)).

## Generated defines

The pre-build script also defines, per env: `APP_BOARD_ID`, `BOARD_LABEL`,
`FIRMWARE_VERSION`, `BOARD_DRIVER_M5`, `BOARD_HAS_DISPLAY`, `BOARD_HAS_BATTERY`
and one `FEATURE_WIFI`/`FEATURE_OTA`/`FEATURE_DISPLAY` flag as 0 or 1.
`FIRMWARE_VERSION` is the environment variable `TEAPET_FIRMWARE_VERSION` when it
is set (`vX.Y.Z`, optionally with a `-suffix`, at most 40 characters; anything
else fails the build), else `git describe --tags --always --match 'v[0-9]*'`, or
`0.0.0-dev` outside a git checkout; there is no version in `config.yaml`.
