# Credits

Some or all art assets in this project are made by Cup Nooble (Sprout Lands), used under the free Basic pack licences. The project's code licence (see LICENSE) does not cover these assets.

The art paths below (`pets/`, `ui/`, `title/`) are relative to the firmware project: the `firmware/` folder in the repository, and the top folder in the copy shipped with Tea Pet Studio and in exported packs.

## Sprout Lands - Sprites - Basic pack

- Author: Cup Nooble
- Source: https://cupnooble.itch.io/sprout-lands-asset-pack
- Licence terms (from the pack's read_me):
  - You can modify the assets.
  - You can use these assets in any kind of non-commercial projects.
  - Except anything to do with NFTs or AI training is not allowed.
  - You can not redistribute the asset pack itself or resell it on other platforms, even if it is slightly modified.
  - Of course, you can redistribute your own projects made with these assets like games, software, or other.
  - Making your project opensource is also allowed.
  - For open source projects include a note that says some or all assets are made by Cup Nooble together with the licensing terms.
  - Credit is required: (Cup Nooble).

## Sprout Lands - UI Pack - Basic pack

- Author: Cup Nooble
- Source: Sprout Lands UI Pack by Cup Nooble on itch.io
- Licence terms (from the pack's read_me, "License - Free Basic Pack"):
  - You can modify the assets.
  - You can only use these assets in non-commercial projects. No NFT's.
  - You can not redistribute or resale, even if modified.
  - For commercial use, the readme says to contact the author or buy the Premium version.
- Differences from the Sprites pack: this readme does not mention AI training, open-source projects, or a credit requirement. This project credits the author anyway.

## How this repo handles the packs

- The downloaded zip files live in `assets/`, which is gitignored and never committed.
- Only the individual frames the firmware uses are stored in the repo. Each folder carrying them has its own credit note.
- Carried today: the mascot sheet and a composed background (`pets/sprout/`), and the font sheet and two button images (`ui/themes/sprout/`). Each file's source and any modification is in that folder's `CREDITS.md`. The small notice font (`ui/themes/sprout/font_small.png`) is this project's own, not pack art.
- The website in `web/` publishes the mascot sheet and the composed background. At build time `web/scripts/sync-device-assets.ts` copies them from `pets/sprout/` into `web/public/device/`, which is gitignored. The site footer carries the credit line. The site does not use the UI pack's font or button images.
- This project is non-commercial.

## Website and desktop app fonts

- Jersey 15: Copyright 2023 The Soft Type Project Authors (https://github.com/scfried/soft-type-jersey). Source: the `@fontsource/jersey-15` npm package, version 5.3.1.
- Nunito: Copyright 2014 The Nunito Project Authors (https://github.com/googlefonts/nunito). Source: the `@fontsource-variable/nunito` npm package, version 5.3.1.
- Both are licensed under the SIL Open Font License, Version 1.1. The licence text is in each package's `LICENSE` file.
- The website and the desktop app use these fonts. Each bundles its own copy; they are not in the firmware.

## Device 3D model

- M5Stack StopWatch (C152) enclosure: `StopWatch.stl` from M5Stack's M5_Hardware repository (https://github.com/m5stack/M5_Hardware, `Products/C152_StopWatch/Structures`), Copyright M5Stack, MIT License.
- The website builds `web/public/models/stopwatch.glb` from it with `web/scripts/models/` (see `web/models/README.md`); the glass and display discs, materials and colours are ours. The STL itself is downloaded at build time and not committed.

## Desktop app

The desktop app (`desktop/`) ships the firmware source it builds from, and so the art above that is in this repository: the Sprout Lands files, under their terms (some are non-commercial only), and the ARDA logo in `title/`. It ships this file beside them, and a content pack exported from it carries a copy. The app's libraries and fonts are in `desktop/THIRD_PARTY_NOTICES.md`. The app's own interface art (its icons and ground tile) was drawn for this project and needs no credit.

## Title sequence logo

- The ARDA logo (Advanced Research & Development Agency, https://advancedresearch.dev),
  the project owner's agency, in `title/`. Used with the owner's permission. It is the
  agency's mark and is not covered by the project's code licence. Details and the
  changes made to the files are in `title/CREDITS.md`.

## Open question

The UI pack readme says its assets may not be redistributed, "even if modified," and, unlike the Sprites pack readme, does not mention open-source projects. Whether its sprites may be committed to a public repository is unresolved and is tracked in PRD.md section 15. The question also covers the mascot sheet that the public website shows.

## Credit line

Assets - From: Sprout Lands - By: Cup Nooble
