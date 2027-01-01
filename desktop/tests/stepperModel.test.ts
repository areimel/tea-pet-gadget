import { describe, expect, it } from "vitest";
import { parseNumber, stepText } from "../renderer/components/common/stepperModel";

describe("parseNumber", () => {
  it("reads plain decimal numbers", () => {
    expect(["25", " 95 ", "-3", "1.5", ".5", "2."].map(parseNumber)).toEqual([25, 95, -3, 1.5, 0.5, 2]);
  });
  it("refuses anything else", () => {
    expect(["", " ", "abc", "1:10", "0x10", "1e3", "Infinity", "-"].map(parseNumber)).toEqual(Array(8).fill(null));
  });
});

describe("stepText", () => {
  it("adds and subtracts with no limits", () => {
    expect(stepText("25", 5)).toBe("30");
    expect(stepText("0", -5)).toBe("-5");
    expect(stepText("100000", 5)).toBe("100005");
  });
  it("keeps decimals clean", () => {
    expect(stepText("0.2", 0.1)).toBe("0.3");
    expect(stepText("1.25", -1)).toBe("0.25");
  });
  it("has no answer for text that is not a number", () => {
    expect(stepText("", 5)).toBeNull();
    expect(stepText("hot", 5)).toBeNull();
  });
  it("uses the caller's parse and format", () => {
    const parse = (t: string) => {
      const m = /^(\d+):(\d\d)$/.exec(t);
      return m ? Number(m[1]) * 60 + Number(m[2]) : null;
    };
    const format = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
    expect(stepText("0:55", 5, { parse, format })).toBe("1:00");
    expect(stepText("55", 5, { parse, format })).toBeNull();
  });
});
