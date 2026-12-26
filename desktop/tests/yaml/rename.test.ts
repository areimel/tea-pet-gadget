import { describe, expect, it } from "vitest";
import { YamlEditError, getIn, insertItem, insertKey, renameKey } from "../../shared/yaml";
import { changedLines, read } from "./helpers";

const pet = read("pets/sprout/pet.yaml");

describe("renameKey", () => {
  it("keeps position, comments and the column of values", () => {
    const out = renameKey(pet, ["animations", "watch"], "stare");
    const [line, ...others] = changedLines(pet, out);
    expect(others).toEqual([]);
    expect(out.split("\n")[line!]).toMatch(/^ {2}stare: {2}\{ frames/);
    expect(Object.keys(getIn(out, ["animations"]) as object).indexOf("stare"))
      .toBe(Object.keys(getIn(pet, ["animations"]) as object).indexOf("watch"));
    expect(renameKey(out, ["animations", "stare"], "watch")).toBe(pet);
  });
  it("leaves the spacing alone where there is no column, and keeps quotes", () => {
    expect(renameKey("a:   1  # one\n", ["a"], "bb")).toBe("bb:   1  # one\n");
    expect(renameKey("m: { 'a': 1, b: 2 }\n", ["m", "a"], "c")).toBe("m: { 'c': 1, b: 2 }\n");
    expect(renameKey("a: 1\n", ["a"], "true")).toBe('"true": 1\n');
  });
  it("refuses a taken or missing key", () => {
    const code = (fn: () => unknown) => {
      try { fn(); } catch (e) { return (e as YamlEditError).code; }
      return "none";
    };
    expect(code(() => renameKey(pet, ["animations", "watch"], "idle"))).toBe("exists");
    expect(code(() => renameKey(pet, ["animations", "nope"], "x"))).toBe("not-found");
  });
});

describe("a file of comments only", () => {
  it("gets a block mapping or list below its comments", () => {
    expect(insertKey("# c\n", [], "teas", [{ name: "A", steeps: [1] }])).toBe("# c\nteas:\n  - name: A\n    steeps: [1]\n");
    expect(insertKey("", [], "a", 1)).toBe("a: 1\n");
    expect(insertKey("# c\r\n\r\n# d", [], "a", 1)).toBe("# c\r\n\r\n# d\r\na: 1\r\n");
    expect(insertItem("# c\n", [], 0, 5)).toBe("# c\n- 5\n");
  });
});
