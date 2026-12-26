import { isPlainObject, parse } from "./document";
import { YamlEditError } from "./errors";

export function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a === "number" && typeof b === "number") return Number.isNaN(a) && Number.isNaN(b);
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((v, i) => equal(v, b[i]));
  if (!isPlainObject(a) || !isPlainObject(b)) return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((k) => Object.prototype.hasOwnProperty.call(b, k) && equal(a[k], b[k]))
  );
}

/** Only null, booleans, numbers, strings, arrays and plain objects can be written. */
export function assertWritable(value: unknown): void {
  if (value === null || ["boolean", "number", "string"].includes(typeof value)) return;
  if (Array.isArray(value)) return value.forEach(assertWritable);
  if (isPlainObject(value)) return Object.values(value).forEach(assertWritable);
  throw new YamlEditError("bad-value", `cannot write a ${typeof value} as YAML`);
}

/** Returns `text` only if it reads back as exactly `expected`. */
export function verified(text: string, expected: unknown): string {
  const result = parse(text);
  if (!result.ok)
    throw new YamlEditError("verify", `edit would break line ${result.line}: ${result.message}`);
  if (!equal(result.value, expected))
    throw new YamlEditError("verify", "edit would not read back as intended (anchor, tag or merge?)");
  return text;
}
