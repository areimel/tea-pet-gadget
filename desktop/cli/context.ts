// Builds the ctx a command runs with.
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Command, CommandContext, Input, Io } from "./command";
import type { Parsed, Value } from "./args";
import { onEvent } from "./events";
import { failed, usageError } from "./errors";
import { progressLine, progressText } from "./output";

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

async function readStream(stream: NodeJS.ReadableStream): Promise<string> {
  const parts: Buffer[] = [];
  for await (const chunk of stream) parts.push(Buffer.from(chunk as Buffer | string));
  return Buffer.concat(parts).toString("utf8");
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

export type ContextOptions = {
  command: Command;
  parsed: Parsed;
  io: Io;
  controller: AbortController;
  cleanups: CleanupList;
};

export function createContext({ command, parsed, io, controller, cleanups }: ContextOptions): CommandContext {
  const { globals } = parsed;
  const stdout = (text: string): void => { io.stdout.write(text); };
  const stderr = (text: string): void => { io.stderr.write(text); };

  async function confirm(question: string): Promise<boolean> {
    if (globals.yes) return true;
    if (!io.stdin.isTTY || !io.stderr.isTTY) {
      throw usageError(`${question} Add --yes to go ahead.`);
    }
    const { createInterface } = await import("node:readline/promises");
    const lines = createInterface({ input: io.stdin, output: io.stderr });
    lines.on("SIGINT", () => controller.abort());
    try {
      const answer = await lines.question(`${question} [y/N] `, { signal: controller.signal });
      return /^y(es)?$/i.test(answer.trim());
    } finally {
      lines.close();
    }
  }

  return {
    args: input(parsed.args, command.args ?? [], (n) => `<${n}>`),
    flags: input(parsed.flags, command.flags ?? [], (n) => `--${n}`),
    json: globals.json,
    yes: globals.yes,
    signal: controller.signal,
    emitProgress: (progress) => {
      if (globals.json) stdout(`${progressLine(progress)}\n`);
      else stderr(`${progressText(progress)}\n`);
    },
    confirm,
    readInput: async (path) => {
      if (path === "-") return readStream(io.stdin);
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
