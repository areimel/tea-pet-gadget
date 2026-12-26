// Pure: a command's declaration as an MCP tool, and a tool call's arguments back as a command line.
import type { ArgSpec, FlagSpec, ValueType } from "../command";
import { usageError } from "../errors";
import type { CommandDoc } from "../help";

export type JsonSchema = Record<string, unknown>;

/** An argument or a flag: the fields of both. */
type Spec = Omit<ArgSpec, "type"> & Omit<FlagSpec, "type"> & { type?: ValueType };

interface Param {
  /** The property's name in the tool's input. */
  key: string;
  kind: "arg" | "flag";
  spec: Spec;
}

export interface ToolSpec {
  name: string;
  doc: CommandDoc;
  params: Param[];
  /** The param that may be "-", with its text given in `stdin`. */
  stdinParam: string | null;
  inputSchema: { type: "object"; properties: Record<string, JsonSchema>; required?: string[]; additionalProperties: false };
}

const toolName = (command: string): string => command.replace(/[^A-Za-z0-9_-]+/g, "_").slice(0, 64);

function valueSchema(spec: { type?: string; choices?: readonly string[] }): JsonSchema {
  const type = spec.type ?? "string";
  const choices = spec.choices && (type === "number" ? spec.choices.map(Number) : [...spec.choices]);
  return { type, ...(choices ? { enum: choices } : {}) };
}

function paramSchema({ kind, spec }: Param): JsonSchema {
  if (kind === "arg" && spec.variadic) {
    return { type: "array", items: valueSchema(spec), description: spec.description, ...(spec.required ? { minItems: 1 } : {}) };
  }
  return { ...valueSchema(spec), description: spec.description, ...(spec.default === undefined ? {} : { default: spec.default }) };
}

function yesDescription(doc: CommandDoc): string {
  return `Must be true, and only when the person has asked for exactly this. It will: ${doc.summary}`
    + `${doc.details ? ` ${doc.details}` : ""}${doc.changes === "device" ? " This acts on the device itself." : ""}`;
}

function toolSpec(doc: CommandDoc, name: string): ToolSpec {
  const params: Param[] = (doc.args as Spec[]).map((spec) => ({ key: spec.name, kind: "arg", spec }));
  for (const spec of doc.flags as Spec[]) {
    params.push({ key: params.some((p) => p.key === spec.name) ? `flag_${spec.name}` : spec.name, kind: "flag", spec });
  }
  const stdinParam = params.find((p) => /standard input/i.test(p.spec.description))?.key ?? null;
  const properties: Record<string, JsonSchema> = Object.fromEntries(params.map((p) => [p.key, paramSchema(p)]));
  const required = params.filter((p) => p.spec.required && p.key !== stdinParam).map((p) => p.key);
  if (stdinParam) {
    properties.stdin = { type: "string", description: `The text itself, instead of a file: give it here and leave out ${stdinParam}.` };
  }
  if (doc.destructive) {
    properties.yes = { type: "boolean", description: yesDescription(doc) };
    required.push("yes");
  } else if (doc.overwrites) {
    properties.yes = { type: "boolean", description: "Set to true to replace the file if it is already there." };
  }
  return {
    name, doc, params, stdinParam,
    inputSchema: { type: "object", properties, ...(required.length ? { required } : {}), additionalProperties: false },
  };
}

/** One tool per command, but not for `mcp` itself, which would take over the connection. */
export function toolSpecs(docs: readonly CommandDoc[]): ToolSpec[] {
  const taken = new Set<string>();
  return docs.filter((d) => d.name !== "mcp").map((doc) => {
    const base = toolName(doc.name);
    let name = base;
    for (let n = 2; taken.has(name); n++) name = `${base.slice(0, 60)}_${n}`;
    taken.add(name);
    return toolSpec(doc, name);
  });
}

export function toolDescription({ doc }: ToolSpec): string {
  const changes = doc.changes === "nothing" ? "Changes nothing." : `Changes: ${doc.changes}.`;
  return [
    doc.summary,
    doc.details ?? "",
    doc.examples[0] ? `On the command line: ${doc.examples[0]}` : "",
    `${changes}${doc.destructive ? " Deletes, overwrites or acts on the device: needs yes: true." : ""}`
      + `${doc.longRunning ? " Can take minutes." : ""}`,
  ].filter(Boolean).join("\n");
}

function checked(value: unknown, spec: { type?: string }, key: string): string {
  const type = spec.type ?? "string";
  if (typeof value !== type) throw usageError(`'${key}' must be a ${type}.`);
  return String(value);
}

export interface Argv { argv: string[]; stdin: string }

/** `--name=value` and everything positional after `--`, so a value may start with a dash. */
export function toArgv(tool: ToolSpec, input: Record<string, unknown>, dataDir: string): Argv {
  const { doc, params, stdinParam } = tool;
  const unknown = Object.keys(input).find((k) => !(k in tool.inputSchema.properties));
  if (unknown !== undefined) throw usageError(`'${doc.name}' does not take '${unknown}'.`);
  const given: Record<string, unknown> = { ...input };
  const stdin = given.stdin;
  if (stdinParam) {
    if (stdin !== undefined) {
      if (typeof stdin !== "string") throw usageError("'stdin' must be a string.");
      if (given[stdinParam] !== undefined && given[stdinParam] !== "-") throw usageError(`Give '${stdinParam}' or 'stdin', not both.`);
      given[stdinParam] = "-";
    } else if (given[stdinParam] === "-") {
      throw usageError(`'${stdinParam}' is -, so give the text in 'stdin'.`);
    } else if (given[stdinParam] === undefined && params.find((p) => p.key === stdinParam)?.spec.required) {
      throw usageError(`'${doc.name}' needs '${stdinParam}' or 'stdin'.`);
    }
  }
  const flags: string[] = [];
  const positionals: string[] = [];
  let skipped: string | null = null;
  for (const { key, kind, spec } of params) {
    const value = given[key];
    if (value === undefined || value === null) {
      if (kind === "arg") skipped = key;
      continue;
    }
    if (kind === "flag") {
      if (spec.type !== "boolean") flags.push(`--${spec.name}=${checked(value, spec, key)}`);
      else if (checked(value, spec, key) === "true") flags.push(`--${spec.name}`);
      continue;
    }
    if (skipped !== null) throw usageError(`'${key}' needs '${skipped}' too.`);
    if (!spec.variadic) positionals.push(checked(value, spec, key));
    else if (Array.isArray(value)) positionals.push(...value.map((v) => checked(v, spec, key)));
    else throw usageError(`'${key}' must be a list.`);
  }
  let yes = doc.overwrites && given.yes === true;
  if (doc.destructive) {
    yes = given.yes === true;
    // A dry run changes nothing, so it does not need the go-ahead.
    if (!yes && given["dry-run"] !== true) {
      throw usageError(`'${doc.name}' deletes, overwrites or acts on the device. Ask the person, then call it again with yes: true.`);
    }
  }
  return {
    argv: [
      ...doc.name.split(" "), "--json", `--data-dir=${dataDir}`, ...(yes ? ["--yes"] : []), ...flags,
      ...(positionals.length ? ["--", ...positionals] : []),
    ],
    stdin: typeof stdin === "string" ? stdin : "",
  };
}
