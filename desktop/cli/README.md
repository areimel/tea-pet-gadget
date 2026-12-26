# The `tea-pet` command line

`pnpm build:electron` then `pnpm cli --help`. In the app it runs on the app's own
binary with `ELECTRON_RUN_AS_NODE=1`.

## Add a command

Put it in its group's file, `commands/<group>.ts` (or `commands/<group>/index.ts`
when it grows), and add it to `commands`. Nothing else changes: help, the guide,
the reference and the MCP tools are made from the declaration.

```ts
import { defineCommand, type Command } from "../command";

const remove = defineCommand({
  name: "tea remove",                       // first word must be in the group's `words` (registry.ts)
  summary: "Remove a tea.",
  args: [{ name: "tea", description: "The tea's name", required: true }],
  examples: ["tea-pet tea remove Sencha --yes"],
  changes: "content",                       // nothing | content | device | tools | firmware | settings | app | files
  destructive: true,                        // then call ctx.confirm
  // overwrites: true,                      // instead: may replace something; confirm only when it would
  run: async (ctx) => {
    const name = ctx.args.required("tea");
    await confirmed(ctx, `Remove ${name}?`);                        // from "../context"
    const { removeTea } = await import("./teaStore");                 // heavy imports go here
    return { removed: await removeTea(name) };                        // plain JSON data
  },
  text: (data) => `Removed ${data.removed}.`,  // optional; without it the data is printed as a list or table
});

export const commands: readonly Command[] = [remove];
```

A flag may also have `short` (one letter), `value` (what help calls its value, such as `folder`) and
`aliases` (other spellings that are accepted). `stdin: true` marks a flag whose value may be `-` (the text is then `stdin` over MCP). A command may have `aliases` too: whole names, such as a US
spelling, that run it without appearing in help or the guide.

`tea-pet help <command>` and `tea-pet <group> help` are built into `run.ts` and mean `--help`.

The guide's workflows (`guide/frame.ts`) name commands; `guide/build.ts` adds their usage lines and fails on a
name that does not exist.

## ctx (`command.ts`)

- `args`, `flags`: `string`, `required`, `number`, `boolean`, `list` by declared name
- `json`, `signal` (Ctrl+C), `onCleanup(fn)`, `onEvent(channel, fn)`
- `emitProgress({ message, ... })`, `confirm(question)`, `readInput(pathOrDash)`, `resolvePath`
- `stdout(text)`, `stderr(text)` (no newline added), `io` (raw streams)

`context.ts` also has `confirmed(ctx, question)`, which ends the command on a "no", and
`confirmReplace(ctx, files)` for files that are about to be written.

Fail by throwing from `errors.ts`: `usageError` (exit 2), `failed`, `notFound` (1),
`notValid` (3), `busy` (4). `notValid` and `failed` take details to show.

A cancel (Ctrl+C) ends a command with "Cancelled." and exit 130, and nothing is saved. Once a change is saved
(`checkAfter`), a cancel during the check does not hide it: the command reports its result and exits with 0,
and `check` has `ran: false`, `ok: null` and the reason "The check was cancelled.".

## Rules

- Never import `electron` or `renderer/`, not even indirectly (`tests/cli/boundary.test.ts`).
- Never call `process.exit`, `console.log` or write to `process.stdout`: use `ctx`.
- With `--json`, stdout is JSON lines only: check `ctx.json` before writing to it.
- Heavy imports (engine wiring, esptool, serial, canvas) go inside `run`.
- Messages are plain language in sentence case.
- `editDoc` (`doc.ts`) repeats its edit when another process saved in between: the edit must give the same
  answer when run again.
- A check that did not run has `ok: null`, not `true`.
- After a change is saved, check with `checkAfter` (`doc.ts`): a check that cannot run must not report the
  change as failed, or it is made twice.
- No limits, lists or coordinates copied from the Python validators.
- Tests call `runCli(argv, io)` (`run.ts`) with `--data-dir` on a temporary folder. Some engine services
  are kept after first use, so use one data folder per test file.
