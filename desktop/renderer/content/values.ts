/** Reading and writing one value of a document. */
import { insertKey, parse, removeKey, setIn, YamlEditError, type KeyPath } from "../../shared/yaml";

/** The value at `path` in a parsed document, or undefined. */
export function valueIn(value: unknown, path: KeyPath): unknown {
  let at = value;
  for (const part of path) {
    if (typeof at !== "object" || at === null || !Object.prototype.hasOwnProperty.call(at, part)) return undefined;
    at = (at as Record<string | number, unknown>)[part];
  }
  return at;
}

/**
 * Sets the value at `path`, adding the key when its mapping lacks it. With `optional`, an empty
 * string removes the key instead.
 */
export function writeValue(text: string, path: KeyPath, value: unknown, optional = false): string {
  const doc = parse(text);
  if (!doc.ok) throw new YamlEditError("invalid", doc.message);
  const exists = valueIn(doc.value, path) !== undefined;
  if (optional && value === "") return exists ? removeKey(text, path) : text;
  if (exists) return setIn(text, path, value);
  const key = path[path.length - 1];
  if (typeof key !== "string") return setIn(text, path, value);
  return insertKey(text, path.slice(0, -1), key, value);
}

const NUMBER = /^\s*-?(\d+(\.\d*)?|\.\d+)\s*$/;

/** What a number box stores: a number, else exactly what was typed (the build's checker reports it). */
export function typedNumber(typed: string): number | string {
  const n = Number(typed);
  return NUMBER.test(typed) && Number.isFinite(n) ? n : typed;
}

/** A value as the text of an input. */
export const inputText = (value: unknown): string =>
  value === undefined || value === null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);

/** A number box keeps what was typed ("1.") while the document still holds what that typing stored. */
export interface Draft { typed: string; stored: unknown }

export const shownNumber = (draft: Draft | null, value: unknown): string =>
  draft && Object.is(draft.stored, value) ? draft.typed : inputText(value);
