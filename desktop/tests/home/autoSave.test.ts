import { describe, expect, it } from "vitest";
import { nextAttempted, saveStateOf, shouldAutoSave, type AutoSaveInput } from "../../renderer/home/autoSaveModel";

const input = (over: Partial<AutoSaveInput>): AutoSaveInput =>
  ({ text: "b", dirty: true, saving: false, attempted: null, ...over });

describe("autosave", () => {
  it("saves a changed document that is not being saved", () => {
    expect(shouldAutoSave(input({}))).toBe(true);
    expect(shouldAutoSave(input({ dirty: false }))).toBe(false);
    expect(shouldAutoSave(input({ saving: true }))).toBe(false);
  });

  it("saves again after a save when the text moved on meanwhile", () => {
    expect(shouldAutoSave(input({ text: "c", attempted: "b" }))).toBe(true);
  });

  it("does not retry a text that a save started elsewhere failed to write", () => {
    expect(nextAttempted(input({ saving: true, sending: "b" }))).toBe("b");
  });

  it("does not retry the text that failed", () => {
    expect(shouldAutoSave(input({ attempted: "b" }))).toBe(false);
    expect(saveStateOf(input({ attempted: "b" }))).toBe("failed");
  });

  it("forgets the attempt once clean, not while saving", () => {
    expect(nextAttempted(input({ dirty: false, attempted: "b" }))).toBeNull();
    expect(nextAttempted(input({ dirty: false, saving: true, attempted: "b" }))).toBe("b");
    expect(nextAttempted(input({ attempted: "b" }))).toBe("b");
  });

  it("names the state", () => {
    expect(saveStateOf(input({}))).toBe("unsaved");
    expect(saveStateOf(input({ saving: true }))).toBe("saving");
    expect(saveStateOf(input({ dirty: false }))).toBe("saved");
  });
});
