# Tea Pet Studio: rules for working on the app

The desktop app in `desktop/`. The repository's rules in `../AGENTS.md` apply
too. What the app and its command line do for a user is in `README.md`; how they
relate to the firmware is in `../docs/desktop-app.md`; the designs are
`../docs/superpowers/specs/2026-12-26-desktop-app-design.md` and
`...-desktop-cli-design.md`, and the look and shell in
`...2027-01-01-desktop-app-redesign-design.md`. The code wins over all of them.

The app has Home (`renderer/home/`, not in the registry), the sections Teas,
Pets, Themes, Build and Device (in sidebar order, also Ctrl/Cmd+1..5), and the
routes Help (`renderer/help/`) and Settings. It ships the tracked
firmware source, keeps the user's edits apart from it, and builds with updates and
OTA off, only the chosen pet, and a `-custom` version. `tea-pet` is the same
engine without a window (under the app's binary in Node mode), sharing the app's
user data folder. The app also has no title card editor or 3D preview.

`@tea-pet/screen` (drawing) and `@tea-pet/brand` (name, ids, repository, links,
tag prefixes) are workspace packages in `../packages/`, bundled into the app
(devDependencies). Import them by name.

Terms: **main** is the Node side (`electron/`). The **page** is `renderer/`,
sandboxed and untrusted. The **preload** (`electron/preload.ts`) is the only
bridge and exposes `window.app`. **`tea-pet`** is the command line (`cli/`): a
second program on the same engine, with no window.

## Setup and checks

Node 24, the pnpm version pinned in `../package.json`, and the repository's `.venv`
with PyYAML (the source bundle runs `../firmware/scripts/print_contract.py`, and
the YAML tests compare against PyYAML). Then `pnpm install` once at the
repository root (one workspace, one lockfile) and `pnpm dev` here.

Before every commit: `pnpm typecheck && pnpm test`, and check the exit status
itself (do not pipe it through `tail` or `grep`). `pnpm build` checks types and
bundles both sides and `cli.js`. `pnpm test:cli` runs the built command line as
a real process. After changing a command or the guide run `pnpm docs:cli` and
commit the website's two files; a test fails when they are stale. `pnpm
test:e2e` needs Xephyr or Xvfb. CI (`desktop` job in
`../.github/workflows/ci.yml`) runs the tests and the release build (the
workflow is not yet run on GitHub in its present form). There is no lint or
format script: two spaces, double quotes, semicolons.

No test may use a real network, run a long process or open a serial port. Do not
open a device unless the owner asked for that device (for flashing and erasing,
see Flashing safety in `../AGENTS.md`).

## Architecture

```text
cli/                           tea-pet (cli/README.md): main, run, registry
  commands/                    one declaration per command, a file or folder per group
  mcp/ guide/ preview/ serial/ MCP server, guide, PNG drawing, serialport shim
  host.ts paths.ts engine.ts   the Node host, the data folder, engine start and stop
electron/
  main.ts window.ts menu.ts    lifecycle, window and close guard, native menu
  preload.ts                   window.app.{invoke,on,...}
  electronHost.ts              the app's Host
  ipc/                         handle.ts (handle, emit), validate.ts (v.*),
                               one register file per part, index.ts
  features/host.ts             Host: what the engine gets from the program it is in
  features/engine/             engine.ts (start, stop), content store and packs,
                               overlay (the build tree), validation, toolchain,
                               build, process runner, processLock, contentWatch
  features/flash/              official release, image sets, serial permission
  features/                    downloads, network, updates (updateFlow.ts is shared
                               with cli/), logging, dialogs
  store/                       settings, window state, launch options (JSON)
shared/                        both sides; never imports electron or React
  ipc/                         channel declarations: the contract
  firmware/                    image set checks, partitions, the USB id
  edits/                       tea, pet and theme edits (edits/README.md)
  flash/                       install sequence, esptool-js link, watchdog reset
  preview/                     the scene of a screen preview (preview/README.md)
  gadget/                      the timer and tea picker of Home's virtual gadget
  yaml/                        pure text-to-text YAML edits
renderer/
  apps/                        registry.ts and one folder per section
  home/ help/ settings/        Home, Help and Settings
  content/ preview/            the editing model and screen preview (see content/README.md)
  shell/                       header, sidebar, status footer, routes, commands
  components/common/ ui/       the parts screens use; shadcn/ui files under them
  theme/ hooks/ utils/         the look's tokens and utilities; utils/cn.ts
resources/python/              pinned Python (pins.json) and hashed lock files
scripts/                       dev, build, bundle-source, release and theme checks,
                               cli-docs (the website's reference)
```

- **Build.** The bundled source (`resources/source/`, tracked files only: the
  contents of `../firmware/` plus the root's `CREDITS.md` and `LICENSE`) is
  copied to a tree under the user data folder, the user's items are laid over
  it, `scripts/check_content.py` runs on it, then `pio run` and
  `scripts/package_firmware.py`.
  The bundle's layout is a compatibility contract with the released app
  `desktop-v0.1.0` (users' saved edits mirror its paths):
  `tests/fixtures/bundle-files.txt` lists the files and
  `tests/main/engine/sourceBundle.test.ts` fails when the selection differs; the
  list changes only deliberately, when firmware files are added or removed.
  `scripts/lib/repoPaths.mjs` is the one definition of the repository and
  firmware folders for scripts and tests.
- **Install.** The official release and a local build are one kind of image set
  (`index.json` and four parts). Main downloads, verifies and caches; the page
  talks to the device over Web Serial with `esptool-js` and checks the set
  against the chip before writing. `tea-pet` runs the same sequence
  (`shared/flash/`) over `serialport` (`cli/serial/`).
- **Tools.** Two levels: `basic` (private Python with PyYAML and Pillow, for
  checking) and `full` (PlatformIO and compilers). They live in the app's folder.
- **Programs.** Everything the app starts goes through
  `electron/features/engine/process.ts` with the clean environment of `childEnv.ts`, and
  is aborted and awaited on quit.

## Rules

- **IPC.** Declare a channel once in `shared/ipc/<part>.ts` with `invoke` or
  `event`; handle it in `electron/ipc/<part>.ts` with a validator for every
  argument. Never add a channel that takes a path, a URL or a command from the
  page. Guide: `docs/guides/add-an-ipc-channel.md`.
- **The command line keeps up.** A new app feature (an IPC channel) gets the
  matching `tea-pet` command in the same change; only channels about the window
  are left out. Guide: `docs/guides/add-a-cli-command.md`.
- **The editing model**, three rules (`renderer/content/README.md`): the file
  text is the only state (each change is a pure `(text) => text` from
  `shared/yaml`); nothing is written until Save; the editors hold no limits.
- **No copies of the Python's facts.** No validation limit, screen or slot list,
  coordinate, offset, URL or chip name is typed into TypeScript. They come from
  the validators' messages, `content:contract`, `__PROJECT__` (from
  `../firmware/config.yaml` and `../firmware/boards/boards.yaml`), the image set
  or the YAML.
- **Never take a `config.yaml`** from a user or a pack: it can name a `schema:`
  Python module that the checker and the build execute.
- **Words.** Plain language, sentence case: the users do not code.
- **Parts.** Screens import from `renderer/components/common/`, never from
  `components/ui/` (hand-copied shadcn/ui files that `common/` is built on; only
  the shell's sidebar imports `ui/sidebar` directly). The styleguide shows each
  common part (`docs/guides/styleguide.md`). No new dependency without need.
- **Look.** One look, Tailwind v4, tokens in `renderer/theme/`; no raw colours
  outside it. Radius 0, no soft shadows or gradients. Secondary text is `muted`
  on cream and `muted-strong` on the meadow (never `muted` there: contrast).
  `bg-muted` is a dark text colour here; use `bg-sand`.
- **Virtual gadget.** `shared/gadget/` mirrors the firmware's timer session, tea
  picker, button words and timing; it does not simulate the Start Menu, mute,
  sound or vibration. `tests/gadget/firmware.test.ts` compares them with the
  firmware source and pins the hashes of the mirrored files: after a firmware
  change, re-check the model, then update the hash.
- **Tests.** Branching logic goes in a pure module with a test in `tests/`.
- **Layering.** `shared/` imports neither `electron` nor React; `electron/`
  never imports from `renderer/`. `cli/`, and everything it loads, imports neither
  `electron` nor `renderer/`: in Node mode `require("electron")` fails
  (`tests/cli/boundary.test.ts`, `tests/main/hostBoundary.test.ts`). Heavy imports
  in a command (engine wiring, esptool, serial, canvas) go inside `run`.
- **Host seam.** Engine wiring reads folders, events and the network from
  `host()`, never from `app` or `net`. Add what it needs to `Host` and to both
  hosts (`electron/electronHost.ts`, `cli/host.ts`).

## Concurrency

- A replaced request throws `supersededError()` (`shared/superseded.ts`);
  callers ignore it. Check again after every `await` before changing state.
- Content changes hold the store's lock and are all or nothing.
- A dialog or `await` in main can outlive the window: check `getWindow()`.

### Two processes

The app and `tea-pet` work on one user data folder at the same time. Locks are
files naming their process (`processLock.ts`); a dead holder's lock is cleared.

| Lock | Held for | A second process |
|---|---|---|
| `content/.lock` | each content read or write | waits, then `BusyError` |
| `locks/check.lock` | a content check | waits, then `BusyError` |
| `locks/settings.lock` | re-reading and writing settings | waits briefly |
| `locks/work.lock` | a whole build or tools change | is refused at once |
| `locks/firmware.lock` | saving a firmware set or the install record (`firmware/installed.json`) | waits, then `BusyError` |

`BusyError` is exit code 4 in `tea-pet`. The app (`startEngine({ watch: true })`,
`initUpdates`) watches for content, settings, the update check, tools and builds
changed outside it; a command does not watch. Anything new that both write needs
a lock, and a watcher if the app caches it.

## Add a section

A folder `renderer/apps/<id>/` and an entry in `BASE_APPS` in
`renderer/apps/registry.ts`, with a sidebar `group`; steps in
`docs/guides/add-an-app.md`. An editor uses `useContentDoc` and `EditorFrame` from `renderer/content/`.

## Guides

`docs/guides/`: `add-an-app.md`, `add-an-ipc-channel.md`, `add-a-command.md`
(shortcuts and menus), `add-a-cli-command.md`, `styleguide.md`, `updates.md`.

## Verifying without a person

Build first (`pnpm exec vite build --configLoader runner && pnpm build:electron`),
then `node scripts/capture.mjs --out shot.png --seed --delay 4000 --link
tea-pet-studio://open/teas`. The script's header lists the options. It runs in a
nested display. This shows the first paint; it is not a person using the app.

The command line needs no display: `pnpm build:electron`, then
`node dist-electron/cli.js <command> --data-dir <a temporary folder>` (without
`--data-dir` it works on the real app's data). Never run `device info` or
`device install` without the owner asking; both restart the device.

`CHANGELOG.md` and `THIRD_PARTY_NOTICES.md` are bundled into the app and parsed
for Settings > About: keep their `##` headings.

## Commits

Small checkpoints, imperative subjects, a body saying what changed and why. Each
passes the gates.
