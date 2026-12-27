# Website rules

The independent Astro site in `web/`. Paths here are from the repository root. The repository's rules in
`../AGENTS.md` apply too.

## Pages

`web/` is the independent Astro site with five pages: home, install, makers, the desktop app (`/studio/`) and
the command line (`/cli/`). It reads the packaged `index.json` (`web/public/firmware/`) and its own
`web/src/content/*.ts` copy. `/three-js-test/` is an unlisted reference page for the 3D viewer.

A push to `main` deploys the site (`.github/workflows/site.yml`) with the latest released firmware, so copy
about firmware features can go live before a release has them. Do not name a feature as released until it is.

## What it reads at build time

- From the firmware project, through `web/src/lib/device.ts` (`FIRMWARE_PROJECT`, `FIRMWARE_ROOT`,
  `readFirmwareFile`): `teas.yaml` and the site pet's `pet.yaml` and art (`SITE_PET` picks the pet). It does
  not duplicate `config.yaml`, teas or pet data.
- `web/src/lib/theme.ts` reads the active theme from `firmware/ui/themes/<id>/`;
  `web/src/components/DeviceScreen.astro` takes its layout from the same reader.
- `web/scripts/sync-device-assets.ts` copies the pet art and theme fonts into the gitignored
  `web/public/device/`; `web/scripts/check-firmware.ts` verifies the packaged firmware before a build.
- `web/src/lib/studio.ts` takes the app's release facts from `desktop/package.json` and `@tea-pet/brand`.
- `@tea-pet/screen` draws the device screens; `web/src/lib/screen/` re-exports the package and adds the
  steeping countdown. The package's tests are in `web/tests/`.

## 3D viewer and models

- `web/src/lib/device3d/`: the three.js viewer. `look.ts` holds the scene's materials, lights, tone mapping
  and camera presets; `viewer.ts` builds the renderer and scene, `model.ts` loads the GLB, `screenFeed.ts`
  draws the screen texture, and `registry.ts` and `input.ts` are its API and gestures.
  `web/src/components/Device3D.astro` shows it on the home hero and on the install page, with the 2D device as
  the fallback (no WebGL, an error, or before the first frame). `/three-js-test/` is an unlisted reference
  page for it.
- `web/scripts/models/` and `web/models/<id>/model.yaml`: a reusable STL-to-GLB pipeline for M5Stack devices.
  `model.yaml` gives the source URL and sha256, the orientation, the STL parts to keep and the generated discs
  (screen, mask, glass, interior); `build-model.ts` validates it, downloads the STL to the gitignored
  `web/models/.cache/` and writes the committed `web/public/models/<id>.glb`. Adding a device needs no code
  change; the steps are in `web/models/README.md`.

## Generated files

`web/src/content/cli-reference.json` and `web/public/llms.txt` are written by `pnpm docs:cli` in `desktop/`;
do not edit them by hand.

## Commands

- Install once at the repository root with `pnpm install` (one workspace). A machine whose global pnpm is
  newer than the pin can run `pnpm --config.pm-on-fail=download ...`.
- Web changes: `pnpm check`, `pnpm test` and `pnpm build` in `web/` (`pnpm dev` for the dev server).
- Web model changes: after editing `web/models/<id>/model.yaml` or the pipeline, run `pnpm models` in `web/`
  (or `pnpm exec tsx scripts/models/build-model.ts <id>`) and commit the regenerated
  `web/public/models/<id>.glb` with the change.
- The dev server's allow list (`web/astro.config.mjs`) must never include `..`: it would serve the firmware's
  `secrets.yaml`.
