# Drawing one screen from Node

`@tea-pet/screen` (`packages/screen`) does the drawing; this folder turns the
parsed YAML into its input and keeps the last good one. `artFiles`,
`noticeFontName` and `buildSpec` come from the package (`@tea-pet/screen/art-files`
and `/scene`).

1. Read and parse (`parse(text)` from `../yaml` returns `{ ok, value }`):
   `ui/themes/<id>/theme.yaml`, `font.yaml` and `pets/<id>/pet.yaml`.
2. `noticeFontName(theme)` (`@tea-pet/screen/art-files`): when it names a file,
   read and parse that file from the theme folder as `noticeFont`; else leave it
   undefined.
3. `artFiles(theme, font, noticeFont, pet)` (same file): the PNG names. `font`,
   `noticeFont` and `themeSprites` are in the theme folder, `petSheet` and
   `background` in the pet folder. A name is null when the YAML lacks it.
4. Load each PNG with `loadImage` from `@napi-rs/canvas`.
5. `buildSpec({ theme, fonts: { font, noticeFont }, pet, screen, sheet:
   [petSheet.width, petSheet.height] })` (`@tea-pet/screen/scene`). It throws on
   bad input.
6. Make a canvas `spec.size * scale` square.
7. `createScreenRenderer(ctx, spec, art, { scale, createCanvas })` from
   `@tea-pet/screen`, with `art = { background, sprites: petSheet, font,
   noticeFont, themeSprites: { <sprite name>: image } }`.
8. `renderer.draw(slots, 0, hints)`, then encode the canvas as PNG.
   `slots` is the contract's `slotExamples` (`scripts/print_contract.py`);
   `hints` is `SHORT_HINTS`, or `previewHints(contract, true)` for the longest
   words (`hintsModel.ts`). A fourth argument takes `{ state, focus }`.

Node must pass `createCanvas` (`(w, h) => createCanvas(w, h)`) and load the
images itself: without them the package reaches for `OffscreenCanvas`,
`document` and `new Image()`, so do not call `loadScreenArt`.

Types: the renderer's types need the DOM library. A file that imports it cannot
be type-checked by `tsconfig.electron.json`; use a tsconfig with `"DOM"` in
`lib`. This folder itself needs none.
