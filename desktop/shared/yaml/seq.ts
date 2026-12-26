import { isMap, isScalar, isSeq } from "yaml";
import { appendToBlank, isBlank } from "./blank";
import { entriesOf, insertEntry, moveEntry, removeEntry } from "./block";
import { isPlainObject, open, valueAt } from "./document";
import { YamlEditError } from "./errors";
import { flowOf, insertFlow, moveFlow, removeFlow } from "./flow";
import { type KeyPath, formatKeyPath } from "./keypath";
import { locate } from "./nodes";
import { flowStyle, renderEntry, renderFlow } from "./render";
import { replaceNode, sourceOf } from "./set";
import { assertWritable, verified } from "./verify";

function openSeq(text: string, path: KeyPath) {
  const { doc, value } = open(text);
  const expected = structuredClone(value);
  const list = valueAt(expected, path);
  const at = locate(doc, path);
  const node = at.node;
  if (!isSeq(node) || !Array.isArray(list))
    throw new YamlEditError("unsupported", `not a sequence: ${formatKeyPath(path)}`);
  return { at, node, list: list as unknown[], expected, src: sourceOf(text) };
}

function checkIndex(index: number, max: number): void {
  if (!Number.isInteger(index) || index < 0 || index > max)
    throw new YamlEditError("not-found", `no such index: ${index}`);
}

/** The item that sets the style: the one sharing most keys with `value`, else the neighbour. */
function templateFor(items: unknown[], neighbour: number, value: unknown): unknown {
  const shared = (item: unknown): number =>
    isMap(item) && isPlainObject(value)
      ? item.items.filter((p) => isScalar(p.key) && String(p.key.value) in value).length
      : 0;
  return items.reduce((best, item) => (shared(item) > shared(best) ? item : best), items[neighbour]);
}

export function insertItem(text: string, seqPath: KeyPath, index: number, value: unknown): string {
  assertWritable(value);
  if (seqPath.length === 0 && index === 0 && isBlank(text)) return appendToBlank(text, [value]);
  const { at, node, list, expected, src } = openSeq(text, seqPath);
  checkIndex(index, list.length);
  list.splice(index, 0, value);
  if (node.items.length === 0) return verified(replaceNode(text, at, [value]), expected);
  const template = templateFor(node.items, Math.max(index - 1, 0), value);
  if (!node.flow) {
    const lines = renderEntry(src, null, value, template);
    return verified(insertEntry(text, entriesOf(text, node), index, lines, src.eol), expected);
  }
  const { pad } = flowStyle(src, node, true);
  const entry = renderFlow(src, value, template);
  return verified(insertFlow(text, flowOf(text, node), index, entry, pad), expected);
}

export function removeItem(text: string, seqPath: KeyPath, index: number): string {
  const { at, node, list, expected, src } = openSeq(text, seqPath);
  checkIndex(index, list.length - 1);
  list.splice(index, 1);
  const out = node.flow
    ? removeFlow(text, flowOf(text, node), index)
    : removeEntry(text, entriesOf(text, node), index, at.indicator, "[]", src.eol);
  return verified(out, expected);
}

export function moveItem(text: string, seqPath: KeyPath, from: number, to: number): string {
  const { node, list, expected, src } = openSeq(text, seqPath);
  checkIndex(from, list.length - 1);
  checkIndex(to, list.length - 1);
  if (from === to) return text;
  list.splice(to, 0, ...list.splice(from, 1));
  const out = node.flow
    ? moveFlow(text, flowOf(text, node), from, to)
    : moveEntry(text, entriesOf(text, node), from, to, src.eol);
  return verified(out, expected);
}
