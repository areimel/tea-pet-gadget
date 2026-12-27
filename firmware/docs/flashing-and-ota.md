# Flashing, updates and releases

Pick how you get firmware onto the Stopwatch: USB upload from PlatformIO, the
browser installer built from a release, wireless upload for development builds,
or the update the device fetches from the project site. Apart from the
download-mode behavior below, none of these has been exercised on hardware; see
[TODO.md](../../TODO.md).

Paths here are relative to `firmware/`, except root folders such as `.venv/`
and `web/`. Commands run from the repository root.

## USB upload

```sh
.venv/bin/pio device list                    # identify the board
.venv/bin/pio run -d firmware -e stopwatch -t upload
.venv/bin/pio device monitor -d firmware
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
- A USB flash is never on trial (see [Trial and rollback](#trial-and-rollback)).

### After an upload: download mode

Observed on the Stopwatch (2026-12-11, see [TODO.md](../../TODO.md)): after
`pio run -t upload`, or any esptool run that ends with "Hard resetting via RTS
pin", the board stays in ROM download mode (`boot:0x3 ... waiting for
download`). This returns it to the app:

```sh
~/.platformio/penv/bin/esptool --port <port> --after watchdog-reset chip-id
```

Use the `/dev/serial/by-id/` path for `<port>`. This is the esptool in
PlatformIO's own Python environment; the copy in `.venv` fails with a missing
module. The port then re-enumerates and its name can change (`/dev/ttyACM0`
became `/dev/ttyACM1`), which is why the `by-id` path is the stable choice. A
short press of the power button may also recover it; that is unverified.

### Recovery

```sh
.venv/bin/pio run -d firmware -e stopwatch -t erase    # erases the whole flash, including NVS
.venv/bin/pio run -d firmware -e stopwatch -t upload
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
.venv/bin/pio run -d firmware -e stopwatch
.venv/bin/python firmware/scripts/package_firmware.py --version v0.1.0 --output web/public/firmware
pnpm install
pnpm -C web build
```

| Option | Meaning |
|---|---|
| `--output DIR` | Required. Packager-owned names are swapped in atomically; other files in `DIR` are untouched |
| `--version` | `vX.Y.Z` or `X.Y.Z` with optional suffix; default `TEAPET_FIRMWARE_VERSION` when set, else `git describe --tags --always --match 'v[0-9]*'`, else `0.0.0-dev` |
| `--commit` | Full lowercase SHA; default `git rev-parse HEAD` |
| `--env ENV` | Package only this env; repeat for several. Default: every env whose board id equals its env name |
| `--project DIR` | PlatformIO project folder; default this repository's `firmware/` |
| `--check-version` | Fail unless `firmware.bin` embeds `--version` as its own string. Release builds use it, so a device cannot be offered its own version forever |
| `--allow-secrets` | Package even though `secrets.yaml` sets a value or OTA is compiled in; prints a warning. Local use only, never publish the output |

Two envs on the same board cannot be packaged in one run. `index.json` holds
a copy of the parsed `config.yaml`, so it must contain no secrets. Output: `index.json` (schema version 2) plus a directory
per board (`stopwatch/`) holding the four `.bin` files, `manifest.json` and
`update.txt`. `update.txt` is the release file the device reads for updates:
plain `key value` lines with the version, the size and SHA-256 of `firmware.bin`,
and its file name (the format is in `lib/update/src/UpdateRelease.h`).

If `web/public/firmware/` is absent, `pnpm build` (in `web/`) still succeeds and the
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

## Wireless upload (development)

Compiled in (`FEATURE_OTA`) only when all of these hold; otherwise the build
prints the warning and continues without it. CI and release builds have no
`secrets.yaml`, so they ship with it off.

| Condition | Warning when missing |
|---|---|
| `ota.enabled: true` | none (OTA simply off) |
| `ota_password` in `secrets.yaml` | `OTA disabled: no ota_password in secrets.yaml` |
| `wifi.enabled: true` | `OTA disabled: wifi.enabled is false` |

To use it on your own device:

1. `cp firmware/secrets.example.yaml firmware/secrets.yaml` and set `ota_password` and, if needed,
   `wifi_ssid` and `wifi_password`.
2. Keep `wifi.enabled: true` and `ota.enabled: true` in `config.yaml`.
3. Build and flash once over USB. The build must not print
   `OTA disabled: ...`.
4. Once the board is on WiFi, copy the `stopwatch_ota` block from
   `platformio_override.ini.example` into `platformio_override.ini` and remove
   the leading `;`. It sets `upload_protocol = espota`, the host (`tea-pet.local`,
   `wifi.hostname` or the device IP) and `--host_port=38232`. Then run
   `.venv/bin/pio run -d firmware -e stopwatch_ota -t upload`.

The password is passed from `secrets.yaml` automatically
(`scripts/platformio_config.py`). Never write it in `platformio_override.ini`.

The device connects back to this computer on TCP port 38232 to receive the
image, so the first thing to check when the upload finds the device but then
stalls is a firewall on this computer. Allow that port from the device's network.

Behavior and limits:

- The OTA hostname is `wifi.hostname`; the password is compiled into the image.
  Do not distribute binaries built with a real `secrets.yaml`; the packager
  refuses them unless given `--allow-secrets`.
- A transfer runs inside `net::updateOta()`, so the app loop does not run
  during it. As it starts, the app shows UPDATING on the pet scene's status line; presses during the transfer are never read. Success restarts
  the device. After a failed transfer the app resets its gesture state and continues.
- A wireless upload is on trial like any WiFi install; see [Trial and rollback](#trial-and-rollback).
- OTA needs room for a second app partition; the 16 MB partition table
  (`default_16MB.csv`) has two. Check the `firmware.bin` size, not only the
  `Flash:` line.
- Not yet observed on hardware; see [TODO.md](../../TODO.md).

## Updates from the site

Release builds include the updater (`FEATURE_UPDATE`, from `updates.enabled` in
`config.yaml`; see [configuration.md](configuration.md#updates)). It needs WiFi
and the display, and holds no secret.

- **Checks:** about a minute after WiFi connects, then every `updates.check_hours`
  (24 by default). After a failed check, the next is one hour later. No check
  starts while a page is busy, or during the trial after an install.
- **Offer:** a newer release shows a hint on the Start Menu, and the About page's
  third view of seven shows the installed and the new version.
- **Install:** Double-Click A on that About view installs, when a newer release
  is known. A checks again. Install is refused when the battery reads under
  30% and the Stopwatch is not charging.
- **During install:** the UPDATING screen shows progress in megabytes and
  "DO NOT POWER OFF"; input is ignored. The device restarts when the install
  succeeds.
- **Safety:** the release file gives the size and SHA-256 of `firmware.bin`. The
  download is written to the spare app slot, and the device switches to it only
  after both match. Any failure leaves the running firmware alone.
- **Trust:** HTTPS with the built-in certificate bundle, plus the checksum. Releases
  are not signed, so a compromised release account could publish a bad release.

For testing, `update_url` in `secrets.yaml` points a development build at a
local folder (`http://` is allowed). Any `secrets.yaml` value stops packaging,
so it never reaches a published image.

## Trial and rollback

New firmware that arrives over WiFi (a wireless upload or a site update) is on
trial until the display has started and the loop has run healthily for 10 s.
During the trial:

- the loop watchdog is on, so a hang restarts the device;
- any restart, including a crash or a power cut, makes the bootloader go back to
  the previous firmware.

A USB flash is never on trial. A bad USB image needs another USB flash.

## Releases

A release is a tag `vX.Y.Z` pushed to GitHub (or the `Release` workflow run
manually with an existing tag). The workflow:

1. Rejects tags that are not stable `vX.Y.Z` or that already have a release.
2. Checks the Pages configuration.
3. Builds every env from `scripts/list_envs.py` (only `stopwatch`) with no
   `secrets.yaml`, so wireless upload is off and updates stay on.
4. Runs `scripts/check.sh` (native tests and Python tests).
5. Runs `scripts/package_firmware.py --version <tag> --check-version --output web/public/firmware`,
   which also writes `update.txt` into each board folder.
6. Checks, tests and builds the site with that package, with `BASE_PATH=/<repo-name>/` and
   `SITE_URL=https://<owner>.github.io`, so a fork needs no edits. This is a
   gate: a site that does not build stops the release.
7. Creates the GitHub Release with `index.json` and one `<board>.zip` per
   packaged board (each zip holds `update.txt` too).
8. Starts the `Site` workflow, which deploys the site with the new release, and
   waits until the live site serves that version. It is started, not called:
   GitHub Pages silently ignores a deploy from a tag's run when its commit was
   already deployed (seen with `v0.1.1`; actions/deploy-pages issue 383).

Devices from v0.1.1 on update themselves from the site. Devices running v0.1.0
have no updater, so they need one install from the install page (USB, in a
browser) to gain it.

The site itself is deployed by `.github/workflows/site.yml`, on every push to
`main`, after each release, and when run by hand. It always builds the head of
`main` with the files of the firmware release marked "Latest", so website changes
need no firmware tag. If a deploy fails after the release was published, run it
again; the `Release` workflow rejects a tag that already has a release:

```sh
gh workflow run site.yml
```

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
checks. Its jobs and local equivalents are in [testing.md](../../docs/testing.md).
