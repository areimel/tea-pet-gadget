import { describe, expect, it } from "vitest";
import { isContentFileName, isContentId, isContentSlug } from "../shared/ipc/content";

describe("content names", () => {
  it("accepts the four kinds of content id", () => {
    for (const id of ["teas", "title", "pet:sprout", "theme:sprout", "pet:a_1", `theme:${"a".repeat(24)}`]) expect(isContentId(id), id).toBe(true);
  });
  it("refuses anything else", () => {
    for (const id of ["", "tea", "pet:", "pet:Sprout", "pet:1a", "pet:a-b", "pet:../x", "pet:a/b", "font:x", `pet:${"a".repeat(25)}`, 4, null]) {
      expect(isContentId(id), String(id)).toBe(false);
    }
    expect(isContentSlug("sprout_2")).toBe(true);
    expect(isContentSlug("pet:sprout")).toBe(false);
  });
  it("takes plain document and image names only", () => {
    for (const n of ["teas.yaml", "title-sequence.yaml", "font_small.png", "CREDITS.md"]) expect(isContentFileName(n), n).toBe(true);
    for (const n of ["../teas.yaml", "a/b.png", "A.png", "x.json", ".yaml", "teas.yaml ", `${"a".repeat(41)}.png`]) {
      expect(isContentFileName(n), n).toBe(false);
    }
  });
});
