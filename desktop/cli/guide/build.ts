// The guide as data: the hand-written frame plus every command in the registry. The website's reference and
// llms.txt are made from this, so keep the shape stable.
import { GLOBAL_FLAGS } from "../args";
import type { ArgSpec, Changes, FlagSpec, ValueType } from "../command";
import { EXIT } from "../errors";
import { type CommandDoc, commandHelp, describeCommands } from "../help";
import { GROUPS, type Group } from "../registry";
import { CONCEPTS, EXIT_MEANINGS, PRODUCT, RULES, WORKFLOWS } from "./frame";

export interface GuideArg {
  name: string;
  description: string;
  required: boolean;
  variadic: boolean;
  type: "string" | "number";
  choices: string[] | null;
}

export interface GuideFlag {
  name: string;
  type: ValueType;
  description: string;
  required: boolean;
  default: string | boolean | number | null;
  choices: string[] | null;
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
  workflows: { title: string; steps: { text: string; command: string | null }[] }[];
  rules: string[];
  exitCodes: { code: number; name: string; meaning: string }[];
  globalFlags: GuideFlag[];
  groups: { name: string; description: string; commands: GuideCommand[] }[];
}

const argOf = (a: ArgSpec): GuideArg => ({
  name: a.name, description: a.description, required: a.required === true, variadic: a.variadic === true,
  type: a.type ?? "string", choices: a.choices ? [...a.choices] : null,
});

const flagOf = (f: FlagSpec): GuideFlag => ({
  name: f.name, type: f.type, description: f.description, required: f.required === true,
  default: f.default ?? null, choices: f.choices ? [...f.choices] : null,
});

/** The first line of the command's help, so usage lines are written in one place. */
const usageOf = (doc: CommandDoc): string => commandHelp(doc).split("\n")[0].replace(/^Usage: /, "");

const commandOf = (doc: CommandDoc): GuideCommand => ({
  name: doc.name, usage: usageOf(doc), summary: doc.summary, details: doc.details ?? null,
  args: doc.args.map(argOf), flags: doc.flags.map(flagOf), examples: [...doc.examples],
  changes: doc.changes, destructive: doc.destructive, overwrites: doc.overwrites, longRunning: doc.longRunning,
});

const appVersion = (): string => (typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "");

export async function buildGuide(options: { groups?: readonly Group[]; version?: string } = {}): Promise<Guide> {
  const docs = await describeCommands(options.groups ?? GROUPS);
  const names = new Set(docs.map((d) => d.name));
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
    workflows: WORKFLOWS.map((w) => ({
      title: w.title,
      steps: w.steps.map((s) => ({ text: s.text, command: s.command && names.has(s.command) ? s.command : null })),
    })),
    rules: [...RULES],
    exitCodes: (Object.keys(EXIT) as (keyof typeof EXIT)[]).map((name) => ({ code: EXIT[name], name, meaning: EXIT_MEANINGS[name] })),
    globalFlags: GLOBAL_FLAGS.map(flagOf),
    groups: [...groups.values()],
  };
}
