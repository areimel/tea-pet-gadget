# Add a command to `tea-pet`

`tea-pet` is the app's command line (`cli/`). A command is declared once; help,
`tea-pet guide`, the MCP tools and the website's reference are made from the
declaration. A new app feature (an IPC channel) gets the matching command in the
same change; channels about the window are left out.

Shortcuts, menu items and palette entries are a different thing:
[add-a-command.md](add-a-command.md).

## Steps

1. Find what the app's handler does (`electron/ipc/<part>.ts`) and call the same
   function in `electron/features/` or `shared/`. If the logic is in the handler
   or in `renderer/`, move it there first: `cli/` cannot import either, and a
   copy would drift. Folders and events come from `host()`, not from `app`.
2. Declare it with `defineCommand` in its group's file, `cli/commands/<group>.ts`
   or a file in `cli/commands/<group>/`, and add it to `commands`. A new group, or
   a new first word, also goes in `cli/registry.ts`. The example is in
   [../../cli/README.md](../../cli/README.md).

   | Field | Meaning |
   | --- | --- |
   | `name` | The words that run it: `tea add` |
   | `summary`, `details` | One sentence; more if needed |
   | `args`, `flags` | Name, type, description, `required`, `choices` |
   | `examples` | Full command lines |
   | `changes` | What it modifies (`Changes` in `command.ts`) |
   | `destructive` | Deletes, overwrites or acts on the device: always confirms |
   | `overwrites` | Writes a file the person names: confirms if it is there |
   | `longRunning` | Can take minutes |
   | `run`, `text` | Returns plain JSON data; its human form |

3. In `run`: read arguments from `ctx`, import heavy modules (engine wiring,
   esptool, serial, canvas) there, call `useEngine` or `store` before touching
   content, tools or builds, send steps to `ctx.emitProgress`, pass `ctx.signal`
   to what can be cancelled and register clean-up with `ctx.onCleanup`.
4. Fail by throwing from `cli/errors.ts`: `usageError` (exit 2), `failed` and
   `notFound` (1), `notValid` (3), `busy` (4), `cancelled` (130).
5. If `destructive`, call `ctx.confirm` before doing anything. It passes with
   `--yes`, asks in a terminal and otherwise stops. A content change is saved even
   when the check then finds problems: return them (`cli/doc.ts`).
6. Test it in `tests/cli/` with `runCli` on a temporary `--data-dir`, one folder
   per test file. No network, serial port or long process.
7. `pnpm docs:cli`, and commit `web/src/content/cli-reference.json` and
   `web/public/llms.txt`.

## Checklist

- [ ] `pnpm typecheck && pnpm test && pnpm build:electron && pnpm test:cli`
- [ ] `tea-pet <name> --help` reads well, in plain words
- [ ] `--json` gives data, and a failure gives the right exit code
- [ ] no limit, list or coordinate copied from the Python validators
