// What a command is. One command is one object; help, the guide, the reference and the MCP tools are all made
// from it. See README.md in this folder.
import type { EventChannel, PayloadOf } from "../shared/ipc";

export type ValueType = "string" | "boolean" | "number";

export interface ArgSpec {
  /** Shown as <name> in help; the key in ctx.args. */
  name: string;
  description: string;
  required?: boolean;
  /** Takes every remaining word. Only the last argument may set it. */
  variadic?: boolean;
  type?: "string" | "number";
  choices?: readonly string[];
}

export interface FlagSpec {
  /** Without the dashes: "data-source" is typed as --data-source. */
  name: string;
  type: ValueType;
  description: string;
  default?: string | boolean | number;
  choices?: readonly string[];
  required?: boolean;
  /** One letter that does the same: "y" for -y. */
  short?: string;
  /** What help calls the value, as in --data-dir <folder>. Left out, the type. */
  value?: string;
  /** Other spellings that are accepted, without the dashes. */
  aliases?: readonly string[];
  /** The value may be "-", for text on standard input. Over MCP the text itself is given, as `stdin`. */
  stdin?: boolean;
}

/** What a command changes: the person's content, the device, the tools, the built or saved firmware, the app or
 * its settings, or only a file the person names. */
export type Changes = "nothing" | "content" | "device" | "tools" | "firmware" | "settings" | "app" | "files";

/** Parsed arguments or flags, read by declared name. */
export interface Input {
  /** The value as text, or undefined when it was not given and has no default. */
  string(name: string): string | undefined;
  /** As `string`, but a usage error when it is missing. */
  required(name: string): string;
  number(name: string): number | undefined;
  boolean(name: string): boolean;
  /** Every value of a variadic argument. */
  list(name: string): string[];
}

/** One step of a long task. `message` is what a person sees; the other fields are for --json. */
export type Progress = { message?: string } & Record<string, unknown>;

export type Io = {
  stdin: NodeJS.ReadableStream & { isTTY?: boolean };
  stdout: NodeJS.WritableStream & { isTTY?: boolean };
  stderr: NodeJS.WritableStream & { isTTY?: boolean };
  env: Readonly<Record<string, string | undefined>>;
  cwd: string;
};

export interface Wording {
  /** A whole sentence: how to say yes. */
  goAhead: string;
  /** Where the revision to give comes from. */
  revision: string;
}

export interface CommandContext {
  args: Input;
  flags: Input;
  /** --json was given: stdout carries JSON lines only, so write nothing else to it. */
  json: boolean;
  /** Aborted by Ctrl+C. Pass it to anything that can be cancelled. */
  signal: AbortSignal;
  emitProgress(progress: Progress): void;
  /** Listens to the engine's events (build log lines, progress) until the command ends; returns "stop". */
  onEvent<E extends EventChannel>(event: E, fn: (payload: PayloadOf<E>) => void): () => void;
  /** True with --yes; asks in a terminal; otherwise a usage error that says to pass --yes. */
  confirm(question: string): Promise<boolean>;
  /** How this caller gives things, for a message that says what to do next. */
  wording: Wording;
  /** The text of a file, or of standard input for "-". */
  readInput(pathOrDash: string): Promise<string>;
  /** A path the person typed, made absolute against the folder they are in. */
  resolvePath(path: string): string;
  /** Raw text, no newline added. */
  stdout(text: string): void;
  stderr(text: string): void;
  /** Awaited before the program ends, also after Ctrl+C, last added first. */
  onCleanup(fn: () => unknown): void;
  /** The raw streams and environment, for a command that serves over them (mcp). */
  io: Io;
}

export interface Command<T = unknown> {
  /** The words that run it: "tea add". */
  name: string;
  /** Other spellings of the whole name that are accepted; the first word must be the group's. */
  aliases?: readonly string[];
  /** One sentence. */
  summary: string;
  details?: string;
  args?: readonly ArgSpec[];
  flags?: readonly FlagSpec[];
  /** Full command lines, such as "tea-pet tea list". */
  examples: readonly string[];
  changes: Changes;
  /** Deletes, overwrites or writes to the device: call ctx.confirm before doing it. */
  destructive?: boolean;
  /** May replace something (a file the person names, their own copy of an item): call ctx.confirm only when it would. */
  overwrites?: boolean;
  longRunning?: boolean;
  /** Returns plain JSON data; throw a CliError (errors.ts) to fail. */
  run(ctx: CommandContext): Promise<T>;
  /** The human form of the data. Left out, a generic renderer is used (output.ts). */
  text?(data: T): string;
}

export const defineCommand = <T>(command: Command<T>): Command<T> => command;
