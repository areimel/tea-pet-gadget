import { describe, expect, it } from "vitest";
import { editedTeaCount, teaChanges } from "../../shared/edits/teaChanges";

const BASE = `# my teas
teas:
  - name: Green   # spring
    temp_c: 80
    steeps: [15, 20, 25]
  - name: Oolong
    temp_c: 95
    steeps: [20, 90]
`;
const brief = (text: string, base = BASE) => teaChanges(base, text).map((c) => [c.what, c.from, c.to]);
const undoAll = (text: string, base = BASE) => {
  let out = text;
  for (let i = 0; i < 20; i++) {
    const next = teaChanges(base, out).find((c) => c.undo);
    if (!next) break;
    out = next.undo!(out);
  }
  return out;
};

describe("tea changes", () => {
  it("is empty for the same text and for comments alone", () => {
    expect(teaChanges(BASE, BASE)).toEqual([]);
    expect(teaChanges(BASE, BASE.replace("# spring", "# summer"))).toEqual([]);
  });

  it("names a changed temperature and steep time, and undoes each alone, keeping comments", () => {
    const text = BASE.replace("temp_c: 80", "temp_c: 75").replace("[20, 90]", "[20, 100]");
    expect(brief(text)).toEqual([["Green, water", "80 °C", "75 °C"], ["Oolong, steep 2", "1:30", "1:40"]]);
    const [water, steep] = teaChanges(BASE, text);
    expect(water!.undo!(text)).toBe(BASE.replace("[20, 90]", "[20, 100]"));
    expect(steep!.undo!(text)).toBe(BASE.replace("temp_c: 80", "temp_c: 75"));
    expect(editedTeaCount(teaChanges(BASE, text))).toBe(2);
  });

  it("undoes added and removed steeps", () => {
    const added = BASE.replace("[15, 20, 25]", "[15, 20, 25, 30, 40]");
    expect(brief(added)).toEqual([["Green, steep 4", "none", "0:30"], ["Green, steep 5", "none", "0:40"]]);
    expect(undoAll(added)).toBe(BASE);
    const removed = BASE.replace("[15, 20, 25]", "[15]");
    expect(brief(removed)).toEqual([["Green, steep 2", "0:20", "none"], ["Green, steep 3", "0:25", "none"]]);
    expect(undoAll(removed)).toBe(BASE);
    expect(editedTeaCount(teaChanges(BASE, removed))).toBe(1);
  });

  it("matches a renamed tea by position", () => {
    const text = BASE.replace("name: Green", "name: Sencha");
    expect(brief(text)).toEqual([["Sencha, name", "Green", "Sencha"]]);
    expect(undoAll(text)).toBe(BASE);
  });

  it("offers to undo an added tea but not a removed one or a new order", () => {
    const added = `${BASE}  - name: Black\n    temp_c: 95\n    steeps: [15]\n`;
    expect(brief(added)).toEqual([["Black, new tea", "none", "added"]]);
    expect(undoAll(added)).toBe(BASE);
    const removed = BASE.slice(0, BASE.indexOf("  - name: Oolong"));
    expect(teaChanges(BASE, removed)).toMatchObject([{ what: "Oolong, tea", to: "removed", undo: null }]);
    const swapped = "teas:\n  - {name: Oolong, temp_c: 95, steeps: [20, 90]}\n  - {name: Green, temp_c: 80, steeps: [15, 20, 25]}\n";
    expect(teaChanges(BASE, swapped)).toMatchObject([{ key: "order", from: "Green, Oolong", to: "Oolong, Green", undo: null }]);
    expect(editedTeaCount(teaChanges(BASE, swapped))).toBe(0);
  });

  it("puts back a missing value and a missing list", () => {
    const text = BASE.replace("    temp_c: 80\n", "").replace("    steeps: [20, 90]\n", "");
    expect(brief(text)).toEqual([["Green, water", "80 °C", "none"], ["Oolong, steep times", "0:20, 1:30", "none"]]);
    expect(brief(undoAll(text))).toEqual([]);
  });

  it("does not throw on text that cannot be read, on either side", () => {
    for (const bad of ["teas: [", "teas: 3\n", "- a\n- b\n"]) {
      expect(teaChanges(BASE, bad)).toMatchObject([{ key: "file", tea: "", to: "cannot be read", undo: null }]);
      expect(teaChanges(bad, BASE)).toMatchObject([{ key: "file", from: "cannot be read", undo: null }]);
    }
    const odd = "teas:\n  - just a word\n  - name: Oolong\n    temp_c: hot\n    steeps: [a]\n";
    expect(() => undoAll(odd)).not.toThrow();
    const [first] = teaChanges(BASE, BASE.replace("temp_c: 80", "temp_c: 1"));
    expect(first!.undo!("teas: [")).toBe("teas: [");
  });

  it("undoes the tea it listed when another has the same name", () => {
    const renamed = BASE.replace("name: Oolong", "name: Green");
    const name = teaChanges(BASE, renamed).find((c) => c.what.endsWith(", name"))!;
    expect(name.undo!(renamed)).toBe(BASE);
    const added = `${BASE}  - name: Green\n    temp_c: 70\n    steeps: [5]\n`;
    expect(brief(added)).toEqual([["Green, new tea", "none", "added"]]);
    expect(undoAll(added)).toBe(BASE);
  });

  it("pairs a renamed tea by what it holds when another was deleted", () => {
    const text = "teas:\n  - {name: Sencha, temp_c: 95, steeps: [20, 90]}\n";
    expect(brief(text)).toEqual([["Sencha, name", "Oolong", "Sencha"], ["Green, tea", "in the list", "removed"]]);
    expect(undoAll(text)).toContain("name: Oolong, temp_c: 95");
  });
});
