import { describe, expect, it } from "vitest";
import {
  YamlEditError,
  getIn,
  insertItem,
  insertKey,
  moveItem,
  removeItem,
  removeKey,
  setIn,
} from "../../shared/yaml";
import { comments, read } from "./helpers";

interface Tea {
  name: string;
  temp_c: number;
  steeps: number[];
}

const teas = read("teas.yaml");
const list = getIn(teas, ["teas"]) as Tea[];
const lines = (t: Tea): string =>
  `  - name: ${t.name}\n    temp_c: ${t.temp_c}\n    steeps: [${t.steeps.join(", ")}]\n`;
const header = teas.slice(0, teas.indexOf("  - name:"));
const file = (items: Tea[]): string => header + items.map(lines).join("");
const added: Tea = { name: "Mint", temp_c: 90, steeps: [60, 90] };

describe("tea list", () => {
  it("has the layout these tests assume", () => expect(file(list)).toBe(teas));

  it.each([0, 3, 6])("inserts at %i", (i) => {
    const expected = [...list.slice(0, i), added, ...list.slice(i)];
    expect(insertItem(teas, ["teas"], i, added)).toBe(file(expected));
  });

  it.each([0, 3, 5])("removes %i", (i) => {
    expect(removeItem(teas, ["teas"], i)).toBe(file(list.filter((_, j) => j !== i)));
  });

  it.each([
    [0, 5],
    [5, 0],
    [2, 3],
    [3, 2],
  ])("moves %i to %i", (from, to) => {
    const expected = [...list];
    expected.splice(to, 0, ...expected.splice(from, 1));
    expect(moveItem(teas, ["teas"], from, to)).toBe(file(expected));
  });

  it("removes down to one, then none, and takes new ones again", () => {
    let text = teas;
    while ((getIn(text, ["teas"]) as Tea[]).length > 1) text = removeItem(text, ["teas"], 0);
    expect(text).toBe(file(list.slice(-1)));
    text = removeItem(text, ["teas"], 0);
    expect(text).toBe(header.replace("teas:", "teas: []"));
    text = insertItem(text, ["teas"], 0, added);
    expect(getIn(text, ["teas"])).toEqual([added]);
    expect(comments(text)).toEqual(comments(teas));
  });

  it("appends to a file with no final newline", () => {
    const open = teas.trimEnd();
    expect(insertItem(open, ["teas"], 6, added)).toBe(file([...list, added]).trimEnd());
  });

  it("keeps CRLF line endings", () => {
    const crlf = teas.replace(/\n/g, "\r\n");
    const out = insertItem(crlf, ["teas"], 2, added);
    expect(out.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(setIn(crlf, ["teas", 0, "temp_c"], 81)).toBe(crlf.replace("temp_c: 80", "temp_c: 81"));
  });

  it("removes and adds keys inside an item, including the one beside the dash", () => {
    expect(removeKey(teas, ["teas", 0, "temp_c"])).toBe(teas.replace("    temp_c: 80\n", ""));
    expect(removeKey(teas, ["teas", 0, "name"])).toBe(
      teas.replace("  - name: Green\n    temp_c", "  - temp_c"),
    );
    expect(insertKey(teas, ["teas", 0], "note", "x", { before: "name" })).toBe(
      teas.replace("  - name: Green", "  - note: x\n    name: Green"),
    );
    expect(insertKey(teas, ["teas", 0], "note", "x")).toBe(
      teas.replace("50, 70]\n", "50, 70]\n    note: x\n"),
    );
  });
});

describe("comments travel with their entry", () => {
  const text = "# header\n\nl:\n  # one\n  - a: 1  # same line\n    # inside\n\n  # two\n  - a: 2\n\n# end\n";

  it("moves", () => {
    expect(moveItem(text, ["l"], 0, 1)).toBe(
      "# header\n\nl:\n  # two\n  - a: 2\n\n  # one\n  - a: 1  # same line\n    # inside\n\n# end\n",
    );
  });

  it("removes", () => {
    expect(removeItem(text, ["l"], 0)).toBe("# header\n\nl:\n  # two\n  - a: 2\n\n# end\n");
    expect(removeItem(text, ["l"], 1)).toBe("# header\n\nl:\n  # one\n  - a: 1  # same line\n    # inside\n\n# end\n");
  });

  it("leaves a file header where it is", () => {
    const root = "# about this file\n- a\n- b\n";
    expect(moveItem(root, [], 0, 1)).toBe("# about this file\n- b\n- a\n");
    expect(removeItem(root, [], 0)).toBe("# about this file\n- b\n");
  });
});

it("copies a card in the style of the one it copies", () => {
  const cards = read("title-sequence.yaml");
  const first = getIn(cards, ["cards", 0]);
  const out = insertItem(cards, ["cards"], 2, first);
  expect(out).toContain("    drop: { element: 0, ms: 900 }\n    chime: [[1047, 90], [2093, 420]]\n");
  expect(out.split("    drop: { element: 0, ms: 900 }")).toHaveLength(3);
});

describe("flow collections", () => {
  const text = "s: [15, 20, 25]  # c\nm: {a: 1,b: 2}\ne: []\n";

  it("inserts, removes and moves", () => {
    expect(insertItem(text, ["s"], 0, 5)).toContain("s: [5, 15, 20, 25]  # c");
    expect(insertItem(text, ["s"], 3, 30)).toContain("s: [15, 20, 25, 30]  # c");
    expect(removeItem(text, ["s"], 2)).toContain("s: [15, 20]  # c");
    expect(moveItem(text, ["s"], 0, 2)).toContain("s: [20, 25, 15]  # c");
    expect(insertItem(text, ["e"], 0, "No")).toContain('e: ["No"]');
    expect(insertKey(text, ["m"], "c", 3)).toContain("m: {a: 1,b: 2,c: 3}");
    expect(removeKey(removeKey(text, ["m", "a"]), ["m", "b"])).toContain("m: {}");
  });

  it("expands an empty list into a block for maps", () => {
    expect(insertItem(text, ["e"], 0, { a: 1 })).toContain("e:\n  - a: 1\n");
  });
});

describe("edges", () => {
  it("handles a byte order mark, a lone key beside a dash and an empty map", () => {
    expect(removeKey("\ufeffa: 1\nb: 2\n", ["a"])).toBe("\ufeffb: 2\n");
    expect(insertKey("\ufeffa: 1\n", [], "b", 2)).toBe("\ufeffa: 1\nb: 2\n");
    expect(removeKey("- a: 1  # c\n- b\n", [0, "a"])).toBe("- {}  # c\n- b\n");
    expect(insertKey("x: {}  # c\ny: 1\n", ["x"], "a", 1)).toBe("x:  # c\n  a: 1\ny: 1\n");
    expect(setIn("a:\n  b: 1\n  c: 2\nd: 1\n", ["a"], { x: 1 })).toBe("a:\n  x: 1\nd: 1\n");
    expect(setIn("a:\n  - 1\nd: 1\n", ["a"], 5)).toBe("a: 5\nd: 1\n");
    expect(setIn('r:\n  - "ab"\nd: 1\n', ["r"], ["ab", "cd"])).toBe('r:\n  - "ab"\n  - "cd"\nd: 1\n');
  });
});

describe("refusals", () => {
  const code = (run: () => unknown): string => {
    try {
      run();
    } catch (e) {
      if (e instanceof YamlEditError) return e.code;
      throw e;
    }
    return "none";
  };

  it("throws typed errors instead of damaging the text", () => {
    expect(code(() => getIn(teas, ["teas", 9]))).toBe("not-found");
    expect(code(() => setIn(teas, ["nope"], 1))).toBe("not-found");
    expect(code(() => setIn("a: [", ["a"], 1))).toBe("invalid");
    expect(code(() => insertKey(teas, ["teas", 0], "name", "x"))).toBe("exists");
    expect(code(() => insertItem(teas, ["teas"], 7, added))).toBe("not-found");
    expect(code(() => insertItem(teas, ["teas", 0], 0, 1))).toBe("unsupported");
    expect(code(() => setIn(teas, ["teas", 0, "temp_c"], undefined))).toBe("bad-value");
    expect(code(() => setIn("a: &x 1\nb: *x\n", ["a"], 2))).toBe("verify");
    expect(code(() => setIn("a: &x {k: 1}\nb: *x\n", ["b", "k"], 2))).toBe("unsupported");
    expect(code(() => setIn("a:\n  - 1\n  # why\n  - 2\n", ["a"], [3]))).toBe("unsupported");
    expect(code(() => removeItem("a: [1, # why\n  2]\n", ["a"], 0))).toBe("unsupported");
    expect(code(() => removeItem("- - a\n  - b\n", [0], 0))).toBe("unsupported");
  });
});
