# Tea Pet Gadget

Firmware for the M5Stack Stopwatch: a multi-steep tea timer with a virtual pixel pet. It began as an ESP32
starter template (see `docs/archive/`); its keyboard feature, example app and other boards were removed. What
is built today is a Start Menu (Timer, Demo, About) drawn by a generic renderer from UI themes in
`firmware/ui/themes/`, a tea timer with a tea picker over the presets in `firmware/teas.yaml`, a tea-ready
alert (a jingle and vibration, repeated until dismissed) with a mute toggle, the first pet, Sprout (the Sprout
Lands mascot), reacting to the timer from `firmware/pets/sprout/` data, dimming and sleeping when idle, a
title sequence at start (cards from `firmware/title-sequence.yaml`), button and touch logging, About pages
(device facts, a website QR code, updates, self-test), WiFi provisioning over Improv Serial, development OTA
and updates from the project site (release builds). The website also shows a 3D preview of the device with the
pet running on its screen. A desktop app, Tea Pet Studio (`desktop/`), installs the firmware over USB, edits
teas, pets and themes and builds a user's own firmware, from its window (which has a Home screen with a
virtual gadget) or its command line, `tea-pet`; its
screen renderer, `packages/screen/`, is shared with the website. Everything else is planned: see
`PROJECT_PLAN.md`. The alert, mute, idle, pet, title sequence, OTA and update paths, and the standard buttons
(A+B, hold B), are built and host-tested but not yet observed on the device; neither is anything the app or
`tea-pet` installs on a device (`tea-pet` has only listed a plugged-in one), and the app's screens and editors have
not been used by a person in the running app.

## Repository layout

- `firmware/`: the PlatformIO firmware project: sources, pets, themes, teas, title sequence, `config.yaml`,
  build scripts and the firmware guides (`firmware/docs/`).
- `web/`: the Astro website. `desktop/`: the Electron app and `tea-pet`.
- `packages/screen/` (`@tea-pet/screen`): draws the firmware's screens on a canvas from parsed theme and pet
  objects (the same layout, font and timer texts as the firmware), for the site, the app and `tea-pet
  preview`; no dependencies. `packages/brand/` (`@tea-pet/brand`): the app's name, ids, repository, links and
  the release tag prefixes. Import both by package name, never by a relative path.
- Root: `PRD.md`, `PROJECT_PLAN.md`, `TODO.md`, `README.md`, `CREDITS.md`, `LICENSE`, `docs/`
  (`desktop-app.md`, `testing.md`, `archive/`, `superpowers/specs/`) and `.github/`.
- One pnpm workspace (`web`, `desktop`, `packages/*`) with one `pnpm-lock.yaml`; run `pnpm install` at the
  root. The Python `.venv/` and `assets/` (gitignored art packs) are at the root too.

## Where the area rules live

Read the one for the area you are changing, as well as this file:

- `firmware/AGENTS.md`: targets and Python version, module boundaries, gating, serial, OTA, build and checks,
  what was observed on the Stopwatch.
- `web/AGENTS.md`: the site, what it reads from `firmware/`, the 3D viewer and the model pipeline.
- `desktop/AGENTS.md`: the app and `tea-pet`.

## Working agreements

- Keep the app small and readable, prefer clear modules over extra features, and do not add network services,
  runtime configuration systems or captive portals without a request. The only runtime configuration is WiFi
  credentials provisioned over Improv Serial, plus the remembered tea and mute choices (and, once built, the
  remembered pet). The desktop app changes nothing in the firmware.
- `PRD.md` is the fixed requirements document. Change it only by deliberate revision (bump its version and add
  a revision-history line); never edit it as a side effect of other work.
- `PROJECT_PLAN.md` is the task list. Follow its rules: take the first open item, claim it (`[~]`) in its own
  commit before starting, tick it (`[x]`) in the commit that does the work, add new work as a new item instead
  of doing it silently, and add a Progress log line when a session ends.
- Preserve user changes. Do not push commits unless requested. Use a TODO list and focused local commits with
  descriptive titles and bodies. Keep parallel workstreams on distinct files and coordinate shared interfaces.

## Sources of truth

Paths are from the repository root.

| Fact | Lives in | Never also in |
|---|---|---|
| Requirements and goals | `PRD.md` | code comments, README |
| Task status and order | `PROJECT_PLAN.md` | commit messages, README |
| Project name, module switches, gesture timing, alert and idle timing, UI theme | `firmware/config.yaml` | firmware, web copy, generated headers (`generated_config.h` is generated, ignored) |
| Website address (`project.website`) | `firmware/config.yaml` (`project.website`) | docs copies, firmware (the copy in `packages/brand` is tested) |
| Version | git tag or `--version`; fallback `git describe --tags --match 'v[0-9]*' --always`, then `0.0.0-dev` | `firmware/config.yaml` |
| Build facts: board, partitions, flash, memory type | `firmware/platformio.ini` | `firmware/boards/boards.yaml` |
| Board capabilities: label, chip, buttons, display, battery, driver, screen, sensors | `firmware/boards/boards.yaml` | `firmware/platformio.ini` |
| Bootloader offset | `BOOTLOADER_OFFSET` in `firmware/scripts/firmware_images.py` (0x0 for the ESP32-S3) | elsewhere |
| OTA password, dev WiFi credentials, dev update URL (`update_url`) | gitignored `firmware/secrets.yaml` | `firmware/config.yaml`, tests, fixtures, manifests, `index.json` |
| Update site URL and check interval | `firmware/config.yaml` (`updates`) | `update.txt`, manifests, web copy |
| Site project copy | the packaged `web/public/firmware/index.json` (from `firmware/config.yaml`), then `web/src/content/site.ts` | duplicated literals |
| UI look and layout: colours, text styles, sprites, font, the global layout, position of every element on every screen | `firmware/ui/themes/<id>/theme.yaml` | C++, docs copies of coordinates |
| Words of the button labels and notice | the page's `hints()` in `firmware/src/screens/` | `theme.yaml` |
| The desktop app's look: colours, type, sizes | `desktop/renderer/theme/tokens.css` | raw colour values in components |
| The virtual gadget's behaviour: timer session, tea picker, button words, timing | the firmware source (`desktop/shared/gadget/` mirrors it; `desktop/tests/gadget/firmware.test.ts` checks it) | other desktop code |
| UI contract: the screens, value slots and button actions a theme may use | `firmware/scripts/config/ui_contract.py` | `theme.yaml`, C++ enums (emitted from it), docs copies of the lists |
| Teas: names, temperatures, steep times | `firmware/teas.yaml` | firmware, docs copies |
| Title cards: order, look, timing, chime | `firmware/title-sequence.yaml` (images in `firmware/title/`) | firmware, `theme.yaml`, docs copies |
| Pet looks and reactions: animation and motion per pet state | `firmware/pets/<id>/pet.yaml` (`states`) | firmware, docs copies |
| Physical observations | `TODO.md` | README, docs |
| 3D device look (materials, lights, camera presets) | `web/src/lib/device3d/look.ts` | scene modules, docs copies |
| Device 3D models (STL source, parts, discs) | `web/models/<id>/model.yaml` | `web/public/models/*.glb` (generated), code |
| Art credits and licence terms | `CREDITS.md` | elsewhere |
| The device's USB id | `desktop/shared/firmware/usbId.ts` (observed: `TODO.md`, `firmware/docs/boards.md`); the udev rule in `desktop/build/` is a copy checked by a test | other code |
| Desktop IPC channels | `desktop/shared/ipc/*.ts` | handlers or page code |
| `tea-pet` commands: names, arguments, help | the declarations in `desktop/cli/commands/` | docs copies of the list; `web/src/content/cli-reference.json` and `web/public/llms.txt` are generated (`pnpm docs:cli` in `desktop/`) |
| Desktop app identity: name, ids, repository, links | `packages/brand/src/index.ts`, package `@tea-pet/brand` (`desktop/package.json` and `desktop/electron-builder.yml` copies are tested) | other code |
| The app's private Python and hashed lock files | `desktop/resources/python/` (from `firmware/requirements.txt`) | TypeScript |
| Screen drawing and timer texts shared by site and app | `packages/screen/` (`@tea-pet/screen`) | `web/`, `desktop/` copies |
| Release tags | firmware `vX.Y.Z`; desktop app `desktop-vX.Y.Z`; the two prefixes are in `packages/brand/src/index.ts` | |
| pnpm and Node versions | root `package.json` (`packageManager` pins pnpm), `.nvmrc` (Node) | CI workflow files |
| The file list of the firmware source bundled in the app (a contract with released apps) | `desktop/tests/fixtures/bundle-files.txt` | docs copies |
| Where the repository and firmware folders are | `desktop/scripts/lib/repoPaths.mjs` (desktop scripts and tests); `web/src/lib/device.ts` (the site) | a second definition |

## Global constraints

- **No secrets** in `firmware/config.yaml`, tests, fixtures, manifests or `index.json`. `firmware/config.yaml`
  is embedded in published firmware and text in it is public.
- **Release version:** `firmware.bin` must embed its tag (`--check-version`), or devices offer themselves the
  same update forever.
- **Reflash safety:** the web installer must never write inside the NVS partition. Parts stay separate
  (bootloader, partitions, boot_app0, firmware); no merged image; `new_install_prompt_erase: true`.
- **File size:** every source file stays at or under 300 lines (README at or under 250). Anything repeated
  three or more times becomes a shared helper or component.
- **Art licensing:** the Sprout Lands packs are free for non-commercial use and may not be redistributed as
  packs. The pack zips live in `assets/`, which is gitignored and never committed; only the files the project
  uses are extracted (today: the mascot sheet, the font and the two button images from the UI pack, in
  `firmware/ui/themes/sprout/`, and a background composed from Sprites pack tiles). Whether UI pack art may
  sit in a public repo is an open question in `PRD.md` section 15; the owner chose to commit it meanwhile.
  `firmware/title/` holds the ARDA logo, the agency's mark, used with the owner's permission; it is not
  covered by the code licence. `CREDITS.md` holds the credit and the licence terms; keep it current with every
  asset added. The project is non-commercial.
- **Hardware claims:** report hardware behavior as pending unless observed. A compile or a passing host test
  is not an observation. Make no battery life claims. Do not claim a successful compile proves display
  rendering, touch, sound, vibration, button identity, WiFi provisioning, OTA, updates or battery runtime.

## Validating across areas

- `pnpm check` at the root runs `check:firmware`, `check:web` and `check:desktop`. Build the firmware first
  (`.venv/bin/pio run -d firmware -e stopwatch`). Each area's own commands are in its `AGENTS.md`.
- A change in `packages/` is a web and a desktop change.
- A change in `firmware/` is also a desktop change (the app bundles the firmware source). Adding or removing a
  bundled firmware file changes `desktop/tests/fixtures/bundle-files.txt`, only deliberately: users' saved
  edits mirror those paths, and the released app `desktop-v0.1.0` depends on that layout.
- The site also reads `firmware/teas.yaml`, `firmware/config.yaml` and the `pets/`, `ui/`, `lib/` and `test/`
  folders of `firmware/` (its tests compare against the C++ sources) and the app's version, so a change there
  is a web change.
- CI (`.github/workflows/ci.yml`) starts with a `changes` job that runs only the changed areas' jobs (the
  dependency lists are in that job's script) and ends with `ci-ok`, the one check to require. `site.yml`
  deploys the site to Pages on every push to `main`, with the firmware release marked "Latest". Releases:
  `release.yml` (firmware `vX.Y.Z` tags, then starts `site.yml`) and `release-desktop.yml` (`desktop-vX.Y.Z` tags,
  see `desktop/docs/guides/updates.md`; not yet run on GitHub).

## Flashing safety

Before flashing, reidentify the intended USB device and verify its chip and flash identity. Flash only within
the user's authorization. Port names are examples, not stable device identifiers. Close serial monitors before
uploading. Never run erase, upload or `espota` against a device the user has not named. Report physical checks
as pending unless observed or confirmed by the user, and record them in `TODO.md` with date, build and
observer.

## CodeGraph

In repositories indexed by CodeGraph (a `.codegraph/` directory exists at the repo root), reach for it BEFORE grep/find or reading files when you need to understand or locate code:

- **MCP tool** (when available): `codegraph_explore` answers most code questions in one call — the relevant symbols' verbatim source plus the call paths between them, including dynamic-dispatch hops grep can't follow. Name a file or symbol in the query to read its current line-numbered source. If it's listed but deferred, load it by name via tool search.
- **Shell** (always works): `codegraph explore "<symbol names or question>"` prints the same output.

If there is no `.codegraph/` directory, skip CodeGraph entirely — indexing is the user's decision.
<!-- CODEGRAPH_END -->
