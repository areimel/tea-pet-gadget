import { describe, expect, it } from "vitest";
import {
  formatKeyPath,
  getIn,
  insertItem,
  insertKey,
  moveItem,
  parseKeyPath,
  removeItem,
  removeKey,
  setIn,
} from "../../shared/yaml";
import { FILES, changedLines, comments, paths, read } from "./helpers";

function other(value: unknown): unknown {
  if (typeof value === "number") return value + 1;
  if (typeof value === "boolean") return !value;
  return `${String(value)}z`;
}

// Every node of every file, several parses each: slow on the largest one.
describe.each(FILES)("%s", { timeout: 300_000 }, (file) => {
  const text = read(file);
  // A spread sample on the big file (each path costs several parses); YAML_ALL=1 takes them all.
  const every = paths(text);
  const stride = process.env.YAML_ALL ? 1 : Math.ceil(every.length / 150);
  const all = every.filter((_, i) => i % stride === 0);

  it("a no-op set of every node returns the same text", () => {
    for (const path of all) expect(setIn(text, path, getIn(text, path))).toBe(text);
  });

  it("changing any scalar changes exactly one line and no comment", () => {
    for (const path of all) {
      const value = getIn(text, path);
      if (typeof value === "object" && value !== null) continue;
      const out = setIn(text, path, other(value));
      expect(changedLines(text, out), formatKeyPath(path)).toHaveLength(1);
      expect(comments(out)).toEqual(comments(text));
      expect(setIn(out, path, value), formatKeyPath(path)).toBe(text);
    }
  });

  it("key paths round-trip", () => {
    for (const path of all) expect(parseKeyPath(formatKeyPath(path))).toEqual(path);
  });

  it("a key or item that is added and removed again leaves no trace", () => {
    for (const path of [[], ...all]) {
      const value = getIn(text, path);
      if (typeof value !== "object" || value === null) continue;
      if (Array.isArray(value)) {
        for (const i of [0, value.length]) {
          const out = insertItem(text, path, i, value[0]);
          expect(removeItem(out, path, i), formatKeyPath(path)).toBe(text);
        }
      } else {
        const keys = Object.keys(value);
        for (const opts of [{ before: keys[0] }, {}, { after: keys[0] }]) {
          const out = insertKey(text, path, "added", 1, opts);
          expect(removeKey(out, [...path, "added"]), formatKeyPath(path)).toBe(text);
        }
      }
    }
  });

  it("every entry can be removed, and every sequence item duplicated and moved", () => {
    for (const path of all) {
      const parent = path.slice(0, -1);
      const last = path[path.length - 1] as string | number;
      const container = getIn(text, parent) as object;
      // Each call verifies its own result against the intended value.
      if (typeof last === "string") {
        removeKey(text, path);
        continue;
      }
      removeItem(text, parent, last);
      const doubled = insertItem(text, parent, last, getIn(text, path));
      expect(comments(doubled)).toEqual(comments(text));
      insertItem(text, parent, last + 1, getIn(text, path));
      const end = Object.keys(container).length - 1;
      const moved = moveItem(text, parent, last, end);
      expect(comments(moved).sort()).toEqual(comments(text).sort());
      expect(moveItem(moved, parent, end, last)).toBe(text);
    }
  });
});
