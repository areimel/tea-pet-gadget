# Desktop app: Tea Pet Studio

Plan approved by the owner 2026-12-26 ("Option A", then "Start the plan").

## Context

All of the firmware's content (teas, pets, themes, title cards) is YAML and PNG files compiled into the firmware. Changing any of it means editing YAML and running a build, which only a developer can do. The owner wants a desktop app so that people who do not code can install the firmware, change its content and put their own version on the device. PRD 1.10, FR-80 to FR-89.

Owner's decisions:
- **The app builds firmware on the user's computer** with PlatformIO, which it downloads on first use. The firmware does not change for the app. (Not chosen: firmware that loads a content pack from storage; a build service in the cloud.)
- **The app is built from the owner's Electron template** (`electron-app-template`: Electron, React, TypeScript, Vite, pnpm).

Calls made in the design, not by the owner. Each can be changed:
- The app lives in `desktop/` in this repository and is named Tea Pet Studio.
- First version: install the official release, edit teas, pets and themes, build, install the build. Title cards and a 3D preview come later.
- Linux first. Windows and macOS builds are configured and untested.
- **A user's own build has firmware updates turned off** (`updates.enabled: false` in the copy of `config.yaml` it is built from; About shows that updates are off). Otherwise one press on the device would replace the user's content with the official release. Wireless development upload (OTA) is off too: such a build has no `secrets.yaml`, so it could never be on. New firmware for such a device comes from updating the app, rebuilding and installing over USB.
- A user's build is versioned `<source version>-custom`.
- The firmware shows the first pet in the list, and has no pet picker yet. The app therefore builds with only the pet the user marked "use on device".
- A new pet or theme starts as a copy of an existing one, so it is valid from the first moment.
- An exported pack carries `CREDITS.md` and the app says the art is for non-commercial use.
- The app's own update check is separate from firmware releases: app releases are tagged `desktop-vX.Y.Z`.
- Removed from the template: its eight demos, widgets, the tray, the SQLite store and record collections. Kept: the shell, settings, themes, the command palette, the IPC checks, the network allowlist, the updater.

## Approaches

1. **Build on the user's computer (chosen).** The app runs the repository's own generator and PlatformIO. Heavy first use (about 750 MB to download, an estimate; 6.6 GB on disk after the first build, measured once on Linux), but no firmware change and one set of rules.
2. **Content pack read by the firmware at run time.** The app would write only a small pack to a data partition. Fast for users, but a new loader, a new partition table and a second implementation of every validator.
3. **Build in the cloud.** Nothing to install, but it is a network service the project would have to run, which the working agreements rule out.

## Design

```
 renderer (sandboxed page)                      main process
 ┌───────────────────────────────┐   IPC   ┌──────────────────────────────────┐
 │ Device   esptool-js over      │◄───────►│ flash: stock download, image sets│
 │          Web Serial           │         │        serial permission (USB id)│
 │ Teas  ┐  forms over the YAML  │◄───────►│ content: files by id, copy on    │
 │ Pets  ├─ text, shared preview │         │          first edit, packs (zip) │
 │ Themes┘  (packages/screen)    │         │ validate: check_content.py       │
 │ Build    progress and log     │◄───────►│ toolchain: Python, PlatformIO    │
 └───────────────────────────────┘         │ build: pio run, package_firmware │
                                           └──────────────────────────────────┘
```

- **One set of rules.** The editors hold no limits. Saving writes the YAML; `scripts/check_content.py` runs the build's own validators and returns `{file, keyPath, message}`; the page shows the message beside the field. The lists of screens, slots and element kinds come from `scripts/print_contract.py`.
- **One renderer.** The site's canvas renderer moves to `packages/screen/`, imported by relative path from `web/` and `desktop/`. It takes parsed objects; each side parses its own YAML.
- **YAML edits keep comments.** An edit replaces only the text range of the changed node, so the rest of the file is byte-identical.
- **Content store.** The firmware source the app was built with ships inside the app (tracked files only, so `assets/` and `secrets.yaml` cannot be in it). An item (`teas`, `pet:<id>`, `theme:<id>`) is copied into the user's folder the first time it is edited. A build overlays the user's items on a clean copy of the source. The page never sees a file path.
- **Tools in two stages.** A private Python with PyYAML and Pillow (about 40 MB) is enough to validate, so the editors work early. PlatformIO and the compilers are downloaded only when the user first builds. Everything goes into the app's own folder; the user's `~/.platformio` is not touched. Downloads by the app are pinned by SHA-256.
- **Installing.** One code path for the official release and for a local build: both are an `index.json` with four separate parts (bootloader, partitions, boot_app0, firmware), their offsets, sizes and SHA-256. Before writing, the app checks the chip, the image header, the flash size and that no part overlaps the saved settings (NVS), read from the set's own partition table. Erase is an explicit, unticked choice. After writing it sends the watchdog reset the board needs.
- **Not observed yet.** Nothing here has run on a device. Web Serial under the app's custom scheme, the watchdog reset through esptool-js, a build with updates off, and build and download times are all pending (plan items 7.9 and 7.10, `TODO.md`).

## Left to the builders

File layout inside `desktop/`, the look of each editor within the template's component library, and test structure. The limits: every source file at or under 300 lines, no fact copied out of its source of truth, hardware behaviour reported as pending until observed.
