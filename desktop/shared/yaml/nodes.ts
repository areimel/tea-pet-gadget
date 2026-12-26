import { type Document, Lexer, isAlias, isCollection, isMap, isScalar, isSeq } from "yaml";
import { YamlEditError } from "./errors";
import { type KeyPath, formatKeyPath } from "./keypath";

export type Range = [number, number, number];

export interface Located {
  node: unknown;
  inFlow: boolean; // an ancestor is a flow collection
  indicator: number; // offset of the `:` or `-` introducing the node, or -1
}

interface SourceItem {
  start?: { type: string; offset: number }[];
  sep?: { type: string; offset: number }[];
}

export const rangeOf = (node: unknown): Range => (node as { range: Range }).range;

export const colonOf = (pair: unknown): number =>
  (pair as { srcToken?: SourceItem }).srcToken?.sep?.find((t) => t.type === "map-value-ind")?.offset ??
  -1;

export function dashOf(seq: unknown, index: number): number {
  const items = (seq as { srcToken?: { items?: SourceItem[] } }).srcToken?.items;
  return items?.[index]?.start?.find((t) => t.type === "seq-item-ind")?.offset ?? -1;
}

export function locate(doc: Document.Parsed, path: KeyPath): Located {
  const at: Located = { node: doc.contents, inFlow: false, indicator: -1 };
  for (const part of path) {
    const node = at.node;
    const fail = (): never => {
      if (isAlias(node)) throw new YamlEditError("unsupported", "cannot edit through an alias");
      throw new YamlEditError("not-found", `no such path: ${formatKeyPath(path)}`);
    };
    if (isMap(node)) {
      const pair = node.items.find((p) => isScalar(p.key) && String(p.key.value) === String(part));
      if (!pair) fail();
      at.node = pair?.value;
      at.indicator = colonOf(pair);
    } else if (isSeq(node) && typeof part === "number" && node.items[part] !== undefined) {
      at.node = node.items[part];
      at.indicator = node.flow ? -1 : dashOf(node, part);
    } else fail();
    at.inFlow ||= isCollection(node) && node.flow === true;
  }
  return at;
}

export const lineStart = (text: string, at: number): number => text.lastIndexOf("\n", at - 1) + 1;

/** Offset just past the newline that ends the line holding `at`. */
export function nextLine(text: string, at: number): number {
  const eol = text.indexOf("\n", at);
  return eol < 0 ? text.length : eol + 1;
}

export const isEmptyScalar = (node: unknown): boolean =>
  !node || (isScalar(node) && rangeOf(node)[0] === rangeOf(node)[1]);

/** Offset just past the last character that belongs to the node, comments excluded. */
export function contentEnd(text: string, node: unknown): number {
  if (isCollection(node) && !node.flow) {
    const last = node.items.length - 1;
    const item = node.items[last] as { key?: unknown; value?: unknown };
    const [child, marker] = isMap(node)
      ? [item.value, Math.max(colonOf(item) + 1, rangeOf(item.key)[1])]
      : [item, dashOf(node, last) + 1];
    return isEmptyScalar(child) ? marker : Math.max(marker, contentEnd(text, child));
  }
  let end = rangeOf(node)[1];
  while (end > rangeOf(node)[0] && /\s/.test(text[end - 1] ?? "")) end--;
  return end;
}

/** Refuses to overwrite a stretch of text that holds a comment. */
export function assertNoComment(text: string, from: number, to: number): void {
  for (const token of new Lexer().lex(text.slice(from, to)))
    if (token.startsWith("#"))
      throw new YamlEditError("unsupported", "the edit would delete a comment");
}
