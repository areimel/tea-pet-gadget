/** Entries of a flow collection (`[a, b]`, `{ k: v }`): splices between the brackets. */
import { YamlEditError } from "./errors";
import { assertNoComment, contentEnd, isEmptyScalar, rangeOf } from "./nodes";

interface Span {
  start: number;
  end: number;
}

interface Flow {
  open: number;
  close: number; // offset of the closing bracket
  spans: Span[];
}

export function flowOf(text: string, node: unknown): Flow {
  const { items } = node as { items: unknown[] };
  const [open] = rangeOf(node);
  const close = rangeOf(node)[1] - 1;
  assertNoComment(text, open, close + 1);
  const spans = items.map((item) => {
    const pair = item as { key?: unknown; value?: unknown };
    if (pair.key === undefined) return { start: rangeOf(item)[0], end: contentEnd(text, item) };
    const value = isEmptyScalar(pair.value) ? pair.key : pair.value;
    return { start: rangeOf(pair.key)[0], end: contentEnd(text, value) };
  });
  return { open, close, spans };
}

/** The separator the collection already uses, or ", ". */
function separator(text: string, { spans }: Flow): string {
  const [a, b] = spans;
  return a && b ? text.slice(a.end, b.start) : ", ";
}

export function insertFlow(
  text: string,
  flow: Flow,
  index: number,
  entry: string,
  pad: string,
): string {
  const { open, close, spans } = flow;
  if (spans.length === 0)
    return text.slice(0, open + 1) + pad + entry + pad + text.slice(close);
  const sep = separator(text, flow);
  const before = spans[index];
  if (before) return text.slice(0, before.start) + entry + sep + text.slice(before.start);
  const { end } = spans[spans.length - 1] as Span;
  return text.slice(0, end) + sep + entry + text.slice(end);
}

export function removeFlow(text: string, { open, close, spans }: Flow, index: number): string {
  const span = spans[index] as Span;
  const next = spans[index + 1];
  const previous = spans[index - 1];
  if (next) return text.slice(0, span.start) + text.slice(next.start);
  if (previous) return text.slice(0, previous.end) + text.slice(span.end);
  return text.slice(0, open + 1) + text.slice(close);
}

export function moveFlow(text: string, { spans }: Flow, from: number, to: number): string {
  if (spans.length === 0) throw new YamlEditError("not-found", "the sequence is empty");
  const parts = spans.map((s) => text.slice(s.start, s.end));
  parts.splice(to, 0, ...parts.splice(from, 1));
  let out = text.slice(0, (spans[0] as Span).start);
  spans.forEach((s, i) => {
    out += parts[i] as string;
    const next = spans[i + 1];
    if (next) out += text.slice(s.end, next.start);
  });
  return out + text.slice((spans[spans.length - 1] as Span).end);
}
