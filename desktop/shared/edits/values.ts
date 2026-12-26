/** Reading and writing one value of a document. */
import { insertKey, parse, removeKey, setIn, YamlEditError, type KeyPath } from "../yaml";

/** The value at `path` in a parsed document, or undefined. */
export function valueIn(value: unknown, path: KeyPath): unknown {
  let at = value;
  for (const part of path) {
    if (typeof at !== "object" || at === null || !Object.prototype.hasOwnProperty.call(at, part)) return undefined;
    at = (at as Record<string | number, unknown>)[part];
  }
  return at;
}

/** The text as data. Throws YamlEditError when it cannot be parsed. */
export function parsedValue(text: string): unknown {
  const doc = parse(text);
  if (!doc.ok) throw new YamlEditError("invalid", doc.message);
  return doc.value;
}

/**
 * Sets the value at `path`, adding the key when its mapping lacks it. With `optional`, an empty
 * string removes the key instead.
 */
export function writeValue(text: string, path: KeyPath, value: unknown, optional = false): string {
  const exists = valueIn(parsedValue(text), path) !== undefined;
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

/** What an on/off field writes: an optional one that is off is left out of the file. */
export const switchValue = (on: boolean, optional = false): boolean | "" => on || (optional ? "" : false);
