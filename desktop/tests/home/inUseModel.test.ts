import { describe, expect, it } from "vitest";
import { petThumb, themeSwatches } from "../../renderer/home/inUseModel";

describe("in use pictures", () => {
  it("takes the theme's first four colours", () => {
    const colors = { a: "#000001", b: "nonsense", c: "#000002", d: "#000003", e: "#000004", f: "#000005" };
    expect(themeSwatches({ colors })).toEqual(["#000001", "#000002", "#000003", "#000004"]);
    expect(themeSwatches(undefined)).toEqual([]);
  });

  it("finds the first idle frame on the sheet, or nothing", () => {
    const pet = { sprite: { frame: [10, 10] }, animations: { idle: { frames: [4] } } };
    expect(petThumb(pet, 30, 30, 30)).toMatchObject({ x: 10, y: 10, zoom: 4 });
    expect(petThumb(pet, 10, 10, 30)).toBeNull();
    expect(petThumb({}, 30, 30, 30)).toBeNull();
  });
});
