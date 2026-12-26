// The manager against a temporary folder, with a fake download and fake programs.
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DownloadError } from "../../../electron/features/downloadCore";
import { FAILURE_MESSAGES } from "../../../electron/features/engine/toolchainErrors";
import { BUSY_MESSAGE, createToolchain, type ManagerDeps } from "../../../electron/features/engine/toolchainManager";
import { toolPaths } from "../../../electron/features/engine/toolchainPaths";

let base: string;
beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), "toolchain-"));
  await mkdir(join(base, "res"));
  await mkdir(join(base, "src"));
  for (const name of ["basic", "full"]) await writeFile(join(base, "res", `${name}.lock.txt`), name);
});
afterEach(async () => { await rm(base, { recursive: true, force: true }); });

const touch = async (path: string): Promise<void> => {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, "x");
};

/** What the real programs would leave behind, and a log of the stages they ran. */
function setup(over: Partial<ManagerDeps> = {}) {
  const root = join(base, "toolchain");
  const paths = toolPaths(root, process.platform);
  const calls: string[] = [];
  const download = vi.fn<ManagerDeps["download"]>(async (o) => {
    o.onProgress?.({ received: 5, total: 10 });
    const path = join(o.dir, o.fileName);
    await touch(path);
    return { path, sha256: o.sha256, bytes: 10 };
  });
  const run = vi.fn<ManagerDeps["run"]>(async (o) => {
    const args = o.args.join(" ");
    const name = args.startsWith("-xzf") ? "extract" : args.includes("pkg install") ? "pkg"
      : args.startsWith("pip install") ? "penv" : args.includes("full.lock") ? "pio" : "packages";
    calls.push(name);
    if (name === "extract") await touch(toolPaths(o.args.at(-1)!, process.platform).python);
    if (name === "pkg") { await touch(paths.penvPython); await touch(paths.penvUv); }
    return { code: 0, signal: null };
  });
  const states: string[] = [];
  const deps: ManagerDeps = {
    root, resourcesDir: join(base, "res"), platform: process.platform, arch: "x64", env: { PATH: "/usr/bin" },
    boardId: "board", getProjectDir: async () => join(base, "src"), download, run, log: () => undefined,
    freeBytes: async () => 100 * 1024 ** 3,
    onState: (s) => states.push(`${s.phase}:${s.step}`),
    ...over,
  };
  return { t: createToolchain(deps), deps, paths, calls, download, run, states };
}

describe("install", () => {
  it("installs basic, then only what full adds", async () => {
    const { t, paths, calls, states } = setup();
    expect((await t.state()).level).toBe("none");
    expect(t.pythonPath()).toBeNull();
    await t.install("basic");
    expect(calls).toEqual(["extract", "packages"]);
    expect(await t.state()).toMatchObject({ level: "basic", phase: "idle", step: null, error: null });
    expect(t.pythonPath()).toBe(paths.python);
    expect(states).toContain("installing:python");
    calls.length = 0;
    await t.install("full");
    expect(calls).toEqual(["pio", "pkg", "penv"]);
    expect(t.currentLevel()).toBe("full");
    expect((await readdir(paths.root)).filter((n) => n.startsWith("python.tmp-"))).toEqual([]);
    await vi.waitFor(async () => expect((await t.state()).diskBytes).toBeGreaterThan(0));
  });
  it("finds the level again after a restart, and a changed firmware pin makes it due", async () => {
    const first = setup({ firmwareKey: async () => "one" });
    await first.t.install("full");
    expect((await createToolchain(first.deps).state()).level).toBe("full");
    expect((await createToolchain({ ...first.deps, firmwareKey: async () => "two" }).state()).level).toBe("basic");
  });
  it("reports a failed step as a plain sentence and resumes after it", async () => {
    const { t, run, calls } = setup();
    const real = run.getMockImplementation()!;
    run.mockImplementation(async (o) => {
      if (!o.args.includes("--require-hashes")) return real(o);
      o.onLine?.("Could not resolve host /secret/path", "stderr");
      return { code: 1, signal: null };
    });
    await t.install("basic");
    expect(await t.state()).toMatchObject({ level: "none", phase: "idle", error: FAILURE_MESSAGES.offline });
    run.mockImplementation(real);
    calls.length = 0;
    await t.install("basic");
    expect(calls).toEqual(["packages"]);
    expect((await t.state()).error).toBeNull();
  });
  it("reports a failed download, and leaves no half-unpacked Python", async () => {
    const { t, paths, download, run } = setup();
    download.mockRejectedValueOnce(new DownloadError("mismatch"));
    await t.install("basic");
    expect((await t.state()).error).toBe(FAILURE_MESSAGES.check);
    run.mockImplementationOnce(async () => ({ code: 2, signal: null }));
    await t.install("basic");
    expect((await t.state()).error).toBe(FAILURE_MESSAGES.step);
    expect(existsSync(paths.pythonDir)).toBe(false);
  });
  it("checks free space before the build tools, and the computer type", async () => {
    const small = setup({ freeBytes: async () => 1024 ** 3 });
    await small.t.install("full");
    expect((await small.t.state()).error).toBe(FAILURE_MESSAGES.disk);
    expect(small.download).not.toHaveBeenCalled();
    const odd = setup({ arch: "mips" });
    await odd.t.install("basic");
    expect((await odd.t.state()).error).toBe(FAILURE_MESSAGES.unsupported);
  });
});

describe("cancel, repair and remove", () => {
  it("does one thing at a time; cancel stops the program and keeps finished stages", async () => {
    const { t, run, calls } = setup();
    const real = run.getMockImplementation()!;
    let started!: () => void;
    const hanging = new Promise<void>((r) => { started = r; });
    run.mockImplementation((o) => o.args.join(" ").includes("full.lock")
      ? new Promise((resolve) => { o.signal!.addEventListener("abort", () => resolve({ code: null, signal: "SIGTERM" })); started(); })
      : real(o));
    const install = t.install("full");
    await expect(t.install("basic")).rejects.toThrow(BUSY_MESSAGE);
    await expect(t.remove()).rejects.toThrow(BUSY_MESSAGE);
    await hanging;
    await t.shutdown();
    await install;
    expect(await t.state()).toMatchObject({ level: "basic", phase: "idle", error: null });
    run.mockImplementation(real);
    calls.length = 0;
    await t.install("full");
    expect(calls).toEqual(["pio", "pkg", "penv"]);
  });
  it("repair rebuilds PlatformIO's folder; remove deletes only the toolchain folder", async () => {
    const { t, paths, calls } = setup();
    await t.install("full");
    await touch(join(paths.coreDir, "broken"));
    await touch(join(base, "content", "teas.yaml"));
    calls.length = 0;
    await t.repair();
    expect(calls).toEqual(["pio", "pkg", "penv"]);
    expect(existsSync(join(paths.coreDir, "broken"))).toBe(false);
    await t.remove();
    expect(await t.state()).toMatchObject({ level: "none", phase: "idle", error: null });
    expect(existsSync(paths.root)).toBe(false);
    expect(existsSync(join(base, "content", "teas.yaml"))).toBe(true);
  });
});
