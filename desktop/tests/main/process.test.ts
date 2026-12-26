import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runProcess, type Child, type RunDeps } from "../../electron/features/engine/process";
import { killPlan, lineSplitter } from "../../electron/features/engine/processCore";

const bytes = (s: string): Buffer => Buffer.from(s);
const split = (chunks: Buffer[], max?: number): string[] => {
  const out: string[] = [];
  const s = lineSplitter((l) => out.push(l), max);
  chunks.forEach((c) => s.push(c));
  s.end();
  return out;
};

describe("lineSplitter", () => {
  it("joins lines and multi-byte characters split across chunks", () => {
    const b = bytes("héllo €\nworld");
    expect(split([b.subarray(0, 2), b.subarray(2, 8), b.subarray(8)])).toEqual(["héllo €", "world"]);
  });
  it("keeps the last version of an overwritten line and treats CRLF as a line end", () => {
    expect(split([bytes("10%\r50%\r"), bytes("100%\ndone\r"), bytes("\n\nx\r")])).toEqual(["100%", "done", "", "x"]);
  });
  it("strips ANSI codes, also when a chunk splits one", () => {
    expect(split([bytes("\x1b[3"), bytes("2mgreen\x1b[0m \x1b]0;title\x07ok\n")])).toEqual(["green ok"]);
  });
  it("cuts long lines and carries on with the next", () => {
    expect(split([bytes("abcdef"), bytes("ghij\nok\n")], 4)).toEqual(["abcd…", "ok"]);
  });
});

describe("killPlan", () => {
  it("signals the process group on POSIX", () => {
    for (const p of ["linux", "darwin"] as const) {
      expect(killPlan(p, 42)).toEqual({
        detached: true, first: { kind: "signal", pid: -42, signal: "SIGTERM" }, force: { kind: "signal", pid: -42, signal: "SIGKILL" },
      });
    }
  });
  it("uses taskkill on the tree on Windows", () => {
    expect(killPlan("win32", 42)).toEqual({
      detached: false, first: { kind: "command", command: "taskkill", args: ["/pid", "42", "/T", "/F"] }, force: null,
    });
  });
});

function fakeChild(pid: number | undefined = 42): Child {
  return Object.assign(new EventEmitter(), {
    pid, stdout: new EventEmitter(), stderr: new EventEmitter(), kill: vi.fn(() => true),
  });
}
function fake(platform: NodeJS.Platform = "linux", child = fakeChild()) {
  const spawn = vi.fn<RunDeps["spawn"]>().mockReturnValueOnce(child).mockImplementation(() => fakeChild());
  const kill = vi.fn<RunDeps["kill"]>();
  return { child, spawn, kill, deps: { spawn, kill, platform, graceMs: 100 } satisfies RunDeps };
}
const run = { command: "pio", args: ["run"] };

describe("runProcess", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("spawns without a shell, reports lines per stream and resolves with the exit code", async () => {
    const f = fake();
    const lines: [string, string][] = [];
    const done = runProcess({ ...run, cwd: "/p", env: { A: "1" }, onLine: (l, s) => lines.push([l, s]) }, f.deps);
    f.child.stdout!.emit("data", bytes("out\npart"));
    f.child.stderr!.emit("data", bytes("err\n"));
    f.child.emit("close", 2, null);
    await expect(done).resolves.toEqual({ code: 2, signal: null });
    expect(lines).toEqual([["out", "stdout"], ["err", "stderr"], ["part", "stdout"]]);
    expect(f.spawn).toHaveBeenCalledWith("pio", ["run"], expect.objectContaining({ shell: false, detached: true, cwd: "/p", env: { A: "1" } }));
  });
  it("rejects when the process cannot start", async () => {
    const child = fakeChild();
    child.pid = undefined;
    const done = runProcess(run, fake("linux", child).deps);
    child.emit("error", new Error("ENOENT"));
    await expect(done).rejects.toThrow("ENOENT");
  });
  it("does not spawn when already cancelled", async () => {
    const f = fake();
    await expect(runProcess({ ...run, signal: AbortSignal.abort() }, f.deps)).resolves.toEqual({ code: null, signal: "SIGTERM" });
    expect(f.spawn).not.toHaveBeenCalled();
  });
  it("terminates the group, then kills it after the grace period", async () => {
    const f = fake();
    const ctrl = new AbortController();
    const done = runProcess({ ...run, signal: ctrl.signal }, f.deps);
    ctrl.abort();
    expect(f.kill.mock.calls).toEqual([[-42, "SIGTERM"]]);
    await vi.advanceTimersByTimeAsync(100);
    expect(f.kill).toHaveBeenLastCalledWith(-42, "SIGKILL");
    f.child.emit("close", null, "SIGKILL");
    await expect(done).resolves.toEqual({ code: null, signal: "SIGKILL" });
  });
  it("kills leftover group members when the leader closes early, and leaves no timer", async () => {
    const f = fake();
    const ctrl = new AbortController();
    const done = runProcess({ ...run, signal: ctrl.signal }, f.deps);
    ctrl.abort();
    f.child.emit("close", null, "SIGTERM");
    await expect(done).resolves.toEqual({ code: null, signal: "SIGTERM" });
    expect(f.kill).toHaveBeenLastCalledWith(-42, "SIGKILL");
    expect(vi.getTimerCount()).toBe(0);
  });
  it("gives up on pipes that never close", async () => {
    const f = fake();
    const ctrl = new AbortController();
    const done = runProcess({ ...run, signal: ctrl.signal }, f.deps);
    ctrl.abort();
    await vi.advanceTimersByTimeAsync(200);
    await expect(done).resolves.toEqual({ code: null, signal: "SIGKILL" });
  });
  it("runs taskkill on Windows", async () => {
    const f = fake("win32");
    const ctrl = new AbortController();
    const done = runProcess({ ...run, signal: ctrl.signal }, f.deps);
    ctrl.abort();
    expect(f.spawn).toHaveBeenLastCalledWith("taskkill", ["/pid", "42", "/T", "/F"], expect.objectContaining({ shell: false }));
    expect(f.kill).not.toHaveBeenCalled();
    f.child.emit("close", 1, null);
    await expect(done).resolves.toEqual({ code: 1, signal: null });
  });
});
