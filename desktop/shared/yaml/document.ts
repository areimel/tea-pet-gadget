import { type Document, LineCounter, parseDocument } from "yaml";
import { YamlEditError } from "./errors";
import type { KeyPath } from "./keypath";
import { formatKeyPath } from "./keypath";
import { pyyamlTags } from "./resolvers";

export type ParseResult =
  | { ok: true; value: unknown }
  | { ok: false; message: string; line: number };

type Loaded = { ok: true; doc: Document.Parsed; value: unknown } | Extract<ParseResult, { ok: false }>;

function load(text: string): Loaded {
  const lineCounter = new LineCounter();
  const doc = parseDocument(text, {
    version: "1.1",
    schema: "failsafe",
    customTags: pyyamlTags,
    merge: true,
    keepSourceTokens: true,
    lineCounter,
  });
  const error = doc.errors[0];
  if (error) {
    const line = lineCounter.linePos(error.pos[0]).line;
    return { ok: false, message: error.message.split("\n")[0] ?? error.message, line };
  }
  try {
    return { ok: true, doc, value: doc.toJS() as unknown };
  } catch (e) {
    // Unresolved or runaway aliases only show up here.
    return { ok: false, message: e instanceof Error ? e.message : String(e), line: 1 };
  }
}

/** Reads the text as PyYAML would (YAML 1.1: `No` and `on` are booleans). */
export function parse(text: string): ParseResult {
  const loaded = load(text);
  return loaded.ok ? { ok: true, value: loaded.value } : loaded;
}

export function open(text: string): { doc: Document.Parsed; value: unknown } {
  const loaded = load(text);
  if (!loaded.ok) throw new YamlEditError("invalid", `line ${loaded.line}: ${loaded.message}`);
  return loaded;
}

export function valueAt(root: unknown, path: KeyPath): unknown {
  let value = root;
  for (const part of path) {
    const ok = Array.isArray(value)
      ? typeof part === "number" && Number.isInteger(part) && part >= 0 && part < value.length
      : isPlainObject(value) && Object.prototype.hasOwnProperty.call(value, part);
    if (!ok) throw new YamlEditError("not-found", `no such path: ${formatKeyPath(path)}`);
    value = (value as Record<string | number, unknown>)[part];
  }
  return value;
}

export function getIn(text: string, path: KeyPath): unknown {
  return valueAt(open(text).value, path);
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) return false;
  const proto = Object.getPrototypeOf(value) as unknown;
  return proto === Object.prototype || proto === null;
}
