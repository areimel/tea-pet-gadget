import { isCollection, isMap, isScalar, isSeq } from "yaml";
import { isPlainObject, open, valueAt } from "./document";
import { YamlEditError } from "./errors";
import type { KeyPath } from "./keypath";
import { type Located, assertNoComment, contentEnd, isEmptyScalar, lineStart, locate, rangeOf } from "./nodes";
import { type Source, renderFlow, renderValue } from "./render";
import { assertWritable, equal, verified } from "./verify";

export const sourceOf = (text: string): Source => ({
  text,
  eol: text.includes("\r\n") ? "\r\n" : "\n",
});

const splice = (text: string, from: number, to: number, insert: string): string =>
  text.slice(0, from) + insert + text.slice(to);

/** Same kind and same keys or length: changed members can be set one by one. */
function sameShape(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.length > 0;
  if (!isPlainObject(a) || !isPlainObject(b)) return false;
  const keys = Object.keys(a);
  return keys.length > 0 && keys.length === Object.keys(b).length && keys.every((k) => k in b);
}

/** Rewrites the whole text of one node. */
export function replaceNode(text: string, at: Located, value: unknown): string {
  const src = sourceOf(text);
  const { node, inFlow, indicator } = at;
  if (!node) throw new YamlEditError("unsupported", "there is no value text to replace");
  if (isEmptyScalar(node)) {
    const where = indicator >= 0 ? indicator + 1 : rangeOf(node)[0];
    return splice(text, where, where, ` ${renderFlow(src, value)}`);
  }
  const [start] = rangeOf(node);
  const end = contentEnd(text, node);
  if (isScalar(node) && node.type?.startsWith("BLOCK_"))
    assertNoComment(text, start, text.indexOf("\n", start));
  else if (isCollection(node)) assertNoComment(text, start, end);

  const block = isCollection(node) && !node.flow;
  const emptyFlow = isCollection(node) && node.flow === true && node.items.length === 0;
  if (inFlow || !(block || emptyFlow)) return splice(text, start, end, renderFlow(src, value, node));

  const out = renderValue(src, value, node);
  if (!out.block) {
    if (indicator < 0) return splice(text, start, end, out.text);
    assertNoComment(text, indicator + 1, end);
    return splice(text, indicator + 1, end, ` ${out.text}`);
  }
  if (block || indicator < 0) {
    const pad = " ".repeat(start - lineStart(text, start));
    return splice(text, start, end, out.lines.join(src.eol + pad));
  }
  // `key: []` becoming a block: the children go on the lines below the key.
  const first = lineStart(text, indicator);
  const column = /^[ -]*/.exec(text.slice(first))?.[0].length ?? 0;
  const pad = " ".repeat(column + 2);
  const lines = out.lines.map((l) => src.eol + pad + l).join("");
  // The rest of the key's line (a trailing comment) stays on the key's line.
  const eolAt = text.indexOf("\n", end);
  const restEnd = eolAt < 0 ? text.length : eolAt - (text[eolAt - 1] === "\r" ? 1 : 0);
  return splice(text, indicator + 1, restEnd, text.slice(end, restEnd) + lines);
}

type Opened = ReturnType<typeof open>;

function apply(text: string, path: KeyPath, value: unknown, { doc, value: root }: Opened): string {
  const old = valueAt(root, path);
  if (equal(old, value)) return text;
  const at = locate(doc, path);
  if (sameShape(old, value) && (isMap(at.node) || isSeq(at.node))) {
    const keys: KeyPath = Array.isArray(value) ? value.map((_, i) => i) : Object.keys(value as object);
    const member = (v: unknown, k: string | number) => (v as Record<string | number, unknown>)[k];
    // One member at a time, re-reading the text after each splice.
    return keys
      .filter((k) => !equal(member(old, k), member(value, k)))
      .reduce<string>((out, k) => apply(out, [...path, k], member(value, k), open(out)), text);
  }
  return replaceNode(text, at, value);
}

/** Replaces the value at `path`. Returns `text` itself when the value is already there. */
export function setIn(text: string, path: KeyPath, value: unknown): string {
  assertWritable(value);
  const opened = open(text);
  const out = apply(text, path, value, opened);
  if (out === text) return text;
  const last = path[path.length - 1];
  if (last === undefined) return verified(out, value);
  const expected = structuredClone(opened.value);
  (valueAt(expected, path.slice(0, -1)) as Record<string | number, unknown>)[last] = value;
  return verified(out, expected);
}
