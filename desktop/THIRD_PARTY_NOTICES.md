# Third-party notices

What ships inside the app, with the licence names and copyright lines taken from each package's own files. The full licence texts ship with the packages (`node_modules/<package>/LICENSE`) and, for Electron and Chromium, in the app bundle (`LICENSE`, `LICENSES.chromium.html`).

## babu-video-player

This project began as a copy of babu-video-player, MIT licensed, Copyright Babu Studios. The copyright line is kept in `LICENSE`.

## Jersey 15 and Nunito

The interface typefaces are Jersey 15 (headings) and Nunito (text), distributed through `@fontsource/jersey-15` and `@fontsource-variable/nunito` and bundled with the app.

> Copyright 2023 The Soft Type Project Authors (https://github.com/scfried/soft-type-jersey)
>
> Copyright 2014 The Nunito Project Authors (https://github.com/googlefonts/nunito)

Licensed under the SIL Open Font License, Version 1.1 (https://openfontlicense.org). The full licence texts ship with the packages as `node_modules/@fontsource/jersey-15/LICENSE` and `node_modules/@fontsource-variable/nunito/LICENSE`.

## Electron and Chromium

Electron is MIT licensed, Copyright (c) Electron contributors and Copyright (c) 2013-2020 GitHub Inc. Chromium and the other components Electron includes are distributed under their own licences, listed in `LICENSES.chromium.html` in the app bundle.

## React

`react` and `react-dom` are MIT licensed, Copyright (c) Meta Platforms, Inc. and affiliates.

## Radix UI

`radix-ui` (with its `@radix-ui/*` parts) provides the interface controls. MIT licensed, Copyright (c) 2022 WorkOS. What it uses is MIT licensed too, among it `@floating-ui/*`, `react-remove-scroll` and `aria-hidden`.

## shadcn/ui

The components in `renderer/components/ui/` are copied from shadcn/ui (https://ui.shadcn.com) and changed. MIT licensed, Copyright (c) 2023 shadcn.

## Tailwind CSS

`tailwindcss` builds the style sheets. MIT licensed, Copyright (c) Tailwind Labs, Inc.

## class-variance-authority, clsx and tailwind-merge

`class-variance-authority` is Apache License 2.0, Copyright 2022 Joe Bell; the licence text is in `node_modules/class-variance-authority/LICENSE`. `clsx` is MIT licensed, Copyright (c) Luke Edwards. `tailwind-merge` is MIT licensed, Copyright (c) 2021 Dany Castillo.

## esptool-js

`esptool-js` talks to the gadget over USB. Apache License 2.0, by Espressif Systems; the licence text is in `node_modules/esptool-js/LICENSE`. It depends on `pako` (MIT and Zlib) and `atob-lite` (MIT).

## serialport

`serialport` lets the `tea-pet` command line talk to the gadget over USB. MIT licensed, Copyright 2010 Christopher Williams. Its parts (`@serialport/*`, with the native `@serialport/bindings-cpp` and its prebuilt binaries) are MIT licensed, as are what they use: `debug`, `ms`, `node-gyp-build` and `node-addon-api`.

## @napi-rs/canvas

`@napi-rs/canvas` draws the command line's screen pictures. MIT licensed, Copyright (c) 2020 lynweklm@gmail.com. Its native package for each system (such as `@napi-rs/canvas-linux-x64-gnu`) contains Skia and the libraries it is built with, among them FreeType (FreeType Licence), HarfBuzz, Expat and Brotli (MIT), ICU (ICU Licence), libjpeg-turbo (BSD-3-Clause, IJG and Zlib), libpng (libpng-2.0), libwebp and libjxl (BSD-3-Clause), libavif and libaom (BSD-2-Clause), zlib (Zlib) and Rust crates, some of them MPL-2.0. The Linux package lists them all, with their licences, in its `sbom.cdx.json`.

Portions of this software are copyright The FreeType Project (https://freetype.org). All rights reserved. This software is based in part on the work of the Independent JPEG Group.

## Model Context Protocol SDK

`@modelcontextprotocol/sdk` serves the commands to AI assistants. MIT licensed, Copyright (c) 2024 Anthropic, PBC. The packages it depends on are MIT, ISC, BSD-2-Clause or BSD-3-Clause licensed, among them `zod` (Copyright (c) 2025 Colin McDonnell), `ajv` (Copyright (c) 2015-2021 Evgeny Poberezkin) and `hono` (Copyright (c) 2021 - present, Yusuke Wada and Hono contributors).

## yaml

`yaml` is ISC licensed, Copyright Eemeli Aro.

## fflate

`fflate` is MIT licensed, Copyright (c) 2026 Arjun Barrett.

## Art

The pet and theme art is not covered by the code licence. Its authors and terms are in `CREDITS.md` at the root of the firmware repository, shipped with the app as `CREDITS.md`.
