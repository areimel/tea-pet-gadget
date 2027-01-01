// The build and the tools against a lock another process holds.
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBuildService, type BuildDeps } from "../../../electron/features/engine/buildService";
import { BusyError, tryLock } from "../../../electron/features/engine/processLock";
import { createToolchain, type ManagerDeps } from "../../../electron/features/engine/toolchainManager";

let dir: string;
let file: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "runs-"));
  file = join(dir, "work.lock");
  for (const name of ["basic", "full"]) await writeFile(join(dir, `${name}.lock.txt`), name);
});
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

const lock = (what: string) => tryLock(file, what);

function build(patch: Partial<BuildDeps> = {}) {
  return createBuildService({
    envName: "e", privateDir: "/data",
    sourceInfo: async () => ({ version: "v1.0.0", commit: "c" }),
    prepareTree: async () => "/tree",
    planHash: async () => "h",
    tools: async () => ({ level: "full", phase: "idle" }),
    toolsKey: async () => "k",
    python: () => "py", toolEnv: () => ({}), pioCommand: () => ({ command: "py", args: [] }),
    check: async () => ({ ok: true, errors: [], warnings: [], ran: true }),
    run: async () => ({ code: 0, signal: null }),
    makeOutputDir: async () => "/out", removeDir: async () => {}, register: async () => ({ id: "img" }),
    capture: async () => ({ teas: "", pet: null, theme: null, hashes: { pet: null, theme: null, title: null }, source: { version: "v1.0.0", commit: "c" } }),
    readLast: async () => null, writeLast: async () => {},
    onState: () => {}, onLines: () => {}, log: () => {}, lock,
    ...patch,
  });
}

function tools() {
  const deps: ManagerDeps = {
    root: join(dir, "toolchain"), resourcesDir: dir, platform: process.platform, arch: "x64", env: {},
    boardId: "b", getProjectDir: async () => dir, log: () => {}, onState: () => {}, lock,
    download: async () => { throw new Error("no network"); },
    run: async () => ({ code: 1, signal: null }),
  };
  return createToolchain(deps);
}

describe("while another process is busy", () => {
  it("refuses a build with BusyError and leaves the state alone", async () => {
    const give = tryLock(file, "setting up the build tools");
    const service = build();
    await expect(service.start()).rejects.toThrow(BusyError);
    expect((await service.state()).phase).toBe("idle");
    give();
    await service.start();
    await vi.waitFor(async () => expect((await service.state()).phase).toBe("done"));
    expect(existsSync(file)).toBe(false);
  });
  it("refuses installing and removing, and works once it is free", async () => {
    const give = tryLock(file, "building the firmware");
    const t = tools();
    await expect(t.install("basic")).rejects.toThrow("busy: building the firmware");
    await expect(t.remove()).rejects.toThrow(BusyError);
    await t.cancel();
    expect(await t.state()).toMatchObject({ phase: "idle", error: null });
    give();
    await t.remove();
    expect(existsSync(file)).toBe(false);
  });
});

describe("the lock is given back", () => {
  it("after a failed build", async () => {
    const service = build({ run: async () => ({ code: 1, signal: null }) });
    await service.start();
    await vi.waitFor(async () => expect((await service.state()).phase).toBe("failed"));
    expect(existsSync(file)).toBe(false);
  });
  it("after a cancelled or shut down build", async () => {
    const service = build({
      run: (o) => new Promise((done) => o.signal?.addEventListener("abort", () => done({ code: null, signal: "SIGTERM" }))),
    });
    await service.start();
    expect(existsSync(file)).toBe(true);
    await service.shutdown();
    expect((await service.state()).phase).toBe("cancelled");
    expect(existsSync(file)).toBe(false);
  });
  it("after a failed or cancelled install", async () => {
    const t = tools();
    await t.install("basic");
    expect((await t.state()).error).not.toBeNull();
    expect(existsSync(file)).toBe(false);
    const running = t.install("basic");
    await t.cancel();
    await running;
    expect(existsSync(file)).toBe(false);
  });
});
