# Flashing, OTA and releases

Pick how you get firmware onto the Stopwatch: USB upload from PlatformIO, the
browser installer built from a release, or OTA for development builds. Apart
from the download-mode behavior below, none of these has been exercised on
hardware; see [../TODO.md](../TODO.md).

## USB upload

```sh
.venv/bin/pio device list                    # identify the board
.venv/bin/pio run -e stopwatch -t upload
.venv/bin/pio device monitor
```

- Port names (`/dev/ttyACM0`, `COM5`) are examples, not stable identifiers.
  Reidentify the board after every reconnect, and confirm the chip and flash
  size match the env before writing anything. On Linux prefer the
  `/dev/serial/by-id/` path.
- Close the serial monitor before uploading.
- Pin a port locally in `platformio_override.ini` (gitignored):
  `upload_port = /dev/serial/by-id/<your device>`.
- If the port does not appear, use a data cable. The Stopwatch's download-mode
  button sequence has not been verified.
- A normal upload is expected to keep NVS (WiFi credentials survive), because
  it does not rewrite that partition. Not yet observed; pending a physical
  check.

### After an upload: download mode

Observed on the Stopwatch (2026-12-11, see [../TODO.md](../TODO.md)): after
`pio run -t upload`, or any esptool run that ends with "Hard resetting via RTS
pin", the board stays in ROM download mode (`boot:0x3 ... waiting for
download`). This returns it to the app:

```sh
.venv/bin/python ~/.platformio/packages/tool-esptoolpy/esptool.py --port /dev/serial/by-id/<your device> --after watchdog-reset chip-id
```

This uses the esptool that PlatformIO installs; any esptool works. The port then re-enumerates and its
name can change (`/dev/ttyACM0` became `/dev/ttyACM1`), which is why the
`by-id` path is the stable choice. A short press of the power button may
also recover it; that is unverified.

### Recovery

```sh
.venv/bin/pio run -e stopwatch -t erase      # erases the whole flash, including NVS
.venv/bin/pio run -e stopwatch -t upload
```

After an erase, WiFi must be provisioned again.

## Browser installer

The install page (`/install/`) of the site in `web/` embeds `esp-web-tools` and
installs from the packaged firmware. It needs a browser with Web Serial (Chrome, Edge, Opera on desktop).

What it writes (`<board>/manifest.json`):

| Part | Offset |
|---|---|
| `bootloader.bin` | `0x0` (the ESP32-S3 bootloader offset) |
| `partitions.bin` | `0x8000` |
| `boot_app0.bin` | the `otadata` partition offset from that board's `partitions.bin` |
| `firmware.bin` | the first `app` partition offset |

No merged image is used and nothing is written inside the NVS partition, so a
normal install is expected to keep WiFi credentials (pending a physical
check). The packager checks the layout per
board and fails if any part overlaps NVS or the app is larger than its
partition. The manifest sets `new_install_prompt_erase: true`, so the installer
offers an erase and you choose. With `wifi.enabled: true` the manifest sets
`new_install_improv_wait_time: 15`, so the installer offers Improv WiFi setup
after the flash.

### Package locally

Packaging reads existing build outputs, so build first. Build without
`secrets.yaml`: the packager refuses an env whose `secrets.yaml` sets any value
or that has OTA compiled in, because those are plaintext in `firmware.bin`.
Move `secrets.yaml` aside and rebuild before packaging for publication.

```sh
.venv/bin/pio run -e stopwatch
.venv/bin/python scripts/package_firmware.py --version v0.1.0 --output web/public/firmware
cd web && npm ci && npm run build
```

| Option | Meaning |
|---|---|
| `--output DIR` | Required. Packager-owned names are swapped in atomically; other files in `DIR` are untouched |
| `--version` | `vX.Y.Z` or `X.Y.Z` with optional suffix; default `git describe --tags --always`, else `0.0.0-dev` |
| `--commit` | Full lowercase SHA; default `git rev-parse HEAD` |
| `--env ENV` | Package only this env; repeat for several. Default: every env whose board id equals its env name |
| `--project DIR` | Repository root; default is this repository |
| `--allow-secrets` | Package even though `secrets.yaml` sets a value or OTA is compiled in; prints a warning. Local use only, never publish the output |

Two envs on the same board cannot be packaged in one run. `index.json` holds
a copy of the parsed `config.yaml`, so it must contain no secrets. Output: `index.json` (schema version 2) plus a directory
per board (`stopwatch/`) holding the four `.bin` files and `manifest.json`.

If `web/public/firmware/` is absent, `npm run build` still succeeds and the
install page shows a "No release has been published yet" message. If it is present, the build
verifies every part's size and SHA-256 and refuses to build on a mismatch.

### Site environment variables

| Variable | Used for |
|---|---|
| `BASE_PATH` | Astro `base`, for example `/my-repo/` on GitHub Pages; default `/` |
| `SITE_URL` | Astro `site`; default `http://localhost:4321` |
| `REPO_URL` | "Source" link on the page; falls back to `GITHUB_REPOSITORY`, else no link |

Shared page copy is in `web/src/content/site.ts`; each page's copy is in
`home.ts`, `install.ts` or `makers.ts` beside it. Project name, tagline and
description come from `index.json` when a release is packaged. The teas and the
site pet are read from `teas.yaml` and `pets/sprout/` at build time.

## OTA (development only)

OTA is compiled in (`FEATURE_OTA`) only when all of these hold; otherwise the
build prints the warning and continues without it. CI and release builds have no
`secrets.yaml`, so they ship with OTA off.

| Condition | Warning when missing |
|---|---|
| `ota.enabled: true` | none (OTA simply off) |
| `ota_password` in `secrets.yaml` | `OTA disabled: no ota_password in secrets.yaml` |
| `wifi.enabled: true` | `OTA disabled: wifi.enabled is false` |

To use it on your own device:

1. `cp secrets.example.yaml secrets.yaml` and set `ota_password` and, if needed,
   `wifi_ssid` and `wifi_password`.
2. Keep `wifi.enabled: true` and `ota.enabled: true` in `config.yaml`.
3. Build and flash once over USB. The build must not print
   `OTA disabled: ...`.
4. Once the board is on the same LAN, upload over WiFi. In
   `platformio_override.ini`:

   ```ini
   [env:stopwatch]
   upload_protocol = espota
   upload_port = tea-pet.local   ; wifi.hostname, or the device IP
   upload_flags = --auth=<your ota_password>
   ```

   then `.venv/bin/pio run -e stopwatch -t upload`.

Behavior and limits:

- The OTA hostname is `wifi.hostname`; the password is compiled into the image.
  Do not distribute binaries built with a real `secrets.yaml`; the packager
  refuses them unless given `--allow-secrets`.
- A transfer runs inside `net::updateOta()`, so the app loop does not run
  during it. As it starts, the app shows UPDATING on the pet scene's status line; presses during the transfer are never read. Success restarts
  the device. After a failed transfer the app resets its gesture state and continues.
- No rollback is implemented. A bad OTA image needs a USB reflash.
- OTA needs room for a second app partition; the 16 MB partition table
  (`default_16MB.csv`) has two. Check the `firmware.bin` size, not only the
  `Flash:` line.
- The `espota` upload commands above are documented from PlatformIO's
  conventions and have not been run.

## Releases

A release is a tag `vX.Y.Z` pushed to GitHub (or the `Release` workflow run
manually with an existing tag). The workflow:

1. Rejects tags that are not stable `vX.Y.Z` or that already have a release.
2. Builds every env from `scripts/list_envs.py` (only `stopwatch`) with no `secrets.yaml`, so OTA is
   off.
3. Runs `scripts/check.sh` (native tests and Python tests).
4. Runs `scripts/package_firmware.py --version <tag> --output web/public/firmware`.
5. Builds the site with `BASE_PATH=/<repo-name>/` and
   `SITE_URL=https://<owner>.github.io`, so a fork needs no edits.
6. Creates the GitHub Release with `index.json` and one `<board>.zip` per
   packaged board, then deploys the site to Pages.

Prerequisites, once per repository (done for this one on 2026-12-17):

- Settings > Pages: Source "GitHub Actions"
  (`gh api -X POST repos/<owner>/<repo>/pages -f build_type=workflow`).
- Settings > Environments > `github-pages`: add a deployment tag rule `v*`.
  The environment only allows the default branch at first, so a release from
  a tag would otherwise be refused.

The site is published at `https://<owner>.github.io/<repo>/`. To cut a release, from a clean `main`, choose an unused version:

```sh
git tag vX.Y.Z
git push origin vX.Y.Z
```

The workflow first ran for `v0.1.0` on 2026-12-17 and deployed the site.
CI (`.github/workflows/ci.yml`) runs on pull requests and pushes to
`main`: one build job per env, the host and packaging checks, and the site
checks. Its jobs and local equivalents are in [testing.md](testing.md).
