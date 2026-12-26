// Builds the ctx a command runs with.
import { access, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { Readable } from "node:stream";
import { finished } from "node:stream/promises";
import type { Command, CommandContext, Input, Io, Wording } from "./command";
import type { Parsed, Value } from "./args";
import { onEvent } from "./events";
import { cancelled, failed, usageError } from "./errors";
import { progressLine, progressText, terminalSafe, writerFor } from "./output";

function input(values: Record<string, Value>, declared: readonly { name: string }[], wrap: (name: string) => string): Input {
  const get = (name: string): Value | undefined => {
    if (!declared.some((d) => d.name === name)) throw new Error(`'${name}' is not declared by this command`);
    return values[name];
  };
  const string = (name: string): string | undefined => {
    const v = get(name);
    return v === undefined ? undefined : String(v);
  };
  return {
    string,
    required: (name) => {
      const v = string(name);
      if (v === undefined) throw usageError(`This needs ${wrap(name)}.`);
      return v;
    },
    number: (name) => {
      const v = string(name);
      if (v === undefined) return undefined;
      const n = Number(v);
      if (v.trim() === "" || !Number.isFinite(n)) throw usageError(`${wrap(name)} must be a number, not '${v}'.`);
      return n;
    },
    boolean: (name) => get(name) === true,
    list: (name) => {
      const v = get(name);
      return v === undefined ? [] : Array.isArray(v) ? v.map(String) : [String(v)];
    },
  };
}

/** Everything on a stream. Ctrl+C stops the reading and closes the stream, so nothing holds the program open. */
async function readStream(stream: NodeJS.ReadableStream, signal: AbortSignal): Promise<string> {
  const parts: Buffer[] = [];
  const keep = (chunk: Buffer | string): void => { parts.push(Buffer.from(chunk)); };
  stream.on("data", keep);
  try {
    await finished(stream as Readable, { signal, writable: false });
  } catch (e) {
    if (!signal.aborted) throw e;
    (stream as Readable).destroy();
    throw cancelled();
  } finally {
    stream.off("data", keep);
  }
  return Buffer.concat(parts).toString("utf8");
}

/** `ctx.confirm`, where a "no" ends the command. */
export async function confirmed(ctx: Pick<CommandContext, "confirm">, question: string): Promise<void> {
  if (!(await ctx.confirm(question))) throw cancelled();
}

/** For a command that writes the files named: one question when some of them are already there. */
export async function confirmReplace(ctx: Pick<CommandContext, "confirm">, files: readonly string[]): Promise<void> {
  const taken: string[] = [];
  for (const file of files) if (await access(file).then(() => true, () => false)) taken.push(file);
  if (taken.length === 0) return;
  const [first] = taken as [string];
  await confirmed(ctx, `Replace ${taken.length === 1 ? `the file ${first}` : `${taken.length} files in ${dirname(first)}`}?`);
}

export interface CleanupList {
  add(fn: () => unknown): void;
  /** Runs what was added so far, last first, each once. */
  run(): Promise<void>;
}

export function cleanupList(onError: (e: unknown) => void): CleanupList {
  const list: (() => unknown)[] = [];
  return {
    add: (fn) => { list.push(fn); },
    run: async () => {
      for (let fn = list.pop(); fn; fn = list.pop()) {
        try { await fn(); } catch (e) { onError(e); }
      }
    },
  };
}

/** Who runs the command: typed, unless the MCP server says it is calling for an assistant. */
export type Caller = { mcp?: boolean };

const TYPED: Wording = { goAhead: "Add --yes to go ahead.", revision: "--revision from 'content show --json'" };
const OVER_MCP: Wording = {
  goAhead: "Ask the person, then call it again with yes: true.",
  revision: "revision from content_show",
};

export type ContextOptions = {
  command: Command;
  parsed: Parsed;
  io: Io & Caller;
  controller: AbortController;
  cleanups: CleanupList;
};

export function createContext({ command, parsed, io, controller, cleanups }: ContextOptions): CommandContext {
  const { globals } = parsed;
  const stdout = writerFor(io.stdout);
  const stderr = writerFor(io.stderr);
  const wording = io.mcp ? OVER_MCP : TYPED;

  async function confirm(question: string): Promise<boolean> {
    if (globals.yes) return true;
    if (!io.stdin.isTTY || !io.stderr.isTTY) {
      throw usageError(`${question} ${wording.goAhead}`);
    }
    const { createInterface } = await import("node:readline/promises");
    const lines = createInterface({ input: io.stdin, output: io.stderr });
    lines.on("SIGINT", () => controller.abort());
    // Ctrl+D closes the input without an answer, which `question` alone would wait on for ever: that is a no.
    const closed = new AbortController();
    lines.once("close", () => closed.abort());
    try {
      const signal = AbortSignal.any([controller.signal, closed.signal]);
      const answer = await lines.question(`${terminalSafe(question)} [y/N] `, { signal });
      return /^y(es)?$/i.test(answer.trim());
    } catch (e) {
      if (closed.signal.aborted && !controller.signal.aborted) return false;
      throw e;
    } finally {
      lines.close();
    }
  }

  return {
    args: input(parsed.args, command.args ?? [], (n) => `<${n}>`),
    flags: input(parsed.flags, command.flags ?? [], (n) => `--${n}`),
    json: globals.json,
    signal: controller.signal,
    emitProgress: (progress) => {
      if (globals.json) stdout(`${progressLine(progress)}\n`);
      else stderr(`${progressText(progress)}\n`);
    },
    confirm,
    wording,
    readInput: async (path) => {
      if (path === "-") return readStream(io.stdin, controller.signal);
      try {
        return await readFile(resolve(io.cwd, path), "utf8");
      } catch {
        throw failed(`The file ${path} could not be read.`);
      }
    },
    resolvePath: (path) => resolve(io.cwd, path),
    stdout,
    stderr,
    onCleanup: cleanups.add,
    onEvent: (event, fn) => {
      const off = onEvent(event, fn);
      cleanups.add(off);
      return off;
    },
    io,
  };
}
