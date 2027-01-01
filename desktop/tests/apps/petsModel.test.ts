import { describe, expect, it } from "vitest";
import { playable, readAnimations, readImages, readReaction } from "../../shared/edits/pets";
import { screensWithPet } from "../../shared/edits/themes";
import { shownStep, stepAfterRemove } from "../../renderer/apps/pets/frameSteps";
import { motionLabel, stateDetail, stateLabel } from "../../renderer/apps/pets/reactionLabels";
import { frameAt, frameRect, gridOf, MAX_CELLS, zoomFor } from "../../renderer/apps/pets/sheetGrid";

describe("sheet grid", () => {
  const grid = gridOf(160, 480, 32, 32);

  it("counts whole frames", () => {
    expect(grid).toMatchObject({ columns: 5, rows: 15, count: 75 });
    expect(gridOf(100, 70, 32, 32)).toMatchObject({ columns: 3, rows: 2, count: 6 });
  });

  it("refuses sizes that cannot be drawn", () => {
    for (const bad of [0, -1, 1.5, "32", undefined]) expect(gridOf(160, 480, bad, 32)).toBeNull();
    expect(gridOf(16, 16, 32, 32)).toBeNull();
    expect(gridOf(MAX_CELLS + 1, 1, 1, 1)).toBeNull();
  });

  it("numbers frames left to right, top to bottom", () => {
    if (!grid) throw new Error("no grid");
    expect(frameAt(grid, 0, 1)).toBe(5);
    expect(frameAt(grid, 4, 14)).toBe(74);
    expect(frameRect(grid, 11)).toEqual({ x: 32, y: 64, w: 32, h: 32 });
    for (const bad of [-1, 75, 1.5, "3"]) expect(frameRect(grid, bad)).toBeNull();
    for (let i = 0; i < grid.count; i++) {
      const r = frameRect(grid, i);
      expect(r && frameAt(grid, r.x / 32, r.y / 32)).toBe(i);
    }
    expect(zoomFor(grid)).toBe(2);
    expect(zoomFor(grid, 8)).toBe(1);
  });
});

describe("reading a pet of any shape", () => {
  it("copes with nonsense", () => {
    for (const pet of [undefined, null, 3, "x", [], { animations: 4, states: "no" }]) {
      expect(readAnimations(pet)).toEqual([]);
      expect(readReaction(pet, "idle")).toEqual({ animation: "", motion: "" });
      expect(readImages(pet)).toEqual({ sheet: "", background: "" });
    }
    expect(readAnimations({ animations: { a: null, b: { frames: "1", fps: "x", loop: "true" } } })).toEqual([
      { name: "a", frames: [], fps: undefined, loop: false },
      { name: "b", frames: [], fps: "x", loop: false },
    ]);
  });

  it("plays only what the clock can", () => {
    const base = { name: "a", frames: [1, "x", -2, 3], fps: 4, loop: true };
    expect(playable(base)).toEqual({ frames: [1, 3], fps: 4, loop: true });
    expect(playable({ ...base, frames: [] })).toBeNull();
    for (const fps of [0, "4", Number.POSITIVE_INFINITY]) expect(playable({ ...base, fps })).toBeNull();
  });
});

describe("preview screens", () => {
  const theme = { screens: { b: { elements: [{ type: "pet" }] }, c: { elements: [{ type: "text" }] }, a: { elements: [null, { type: "pet" }] } } };

  it("lists the screens with a pet in the contract's order", () => {
    expect(screensWithPet(theme, ["a", "b", "c"])).toEqual(["a", "b"]);
    expect(screensWithPet(theme)).toEqual(["b", "a"]);
    expect(screensWithPet(undefined)).toEqual([]);
    expect(screensWithPet({ screens: { a: null } })).toEqual([]);
  });
});

describe("labels", () => {
  it("falls back to the raw name", () => {
    expect(stateLabel("tea_ready")).toBe("Tea is ready");
    expect(stateLabel("dancing")).toBe("dancing");
    expect(stateLabel("constructor")).toBe("constructor");
    expect(stateDetail("dancing")).toBe("");
    expect(motionLabel("spin")).toBe("spin");
  });
});

describe("frame strip selection", () => {
  it("forgets a step the list no longer has", () => {
    expect(shownStep(2, 3)).toBe(2);
    expect(shownStep(3, 3)).toBeNull();
    expect(shownStep(null, 3)).toBeNull();
  });

  it("stays in place after a removal", () => {
    expect(stepAfterRemove(1, 4)).toBe(1);
    expect(stepAfterRemove(3, 4)).toBe(2);
    expect(stepAfterRemove(0, 1)).toBeNull();
  });
});
