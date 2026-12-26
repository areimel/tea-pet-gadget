/** Entries of a block collection (items or pairs) as runs of whole lines. */
import { isMap } from "yaml";
import { YamlEditError } from "./errors";
import { colonOf, contentEnd, dashOf, isEmptyScalar, lineStart, nextLine, rangeOf } from "./nodes";

export interface Entry {
  start: number; // first leading comment line, or the marker itself when `inline`
  marker: number; // offset of the `-` or the key
  end: number; // past the newline of the last line that belongs to the entry
  column: number;
  inline: boolean; // shares its first line with a parent's `-`
}

const isBlank = (line: string): boolean => line.trim() === "";

export function entriesOf(text: string, node: unknown): Entry[] {
  const collection = node as { items: unknown[] };
  return collection.items.map((item, index) => {
    const pair = item as { key: unknown; value: unknown };
    const map = isMap(node);
    const marker = map ? rangeOf(pair.key)[0] : dashOf(node, index);
    const child = map ? pair.value : item;
    const own = map ? Math.max(colonOf(pair) + 1, rangeOf(pair.key)[1]) : marker + 1;
    const last = isEmptyScalar(child) ? own : Math.max(own, contentEnd(text, child));
    if (marker < 0) throw new YamlEditError("unsupported", "cannot find the sequence dash");
    const bom = text.startsWith("\ufeff") ? 1 : 0;
    const first = Math.max(lineStart(text, marker), bom);
    const column = marker - first;
    const prefix = text.slice(first, marker);
    const inline = prefix.trim() !== "";
    if (inline && (!map || index > 0))
      throw new YamlEditError("unsupported", "entry does not start on its own line");

    let start = inline ? marker : first;
    const comment = new RegExp(`^\\ufeff?${" ".repeat(column)}#`);
    while (!inline && start > bom) {
      const above = lineStart(text, start - 1);
      if (!comment.test(text.slice(above, start))) break;
      start = above;
    }
    // Comments reaching the top of the file are its header, not the first entry's.
    if (index === 0 && start <= bom && !inline) start = first;

    // Deeper-indented comments below the entry are part of it.
    let end = nextLine(text, last);
    for (let at = end; at < text.length; at = nextLine(text, at)) {
      const line = text.slice(at, nextLine(text, at));
      if (isBlank(line)) continue;
      const indent = line.length - line.trimStart().length;
      if (!line.trimStart().startsWith("#") || indent <= column) break;
      end = nextLine(text, at);
    }
    return { start, marker, end, column, inline };
  });
}

const blankLines = (gap: string): string =>
  (gap.match(/[^\n]*\n/g) ?? []).filter(isBlank).join("");

/** `indicator` is the parent's `:` or `-`; `empty` is what an emptied collection becomes. */
export function removeEntry(
  text: string,
  entries: Entry[],
  index: number,
  indicator: number,
  empty: "[]" | "{}",
  eol: string,
): string {
  const entry = entries[index] as Entry;
  const next = entries[index + 1];
  const previous = entries[index - 1];

  if (entries.length === 1) {
    const tail = text.slice(entry.end);
    if (entry.inline) {
      const lastLine = text.slice(lineStart(text, entry.end - 1), entry.end);
      const comment = entry.end === nextLine(text, entry.marker) ? /[ \t]+#[^\r\n]*/.exec(lastLine)?.[0] : "";
      return text.slice(0, entry.marker) + empty + (comment ?? "") + (/\n$/.test(lastLine) ? eol : "") + tail;
    }
    if (indicator < 0) return text.slice(0, entry.start) + empty + eol + tail;
    return text.slice(0, indicator + 1) + ` ${empty}` + text.slice(indicator + 1, entry.start) + tail;
  }
  if (entry.inline && next) {
    // Keep the parent's dash; the next key moves up beside it.
    const first = lineStart(text, entry.marker);
    const pad = /^ */.exec(text.slice(first))?.[0] ?? "";
    const between = text.slice(entry.end, lineStart(text, next.marker));
    const comments = (between.match(/[^\n]*\n/g) ?? [])
      .filter((l) => !isBlank(l))
      .map((l) => pad + l.trimStart())
      .join("");
    return text.slice(0, first) + comments + text.slice(first, entry.marker) + text.slice(next.marker);
  }
  let from = entry.start;
  let to = entry.end;
  if (next) to += blankLines(text.slice(entry.end, next.start)).length;
  else if (previous) {
    const gap = text.slice(previous.end, entry.start);
    from -= /(?:(?<=^|\n)[ \t\r]*\n)*$/.exec(gap)?.[0].length ?? 0;
  }
  return text.slice(0, from) + text.slice(to);
}

/** `lines` is the new entry, indented from column 0. */
export function insertEntry(
  text: string,
  entries: Entry[],
  index: number,
  lines: string[],
  eol: string,
): string {
  const { column } = entries[0] as Entry;
  const pad = " ".repeat(column);
  const block = lines.map((l) => pad + l + eol).join("");
  const gapAt = Math.min(index, entries.length - 2);
  const gap =
    gapAt >= 0
      ? blankLines(text.slice((entries[gapAt] as Entry).end, (entries[gapAt + 1] as Entry).start))
      : "";
  const before = entries[index];
  if (before?.inline)
    return text.slice(0, before.marker) + block.slice(column) + gap + pad + text.slice(before.marker);
  if (before) return text.slice(0, before.start) + block + gap + text.slice(before.start);
  const { end } = entries[entries.length - 1] as Entry;
  const head = text.slice(0, end);
  const added = head.endsWith("\n") ? gap + block : eol + gap + block.slice(0, -eol.length);
  return head + added + text.slice(end);
}

/** Reorders entries; blank lines and detached comments between them stay where they are. */
export function moveEntry(text: string, entries: Entry[], from: number, to: number, eol: string): string {
  const blocks = entries.map((e) => {
    if (e.inline) throw new YamlEditError("unsupported", "cannot move an inline entry");
    const block = text.slice(e.start, e.end);
    return block.endsWith("\n") ? block : block + eol;
  });
  blocks.splice(to, 0, ...blocks.splice(from, 1));
  const first = entries[0] as Entry;
  const last = entries[entries.length - 1] as Entry;
  let out = text.slice(0, first.start);
  entries.forEach((e, i) => {
    out += blocks[i] as string;
    const next = entries[i + 1];
    if (next) out += text.slice(e.end, next.start);
  });
  if (!text.slice(0, last.end).endsWith("\n")) out = out.slice(0, -eol.length);
  return out + text.slice(last.end);
}
