# Add an IPC channel

**IPC** is how the sandboxed page asks the main process to do something it cannot
do itself (read a file, download, run a program) and how main sends news to the
page. Every channel is declared once, and both sides are typed from that.

Flow: `shared/ipc/<part>.ts` (declaration) -> `electron/preload.ts` (the bridge,
already generic) -> `electron/ipc/<part>.ts` (handler, checks every argument).

Channel names are `<part>:<verb-kebab>` (`content:set-active`). The prefix is the
part's name; the `app` part also holds `menu:`, `window:`, `log:` and `links:`
(`tests/ipc.test.ts`). Parts today: `app`, `data`, `settings`, `update`, `flash`,
`toolchain`, `content`, `build`.

| Kind | Declaration | Direction |
| --- | --- | --- |
| request | `invoke<[Args], Result>()` | page asks, main answers |
| push | `event<Payload>()` | main tells the page |
| file drop | `drop<Result>()` | page passes dropped `File` objects (no channel uses it today) |

## Add a channel to an existing part

1. `shared/ipc/<part>.ts`: add `"part:verb": invoke<[number], string>(),`. Put
   the types of arguments and results in the same file.
2. `electron/ipc/<part>.ts`, in `register()`:
   ```ts
   handle("part:verb", v.args(v.int(1, 100)), (n) => doTheWork(n));
   ```
   The checks are in `electron/ipc/validate.ts`: `v.none`, `v.args`, `v.string`,
   `v.line`, `v.int`, `v.bool`, `v.oneOf`, `v.nullable`, `v.bytes`, `v.array`,
   `v.is`, `v.object`. List one check per declared argument.
3. Call it: `await window.app.invoke("part:verb", 5)`. Errors arrive as
   `Error(message)`; show `errorMessage(e)`.
4. Push: declare `event<Payload>()`, call `emit("part:changed", payload)` from
   main (`electron/ipc/handle.ts`), and in the page use
   `useAppEvent("part:changed", (p) => ...)`.

## Add a new part

Do the same in a new `shared/ipc/<part>.ts` and `electron/ipc/<part>.ts`, then
add it to `IPC_PARTS` and the `IPC` spread in `shared/ipc/index.ts` and to the
list in `electron/ipc/index.ts`.

## Rules

- Never take a file path, a URL, a command or a program name from the page. Take
  an id or a key and look the real value up in main (`ContentId`, `links:open`).
- Put the work in `electron/features/`, with a pure part that does not import
  `electron`, and test that part.
- Results are plain data. Do not return paths.
- Only the main window's top frame may call a handler; `handle` enforces it.
- A request that a newer one replaces throws `supersededError()` from
  `shared/superseded.ts`. Check again after every `await`.
- Work that can outlive the window (a dialog, a download) checks `getWindow()`
  afterwards.

## Checklist

- [ ] `pnpm typecheck && pnpm test`
- [ ] a wrong argument is refused and the app carries on
- [ ] the page shows the loading and error states
