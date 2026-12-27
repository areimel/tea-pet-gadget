# @tea-pet/brand

The desktop app's name, ids, repository and links, and the two release tag
prefixes. Used by the desktop app (`desktop/`) and the website (`web/`).

It is TypeScript source with no build step and no dependencies: each consumer's
bundler compiles it. `desktop/package.json` and `desktop/electron-builder.yml`
keep their own copies of some values; `desktop/tests/brand.test.ts` checks them.
