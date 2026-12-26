# Tea Pet Studio: rules for working on the app

The desktop app in `desktop/`. The repository's rules in `../AGENTS.md` apply
too. What the app does for a user is in `README.md`; how it relates to the
firmware is in `../docs/desktop-app.md`; the design is in
`../docs/superpowers/specs/2026-12-26-desktop-app-design.md`. The code wins over
all of them.

Terms: **main** is the Node side (`electron/`). The **page** is `renderer/`,
sandboxed and untrusted. The **preload** (`electron/preload.ts`) is the only
bridge and exposes `window.app`.

## Setup and checks

Node 24, the pnpm version pinned in `package.json`, and the repository's `.venv`
with PyYAML (the source bundle runs `scripts/print_contract.py`, and the YAML
tests compare against PyYAML). Then `pnpm install` and `pnpm dev`.

Before every commit: `pnpm typecheck && pnpm test`, and check the exit status
itself (do not pipe it through `tail` or `grep`). `pnpm build` checks types and
bundles both sides. `pnpm test:e2e` needs Xephyr or Xvfb. CI (`desktop` job in
`../.github/workflows/ci.yml`) runs the tests and the release build. There is no
lint or format script: two spaces, double quotes, semicolons.

No test may use a real network, run a long process or open a serial port. Never
flash, erase or open a device unless the owner asked for that device.

## Architecture

```text
electron/
  main.ts window.ts menu.ts    lifecycle, window and close guard, native menu
  preload.ts                   window.app.{invoke,on,...}
  ipc/                         handle.ts (handle, emit), validate.ts (v.*),
                               one register file per part, index.ts
  features/engine/             content store and packs, overlay (the build tree),
                               validation, toolchain, build, process runner
  features/flash/              official release, image sets, serial permission
  features/                    downloads, network, updates, logging, dialogs
  store/                       settings, window state, launch options (JSON)
shared/                        both sides; never imports electron or React
  ipc/                         channel declarations: the contract
  firmware/                    image set checks, partitions, the USB id
  yaml/                        pure text-to-text YAML edits
  brand.ts                     name, ids, repository, links
renderer/
  apps/                        registry.ts and one folder per section
  content/ preview/            the editing model and screen preview (see content/README.md)
  shell/ settings/ components/common/ theme/ hooks/
resources/python/              pinned Python (pins.json) and hashed lock files
scripts/                       dev, build, bundle-source, release and theme checks
```

- **Build.** The bundled source (`resources/source/`, tracked files only) is
  copied to a tree under the user data folder, the user's items are laid over
  it, `scripts/check_content.py` runs on it, then `pio run` and
  `scripts/package_firmware.py`. The firmware is not changed for the app.
- **Install.** The official release and a local build are one kind of image set
  (`index.json` and four parts). Main downloads, verifies and caches; the page
  talks to the device over Web Serial with `esptool-js` and checks the set
  against the chip before writing.
- **Tools.** Two levels: `basic` (private Python with PyYAML and Pillow, for
  checking) and `full` (PlatformIO and compilers). They live in the app's folder.
- **Programs.** Everything the app starts goes through
  `features/engine/process.ts` with the clean environment of `childEnv.ts`, and
  is aborted and awaited on quit.

## Rules

- **IPC.** Declare a channel once in `shared/ipc/<part>.ts` with `invoke` or
  `event`; handle it in `electron/ipc/<part>.ts` with a validator for every
  argument. Never add a channel that takes a path, a URL or a command from the
  page. Guide: `docs/guides/add-an-ipc-channel.md`.
- **The editing model**, three rules (`renderer/content/README.md`): the file
  text is the only state (each change is a pure `(text) => text` from
  `shared/yaml`); nothing is written until Save; the editors hold no limits.
- **No copies of the Python's facts.** No validation limit, screen or slot list,
  coordinate, offset, URL or chip name is typed into TypeScript. They come from
  the validators' messages, `content:contract`, `__PROJECT__` (from
  `config.yaml` and `boards/boards.yaml`), the image set or the YAML.
- **Never take a `config.yaml`** from a user or a pack: it can name a `schema:`
  Python module that the checker and the build execute.
- **Hardware claims.** A passing test is not an observation. Say pending.
- **Words.** Plain language, sentence case: the users do not code.
- **Parts.** Reuse `renderer/components/common/*` and the tokens in
  `renderer/theme/`; the styleguide shows each (`docs/guides/styleguide.md`).
  No raw colours outside `renderer/theme/`. No new dependency without need.
- **Files** at or under 300 lines. Something used three times becomes a shared
  helper. Branching logic goes in a pure module with a test in `tests/`.
- **Layering.** `shared/` imports neither `electron` nor React; `electron/`
  never imports from `renderer/`.

## Concurrency

- A replaced request throws `supersededError()` (`shared/superseded.ts`);
  callers ignore it. Check again after every `await` before changing state.
- Content changes hold the store's lock and are all or nothing.
- A dialog or `await` in main can outlive the window: check `getWindow()`.

## Add a section

A folder `renderer/apps/<id>/` and an entry in `BASE_APPS` in
`renderer/apps/registry.ts`; steps in `docs/guides/add-an-app.md`. An editor
uses `useContentDoc` and `EditorFrame` from `renderer/content/`.

## Guides

`docs/guides/`: `add-an-app.md`, `add-an-ipc-channel.md`, `add-a-command.md`,
`add-a-theme.md` (the app's colours, not the firmware's), `styleguide.md`,
`updates.md`.

## Verifying without a person

Build first (`pnpm exec vite build --configLoader runner && pnpm build:electron`),
then `node scripts/capture.mjs --out shot.png --seed --delay 4000 --link
tea-pet-studio://open/teas`. The script's header lists the options. It runs in a
nested display. This shows the first paint; it is not a person using the app.

`CHANGELOG.md` and `THIRD_PARTY_NOTICES.md` are bundled into the app and parsed
for Settings > About: keep their `##` headings.

## Commits

Small checkpoints, imperative subjects, a body saying what changed and why. Each
passes the gates.
