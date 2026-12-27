import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createBuildLog } from "../../../electron/features/engine/buildLog";
import { initialBuildState, reduceBuild } from "../../../electron/features/engine/buildState";
import { customVersion } from "../../../electron/features/engine/buildVersion";
import { firmwareDir } from "../../../scripts/lib/repoPaths.mjs";

describe("custom firmware version", () => {
  const python = readFileSync(join(firmwareDir, "scripts/config/boards.py"), "utf8");
  const pattern = new RegExp(`^(?:${/VERSION_OK = re\.compile\(r"(.+)"\)/.exec(python)![1]})$`);
  const max = Number(/MAX_VERSION = (\d+)/.exec(python)![1]);

  it.each([
    ["v0.1.0", "v0.1.0-custom"], ["v0.1.0-61-gabc1234", "v0.1.0-61-gabc1234-custom"],
    ["0.0.0-dev", "v0.0.0-dev-custom"], ["abc1234", "v0.0.0-abc1234-custom"], ["", "v0.0.0-custom"],
  ])("%s -> %s", (source, expected) => expect(customVersion(source)).toBe(expected));

  it.each(["v0.1.0", "v12.34.567-rc.1-1234-gabc1234def", "a b/c_d", `v1.0.0-${"x".repeat(80)}`, "x".repeat(80)])(
    "what the Python side accepts: %s", (source) => {
      const version = customVersion(source);
      expect(version).toMatch(pattern);
      expect(version.length).toBeLessThanOrEqual(max);
      expect(version.endsWith("-custom")).toBe(true);
    });
});

describe("build log", () => {
  afterEach(() => { vi.useRealTimers(); });

  it("batches lines and keeps the last ones", () => {
    vi.useFakeTimers();
    const sent: string[][] = [];
    const log = createBuildLog((l) => sent.push(l), 3, 100);
    for (const l of ["a", "b", "c", "d"]) log.push(l);
    expect(sent).toEqual([]);
    vi.advanceTimersByTime(100);
    expect(sent).toEqual([["b", "c", "d"]]);
    log.push("e");
    expect(log.lines()).toEqual(["c", "d", "e"]);   // sent before the answer, never again after it
    expect(sent.at(-1)).toEqual(["e"]);
    vi.advanceTimersByTime(500);
    expect(sent).toHaveLength(2);
    log.push("f");
    log.clear();
    vi.advanceTimersByTime(500);
    expect(sent).toHaveLength(2);
    expect(log.lines()).toEqual([]);
  });
});

describe("build state", () => {
  it("moves through a build and ignores late events", () => {
    let s = reduceBuild(initialBuildState, { type: "start", at: 5 });
    expect(s).toMatchObject({ phase: "preparing", startedAt: 5 });
    s = reduceBuild(reduceBuild(s, { type: "phase", phase: "compiling" }), { type: "compiled" });
    expect(reduceBuild(s, { type: "start", at: 9 })).toBe(s);
    s = reduceBuild(s, { type: "done" });
    expect(s).toMatchObject({ phase: "done", compiled: 1, firstBuild: false, startedAt: 5 });
    expect(reduceBuild(s, { type: "failed", error: "x" })).toBe(s);
    expect(reduceBuild(s, { type: "up-to-date", value: true })).toMatchObject({ phase: "done", upToDate: true });
  });
});
