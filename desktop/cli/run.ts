// Runs one command line. Touches no process globals but the ones in `io`, so tests and the MCP server can call it.
import { leadingWords, matchCommand, parseCommand, parseGlobals } from "./args";
import type { Command, Io } from "./command";
import { cleanupList, createContext } from "./context";
import { EXIT, cancelled, reportsDespiteCancel, toCliError, usageError } from "./errors";
import { setHost } from "../electron/features/host";
import { PROGRAM, type CommandDoc, commandHelp, describe, describeCommands, listHelp } from "./help";
import { nodeHost } from "./host";
import { errorLine, okLine, renderText, writerFor } from "./output";
import { GROUPS, type Group } from "./registry";
import { guessCommand } from "./suggest";

export type CliIo = Io & {
  /** Aborted to cancel the command, as by Ctrl+C. */
  signal?: AbortSignal;
  /** For tests. */
  registry?: readonly Group[];
};

/** How long a cancelled command gets to finish after its cleanups. */
const WIND_DOWN_MS = 10_000;

const spellings = (c: Pick<Command, "name" | "aliases">): string[] => [c.name, ...(c.aliases ?? [])];

async function find(argv: readonly string[], groups: readonly Group[]) {
  const first = leadingWords(argv)[0]?.word;
  const group = groups.find((g) => first !== undefined && g.words.includes(first));
  if (!group) return null;
  const commands = await group.load();
  const match = matchCommand(argv, commands.flatMap(spellings));
  return match && { group, command: commands.find((c) => spellings(c).includes(match.name)) as Command, rest: match.rest };
}

/** The command whose name, or another spelling of it, goes on after these words. */
const longer = (docs: readonly CommandDoc[], start: string): { doc: CommandDoc; spelled: string } | undefined =>
  docs.flatMap((doc) => spellings(doc).map((spelled) => ({ doc, spelled }))).find((c) => c.spelled.startsWith(`${start} `));

/** `help [command...]` and `<group> help` are other ways to write --help. */
async function helpSpelling(argv: readonly string[], groups: readonly Group[]): Promise<readonly string[]> {
  const words = leadingWords(argv);
  let at = words[0]?.word === "help" ? words[0].at : -1;
  const last = words.at(-1);
  if (at < 0 && words.length > 1 && last?.word === "help") {
    // After a whole command with nothing under it, "help" is that command's argument.
    const start = words.slice(0, -1).map((w) => w.word).join(" ");
    if (longer(await describeCommands(groups), start)) at = last.at;
  }
  return at < 0 ? argv : ["--help", ...argv.filter((_, i) => i !== at)];
}

/** The command line names no command: the help asked for, or what is wrong. */
async function noCommand(argv: readonly string[], groups: readonly Group[]): Promise<string> {
  const words = leadingWords(argv).map((w) => w.word);
  const docs = await describeCommands(groups);
  if (words.length === 0) {
    parseGlobals(argv);                             // says which option is unknown
    return listHelp(docs);
  }
  const typed = words.join(" ");
  const group = longer(docs, typed);
  if (group) {
    if (parseGlobals(argv).help) return listHelp(docs, group.doc.name.split(" ").slice(0, words.length).join(" "));
    throw usageError(`'${typed}' needs another word after it. Run '${PROGRAM} ${typed} --help' to see them.`);
  }
  const guess = guessCommand(words, docs.flatMap(spellings));
  throw usageError(`Unknown command '${guess.typed}'.${guess.meant ? ` Did you mean '${guess.meant}'?` : ""} Run '${PROGRAM} --help' to see them all.`);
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
    const late = await Promise.race([
      run.then((data) => ({ data }), () => undefined),
      new Promise<undefined>((resolve) => { timer = setTimeout(() => resolve(undefined), WIND_DOWN_MS); }),
    ]);
    clearTimeout(timer);
    // A change that is already saved is reported, or the person would make it a second time.
    if (late && reportsDespiteCancel(signal)) return late.data;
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
  let dataDir: string | undefined;
  try {
    // `tea-pet --version` is the version command.
    const words = leadingWords(argv);
    const asked = words.length === 0 && before.includes("--version") ? ["version", ...argv] : argv;
    const line = await helpSpelling(asked, groups);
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
    if (parsed.globals.version && name !== "version") {
      throw usageError(`--version goes on its own: run '${PROGRAM} --version'.`);
    }
    const host = nodeHost({
      dataDir: parsed.globals.dataDir, verbose: parsed.globals.verbose, env: io.env, cwd: io.cwd, echo: err,
    });
    dataDir = host.userData;
    setHost(host);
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
    const failure = toCliError(controller.signal.aborted ? cancelled() : e, dataDir);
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
