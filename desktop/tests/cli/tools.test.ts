import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { toolProgress } from "../../cli/commands/tools/report";
import { tryLock } from "../../electron/features/engine/processLock";
import type { ToolchainState } from "../../shared/ipc/toolchain";
import { cli } from "./helpers";

let data = "";
beforeAll(async () => { data = await mkdtemp(join(tmpdir(), "tea-pet-tools-")); });
afterAll(async () => { await rm(data, { recursive: true, force: true }); });

const run = (...argv: string[]) => cli([...argv, "--data-dir", data]);
const result = (out: string) => JSON.parse(out.trim().split("\n").at(-1) ?? "{}");

describe("tools", () => {
  it("reports that nothing is set up", async () => {
    const r = await run("tools", "status", "--json");
    expect(r.code).toBe(0);
    expect(result(r.out).data).toMatchObject({ level: "none", error: null, busyWith: null });
    expect(result(r.out).data.missing).toHaveLength(4);
  });

  it("asks before removing", async () => {
    const r = await run("tools", "remove");
    expect(r.code).toBe(2);
    expect(r.err).toContain("--yes");
  });

  // The lock is held, so nothing is downloaded or deleted.
  it.each([["install", "basic"], ["remove", "--yes"]])("is refused while other work holds the lock: %s", async (...words) => {
    await mkdir(join(data, "locks"), { recursive: true });
    const release = tryLock(join(data, "locks", "work.lock"), "building the firmware");
    try {
      const status = await run("tools", "status", "--json");
      expect(result(status.out).data.busyWith).toBe("building the firmware");
      const r = await run("tools", ...words, "--json");
      expect(r.code).toBe(4);
      expect(result(r.out).error.code).toBe("busy");
    } finally {
      release();
    }
  });
});

describe("tool progress", () => {
  const state = (patch: Partial<ToolchainState>): ToolchainState => ({
    level: "none", phase: "installing", target: "full", step: "python", progress: null, detail: null, diskBytes: null, error: null, ...patch,
  });
  const at = (received: number) => state({ progress: { received, total: 100 } });

  it("says each step and every tenth, and not every event", () => {
    let now = 0;
    const next = toolProgress(() => now);
    expect(next(state({}))?.message).toBe("Python");
    expect(next(at(5))).toBeNull();
    expect(next(at(12))).toMatchObject({ message: "Python 12%", stage: "python", fraction: 0.12 });
    expect(next(at(13))).toBeNull();
    now = 5_000;
    expect(next(at(14))?.message).toBe("Python 14%");
    expect(next(state({ step: "packages" }))?.message).toBe("Helper packages");
    expect(next(state({ phase: "idle" }))).toBeNull();
  });
});
