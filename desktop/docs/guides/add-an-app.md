# Add an app (a new section)

A section is a folder in `renderer/apps/` plus one entry in the registry. The
home menu, the side rail, the title block, the command palette, the
`Ctrl/Cmd+1..9` shortcuts and the Go menu are all made from that entry. The
example is `titles`; use your own id.

The id matches `^[a-z][a-z0-9-]{0,31}$`. It is also the prefix of the section's
command ids and CSS classes.

## Files to touch

| File | What |
| --- | --- |
| `renderer/apps/titles/index.ts` | the `AppDefinition` |
| `renderer/apps/titles/TitlesApp.tsx` | the screen, default export |
| `renderer/apps/titles/titles.css` | styles, classes prefixed `titles-` |
| `renderer/apps/titles/titlesModel.ts` | pure logic |
| `tests/apps/titlesModel.test.ts` | its tests |
| `renderer/components/common/Icon.tsx` | one path in `PATHS` |
| `renderer/apps/registry.ts` | an import and an entry in `BASE_APPS` |
| `tests/registry.test.ts` | the expected id list |

## Steps

1. **Definition.** Copy `renderer/apps/teas/index.ts`:
   `id`, `name`, `icon` (a key of `PATHS`), `summary` (the line on the home
   menu, in plain words), `component: lazy(() => import("./TitlesApp"))` and
   optional `commands`.
2. **Icon.** One `d` string on a 24 by 24 grid with a 3 px margin, stroke only.
3. **Screen.** The root is `<div className="app-root titles">`. Use
   `renderer/components/common/*` first and only theme tokens for colours.
   An editor of firmware content uses `useContentDoc` and `EditorFrame`
   (`renderer/content/README.md`), with `save`, `undo` and `redo` commands.
4. **Shell hooks** (`renderer/shell/ShellContext`): `useShell()` (`toast`,
   `confirm`, `navigate`), `useTitleInfo`, `useCommandHandlers`,
   `useNavigationGuard` for unsaved work.
5. **Commands.** See `add-a-command.md`.
6. **Registry.** Append to `BASE_APPS`. Order is the number on the home menu;
   dev-only sheets are in `DEV_APPS` and are left out of release builds.
7. **Tests.** Add the id to `tests/registry.test.ts`, and the name to `DEMOS` in
   `e2e/app.ts`.
8. **Main-process work:** `add-an-ipc-channel.md`. A new common component needs
   a styleguide sheet (`styleguide.md`).

## Checklist

- [ ] `pnpm typecheck && pnpm test`
- [ ] `pnpm dev`: it shows on the home menu and rail and opens from the palette
- [ ] empty, loading and error states say what happened and what to do
- [ ] it reads well in light and dark
