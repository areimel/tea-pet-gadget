# Tea Pet Studio

A desktop app for the Tea Pet Gadget. It installs the firmware over USB, and it
lets people who do not code change the teas, the pet and the look of the
screens, build their own firmware and install that.

Built with Electron, React, TypeScript and Vite. The code is MIT licensed. The
art in the firmware it ships is not: see [../CREDITS.md](../CREDITS.md). Some of
it is free for non-commercial use only.

Much of the app has not been tried by a person or on a device. Read
[Not yet observed](#not-yet-observed) first.

## The five sections

- **Device.** Plug the device in, choose "Official release" or "My build", and
  press Install. The app checks the chip and the firmware before writing. A
  normal install is meant to keep the saved WiFi, tea and mute settings. "Erase
  everything first" is off unless you tick it, and it asks again.
- **Teas.** Add, copy, delete and reorder teas; set the name, water temperature
  and steep times; see a preview.
- **Pets.** Choose a pet, replace its sprite sheet and background, make and edit
  animations, and pick what the pet does in each state. "Use on device" chooses
  the one a build holds. A new pet is a copy of an existing one.
- **Themes.** Change colours and text styles, move things on a screen by
  dragging or with the arrow keys, and edit words and the button labels' place.
  Adding or removing things on a screen, and changing pictures or fonts, are not
  possible yet. A new theme is a copy of an existing one.
- **Build.** Set up the tools (once), then build your own firmware. It shows
  progress, a log and any problems with your content.
- **Share.** In the Build section, save the teas, pets and themes you changed or
  made to one file, and load such a file again. The art that comes with the app
  is for non-commercial use, and the file carries its credits.

Nothing is written until you press Save. Saving checks the content with the
build's own rules once the checking tools are set up, and shows each problem
beside its field. "Reset to original" puts an item back.

Not built: a title card editor and a 3D preview.

A firmware you build yourself does not update itself over WiFi. To get new
firmware features, update the app, build again and install over USB. What else
differs is in [../docs/desktop-app.md](../docs/desktop-app.md).

## Requirements

- To develop: Node 24, pnpm (the version pinned in `package.json`) and a Python
  with PyYAML at the repository's `.venv` (see [../README.md](../README.md)).
  `pnpm dev` and `pnpm build` bundle the firmware source and run
  `scripts/print_contract.py`.
- To use the installed app: it downloads its own Python and PlatformIO. It does
  not touch your `~/.platformio`. It needs an internet connection for that and
  for the official release. Building tools are a large download (about 750 MB,
  an estimate) and about 7 GB of disk.
- Linux x64 is where it is developed. Windows and macOS targets are configured
  and have never been run.
- On Linux, the `.deb` installs a udev rule for USB access. Run from source, you
  may need to be in the `dialout` group.

## Quick start

```bash
pnpm install
pnpm dev
```

Before a commit run `pnpm typecheck && pnpm test` and check the exit status.

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Vite dev server, main-process bundle in watch mode, Electron |
| `pnpm typecheck` | Both TypeScript configs |
| `pnpm test` | vitest (pure logic, no Electron or DOM) |
| `pnpm build` | Type check, page bundle, main-process bundle |
| `pnpm build:electron` | Bundle the firmware source and the main process only |
| `pnpm bundle:source` | Write `resources/source/` from the files git tracks |
| `pnpm build:release` | As `build` without the styleguide, then check it did not leak |
| `pnpm dist` | `build:release`, then a Linux x64 `.deb` in `release/` |
| `pnpm dist:win`, `pnpm dist:mac` | NSIS installer, dmg (never run) |
| `pnpm test:e2e` | Playwright on the built app; needs Xephyr or Xvfb |
| `pnpm theme:check [id]` | Contrast check of the app's colour themes |

The bundled source holds tracked files only, so commit a firmware change before
you expect the app to build it.

## Layout

```text
electron/            main process
  features/engine/   content store, packs, validation, toolchain, build
  features/flash/    official release, image sets, serial port permission
  ipc/               one handler file per channel part
shared/              code both sides import
  ipc/               channel declarations
  firmware/          image set checks, partition table, the USB id
  yaml/              text edits that keep comments
renderer/            the page
  apps/              device, teas, pets, themes, build (and a dev-only styleguide)
  content/           the editing model the editors share
  preview/           the screen preview
resources/           pinned Python and lock files; resources/source/ is generated
scripts/             dev, build, bundling, checks
```

The screen renderer is shared with the website, in
[../packages/screen](../packages/screen/README.md). The rules for working on the
app are in [AGENTS.md](AGENTS.md); how-to guides are in `docs/guides/`.

## Security

- The page is sandboxed with context isolation and is treated as untrusted. Main
  checks every IPC argument. The page never handles a file path or a URL:
  content is addressed by id and files are chosen in dialogs in main.
- Serial access is allowed only to the app's own page (and the dev server in a
  dev run), and only for the device's USB id.
- The page has no network. Main reaches GitHub and the firmware site only, over
  HTTPS. The app's own downloads of Python and firmware are checked by SHA-256.
- The Python packages the app installs are pinned by hash. The programs it
  starts (pip and PlatformIO) fetch from PyPI, GitHub and the PlatformIO
  registry, outside the app's allowlist, and the packages the firmware platform
  installs for itself are not hash-pinned.
- A `config.yaml` is never taken from a user or a pack: it can name a Python
  module that a build would run.
- The downloaded updates of the app are checked against a checksum from the same
  release. It is not a signature ([docs/guides/updates.md](docs/guides/updates.md)).
- The app is not signed, and Electron fuses are not set.

## Your data

In Electron's user data folder, named `tea-pet-studio`
(Settings > Data > Show data folder):

| Folder | Holds |
|---|---|
| `content/` | The teas, pets and themes you saved |
| `trees/` | Copies of the firmware source used to check and build |
| `toolchain/` | The private Python, PlatformIO and compilers |
| `firmware/` | The downloaded official release and your last build |
| `build/` | A summary of the last build |

Settings, window size and logs are kept there too. "Reset all data" deletes the
settings, not your content.

## Releasing

App releases are tagged `desktop-vX.Y.Z` and never marked "latest"; firmware
releases are `vX.Y.Z`. The steps are manual, in
[docs/guides/updates.md](docs/guides/updates.md).

## Not yet observed

Observed 2026-12-26 by automated runs on one Linux x64 machine, not by a person
using the app: the tools installed, a build ran and passed the app's checks, and
a plugged-in Stopwatch was listed and selected (no port was opened). The details
are in [../TODO.md](../TODO.md).

Pending:

- Opening the port, identifying, writing, erasing, verifying and restarting a
  real device; installing the official release from the app.
- The editors and the Build and Device sections used by a person in the running
  app (they were exercised only in browser harnesses with a fake main process).
- File dialogs, content packs, the `.deb` and its udev rule, the app updater.
- Windows and macOS.
- The download size is an estimate.

## Licence

The code is MIT licensed, see [LICENSE](LICENSE). Libraries and their licences
are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Art is covered by
[../CREDITS.md](../CREDITS.md).
