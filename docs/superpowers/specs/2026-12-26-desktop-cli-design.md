# Command line for Tea Pet Studio: `tea-pet`

Plan approved by the owner 2026-12-26.

## Context

Tea Pet Studio (`desktop/`) can only be driven through its window. An AI assistant, or a developer in a terminal, cannot list teas, edit a pet, check content, build firmware or install it. The owner wants a command-line tool in the app "to better allow users and devs to use the app with AI assistants", covering every feature of the app, documented on the website and in the app, then tested and tuned.

Owner's decisions:
- **The CLI ships inside the app.** `tea-pet` runs the app's own binary in Node mode (`ELECTRON_RUN_AS_NODE=1`), so users need no separate Node and no display. Developers run the same bundle with `node`. (Not chosen: a separate npm package; flags on the app that start full Electron without a window.)
- **Installing to the device uses the `serialport` package** under the app's existing `esptool-js` install sequence, with every safety check reused. (Not chosen: a hidden app window on Web Serial; leaving install out.)
- **Extras for AI assistants:** `tea-pet guide` with an `llms.txt` on the website, `tea-pet preview` (a device screen as PNG) and `tea-pet mcp` (an MCP server over stdio).
- **Scope is everything**, including the app's own settings and its self-update. Only channels that are about the window are left out: menu, window state, fullscreen, deep links, `app:ready`, `log:write`.

Calls made in the design, not by the owner. Each can be changed:
- The CLI uses the same user data folder as the app, and is made safe to run while the app is open (locks that hold across processes; the app notices content changed by the CLI).
- One command registry is the only description of the commands. Help, the guide, the MCP tools and the reference on the website and in the app are derived from it.
- Arguments are parsed with Node's own `parseArgs`. New dependencies: `serialport`, `@napi-rs/canvas`, `@modelcontextprotocol/sdk`.
- `device install` never runs without `--yes`, and nothing prompts when the input is not a terminal.
- The command is named `tea-pet`. The `.deb` installs it to `/usr/bin`; on Windows and macOS the app shows where the wrapper is (configured, untested).
- The PRD gets a revision for the CLI (FR-90 to FR-94).

## Approaches

1. **A Node bundle inside the app, run by the app's binary in Node mode (chosen).** One bundle, no window, no system Node, works over SSH. It cannot use Electron's `app`, `net` or Web Serial, so the engine wiring needs a seam and the install needs a serial package.
2. **A separate npm package.** Usable without the app, but users need Node 24 and it is a second release to keep in step with the bundled firmware source.
3. **`tea-pet-studio --cli`, full Electron with no window.** Least new wiring and Web Serial would work from a hidden window, but slow to start, may need a display on Linux, and fights the app's single-instance lock.

## Design

```
 tea-pet (cli/)                     shared with the app                        app (electron/, renderer/)
 ┌──────────────────────┐   ┌───────────────────────────────────────┐   ┌──────────────────────────┐
 │ main: parse, output  │   │ electron/features/host.ts  Host seam  │   │ main.ts installs the     │
 │ registry of commands │──►│ engine: content, packs, validate,     │◄──│ Electron host; IPC       │
 │ host.ts (Node host)  │   │   toolchain, build (unchanged)        │   │ handlers unchanged       │
 │ serial shim          │   │ flash: image sets (unchanged)         │   │ page imports the moved   │
 │ canvas preview       │   │ shared/edits  shared/flash            │   │ logic from shared/       │
 │ MCP server, guide    │   │ shared/preview  packages/screen       │   │                          │
 └──────────────────────┘   └───────────────────────────────────────┘   └──────────────────────────┘
```

- **Host seam.** `electron/features/host.ts` holds one `Host` object: the user data folder, the bundled source folder, the Python resources folder, `emit` (events), `download`, `fetch`, `log` and the app version, with `setHost()` and `host()`. The wiring files that import `app` from Electron today (`engine/workspace.ts`, `engine/toolchain.ts`, `engine/build.ts`, `flash/imageSets.ts`, `logger.ts`, `store/jsonStore.ts`) read from `host()` instead. `electron/main.ts` installs the Electron host before anything else; `cli/host.ts` installs a Node one: downloads over `node:https` through the existing `downloadCore` and `downloadHttp`, global `fetch`, the log on stderr, events to a local emitter the commands subscribe to. No wiring is written twice, and the services (`ContentStore`, `createToolchain`, `createBuildService`, `createImageSetService`) do not change.
- **Folders.** The CLI finds the bundled source and Python resources relative to its own file (packaged: the `resources` folder beside `app.asar`; development: `desktop/resources`). The user data folder is `<appData>/tea-pet-studio`, the app's own; `--data-dir` or `TEA_PET_DATA_DIR` overrides it. Tests always use a temporary folder.
- **Safe beside the open app.** The content store's lock is a promise queue inside one process, and each process runs `recoverChanges` on first use, which rolls back whatever is in `content/.tmp`: a CLI command could undo the app's save in progress. The store gains a lock file (owner pid, stale owner detected) held around every locked operation including recovery. Tools installs, builds and writes to the build trees hold a lock for their whole run; a second process fails fast with a "busy" error (exit code 4) and does not wait. The app watches `content/content.json` and re-emits `content:changed`, so CLI edits appear in the open window. A stale editor save is already refused by the revision check.
- **Settings and the app's update, beside the open app.** The app caches its settings in memory and writes the whole object back, so its next save would undo a CLI `settings set`. The app reloads `settings.json` when the file changes, and both sides write it under the same kind of lock. The app's updater keeps the downloaded file's path and checksum in memory only; because that file is installed as root, the CLI does not trust a path or checksum saved in the user's folder: `update install` downloads if needed and checks the file against the release's published checksum itself, in one process. (Both raised by the design's reviewer; the design's call.)
- **Logic moved out of the page.** `electron/` and `cli/` may not import `renderer/`. These pure modules move to `shared/` and the page imports them from there: tea, pet and theme edits and the generic value writes (`shared/edits/`); the install sequence, its model, the watchdog reset and the `esptool-js` link (`shared/flash/`; already generic over the port type); the scene assembly for the screen preview (`shared/preview/`); the wording of the pack notice. Moved, not copied.
- **Commands.** A command is one object: its name (`tea add`), a summary, typed arguments and flags, examples, whether it changes anything, and `run(ctx)` returning plain data. Commands are loaded lazily, so `tea-pet --help` and `tea-pet tea list` never load the serial, canvas or esptool code.

  | Group | Commands |
  |---|---|
  | overview | `version`, `data path`, `data reset`, `links` |
  | status | `status` |
  | content | `content list`, `show`, `write`, `get`, `set`, `reset`, `duplicate`, `use`, `validate`, `contract`; `content image list`, `get`, `set` |
  | teas | `tea list`, `add`, `set`, `remove`, `move`, `duplicate`; `tea steep add`, `set`, `remove` |
  | pets and themes | `pet` and `theme`: `list`, `show`, `set`, `duplicate`, `use`, `reset`; pet animations and reactions; theme element moves; pictures by file path |
  | packs | `pack export <file>`, `pack import <file>` |
  | tools | `tools status`, `tools install basic\|full`, `tools repair`, `tools remove` |
  | build | `build run` (waits and streams the log), `build status`, `build log` |
  | firmware | `firmware show stock\|local`, `firmware fetch` |
  | device | `device ports`, `device info`, `device install --source stock\|local [--fetch] [--erase] [--port P] [--any-port] --yes` |
  | app | `settings get`, `set`, `reset`; `update check`, `download --out`, `install`, `skip` |
  | AI | `preview`, `preview list`, `preview all`, `mcp`, `mcp config` |
  | guide | `guide` |

- **Output.** Plain text by default. `--json` prints one object: `{ "ok": true, "data": ... }` or `{ "ok": false, "error": { "code", "message" } }`; long tasks print one JSON object per line for progress and end with the result. Exit codes: 0 done, 1 failed, 2 wrong usage, 3 content is not valid, 4 busy. Ctrl+C cancels the running service and waits for its programs to end. A command that deletes, overwrites or writes to a device needs `--yes`; with a terminal it asks instead, without one it stops.
- **One set of rules, still.** The CLI holds no limits, screen lists or coordinates: they come from the validators' messages, the contract, the image set and the YAML, as in the app. A write does not have to pass validation (the app's rule); `content validate` and the result of every write report the validators' messages with their key paths. No command takes a `config.yaml`.
- **Installing to a device.** `cli/serial/` gives a `serialport` port the Web Serial shape that `esptool-js` expects, so `shared/flash` runs unchanged: chip, image header, flash size and NVS overlap are checked before any write, the four parts stay separate, erase is an explicit flag. The port is chosen by the device's USB id (`shared/firmware/usbId.ts`); if several match, the command stops and lists them unless `--port` names one.
- **Preview.** `tea-pet preview <screen> [--theme <id>] [--pet <id>] [--state <pet state>] --out <file.png>` draws with `packages/screen` on an `@napi-rs/canvas` canvas, the same drawing as the app and the site.
- **MCP.** `tea-pet mcp` serves every command as a tool over stdio, with the JSON schema made from the command's argument description and the same `yes` argument on the destructive ones.
- **Shipping.** `scripts/build-electron.mjs` bundles a third entry, `cli/main.ts`, to `dist-electron/cli.js`. The `.deb` installs a small wrapper script as `/usr/bin/tea-pet`. The release check asserts the bundle is there and that Node mode is not switched off in the binary.
- **Documentation.** A script writes the command reference (`web/src/content/cli-reference.json`) and `web/public/llms.txt` from the registry; a test fails when they are stale. The website gets a Command line page in its navigation. The app's Settings get a "Command line" section: how to run it, the main commands, the MCP setup text and a link to the page. `desktop/README.md`, `desktop/AGENTS.md`, `docs/desktop-app.md`, the root `AGENTS.md` and `README.md` are updated, with a guide for adding a command.
- **Not observed.** Nothing here has run against a device. `device install` over `serialport`, and the wrapper on Windows and macOS, are pending and go in `TODO.md`.

## Testing

- Unit tests (no network, no serial port, no long process): the registry and parser; each command on the content fixture; two stores on one folder contending for the lock; the serial shim over a fake port with the existing device fakes; the MCP server over an in-memory transport; preview pixels; freshness of the generated reference.
- End-to-end: the built `cli.js` run by `node` on a temporary data folder (edit a tea, validate, export and import a pack, JSON shapes, exit codes), in CI. The app's Playwright specs still pass, plus one that edits a tea with the CLI while the app is open.
- By hand, once: a tools install, a validation, a preview and a firmware build through the CLI on Linux; the wrapper from an unpacked release build; start-up time measured.

## Left to the builders

File layout inside `desktop/cli/`, flag spellings, the wording of help and messages (plain language, sentence case), and test structure. The limits: every source file at or under 300 lines, `cli/` imports `shared/` and the engine but never `electron` or `renderer/`, no fact copied out of its source of truth, hardware behaviour reported as pending until observed.

## As built

Decisions made during the build. The declarations in `desktop/cli/commands/` are the command list; `firmware export` was not built.

- A write that is saved ends with exit code 0 even when the check then finds problems; they are in the result. `content validate` is what ends with 3. Cancelling ends with 130.
- A command marked `destructive` always confirms. One marked `overwrites` writes a file the person names and confirms only when that file is already there.
- `device info` restarts the device, so it is destructive too.
- The engine's services can be started again after a shutdown, because the MCP server runs many commands in one process, one at a time.
- `build log` covers builds made from the command line only; the app keeps its build log in memory.
- The app watches the content folder, the settings, the update cache and the work lock, not `content.json` alone.
- The Host has one-request `openHop` for downloads, not a `download` function.
