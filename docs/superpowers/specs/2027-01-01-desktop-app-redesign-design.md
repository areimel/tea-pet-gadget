# Tea Pet Studio redesign: design

Date: 2027-01-01. Plan item: 7.22. Branch: `feat/desktop-redesign`.

## Intent

The desktop app was built for function first. The owner drew a proper design
in Claude Design (one artboard, Home) and asked for it to be implemented with
Tailwind CSS and shadcn/ui. The app's users do not code: the new Home should
let them see their gadget, change a tea and install it without learning the
sections first.

## Goals

- The page is built on Tailwind v4 and shadcn/ui (Radix) parts.
- One look, the design's Sprout Lands pixel style, across the whole app.
- A shell with a sidebar, a header and a status footer.
- Home as a working screen: a virtual gadget, what has changed since the last
  install, a quick tea editor, and the pet and theme in use.

## Non-goals

- No change to what the firmware does. `teas.yaml` gains no colour field.
- No title card editor and no 3D preview (as before).
- The section editors keep their behaviour and the editing model
  (`desktop/renderer/content/README.md`); they are re-laid and re-skinned.

## Anti-goals

- Claiming what the app cannot know. It never reads the device, so it does not
  say "your gadget is up to date" or show the device's firmware version.
- Copying firmware facts (limits, frame numbers, coordinates, hint words) from
  the artboard's script into TypeScript without a test against their source.
- A second copy of the build or install flow for Home.

## Decisions by the owner

1. One look. The five app themes, light and dark, the contrast setting, the
   accent override and their controls are removed.
2. Home saves each tea change at once, and also has a Save button that saves
   on demand and confirms ("Saved on this computer"). Section editors still
   write only on Save.
3. The Home look is extended to every other screen by the builder's judgement.

## Calls made by the builder (the owner left these open)

- The change list compares with the last build installed from this app; with
  no such record, with the stock content.
- Help is a simple page. "Try this steep" runs in the virtual gadget. The
  artboard's tea "liquor" colour is dropped.
- The artboard's images are not copied. The pet and background are drawn from
  the content in use by the existing preview; the ground tile is drawn anew.
- Sidebar order follows the design (Teas, Pets, Themes, Build, Device), so the
  Ctrl+1 to Ctrl+5 shortcuts change.
- Danger `#a3301f` and success `#3f6b1f` are added; the design has neither.
- Nine common parts with no user are deleted (BarList, BarStrip, Ledger,
  Panel, Readout, Slider, TagInput, SuggestionList, Popover).
- `tea-pet settings set mode` and the like now fail with a usage error.
  Settings stay at version 1; old files load and lose the keys on next save.

## Approaches

1. **Re-skin the existing CSS.** Least work, but it is not what was asked
   (Tailwind and shadcn), and keeps a private component kit to maintain.
2. **Replace every part and rewrite every screen against raw shadcn.** The
   cleanest end state, but every editor changes at once and the tests that
   guard behaviour lose their footing.
3. **Chosen: shadcn under the existing part names.** shadcn files are
   hand-copied into `renderer/components/ui/`; the parts in
   `renderer/components/common/` keep their names and props and are rebuilt on
   them; screens import only `common/`. Old CSS moves into Tailwind's
   `components` layer and is deleted file by file as parts and sections move.
   Editors change little, and the styleguide rule (one entry per common part)
   holds throughout.

## Look

- Ground `meadow #c0d470` with a tiled tuft image; cards `cream #f6f0d8`;
  fills and dividers `sand #e3d8b2`; text and borders `bark #4a352a`; primary
  `amber #e9a53c` with an inset lower edge; dark chrome `dusk #1a2921`.
- Borders are hard 3px box-shadows with a 9px green drop edge under cards.
  Radius is 0. No soft shadows, no gradients.
- Jersey 15 for headings, numbers and large buttons; Nunito for text. Both are
  bundled (`@fontsource`), since the CSP allows no remote or `data:` fonts.
- Icons are 12 by 12 pixel fills, shown at 12, 24 or 36.
- Targets are 44px in navigation, 36 to 40 in cards. Focus is a 3px ring
  (`#25607f`; on dark chrome amber, inset).
- Small text on the meadow uses `muted-strong`; `muted` is for cream only
  (contrast).
- Tokens live in `renderer/theme/` as Tailwind theme variables; shadcn's
  semantic names exist only in that namespace.

## Shell

- Header: sidebar toggle, app name, breadcrumb, "Search commands" (opens the
  command palette), the "…" menu, update chip and pin (kept although the
  artboard omits them: the window is frameless), window controls.
- Sidebar, open (224px) or closed to icons (64px), remembered in the
  `sidebarOpen` setting: Home; Customise: Teas (with "N edited"), Pets,
  Themes; Gadget: Build, Device; at the foot Help and Settings.
- Footer: "Device plugged in by USB" when a matching port is present (not
  "Stopwatch": other boards share the USB id), "Last installed from this app:
  vX" when known, the save state, the art credit.
- Help is a route like Settings, with a deep link and F1.

## Home

- **Virtual gadget.** The round screen is the existing `ScreenPreview`, fed by
  a pure model of the timer and tea picker in `shared/gadget/`, held to the
  firmware source by tests (as `@tea-pet/screen`'s timer text is). A and B
  work, with the configured double-click and hold times and keyboard
  equivalents. Six moments jump the session: Waiting, Steeping, Nearly ready,
  Tea is ready, All done, Asleep. What the model does not simulate (the Start
  Menu, sound, vibration) is said in words, not faked. Dimming is a shade over
  the preview.
- **Changes card.** "Not on your gadget yet" lists each tea change with its old
  and new value and an undo; pet, theme and title changes are one line each
  with an Open link. With nothing changed: "No changes since your last install
  from this app" or "Compared with the original teas". **Build and install**
  reuses the Build and Device flows: the port is asked for on the click and
  held while building; progress is indeterminate until writing starts; without
  the build tools it offers "Set up building".
- **Teas card.** Tiles to choose a tea, a bar per steep, a stepper for the
  chosen steep and one for the water, "Try this steep", "Add a tea" (opens the
  Teas section). Steppers hold no limits; the checker's message is shown.
- **In use.** The pet and theme in use, each linking to its editor.

## Data added

- `firmware/installed.json` in the user data folder, written under the
  firmware lock when an install succeeds, by the app or by `tea-pet device
  install`. Main takes the version and content from its own files.
- `content:baseline` and `content:baseline-changed`, `flash:record-install`,
  and `tea-pet content changes`.
- `shared/edits/teaChanges.ts`: the change list between two `teas.yaml` texts.

## Sections

Each keeps its behaviour. Shared parts: PageHeader, SectionCard, Stepper,
ProgressBar, Hint, Notice. Teas is a list and a form with steep bars; Pets
keeps three tabs; Themes is two columns (screens and preview, then a panel);
Build is four cards with a dark log box; Device is source tiles, steps and
details; Settings loses Appearance.

## Left to the builder

The layout of each undrawn screen, the new pixel icons, and the wording of new
text (plain, sentence case).

## Not proven by this work

Installing from the app, the held port and the plugged-in indicator need a
device and a person. They stay pending in `TODO.md` until observed.
