import { describe, expect, it } from "vitest";
import { saveStatus } from "../renderer/shell/shellModel";

describe("saveStatus", () => {
  it("words the open screen's save state", () => {
    expect(saveStatus({ saveState: "saved" })).toBe("Saved");
    expect(saveStatus({ saveState: "unsaved", count: "3 teas" })).toBe("Unsaved changes");
    expect(saveStatus({ saveState: "error" })).toBe("Save failed");
  });
  it("is null where nothing is saved", () => {
    expect(saveStatus(null)).toBeNull();
    expect(saveStatus({ count: "5 sheets" })).toBeNull();
  });
});
