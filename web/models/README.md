# 3D device models

`npx tsx scripts/models/build-model.ts [id...]` (from `web/`) turns each
`models/<id>/model.yaml` into `public/models/<id>.glb`. The GLB is committed;
the downloaded STL cache (`models/.cache/`) is gitignored.

Add another M5Stack device (no code change):

1. Find the STL in M5Stack's `M5_Hardware` repo (`Products/<code>/Structures/`)
   and note its URL and licence.
2. Copy `models/stopwatch/` to `models/<id>/`. Get the file once and run
   `sha256sum` on it for `source.sha256`.
3. Measure the mesh: bounding box per connected component (some STLs also hold
   an exploded copy; drop it with `keep`), which axis is the front, where the
   display opening is (radius and depth), and where the buttons are. Put the
   numbers in `model.yaml`; every key is explained in the stopwatch file.
4. Run the script. It prints parts, triangles and size. Check that the `front`/`up`
   orientation is right in the site's `/three-js-test` page.
5. Add a credit line for the STL to `CREDITS.md`.

The GLB has nodes `glass` and `screen` plus one per `parts` entry; each mesh's
material is named after its slot so the client can assign real materials.
`screen` has UVs 0..1, so a square canvas texture fills it.
