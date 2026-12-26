/** A file of nothing but comments and empty lines has no collection to edit: one is written below them. */
import { renderEntry } from "./render";
import { sourceOf } from "./set";
import { verified } from "./verify";

export const isBlank = (text: string): boolean =>
  text.replace(/^\ufeff/, "").split("\n").every((line) => /^\s*(#.*)?\r?$/.test(line));

/** `value` is a mapping or a list; it is written in block style. */
export function appendToBlank(text: string, value: Record<string, unknown> | unknown[]): string {
  const src = sourceOf(text);
  const lines = Array.isArray(value)
    ? value.flatMap((item) => renderEntry(src, null, item))
    : Object.entries(value).flatMap(([key, v]) => renderEntry(src, key, v));
  const head = text === "" || text.endsWith("\n") || text === "\ufeff" ? text : text + src.eol;
  return verified(head + lines.map((line) => line + src.eol).join(""), value);
}
