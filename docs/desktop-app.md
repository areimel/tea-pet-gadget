# The desktop app and the firmware

Tea Pet Studio (`desktop/`, see [../desktop/README.md](../desktop/README.md))
installs the firmware and lets people edit its content and build their own.
This page is what someone working on the firmware needs to know. The firmware
does not change for the app, and the app has no rules of its own about content.

Nothing here has been installed on a device; see [../TODO.md](../TODO.md).

## The command line

The app ships a command line, `tea-pet`, run by the app's own binary in Node mode
(see [../desktop/README.md](../desktop/README.md#command-line)). It is the same
engine, not a second one: the same bundled source, the same validators and
contract, the same build and the same install checks, on the same user data
folder. So everything on this page holds for it too: a build made with it differs
in the same ways, and it takes no `config.yaml` from a user or a pack. It holds
no limits, screen lists or coordinates of its own.

It differs in how it reaches the device (the `serialport` package in place of Web
Serial, under the same `esptool-js` sequence) and it draws its PNG previews with
[../packages/screen](../packages/screen/README.md) in Node.

## What the app runs

| It needs | It uses |
|---|---|
| Checking content | `firmware/scripts/check_content.py`, the build's own validators |
| Screens, slots, element kinds | `firmware/scripts/print_contract.py` |
| Building | `pio run -d firmware -e stopwatch`, then `firmware/scripts/package_firmware.py --check-version` |
| Installing | the four parts and `index.json`, as published for the web installer |
| Drawing previews | [../packages/screen](../packages/screen/README.md), shared with the site |

So a new validation rule, limit, screen or slot reaches the app when its bundled
source is rebuilt. Do not repeat any of them in TypeScript.

### `firmware/scripts/check_content.py [--project DIR]`

Validates a project's content and writes nothing. It prints one JSON object:

```json
{"ok": false,
 "errors": [{"file": "teas.yaml", "keyPath": "teas[0].name", "message": "..."}],
 "warnings": []}
```

`file` is relative to the project. `keyPath` is empty when the error is about a
whole file or folder. Exit code 0 means ok, 1 validation errors, 2 a usage or
internal error (one error with `file` empty). The rules are in
`firmware/scripts/config/check.py` and the validators it calls.

### `firmware/scripts/print_contract.py`

Prints what an editor needs of the UI and pet contract, read from the validator
modules: `screens`, `slots`, `slotExamples`, `actions`, `elementTypes`
(`required` and `optional` keys per type), `aligns`, `petStates`, `petMotions`,
`canvas`, `circle`, `maxLabelChars`, `maxNoticeChars`, `noticeLines`. The
script's header is the reference. The app saves it as `contract.json` when it
bundles the source.

### `TEAPET_FIRMWARE_VERSION`

When set and not empty, it is the firmware version, instead of `git describe`
(`firmware/scripts/config/boards.py`). The app's copy of the source has no git history,
so the app sets it.

### What the app mirrors

Home's virtual gadget is the one place the app repeats firmware behaviour: the timer session, the tea picker, the
button words and the timing, in `desktop/shared/gadget/` (timing values come from `config.yaml`).
`desktop/tests/gadget/firmware.test.ts` compares it with the C++ and pins the hashes of the mirrored files, so a
change to one of them fails the desktop tests until the model is checked and the hash updated. It has no Start
Menu, mute, sound or vibration.

## The bundled source

`desktop/scripts/bundle-source.mjs` copies the firmware source (`firmware/`,
without that prefix) into the app: only files git tracks, from a fixed list, so
`assets/` and `secrets.yaml` cannot be in it. It refuses archives and local overrides. It also writes `source.json`
(version and commit) and `contract.json`. It carries the root `CREDITS.md` and
`LICENSE`, and the Sprout Lands art already in this repository.

A build copies this source to a tree in the app's data folder, lays the user's
items over it (a user's item replaces the stock one as a whole) and builds there.

## What a user's build differs in

| Difference | Why, and what it means |
|---|---|
| Updates off (`updates.enabled: false`) | An official update would replace the user's content. New firmware comes from updating the app, rebuilding and installing over USB |
| Wireless upload off (`ota.enabled: false`) | A user's build has no `secrets.yaml`, so it could not be on anyway |
| Only the pet marked "use on device" | The firmware shows the first pet and has no picker |
| The theme chosen in the app (`ui.theme`) | |
| Version is the source version plus `-custom` | So it can be told apart |

WiFi provisioning and the rest of `config.yaml` stay as in the source. The saved
WiFi, tea and mute settings live in NVS, which the install is meant not to
touch. The tea is remembered by its place in the list, so after teas are moved or
deleted the device may show another one until a tea is picked again.

## Never take a `config.yaml` from a user

A project's `config.yaml` may name a `schema:` Python module, and both the
checker and the build run it. The app always starts from the bundled
`config.yaml`, changes only the three keys above, and refuses a pack that holds
one. Anything else that accepts content must do the same.

## Content packs

A pack is a zip of the items a user has saved, at their places in the source:

```text
teas.yaml
pets/<id>/...
ui/themes/<id>/...
title-sequence.yaml
content.json     the chosen pet and theme, and what each item was copied from
CREDITS.md       the art's credits and terms
```

Importing is all or nothing and asks before replacing the user's own items.
Unsafe paths, unknown files, `config.yaml`, duplicate entries and oversized packs
are refused (limits in `desktop/electron/features/engine/packZip.ts`). A pack
cannot carry title pictures. The Build section saves and loads packs ("Share your
content"), and both are also commands of that section. No editor is open there
(leaving an editor with unsaved changes asks first), so loading cannot overwrite
unsaved edits.

## Installing

The official release and a local build are installed the same way. Before
writing, the app checks the chip, the image headers, the flash size and that no
part overlaps the saved settings, read from the set's own partition table
(the same rule as `firmware/scripts/firmware_images.py`). Parts stay separate. Erasing is
an explicit choice. After writing it restarts the board with a watchdog reset,
ported from esptool, because the board otherwise stays in download mode. None of
this has run on a device.
