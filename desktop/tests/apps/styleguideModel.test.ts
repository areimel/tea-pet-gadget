import { describe, expect, it } from "vitest";
import {
  FAMILIES, activeEntry, anchorId, collectEntries, railGroups, railScrollTop, sheetSerial, spansRow,
} from "../../renderer/apps/styleguide/styleguideModel";

const spec = { label: "x", render: () => null };
const e = (id: string, family = "actions", title = id) => ({ entry: { id, title, family, specimens: [spec] } });

describe("collectEntries", () => {
  it("sorts by family order, then title", () => {
    const out = collectEntries({ "./a.tsx": e("zeta", "actions", "Zeta"), "./b.tsx": e("col", "foundations", "Colour"), "./c.tsx": e("alpha", "actions", "Alpha") });
    expect(out.map((x) => x.id)).toEqual(["col", "alpha", "zeta"]);
  });
  it("names the file for each kind of error", () => {
    expect(() => collectEntries({ "./a.tsx": {} })).toThrow(/\.\/a\.tsx/);
    expect(() => collectEntries({ "./b.tsx": e("Bad_Id") })).toThrow(/\.\/b\.tsx.*Bad_Id/);
    expect(() => collectEntries({ "./a.tsx": e("one"), "./b.tsx": e("one") })).toThrow(/\.\/b\.tsx.*duplicate.*\.\/a\.tsx/);
    expect(() => collectEntries({ "./c.tsx": e("one", "nope") })).toThrow(/\.\/c\.tsx.*family/);
    expect(() => collectEntries({ "./d.tsx": { entry: { id: "one", family: "actions", specimens: [] } } })).toThrow(/\.\/d\.tsx.*specimens/);
  });
});

describe("rail and anchors", () => {
  it("groups by family and leaves empty families out", () => {
    const entries = collectEntries({ "./a.tsx": e("a", "patterns"), "./b.tsx": e("b", "foundations") });
    expect(railGroups(entries).map((g) => g.id)).toEqual(["foundations", "patterns"]);
    expect(FAMILIES.length).toBe(8);
  });
  it("builds anchors and serials", () => {
    expect(anchorId("colour")).toBe("styleguide-colour");
    expect(sheetSerial(6)).toBe("SG-07");
  });
});

describe("activeEntry", () => {
  const tops = [{ id: "a", top: -300 }, { id: "b", top: -20 }, { id: "c", top: 400 }];
  it("picks the last sheet whose top has reached the offset, else the first", () => {
    expect(activeEntry(tops, 0)).toBe("b");
    expect(activeEntry(tops, 500)).toBe("c");
    expect(activeEntry([{ id: "a", top: 90 }, { id: "b", top: 900 }], 10)).toBe("a");
    expect(activeEntry([], 0)).toBeNull();
  });
});

describe("spansRow", () => {
  it("spans the row when wide or wider than a cell", () => {
    expect(spansRow({})).toBe(false);
    expect(spansRow({ width: 320 })).toBe(false);
    expect(spansRow({ width: 420 })).toBe(true);
    expect(spansRow({ wide: true })).toBe(true);
  });
});

describe("railScrollTop", () => {
  it("keeps the scroll when the item is in view", () => {
    expect(railScrollTop(100, 20, 50, 200)).toBe(50);
  });
  it("scrolls up to an item above the view", () => {
    expect(railScrollTop(30, 20, 50, 200, 8)).toBe(22);
    expect(railScrollTop(4, 20, 50, 200, 8)).toBe(0);
  });
  it("scrolls down just enough for an item below the view", () => {
    expect(railScrollTop(300, 20, 50, 200, 8)).toBe(128);
  });
  it("shows the top of an item taller than the view", () => {
    expect(railScrollTop(300, 400, 0, 200, 8)).toBe(292);
  });
});
