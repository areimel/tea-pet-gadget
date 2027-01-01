import { describe, expect, it } from "vitest";
import { dimShade, keyLabels, momentStrip } from "../../renderer/home/gadgetStrip";

describe("the moment strip", () => {
  it("presses the current moment and disables what cannot be shown, saying why", () => {
    const strip = momentStrip("ready", (m) => m !== "nearly");
    expect(strip.filter((m) => m.pressed).map((m) => m.label)).toEqual(["Tea is ready"]);
    expect(strip.filter((m) => m.disabled)).toEqual([expect.objectContaining({ moment: "nearly", title: "This tea has no steep long enough" })]);
    expect(strip).toHaveLength(6);
  });
  it("is all disabled with no tea", () => {
    expect(momentStrip(null, () => false).every((m) => m.disabled && m.title === "There is no tea to show")).toBe(true);
  });
});

describe("the key labels", () => {
  it("takes the words from the screen's hints", () => {
    const labels = keyLabels({ a: "PAUSE", b: "", notice: ["Double-Click A: Skip", "Hold B: End Session"] });
    expect(labels.a).toBe("Button A: pause");
    expect(labels.b).toBe("Button B: nothing right now. Hold it, or press Shift+Enter, for: end session");
    expect(labels.hold).toBe("Hold B: end session");
  });
});

describe("the shade over a dimmed screen", () => {
  it("follows the two backlight levels", () => {
    expect(dimShade(200, 50)).toBe(0.75);
    expect(dimShade(100, 100)).toBe(0);
  });
});
