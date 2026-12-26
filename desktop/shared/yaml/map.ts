import { type YAMLMap, isMap, isScalar } from "yaml";
import { entriesOf, insertEntry, removeEntry } from "./block";
import { appendToBlank, isBlank } from "./blank";
import { isPlainObject, open, valueAt } from "./document";
import { YamlEditError } from "./errors";
import { flowOf, insertFlow, removeFlow } from "./flow";
import { type KeyPath, formatKeyPath } from "./keypath";
import { colonOf, lineStart, locate, rangeOf } from "./nodes";
import { flowStyle, renderEntry, renderFlow } from "./render";
import { formatScalar } from "./scalar";
import { replaceNode, sourceOf } from "./set";
import { assertWritable, verified } from "./verify";

/** Where the new key goes; the default is after the last one. */
export interface InsertKeyOptions {
  before?: string;
  after?: string;
}

function openMap(text: string, path: KeyPath) {
  const { doc, value } = open(text);
  const expected = structuredClone(value);
  const object = valueAt(expected, path);
  const at = locate(doc, path);
  const node = at.node;
  if (!isMap(node) || !isPlainObject(object))
    throw new YamlEditError("unsupported", `not a mapping: ${formatKeyPath(path)}`);
  return { at, node, object, expected, src: sourceOf(text) };
}

function indexOfKey(node: YAMLMap, key: string | number): number {
  const index = node.items.findIndex((p) => isScalar(p.key) && String(p.key.value) === String(key));
  if (index < 0) throw new YamlEditError("not-found", `no such key: ${key}`);
  return index;
}

/** Keeps values that siblings align in one column (`a:   x`, `abc: y`) aligned. */
function alignment(text: string, node: YAMLMap, key: string): string | null {
  const columns = new Set<number>();
  let padded = false;
  for (const pair of node.items) {
    const colon = colonOf(pair);
    const value = pair.value ? rangeOf(pair.value)[0] : -1;
    if (colon < 0 || value < 0 || lineStart(text, colon) !== lineStart(text, value)) return null;
    padded ||= value - colon > 2;
    columns.add(value - rangeOf(pair.key)[0]);
  }
  const [column] = columns;
  if (!padded || columns.size !== 1 || node.items.length < 2 || column === undefined) return null;
  return " ".repeat(Math.max(1, column - formatScalar(key, false).length - 1));
}

export function insertKey(
  text: string,
  mapPath: KeyPath,
  key: string,
  value: unknown,
  opts: InsertKeyOptions = {},
): string {
  assertWritable(value);
  if (mapPath.length === 0 && isBlank(text)) return appendToBlank(text, { [key]: value });
  const { at, node, object, expected, src } = openMap(text, mapPath);
  if (Object.prototype.hasOwnProperty.call(object, key))
    throw new YamlEditError("exists", `key already there: ${key}`);
  Object.defineProperty(object, key, { value, enumerable: true, writable: true, configurable: true });
  if (node.items.length === 0) return verified(replaceNode(text, at, { [key]: value }), expected);
  let index = node.items.length;
  if (opts.before !== undefined) index = indexOfKey(node, opts.before);
  else if (opts.after !== undefined) index = indexOfKey(node, opts.after) + 1;
  const template = node.items[Math.max(index - 1, 0)]?.value;
  if (!node.flow) {
    const lines = renderEntry(src, key, value, template, alignment(text, node, key) ?? " ");
    return verified(insertEntry(text, entriesOf(text, node), index, lines, src.eol), expected);
  }
  const { pad } = flowStyle(src, node, false);
  const entry = `${formatScalar(key, true)}: ${renderFlow(src, value, template)}`;
  return verified(insertFlow(text, flowOf(text, node), index, entry, pad), expected);
}

/** Renames one key in place: its position, value and comments stay. */
export function renameKey(text: string, path: KeyPath, to: string): string {
  const from = path[path.length - 1];
  if (from === undefined) throw new YamlEditError("unsupported", "cannot rename the document root");
  if (String(from) === to) return text;
  const { node, object, expected, src } = openMap(text, path.slice(0, -1));
  const pair = node.items[indexOfKey(node, from)]!;
  if (Object.prototype.hasOwnProperty.call(object, to))
    throw new YamlEditError("exists", `key already there: ${to}`);
  Object.defineProperty(object, to, { value: object[String(from)], enumerable: true, writable: true, configurable: true });
  delete object[String(from)];
  const [start, keyEnd] = rangeOf(pair.key);
  const written = formatScalar(to, node.flow === true, pair.key);
  const value = pair.value ? rangeOf(pair.value)[0] : -1;
  // A column of values that the siblings keep stays a column.
  const gap = node.flow ? null : alignment(src.text, node, to);
  const insert = gap !== null && /^:[ \t]+$/.test(text.slice(keyEnd, value)) ? `${written}:${gap}` : null;
  const out = text.slice(0, start) + (insert ?? written) + text.slice(insert === null ? keyEnd : value);
  return verified(out, expected);
}

export function removeKey(text: string, path: KeyPath): string {
  const key = path[path.length - 1];
  if (key === undefined) throw new YamlEditError("unsupported", "cannot remove the document root");
  const { at, node, object, expected, src } = openMap(text, path.slice(0, -1));
  const index = indexOfKey(node, key);
  delete object[String(key)];
  const out = node.flow
    ? removeFlow(text, flowOf(text, node), index)
    : removeEntry(text, entriesOf(text, node), index, at.indicator, "{}", src.eol);
  return verified(out, expected);
}
