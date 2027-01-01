import { describe, expect, it } from "vitest";
import { releaseB } from "../../renderer/home/gadgetPress";

describe("releasing button B", () => {
  it("is a press before the hold time", () => {
    expect(releaseB({ downAt: 100, held: false }, 599, 500)).toBe("press");
  });
  it("is a hold after it, even if the timer has not run", () => {
    expect(releaseB({ downAt: 100, held: false }, 600, 500)).toBe("hold");
  });
  it("does nothing once the hold has fired, or with no press", () => {
    expect(releaseB({ downAt: 100, held: true }, 900, 500)).toBe("none");
    expect(releaseB(null, 900, 500)).toBe("none");
  });
});
