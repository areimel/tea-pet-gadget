# Add an app (a new section)

A section is a folder in `renderer/apps/` plus one entry in the registry. The
sidebar, the header's breadcrumb, the command palette, the `Ctrl/Cmd+1..9`
shortcuts and the Go menu are all made from that entry. Home and Help are not
sections. The example is `titles`; use your own id.

The id matches `^[a-z][a-z0-9-]{0,31}$`. It is also the prefix of the section's
command ids.

## Files to touch

| File | What |
| --- | --- |
| `renderer/apps/titles/index.ts` | the `AppDefinition` |
| `renderer/apps/titles/TitlesApp.tsx` | the screen, default export |
| `renderer/apps/titles/titlesModel.ts` | pure logic |
| `tests/apps/titlesModel.test.ts` | its tests |
| `renderer/components/common/Icon.tsx` | one path in `PATHS` |
| `renderer/help/helpContent.ts` | an entry in `SECTION_HELP` |
| `renderer/apps/registry.ts` | an import and an entry in `BASE_APPS` |
| `tests/registry.test.ts` | the expected id list |

## Steps

1. **Definition.** Copy `renderer/apps/teas/index.ts`:
   `id`, `group` (the sidebar heading: `customise` or `gadget`), `name`, `icon`
   (a key of `PATHS`), `summary` (what the section is for), `component: lazy(() => import("./TitlesApp"))` and
   optional `commands`.
2. **Icon.** One `d` string of filled 1-unit rects on a 12 by 12 grid.
3. **Screen.** The root is `<div className="app-root titles">`. Use
   `renderer/components/common/*` first (never `components/ui/`), Tailwind
   classes for layout and only the tokens in `renderer/theme/` for colours.
   An editor of firmware content uses `useContentDoc` and `EditorFrame`
   (`renderer/content/README.md`), with `save`, `undo` and `redo` commands.
4. **Shell hooks** (`renderer/shell/ShellContext`): `useShell()` (`toast`,
   `confirm`, `navigate`), `useTitleInfo`, `useCommandHandlers`,
   `useNavigationGuard` for unsaved work.
5. **Commands.** See `add-a-command.md`.
6. **Registry.** Add to `BASE_APPS`. Order is the sidebar's order and the
   `Ctrl/Cmd` number; dev-only apps are in `DEV_APPS` and are left out of release
   builds.
7. **Tests and Help.** Add the id to `tests/registry.test.ts` and the name to
   `DEMOS` in `e2e/app.ts`. Add its entry to `SECTION_HELP` in the same place
   (`tests/helpContent.test.ts` checks it).
8. **Main-process work:** `add-an-ipc-channel.md`. A new common component needs
   a styleguide sheet (`styleguide.md`).

## Checklist

- [ ] `pnpm typecheck && pnpm test`
- [ ] `pnpm dev`: it shows in the sidebar and opens from the palette
- [ ] empty, loading and error states say what happened and what to do
- [ ] it reads well with the sidebar open and closed
