// Help text and the registry as plain data, both made from the declarations only.
import { GLOBAL_FLAGS } from "./args";
import type { ArgSpec, Changes, Command, FlagSpec } from "./command";
import { table } from "./output";
import { GROUPS, type Group } from "./registry";

export const PROGRAM = "tea-pet";

export interface CommandDoc {
  name: string;
  aliases?: string[];
  group: string;
  groupDescription: string;
  summary: string;
  details?: string;
  args: ArgSpec[];
  flags: FlagSpec[];
  examples: string[];
  changes: Changes;
  destructive: boolean;
  overwrites: boolean;
  longRunning: boolean;
}

export function describe(command: Command, group: Pick<Group, "name" | "description">): CommandDoc {
  return {
    name: command.name, group: group.name, groupDescription: group.description, summary: command.summary,
    ...(command.details === undefined ? {} : { details: command.details }),
    ...(command.aliases === undefined ? {} : { aliases: [...command.aliases] }),
    args: (command.args ?? []).map((a) => ({ ...a })),
    flags: (command.flags ?? []).map((f) => ({ ...f })),
    examples: [...command.examples],
    changes: command.changes,
    destructive: command.destructive === true,
    overwrites: command.overwrites === true,
    longRunning: command.longRunning === true,
  };
}

/** Every command, in help order. For the docs, the guide and the MCP server. */
export async function describeCommands(groups: readonly Group[] = GROUPS): Promise<CommandDoc[]> {
  const loaded = await Promise.all(groups.map(async (g) => (await g.load()).map((c) => describe(c, g))));
  return loaded.flat();
}

const indent = (lines: readonly string[]): string[] => lines.map((l) => `  ${l}`);
const section = (title: string, lines: readonly string[]): string[] => (lines.length ? ["", title, ...indent(lines)] : []);

function argName(a: ArgSpec): string {
  const name = `${a.name}${a.variadic ? "..." : ""}`;
  return a.required ? `<${name}>` : `[${name}]`;
}

type Noted = { description: string; choices?: readonly string[] | null; default?: unknown; required?: boolean };

/** A description with what else is known about the value: in help, in the guide and on the website. */
export function note(spec: Noted, needed: boolean = spec.required === true): string {
  const extra = [
    needed ? "needed" : "",
    spec.choices ? `one of: ${spec.choices.join(", ")}` : "",
    spec.default !== undefined && spec.default !== null && spec.default !== false ? `default: ${String(spec.default)}` : "",
  ].filter(Boolean).join("; ");
  return extra ? `${spec.description} (${extra})` : spec.description;
}

/** How a flag is shown, in help and in the guide. */
export const flagName = (f: Pick<FlagSpec, "name" | "type" | "short" | "value">): string =>
  `${f.short ? `-${f.short}, ` : ""}--${f.name}${f.type === "boolean" ? "" : ` <${f.value ?? f.type}>`}`;

const flagRows = (flags: readonly FlagSpec[]): string[] =>
  table(flags.map((f) => [flagName(f), note(f)]));

export function commandHelp(doc: CommandDoc): string {
  const usage = [PROGRAM, doc.name, ...doc.args.map(argName), ...doc.flags.filter((f) => f.required).map((f) => flagName(f)), "[options]"];
  return [
    `Usage: ${usage.join(" ")}`,
    "",
    doc.summary,
    ...(doc.details ? ["", doc.details] : []),
    ...(doc.destructive ? ["", doc.changes === "device" ? "This acts on the device: it asks first, or needs --yes." : "This deletes or replaces something: it asks first, or needs --yes."] : []),
    ...(doc.overwrites ? ["", "Replacing something that is already there needs --yes."] : []),
    ...section("Arguments:", table(doc.args.map((a) => [argName(a), note(a, false)]))),
    ...section("Options:", flagRows(doc.flags)),
    ...section("Options for every command:", flagRows(GLOBAL_FLAGS)),
    ...section("Examples:", doc.examples),
  ].join("\n");
}

/** `prefix` is "" for everything, or the first words shared by the commands to list ("tea steep"). */
export function listHelp(docs: readonly CommandDoc[], prefix = ""): string {
  const shown = prefix ? docs.filter((d) => d.name === prefix || d.name.startsWith(`${prefix} `)) : docs;
  const width = Math.max(0, ...shown.map((d) => d.name.length));
  const groups = [...new Map(shown.map((d) => [d.group, d.groupDescription]))];
  return [
    `Usage: ${PROGRAM} ${prefix || "<command>"}${prefix ? " <command>" : ""} [options]`,
    ...groups.flatMap(([name, description]) => section(`${description}:`, shown
      .filter((d) => d.group === name).map((d) => `${d.name.padEnd(width)}  ${d.summary}`))),
    ...(prefix ? [] : section("Options for every command:", flagRows(GLOBAL_FLAGS))),
    "",
    `Run '${PROGRAM} <command> --help' for how to use one.`,
  ].join("\n");
}
