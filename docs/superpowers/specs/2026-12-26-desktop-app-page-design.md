# Desktop app page: design

Date: 2026-12-26. Plan item 7.17.

## Intent

Tea Pet Studio has no page on the site. Gadget owners who do not code need one place that
says how to get the app and what it does. The owner asked for installation instructions
(a download and a terminal command) and a quick breakdown of features with real
screenshots, and for the first app release, `desktop-v0.1.0`, so the page points at a
real file.

## Goals, non-goals, anti-goals

- Goals: install first, in plain words; five features with a picture each; honest limits.
- Non-goals: run-from-source steps (the Command line page and the README have them),
  Windows or macOS downloads, a title card editor or 3D preview (not built).
- Anti-goals: any claim that something works which nobody has observed; a second copy of
  a version number, file name or address.

## Constraints

- Linux x64 `.deb` only; the package is unsigned and not yet installed by a person.
- Hardware claims stay pending unless observed (`AGENTS.md`).
- Source files stay at or under 300 lines.

## Approaches

1. **A page of its own, `/studio/`, in the site's pattern (chosen).** Thin page over a copy
   file, existing components and styles. Keeps the Install page about the browser
   installer.
2. A section on the Install page. Rejected: two unrelated installs on one page.
3. A hosted `install.sh` piped into a shell. Rejected: a script to maintain and trust,
   where two plain commands (`curl -fLO`, `sudo apt install ./file`) do the same.

## Design

- `web/src/pages/studio.astro`, copy in `web/src/content/studio.ts`, nav label
  "Desktop app" before "Command line".
- Sections: intro; Install (download button, terminal commands, what you need, limits);
  What it does (Device, Teas, Pets, Themes, Build, each with a screenshot); Good to know;
  For developers (links only).
- `web/src/lib/studio.ts` derives the tag, file name, download address and terminal
  lines from `desktop/package.json` (version) and `desktop/shared/brand.ts` (names and
  links). The `desktop-v` tag prefix is a copy of `APP_TAG_PREFIX`, checked by a test.
- Screenshots come from the built app through `desktop/scripts/capture.mjs`, saved in
  `web/public/studio/` with the command that made them.
- The Command line page's "What is Tea Pet Studio?" shrinks to a sentence and a link.

## Left to the builder

Card layout and CSS, exact wording (facts from `desktop/README.md` only), image
optimisation.
