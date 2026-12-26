/** Renames one key of a mapping in place: its position, value and comments stay. */
import { isMap, isScalar, parseDocument } from "yaml";
import { parse, YamlEditError, type KeyPath } from "../../../shared/yaml";
import { formatScalar } from "../../../shared/yaml/scalar";

export function renameKey(text: string, path: KeyPath, to: string): string {
  const from = String(path[path.length - 1] ?? "");
  if (from === to) return text;
  const before = parse(text);
  if (!before.ok) throw new YamlEditError("invalid", before.message);
  const doc = parseDocument(text);
  const map: unknown = path.length > 1 ? doc.getIn(path.slice(0, -1), true) : doc.contents;
  if (!isMap(map)) throw new YamlEditError("unsupported", "not a mapping");
  const keys = map.items.map((p) => (isScalar(p.key) ? String(p.key.value) : ""));
  const index = keys.indexOf(from);
  if (index < 0) throw new YamlEditError("not-found", `no such key: ${from}`);
  if (keys.includes(to)) throw new YamlEditError("exists", `key already there: ${to}`);

  const spans = map.items.map((p) => {
    const key = isScalar(p.key) ? p.key.range : null;
    const value = (p.value as { range?: [number, number, number] } | null)?.range;
    return key && value ? { start: key[0], keyEnd: key[1], value: value[0] } : null;
  });
  const span = spans[index];
  if (!span) throw new YamlEditError("unsupported", "cannot find the key");
  const written = formatScalar(to, map.flow === true);
  let end = span.keyEnd;
  let insert = written;
  const between = text.slice(span.keyEnd, span.value);
  if (/^:[ \t]+$/.test(between)) {
    // Keep a column of values aligned, if the siblings have one.
    const columns = new Set(spans.map((s) => (s ? s.value - s.start : -1)));
    const aligned = !map.flow && spans.length > 1 && columns.size === 1
      && spans.some((s) => s !== null && s.value - s.keyEnd > 2);
    const gap = aligned ? Math.max(1, span.value - span.start - written.length - 1) : between.length - 1;
    insert = `${written}:${" ".repeat(gap)}`;
    end = span.value;
  }
  const out = text.slice(0, span.start) + insert + text.slice(end);

  const after = parse(out);
  let mapAfter: unknown = after.ok ? after.value : undefined;
  for (const part of path.slice(0, -1)) mapAfter = (mapAfter as Record<string | number, unknown> | undefined)?.[part];
  const got = typeof mapAfter === "object" && mapAfter !== null ? Object.keys(mapAfter) : [];
  if (got.length !== keys.length || !got.includes(to)) throw new YamlEditError("verify", "the rename did not read back");
  return out;
}
