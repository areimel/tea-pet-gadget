/** How the text differs from what the checker read, so that old messages do not sit on the wrong thing. Pure. */
import { parse, type KeyPath } from "../../shared/yaml";

export interface SinceCheck {
  /** The outermost places whose value is no longer what was checked. */
  changed: KeyPath[];
  /** A list may have shifted, so no list position can be trusted. */
  moved: boolean;
}

const isMap = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function compare(a: unknown, b: unknown, path: KeyPath, out: SinceCheck): void {
  if (same(a, b)) return;
  if (Array.isArray(a) && Array.isArray(b)) {
    // An insert or remove changes the length; a move changes two or more places at once.
    if (a.length !== b.length || a.filter((item, i) => !same(item, b[i])).length > 1) {
      out.moved = true;
      out.changed.push(path);
    } else a.forEach((item, i) => compare(item, b[i], [...path, i], out));
  } else if (isMap(a) && isMap(b)) {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (Object.hasOwn(a, key) && Object.hasOwn(b, key)) compare(a[key], b[key], [...path, key], out);
      else out.changed.push([...path, key]);
    }
  } else out.changed.push(path);
}

/** Null while the text is the checked one. Text that cannot be read counts as changed everywhere. */
export function changesSince(checked: string, text: string): SinceCheck | null {
  if (checked === text) return null;
  const before = parse(checked);
  const after = parse(text);
  const out: SinceCheck = { changed: [], moved: false };
  if (before.ok && after.ok) compare(before.value, after.value, [], out);
  else out.changed.push([]);
  return out;
}

/** Whether a message about `path` may no longer be true of what is there now. */
export function isOutdated(since: SinceCheck, path: KeyPath): boolean {
  if (since.moved && path.some((part) => typeof part === "number")) return true;
  return since.changed.some((c) => c.length <= path.length && c.every((part, i) => part === path[i]));
}
