# Board

The project targets one board, the M5Stack Stopwatch. Facts are split on
purpose: `boards/boards.yaml` says what the hardware has, `platformio.ini` says
how to build for it. Nothing is stated twice.

## Capability table (`boards/boards.yaml`)

| Env / board id | Label | Chip | Driver | Buttons | Display | Battery |
|---|---|---|---|---|---|---|
| `stopwatch` | M5Stack Stopwatch | ESP32-S3 | `m5` (M5Unified) | 2 (A and B) | yes | yes |

`native` is the host test env and has no board.

## Build facts (`platformio.ini`)

| Env | PlatformIO board | Partitions and memory | Extra |
|---|---|---|---|
| `stopwatch` | `esp32-s3-devkitc-1` | `default_16MB.csv`, `qio_opi`, 16 MB flash | PSRAM, USB CDC on boot, M5Unified, M5GFX |

The env uses the pioarduino platform (Arduino-ESP32 3.3.x); pins are exact
versions. The screen stays dark unless the memory type is `qio_opi`.

## Hardware

The first table comes from the [PRD](../PRD.md), which took it from a
third-party reference repo. Treat every row as unverified unless the last
column says it was observed. Observations are recorded in
[../TODO.md](../TODO.md#observed).

| Part | Detail | Status |
|---|---|---|
| SoC | ESP32-S3R8, 16 MB flash, 8 MB octal PSRAM | Observed by esptool `flash-id`: ESP32-S3 rev v0.2, 16 MB flash, 8 MB embedded PSRAM; USB `303a:1001` |
| Board detection | M5GFX autodetect reports board id 30 (`board_M5StopWatch`) | Observed on four consecutive boots |
| Display | 1.75" round AMOLED, CO5300 over QSPI, 466x466, RGB565 | Unverified; display not observed |
| Touch | CST820, single point | Unverified |
| Buttons | A (yellow, G2), B (blue, G1); the power button is on the PMIC and cannot be read | Unverified; buttons not observed |
| Sound | ES8311 codec and AW8737A amp, I2S speaker through M5Unified | Unverified |
| Other | Vibration motor (IO expander), BMI270 motion sensor, RX8130 clock, 450 mAh battery | Unverified; the app reads `battery 100% charging=1` over serial, not otherwise checked |
| Quirk | After an upload the board stays in ROM download mode | Observed; recovery in [flashing-and-ota.md](flashing-and-ota.md#after-an-upload-download-mode) |

The BMI270 and RX8130 are not used by any code.

## What is verified

| Env | Status |
|---|---|
| `stopwatch` | Compiles. One boot of an earlier build observed over USB serial (see [../TODO.md](../TODO.md#observed)); display, buttons, touch, sound, vibration, WiFi, OTA and everything else pending |
| `native` | Unit tests pass on the host |

## Memory

No memory measurement exists for the current build. Record one (flash and RAM
from `pio run -e stopwatch`, and the `firmware.bin` size against the app
partition) before claiming headroom; these numbers move with every dependency,
source or config change.

## Add a board

The project supports only the Stopwatch and does not plan other boards. If that
changes, the steps are:

1. Add a row to `boards/boards.yaml`. Required: `label`, `chip` (only
   `ESP32-S3` has an image parser in the packager),
   `driver` (`m5`), `buttons`, `display`, `battery`.
2. Add `[env:<id>]` to `platformio.ini` with the PlatformIO `board` and any
   partition, memory or flash settings. Use `custom_board = <id>` when the env
   name differs from the board id.
3. If the chip is new, extend `IMAGE_CLASSES` in `scripts/firmware_images.py`,
   and revisit `BOOTLOADER_OFFSET` if its bootloader is not at `0x0`.
4. Build it and record the physical checks you still owe in
   [../TODO.md](../TODO.md).
