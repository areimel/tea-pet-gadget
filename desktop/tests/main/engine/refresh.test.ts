// What the app's tools and build notice after another process (the command line) changed them on disk.
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { createBuildService, type BuildDeps, type LastBuild } from "../../../electron/features/engine/buildService";
import { createToolchain, type ManagerDeps } from "../../../electron/features/engine/toolchainManager";
import { toolPaths } from "../../../electron/features/engine/toolchainPaths";
import { levelFrom, stageKeys, STEPS, writeMarker } from "../../../electron/features/engine/toolchainMarkers";

describe("refresh from disk", () => {
  it("finds tools another process set up and removed", async () => {
    const base = await mkdtemp(join(tmpdir(), "refresh-"));
    try {
      await mkdir(join(base, "res"));
      for (const name of ["basic", "full"]) await writeFile(join(base, "res", `${name}.lock.txt`), name);
      const root = join(base, "toolchain");
      const paths = toolPaths(root, process.platform);
      const states: string[] = [];
      const t = createToolchain({
        root, resourcesDir: join(base, "res"), platform: process.platform, arch: "x64", env: {}, boardId: "b",
        getProjectDir: async () => base, download: async () => { throw new Error("no"); }, run: async () => ({ code: 1, signal: null }),
        log: () => undefined, onState: (s) => states.push(s.level),
      } as ManagerDeps);
      expect((await t.state()).level).toBe("none");

      const { selectPythonPin } = await import("../../../electron/features/engine/toolchainPins");
      const keys = stageKeys({ python: selectPythonPin(process.platform, "x64")!.sha256, basicLock: "basic", fullLock: "full", firmware: "" });
      await mkdir(dirname(paths.python), { recursive: true });
      await writeFile(paths.python, "x");
      await mkdir(paths.coreDir, { recursive: true });
      for (const step of STEPS.full) await writeMarker(paths.markers, step, keys);
      expect(levelFrom(new Set(STEPS.full))).toBe("full");
      expect((await t.state()).level).toBe("none");
      await t.refresh();
      expect((await t.state()).level).toBe("full");
      expect(states).toContain("full");

      await rm(root, { recursive: true, force: true });
      await t.refresh();
      expect((await t.state()).level).toBe("none");
    } finally {
      await rm(base, { recursive: true, force: true });
    }
  });

  it("takes over a build another process made", async () => {
    let last: LastBuild | null = null;
    const states: boolean[] = [];
    const service = createBuildService({
      sourceInfo: async () => ({ version: "v1", commit: "c" }), planHash: async () => "h", toolsKey: async () => "k",
      readLast: async () => last, onState: (s: { upToDate: boolean }) => states.push(s.upToDate), onLines: () => {}, log: () => {}, privateDir: "/d",
    } as unknown as BuildDeps);
    expect(await service.state()).toMatchObject({ upToDate: false, firstBuild: true });
    last = { version: "v1-custom", planHash: "h", time: 5, toolsKey: "k" };
    await service.reload();
    expect(await service.state()).toMatchObject({ upToDate: true, firstBuild: false });
    expect(states.at(-1)).toBe(true);
  });
});
