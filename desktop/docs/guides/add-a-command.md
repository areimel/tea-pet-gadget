# Add a command (shortcut, menu item, palette entry)

A command is declared once as a `CommandSpec` (`shared/commands.ts`). From it the
app makes the keyboard shortcut, the native menu item, the tooltip hint, the
command palette entry and the `?` help.

| Field | Meaning |
| --- | --- |
| `id` | `<prefix>.<name>`; the prefix is `shell`, `go` or the app id |
| `label` | Sentence case, at most 60 characters |
| `group` | Heading in the menu, palette and help |
| `keys` | Plain keys the page handles; ignored while a text field has focus |
| `accelerator` | A chord the native menu handles, such as `CmdOrCtrl+S` |
| `outsideTextFields` | The page also handles the accelerator outside text fields (undo, redo) |
| `menu` / `palette` | `false` leaves it out |

## A section's command

1. Add it to `commands` in `renderer/apps/<id>/index.ts`; the id starts with `<id>.`.
2. Register the handler while the screen is mounted:
   `useCommandHandlers({ "teas.save": save })`. A command without a handler does
   nothing and is left out of the palette.
3. Tooltips use `useHint()`: never type the key into a label.
4. `tests/registry.test.ts` fails on duplicate ids, keys or accelerators.

Home's commands are in `renderer/home/homeDefinition.ts`, with the prefix
`home`.

## A shell command

Add it to `SHELL_COMMANDS` in `shared/commands.ts` and its handler in
`renderer/shell/useShellCommands.ts`. Both menus are built from the table
(`shared/menuModel.ts`). `go.<id>` commands come from the registry order.

## Checklist

- [ ] `pnpm typecheck && pnpm test`
- [ ] the key, the menu item, the palette and `?` all work
- [ ] it does nothing while a dialog is open
