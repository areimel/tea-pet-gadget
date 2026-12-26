// The guide as data: the hand-written frame plus every command in the registry. The website's reference and
// llms.txt are made from this, so keep the shape stable.
import { GLOBAL_FLAGS } from "../args";
import type { ArgSpec, Changes, FlagSpec, ValueType } from "../command";
import { EXIT } from "../errors";
import { type CommandDoc, commandHelp, describeCommands, flagName, note } from "../help";
import { GROUPS, type Group } from "../registry";
import { CONCEPTS, EXIT_MEANINGS, type FrameWorkflow, PRODUCT, RULES, WORKFLOWS } from "./frame";

export interface GuideArg {
  name: string;
  description: string;
  required: boolean;
  variadic: boolean;
  type: "string" | "number";
  choices: string[] | null;
  /** The description with whether it is needed, its choices and its default. */
  note: string;
}

export interface GuideFlag {
  name: string;
  /** How it is typed, with its short form and its value: "-y, --yes", "--data-dir <folder>". */
  display: string;
  type: ValueType;
  description: string;
  required: boolean;
  default: string | boolean | number | null;
  choices: string[] | null;
  note: string;
}

export interface GuideCommand {
  name: string;
  usage: string;
  summary: string;
  details: string | null;
  args: GuideArg[];
  flags: GuideFlag[];
  examples: string[];
  changes: Changes;
  /** True: it asks before going ahead, or needs --yes. */
  destructive: boolean;
  /** True: it writes a file the person names and needs --yes only to replace one. */
  overwrites: boolean;
  longRunning: boolean;
}

export interface Guide {
  product: { name: string; command: string; description: string };
  version: string;
  concepts: { title: string; text: string }[];
  workflows: { title: string; steps: { text: string; command: string | null; usage: string | null }[] }[];
  rules: string[];
  exitCodes: { code: number; name: string; meaning: string }[];
  globalFlags: GuideFlag[];
  groups: { name: string; description: string; commands: GuideCommand[] }[];
}

const argOf = (a: ArgSpec): GuideArg => ({
  name: a.name, description: a.description, required: a.required === true, variadic: a.variadic === true,
  type: a.type ?? "string", choices: a.choices ? [...a.choices] : null, note: note(a),
});

const flagOf = (f: FlagSpec): GuideFlag => ({
  name: f.name, display: flagName(f), type: f.type, description: f.description, required: f.required === true,
  default: f.default ?? null, choices: f.choices ? [...f.choices] : null, note: note(f),
});

/** The first line of the command's help, so usage lines are written in one place. */
const usageOf = (doc: CommandDoc): string => commandHelp(doc).split("\n")[0].replace(/^Usage: /, "");

const commandOf = (doc: CommandDoc): GuideCommand => ({
  name: doc.name, usage: usageOf(doc), summary: doc.summary, details: doc.details ?? null,
  args: doc.args.map(argOf), flags: doc.flags.map(flagOf), examples: [...doc.examples],
  changes: doc.changes, destructive: doc.destructive, overwrites: doc.overwrites, longRunning: doc.longRunning,
});

const appVersion = (): string => (typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "");

/**
 * The workflows belong to the real commands: with another registry there are none unless given. A step that
 * names a command which is not there is a mistake in frame.ts, so it stops the build.
 */
export async function buildGuide(
  options: { groups?: readonly Group[]; version?: string; workflows?: readonly FrameWorkflow[] } = {},
): Promise<Guide> {
  const docs = await describeCommands(options.groups ?? GROUPS);
  const byName = new Map(docs.map((d) => [d.name, d]));
  const step = ({ text, command }: FrameWorkflow["steps"][number]) => {
    if (command === undefined) return { text, command: null, usage: null };
    const doc = byName.get(command);
    if (!doc) throw new Error(`The guide names a command that does not exist: ${command}`);
    return { text, command, usage: usageOf(doc) };
  };
  const groups = new Map<string, Guide["groups"][number]>();
  for (const doc of docs) {
    const group = groups.get(doc.group) ?? { name: doc.group, description: doc.groupDescription, commands: [] };
    groups.set(doc.group, group);
    group.commands.push(commandOf(doc));
  }
  return {
    product: { ...PRODUCT },
    version: options.version ?? appVersion(),
    concepts: CONCEPTS.map((c) => ({ ...c })),
    workflows: (options.workflows ?? (options.groups ? [] : WORKFLOWS)).map((w) => ({ title: w.title, steps: w.steps.map(step) })),
    rules: [...RULES],
    exitCodes: (Object.keys(EXIT) as (keyof typeof EXIT)[]).map((name) => ({ code: EXIT[name], name, meaning: EXIT_MEANINGS[name] })),
    globalFlags: GLOBAL_FLAGS.map(flagOf),
    groups: [...groups.values()],
  };
}
