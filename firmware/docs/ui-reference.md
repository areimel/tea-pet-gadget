# UI themes: reference

Reference tables for [ui.md](ui.md).

## Slots

What `bind` may name and which page fills it (a page shows `""` for slots it
does not own). Slot text is at most 20 characters, except `website`, which is for a `qr` element.

| Slot | Text | Supplied by |
|---|---|---|
| `pet_name` | active pet's name | no page supplies it yet |
| `tea_name` | tea name | timer, tea picker |
| `tea_temp` | e.g. `95C` | timer, tea picker |
| `tea_steeps` | e.g. `7 STEEPS` | tea picker |
| `tea_index` | e.g. `2/6` | tea picker |
| `steep` | e.g. `STEEP 2/6` (on `between`, the next steep) | timer |
| `time_left` | e.g. `0:25` | timer |
| `next_time` | next steep's length, e.g. `0:30` | timer |
| `status` | `PAUSED` while a steep is paused, or on About's Test view the last test run or touch (`TOUCH`) | timer, about |
| `anim_name` | animation shown on Demo | demo |
| `anim_index` | e.g. `3/7` | demo |
| `project` | project name from `config.yaml` | about |
| `version` | firmware version | about |
| `website` | project website address from `config.yaml` (`project.website`); constant, shown as a QR code | about |
| `battery` | e.g. `BATTERY 87` or `NO BATTERY` | about |
| `wifi` | IP address, `CONNECTING`, `NO WIFI` or `WIFI OFF` | about |
| `mute` | `MUTED` while the sound is off, else empty | timer |
| `about_index` | position in the About views, e.g. `2/7` | about |
| `ram` | internal memory used of total, e.g. `92K OF 341K` | about |
| `psram` | extra memory used of total, e.g. `0.2M OF 8.0M`; `NONE` without PSRAM | about |
| `app` | size of the running image of its partition, e.g. `1.3M OF 6.2M` | about |
| `flash` | fitted flash, e.g. `16M FITTED` | about |
| `chip` | chip and CPU clock, e.g. `ESP32-S3 240MHZ` | about |
| `screen` | panel size, e.g. `466X466` | about |
| `touch` | touch chip, listed and not checked, e.g. `CST820` | about |
| `motion` | motion sensor and whether it answers: `BMI270 OK` or `NOT FOUND` | about |
| `clock` | clock chip and whether it answers: `RX8130 OK` or `NOT FOUND` | about |
| `microphone` | microphone codec, listed and not checked, e.g. `ES8311` | about |
| `uptime` | time since boot, e.g. `4:12:09` or `1D 04:12` | about |
| `ram_low` | least free internal memory since boot, e.g. `240K` | about |
| `ram_block` | largest free internal block, e.g. `200K` | about |
| `stack` | least free stack of the loop task, e.g. `5.1K` | about |
| `volts` | battery voltage, e.g. `4.12V`; `NONE` when it cannot be read | about |
| `reset` | why the chip last started, e.g. `POWER ON` | about |
| `update_hint` | the new version on the Start Menu, e.g. `UPDATE v0.1.1`; empty when none is known | menu |
| `update_new` | the release on offer, e.g. `NEW v0.1.1`; empty when none | about |
| `update_status` | the state of the check or install: checking, up to date, no WiFi, battery low, failed | about |
| `progress` | install progress, used of total, e.g. `0.6M OF 1.3M`; shown on `updating` | the install (not a page) |
