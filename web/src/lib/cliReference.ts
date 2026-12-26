/**
 * The `tea-pet` command reference. cli-reference.json is generated from the app's command declarations
 * (`pnpm docs:cli` in desktop/) and checked there by a test; never edit it by hand.
 */
import data from "../content/cli-reference.json";

export interface CliArg {
  name: string;
  description: string;
  required: boolean;
  variadic: boolean;
  choices: string[] | null;
}

export interface CliFlag {
  /** The flag as the help shows it, such as "-y, --yes" or "--out <file>". */
  display: string;
  name: string;
  type: string;
  description: string;
  required: boolean;
  default: string | boolean | number | null;
  choices: string[] | null;
}

export interface CliCommandDoc {
  name: string;
  usage: string;
  summary: string;
  details: string | null;
  args: CliArg[];
  flags: CliFlag[];
  examples: string[];
  changes: string;
  destructive: boolean;
  overwrites: boolean;
  longRunning: boolean;
}

export interface CliReference {
  product: { name: string; command: string; description: string };
  version: string;
  concepts: { title: string; text: string }[];
  rules: string[];
  exitCodes: { code: number; name: string; meaning: string }[];
  globalFlags: CliFlag[];
  groups: { name: string; description: string; commands: CliCommandDoc[] }[];
}

export const reference: CliReference = data;

export const commandId = (name: string): string => `cmd-${name.replaceAll(" ", "-")}`;

/** A command by name. Throws, so the build fails when the page asks for one that is gone. */
export function command(name: string): CliCommandDoc {
  const found = reference.groups.flatMap((g) => g.commands).find((c) => c.name === name);
  if (!found) throw new Error(`cli-reference.json has no command '${name}'`);
  return found;
}

/** One of a command's own example lines: the first that holds `part`. */
export function example(name: string, part = ""): string {
  const found = command(name).examples.find((line) => line.includes(part));
  if (!found) throw new Error(`cli-reference.json: '${name}' has no example with '${part}'`);
  return found;
}

export const flagName = (flag: CliFlag): string => flag.display;

/** A description with what else is known about the value. */
export function note(spec: CliArg | CliFlag): string {
  const fallback = "default" in spec ? spec.default : null;
  const extra = [
    spec.required ? "needed" : "",
    spec.choices ? `one of: ${spec.choices.join(", ")}` : "",
    fallback !== null && fallback !== false ? `default: ${fallback}` : "",
  ].filter(Boolean);
  return extra.length ? `${spec.description} (${extra.join("; ")})` : spec.description;
}
