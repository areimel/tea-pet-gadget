import { describe, expect, it } from "vitest";
import { changesSince, isOutdated } from "../../renderer/content/staleness";
import { insertItem, moveItem, removeItem, renameKey, setIn } from "../../shared/yaml";

const text = "teas:\n  - name: A\n    temp_c: 80\n    steeps: [10, 20]\n  - name: B\n    temp_c: 80\n";
const since = (next: string) => changesSince(text, next)!;

describe("changesSince", () => {
  it("is null for the checked text and empty for a change of comments only", () => {
    expect(changesSince(text, text)).toBeNull();
    expect(since(`# hi\n${text}`)).toEqual({ changed: [], moved: false });
  });
  it("names the one value that changed, leaving the rest trusted", () => {
    const s = since(setIn(text, ["teas", 0, "temp_c"], 90));
    expect(s).toEqual({ changed: [["teas", 0, "temp_c"]], moved: false });
    expect(isOutdated(s, ["teas", 0, "temp_c"])).toBe(true);
    for (const path of [["teas", 0, "name"], ["teas", 1, "temp_c"], ["teas", 0], ["teas"], []])
      expect(isOutdated(s, path)).toBe(false);
  });
  it.each([
    ["insert", insertItem(text, ["teas"], 0, { name: "C" })],
    ["remove", removeItem(text, ["teas"], 0)],
    ["move", moveItem(text, ["teas"], 0, 1)],
    ["move then edit", setIn(moveItem(text, ["teas"], 0, 1), ["teas", 0, "temp_c"], 70)],
    ["move of numbers", moveItem(text, ["teas", 0, "steeps"], 0, 1)],
  ])("trusts no list position after %s", (_name, next) => {
    const s = since(next);
    expect(s.moved).toBe(true);
    expect(isOutdated(s, ["teas", 1, "temp_c"])).toBe(true);
    expect(isOutdated(s, ["other"])).toBe(false);
  });
  it("treats added, removed and renamed keys as changes at those keys", () => {
    const s = since(renameKey(text, ["teas", 1, "temp_c"], "temp"));
    expect(s.moved).toBe(false);
    expect(isOutdated(s, ["teas", 1, "temp_c"])).toBe(true);
    expect(isOutdated(s, ["teas", 1, "name"])).toBe(false);
  });
  it("counts text that cannot be read as changed everywhere", () => {
    expect(isOutdated(since("a: ["), [])).toBe(true);
  });
});
