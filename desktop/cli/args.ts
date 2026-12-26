// Pure: the command line's words into a command name, global options, arguments and flags.
import { parseArgs } from "node:util";
import type { ArgSpec, FlagSpec } from "./command";
import { usageError } from "./errors";
import { closestOption } from "./suggest";

export const GLOBAL_FLAGS: readonly FlagSpec[] = [
  { name: "json", type: "boolean", description: "Print the result as one line of JSON" },
  { name: "data-dir", type: "string", value: "folder", description: "Use another data folder" },
  { name: "yes", type: "boolean", short: "y", description: "Do not ask before deleting or overwriting" },
  { name: "verbose", type: "boolean", description: "Show warnings and error details" },
  { name: "help", type: "boolean", short: "h", description: "Show how to use a command" },
  { name: "version", type: "boolean", description: "Show the version" },
];

export interface Globals {
  json: boolean;
  dataDir: string | undefined;
  yes: boolean;
  verbose: boolean;
  help: boolean;
  version: boolean;
}

/** The leading words of the command line (global options skipped), with their positions in argv. */
export function leadingWords(argv: readonly string[]): { word: string; at: number }[] {
  const words: { word: string; at: number }[] = [];
  for (let at = 0; at < argv.length; at++) {
    const token = argv[at];
    if (!token.startsWith("-")) { words.push({ word: token, at }); continue; }
    const flag = GLOBAL_FLAGS.find((f) => token === `--${f.name}` || token === `-${f.short}` || token.startsWith(`--${f.name}=`));
    if (!flag) break;
    if (flag.type === "string" && !token.includes("=")) at++;
  }
  return words;
}

/** The longest command name the leading words start with, and argv without those words. */
export function matchCommand(argv: readonly string[], names: readonly string[]): { name: string; rest: string[] } | null {
  const words = leadingWords(argv);
  for (let n = words.length; n > 0; n--) {
    const name = words.slice(0, n).map((w) => w.word).join(" ");
    if (!names.includes(name)) continue;
    const used = new Set(words.slice(0, n).map((w) => w.at));
    return { name, rest: argv.filter((_, i) => !used.has(i)) };
  }
  return null;
}

export type Value = string | number | boolean | string[] | number[];
export interface Parsed { globals: Globals; args: Record<string, Value>; flags: Record<string, Value> }

// parseArgs reads "-5" as an option; a negative number is hidden from it and restored afterwards.
const HIDDEN = "\u0000";
const hide = (token: string): string => (/^-\.?\d/.test(token) ? HIDDEN + token : token);
const show = (token: string): string => (token.startsWith(HIDDEN) ? token.slice(1) : token);

function toNumber(text: string, label: string): number {
  const n = Number(text);
  if (text.trim() === "" || !Number.isFinite(n)) throw usageError(`${label} must be a number, not '${text}'.`);
  return n;
}

function coerce(text: string, spec: { type?: string; choices?: readonly string[] }, label: string): string | number {
  if (spec.choices && !spec.choices.includes(text)) throw usageError(`${label} must be one of: ${spec.choices.join(", ")}. It was '${text}'.`);
  return spec.type === "number" ? toNumber(text, label) : text;
}

function readOptions(argv: readonly string[], specs: readonly FlagSpec[]) {
  const options = Object.fromEntries(specs.flatMap((f) => [f.name, ...(f.aliases ?? [])].map((name) => [name, {
    type: f.type === "boolean" ? "boolean" as const : "string" as const, ...(f.short && name === f.name ? { short: f.short } : {}),
  }])));
  const { tokens } = parseArgs({ args: argv.map(hide), options, strict: false, allowPositionals: true, tokens: true });
  const given: Record<string, string | boolean> = {};
  const positionals: string[] = [];
  for (const token of tokens) {
    if (token.kind === "positional") positionals.push(show(token.value));
    if (token.kind !== "option") continue;
    const spec = specs.find((f) => f.name === token.name || f.aliases?.includes(token.name));
    if (!spec) {
      const meant = token.rawName.startsWith("--") ? closestOption(token.name, specs.map((f) => f.name)) : undefined;
      throw usageError(`Unknown option '${token.rawName}'.${meant ? ` Did you mean --${meant}?` : ""}`);
    }
    if (spec.type === "boolean") {
      if (token.value !== undefined) throw usageError(`${token.rawName} does not take a value.`);
      given[spec.name] = true;
      continue;
    }
    // A lone "-" is a value (standard input); anything else starting with "-" is the next option.
    if (token.value === undefined || (!token.inlineValue && token.value !== "-" && token.value.startsWith("-"))) {
      throw usageError(`${token.rawName} needs a value.`);
    }
    given[spec.name] = show(token.value);
  }
  return { given, positionals };
}

function readGlobals(given: Record<string, string | boolean>): Globals {
  return {
    json: given.json === true,
    dataDir: typeof given["data-dir"] === "string" ? given["data-dir"] : undefined,
    yes: given.yes === true,
    verbose: given.verbose === true,
    help: given.help === true,
    version: given.version === true,
  };
}

/** Global options only, for a command line that names no command. */
export function parseGlobals(argv: readonly string[]): Globals {
  return readGlobals(readOptions(argv, GLOBAL_FLAGS).given);
}

/** `rest` is argv without the command's words. With --help, missing arguments are not an error. */
export function parseCommand(
  command: { name: string; args?: readonly ArgSpec[]; flags?: readonly FlagSpec[] }, rest: readonly string[],
): Parsed {
  const own = command.flags ?? [];
  const { given, positionals } = readOptions(rest, [...GLOBAL_FLAGS, ...own]);
  const globals = readGlobals(given);
  const args: Record<string, Value> = {};
  const flags: Record<string, Value> = {};
  if (globals.help) return { globals, args, flags };
  for (const flag of own) {
    const raw = given[flag.name];
    if (typeof raw === "string") flags[flag.name] = coerce(raw, flag, `--${flag.name}`);
    else if (raw === true) flags[flag.name] = true;
    else if (flag.default !== undefined) flags[flag.name] = flag.default;
    else if (flag.required) throw usageError(`'${command.name}' needs --${flag.name}.`);
  }
  const left = [...positionals];
  for (const arg of command.args ?? []) {
    if (left.length === 0) {
      if (arg.required) throw usageError(`'${command.name}' needs <${arg.name}>.`);
      continue;
    }
    const take = arg.variadic ? left.splice(0) : left.splice(0, 1);
    const values = take.map((text) => coerce(text, arg, `<${arg.name}>`));
    args[arg.name] = arg.variadic ? (values as string[]) : values[0];
  }
  if (left.length > 0) throw usageError(`'${command.name}' does not take '${left[0]}'.`);
  return { globals, args, flags };
}
