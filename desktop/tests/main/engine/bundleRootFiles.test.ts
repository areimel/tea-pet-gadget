import { describe, expect, it, vi } from "vitest";
import { trackedFiles } from "../../../scripts/bundle-source.mjs";

// git is replaced, so that both folders surely track a CREDITS.md.
vi.mock("node:child_process", () => ({
  execFileSync: (_cmd: string, args: string[], { cwd }: { cwd: string }) =>
    cwd.endsWith("firmware") ? "CREDITS.md\0teas.yaml\0pets/x/CREDITS.md\0" : `${args.slice(args.indexOf("--") + 1).join("\0")}\0`,
}));

describe("bundle root files", () => {
  it("are the repository's: a firmware/CREDITS.md cannot replace the root one", () => {
    expect(trackedFiles()).toEqual(["teas.yaml", "pets/x/CREDITS.md", "CREDITS.md", "LICENSE"]);
  });
});
