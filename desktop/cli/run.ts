// Runs one command line. Touches no process globals but the ones in `io`, so tests and the MCP server can call it.
import { leadingWords, matchCommand, parseCommand, parseGlobals, suggest } from "./args";
import type { Command, Io } from "./command";
import { cleanupList, createContext } from "./context";
import { EXIT, cancelled, toCliError, usageError } from "./errors";
import { setHost } from "../electron/features/host";
import { PROGRAM, commandHelp, describe, describeCommands, listHelp } from "./help";
import { nodeHost } from "./host";
import { errorLine, okLine, renderText, writerFor } from "./output";
import { GROUPS, type Group } from "./registry";

export type CliIo = Io & {
  /** Aborted to cancel the command, as by Ctrl+C. */
  signal?: AbortSignal;
  /** For tests. */
  registry?: readonly Group[];
};

/** How long a cancelled command gets to finish after its cleanups. */
const WIND_DOWN_MS = 10_000;

async function find(argv: readonly string[], groups: readonly Group[]) {
  const first = leadingWords(argv)[0]?.word;
  const group = groups.find((g) => first !== undefined && g.words.includes(first));
  if (!group) return null;
  const commands = await group.load();
  const match = matchCommand(argv, commands.map((c) => c.name));
  return match && { group, command: commands.find((c) => c.name === match.name) as Command, rest: match.rest };
}

/** The command line names no command: the help asked for, or what is wrong. */
async function noCommand(argv: readonly string[], groups: readonly Group[]): Promise<string> {
  const globals = parseGlobals(argv);
  const typed = leadingWords(argv).map((w) => w.word).join(" ");
  const docs = await describeCommands(groups);
  if (!typed) return listHelp(docs);
  if (docs.some((d) => d.name.startsWith(`${typed} `))) {
    if (globals.help) return listHelp(docs, typed);
    throw usageError(`'${typed}' needs another word after it. Run '${PROGRAM} ${typed} --help' to see them.`);
  }
  const near = suggest(typed, docs.map((d) => d.name));
  throw usageError(`Unknown command '${typed}'.${near ? ` Did you mean '${near}'?` : ""} Run '${PROGRAM} --help' to see them all.`);
}

async function execute(command: Command, run: Promise<unknown>, signal: AbortSignal, windDown: () => Promise<void>): Promise<unknown> {
  let onAbort = (): void => undefined;
  const aborted = new Promise<"aborted">((resolve) => {
    onAbort = () => resolve("aborted");
    signal.addEventListener("abort", onAbort, { once: true });
  });
  try {
    const first = await Promise.race([run.then((data) => ({ data })), aborted]);
    if (first !== "aborted" && !signal.aborted) return first.data;
    await windDown();
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      run.catch(() => undefined),
      new Promise<void>((resolve) => { timer = setTimeout(resolve, WIND_DOWN_MS); }),
    ]);
    clearTimeout(timer);
    throw cancelled();
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}

/** Returns the exit code; never ends the process. */
export async function runCli(argv: readonly string[], io: CliIo): Promise<number> {
  const groups = io.registry ?? GROUPS;
  const end = argv.indexOf("--");
  const before = end < 0 ? argv : argv.slice(0, end);
  const json = before.includes("--json");
  const verbose = before.includes("--verbose");
  const [toOut, toErr] = [writerFor(io.stdout), writerFor(io.stderr)];
  const out = (text: string): void => { toOut(`${text}\n`); };
  const err = (text: string): void => { toErr(`${text}\n`); };
  const controller = new AbortController();
  const forward = (): void => controller.abort();
  if (io.signal?.aborted) forward();
  io.signal?.addEventListener("abort", forward, { once: true });
  const cleanups = cleanupList((e) => { if (verbose) err(`Cleaning up failed: ${toCliError(e).message}`); });
  let name = "";
  try {
    // `tea-pet --version` is the version command.
    const words = leadingWords(argv);
    const line = words.length === 0 && before.includes("--version") ? ["version", ...argv] : argv;
    const found = await find(line, groups);
    if (!found) {
      const text = await noCommand(line, groups);
      out(json ? okLine({ help: text }) : text);
      return EXIT.ok;
    }
    const { command, group } = found;
    name = command.name;
    const parsed = parseCommand(command, found.rest);
    if (parsed.globals.help) {
      const doc = describe(command, group);
      out(json ? okLine(doc) : commandHelp(doc));
      return EXIT.ok;
    }
    setHost(nodeHost({
      dataDir: parsed.globals.dataDir, verbose: parsed.globals.verbose, env: io.env, cwd: io.cwd, echo: err,
    }));
    if (controller.signal.aborted) throw cancelled();
    const ctx = createContext({ command, parsed, io, controller, cleanups });
    const data = await execute(command, Promise.resolve().then(() => command.run(ctx)), controller.signal, cleanups.run);
    await cleanups.run();
    if (parsed.globals.json) out(okLine(data));
    else {
      const text = command.text ? command.text(data) : renderText(data);
      if (text) out(text);
    }
    return EXIT.ok;
  } catch (e) {
    await cleanups.run();
    const failure = controller.signal.aborted ? cancelled() : toCliError(e);
    if (json) out(errorLine(failure));
    else {
      err(failure.message);
      if (failure.details !== undefined) err(renderText(failure.details));
      if (failure.code === "usage" && name) err(`Run '${PROGRAM} ${name} --help' for how to use it.`);
    }
    if (verbose && e instanceof Error && e.stack) err(e.stack);
    return failure.exitCode;
  } finally {
    io.signal?.removeEventListener("abort", forward);
  }
}
