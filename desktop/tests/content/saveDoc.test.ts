import { describe, expect, it, vi } from "vitest";
import { saveContent, type SaveIo } from "../../renderer/content/saveDoc";

const sent = { text: "mine", images: {} };

function io(stored: string, answers: boolean[] = []) {
  const write = vi.fn(async (text: string, revision: string) => {
    if (revision !== stored) throw new Error("refused");
    return { text, revision: "next" };
  });
  return {
    write,
    read: vi.fn(async () => ({ text: "theirs", revision: stored })),
    confirm: vi.fn(async () => answers.shift() ?? false),
  } satisfies SaveIo;
}

describe("saveContent", () => {
  it("saves without asking", async () => {
    const x = io("r1");
    expect(await saveContent(x, sent, "r1")).toEqual({ kind: "saved", doc: { text: "mine", revision: "next" } });
    expect(x.confirm).not.toHaveBeenCalled();
  });
  it("offers overwrite, then reload, when the file moved on", async () => {
    expect((await saveContent(io("r2", [true]), sent, "r1")).kind).toBe("saved");
    expect(await saveContent(io("r2", [false, true]), sent, "r1")).toEqual({ kind: "reload", doc: { text: "theirs", revision: "r2" } });
    expect((await saveContent(io("r2"), sent, "r1")).kind).toBe("cancelled");
  });
  it("reports any other failure with its message", async () => {
    const x = io("r1");
    x.write.mockRejectedValue(new Error("disk full"));
    expect(await saveContent(x, sent, "r1")).toEqual({ kind: "failed", message: "disk full" });
  });
});
