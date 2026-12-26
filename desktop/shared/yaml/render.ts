import { isMap, isScalar, isSeq } from "yaml";
import { isPlainObject } from "./document";
import { formatScalar } from "./scalar";

/** Where text is being written: the source (for sibling styles) and its line ending. */
export interface Source {
  text: string;
  eol: string;
}

export type Rendered = { block: false; text: string } | { block: true; lines: string[] };

const isCollection = (v: unknown): v is unknown[] | Record<string, unknown> =>
  Array.isArray(v) || isPlainObject(v);

const size = (v: unknown[] | Record<string, unknown>): number => Object.keys(v).length;

/** The template's node for one child: the same key, or for sequences the first item. */
function childOf(template: unknown, key: string | number): unknown {
  if (isMap(template))
    return template.items.find((p) => isScalar(p.key) && String(p.key.value) === key)?.value;
  if (isSeq(template)) return template.items[key as number] ?? template.items[0];
  return undefined;
}

interface FlowStyle {
  pad: string;
  sep: string;
}

export function flowStyle(src: Source, template: unknown, isArray: boolean): FlowStyle {
  const style: FlowStyle = { pad: isArray ? "" : " ", sep: ", " };
  if (!(isArray ? isSeq(template) : isMap(template))) return style;
  const node = template as { flow?: boolean; range?: [number, number, number]; items: unknown[] };
  if (!node.flow || !node.range || node.items.length === 0) return style;
  style.pad = /^[[{]( *)/.exec(src.text.slice(node.range[0]))?.[1] ?? style.pad;
  const [a, b] = node.items.map((item) => {
    const pair = item as { key?: { range: number[] }; value?: { range: number[] }; range?: number[] };
    return { start: (pair.key ?? pair).range?.[0], end: (pair.value ?? pair).range?.[1] };
  });
  if (a?.end !== undefined && b?.start !== undefined) {
    const between = src.text.slice(a.end, b.start);
    if (/^ *, *$/.test(between)) style.sep = between;
  }
  return style;
}

export function renderFlow(src: Source, value: unknown, template?: unknown): string {
  if (!isCollection(value)) return formatScalar(value, true, template);
  const array = Array.isArray(value);
  const parts = Object.entries(value).map(([key, v]) => {
    const body = renderFlow(src, v, childOf(template, array ? Number(key) : key));
    return array ? body : `${formatScalar(key, true)}: ${body}`;
  });
  const [open, close] = array ? ["[", "]"] : ["{", "}"];
  if (parts.length === 0) return open + close;
  const { pad, sep } = flowStyle(src, template, array);
  return `${open}${pad}${parts.join(sep)}${pad}${close}`;
}

/** A value in block context: inline text, or block lines indented from column 0. */
export function renderValue(src: Source, value: unknown, template?: unknown): Rendered {
  if (!isCollection(value)) return { block: false, text: formatScalar(value, false, template) };
  const array = Array.isArray(value);
  const same = array ? isSeq(template) : isMap(template);
  const node = same ? (template as { flow?: boolean; items: unknown[] }) : undefined;
  // An empty `[]` or `{}` says nothing about style.
  const inline =
    size(value) === 0 ||
    (node && node.items.length > 0
      ? node.flow === true
      : array && value.every((v) => !isCollection(v) || (Array.isArray(v) && !v.some(isCollection))));
  if (inline) return { block: false, text: renderFlow(src, value, template) };
  const lines = Object.entries(value).flatMap(([key, v]) => {
    const child = childOf(template, array ? Number(key) : key);
    return renderEntry(src, array ? null : key, v, child);
  });
  return { block: true, lines };
}

/** One `- value` (key null) or `key: value` entry; `gap` is the space after the colon. */
export function renderEntry(
  src: Source,
  key: string | null,
  value: unknown,
  template?: unknown,
  gap = " ",
): string[] {
  const out = renderValue(src, value, template);
  const head = key === null ? "-" : `${formatScalar(key, false)}:`;
  if (!out.block) return [`${head}${gap}${out.text}`];
  const [first = "", ...rest] = out.lines;
  if (key === null) return [`- ${first}`, ...rest.map((l) => `  ${l}`)];
  return [head, ...out.lines.map((l) => `  ${l}`)];
}
