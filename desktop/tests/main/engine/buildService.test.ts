import { describe, expect, it } from "vitest";
import { createBuildService, NOT_READY_MESSAGE, RUNNING_MESSAGE, type BuildDeps, type LastBuild } from "../../../electron/features/engine/buildService";
import { BUILD_ERRORS } from "../../../electron/features/engine/buildSteps";
import type { RunOptions } from "../../../electron/features/engine/process";
import type { BuildState } from "../../../shared/ipc/build";
import type { ValidationResult } from "../../../shared/ipc/content";

const ok: ValidationResult = { ok: true, errors: [], warnings: [], ran: true };
const compile = async (o: RunOptions): Promise<number> => {
  if (o.args.includes("run")) {
    o.onLine?.("Compiling .pio/build/e/src/main.cpp.o", "stdout");
    o.onLine?.("Compiling is fun", "stdout");
    o.onLine?.("Linking /data/trees/x.elf", "stdout");
  }
  return 0;
};

const built = {
  teas: "teas: []\n", pet: "sprout", theme: "sprout", hashes: { pet: "p", theme: "t", title: null },
  source: { version: "v1.2.3", commit: "c" },
};

function setup(patch: Partial<BuildDeps> = {}, run: (o: RunOptions) => Promise<number | null> = compile) {
  const states: BuildState[] = [];
  const events: string[] = [];
  const runs: RunOptions[] = [];
  const registered: string[] = [];
  const removed: string[] = [];
  const saved: LastBuild[] = [];
  const content = { hash: "h1" };
  const deps: BuildDeps = {
    envName: "e", privateDir: "/data",
    sourceInfo: async () => ({ version: "v1.2.3", commit: "c".repeat(40) }),
    prepareTree: async () => "/data/trees/build",
    planHash: async () => content.hash,
    tools: async () => ({ level: "full", phase: "idle" }),
    toolsKey: async () => "k",
    python: () => "py", toolEnv: () => ({ PATH: "p" }), pioCommand: () => ({ command: "py", args: ["-m", "platformio"] }),
    check: async () => ok,
    run: async (o) => { runs.push(o); return { code: await run(o), signal: null }; },
    makeOutputDir: async () => "/data/build/out",
    removeDir: async (d) => { removed.push(d); },
    capture: async () => built,
    register: async (d) => { registered.push(d); return { id: "img" }; },
    readLast: async () => null,
    writeLast: async (l) => { saved.push(l); },
    onState: (s) => { states.push(s); events.push(`state:${s.phase}`); },
    onLines: (l) => events.push(...l.map((x) => `line:${x}`)),
    log: () => {},
    now: () => 42,
    ...patch,
  };
  const service = createBuildService(deps);
  const ended = async (): Promise<BuildState> => {
    for (;;) {
      const s = await service.state();
      if (s.phase === "done" || s.phase === "failed" || s.phase === "cancelled") return s;
      await new Promise((done) => setTimeout(done, 1));
    }
  };
  return { service, states, events, runs, registered, removed, saved, content, ended };
}

describe("build service", () => {
  it("builds, packages with the custom version and registers", async () => {
    const t = setup();
    expect(await t.service.state()).toMatchObject({ firstBuild: true, upToDate: false, workspace: { firmwareVersion: "v1.2.3-custom" } });
    await t.service.start();
    const s = await t.ended();
    expect(s).toMatchObject({ phase: "done", compiled: 1, firstBuild: false, upToDate: true, error: null, startedAt: 42 });
    expect([...new Set(t.states.map((x) => x.phase))]).toEqual(["idle", "preparing", "validating", "compiling", "packaging", "done"]);
    const [pio, pack] = t.runs;
    expect(pio?.args).toEqual(["-m", "platformio", "run", "-e", "e", "-d", "/data/trees/build"]);
    expect(pio?.env).toEqual({ PATH: "p", TEAPET_FIRMWARE_VERSION: "v1.2.3-custom" });
    expect(pack?.args).toEqual([
      "/data/trees/build/scripts/package_firmware.py", "--project", "/data/trees/build", "--output", "/data/build/out",
      "--env", "e", "--version", "v1.2.3-custom", "--commit", "c".repeat(40), "--check-version",
    ]);
    expect(t.registered).toEqual(["/data/build/out"]);
    expect(t.removed).toEqual(["/data/build/out"]);
    expect(t.saved).toEqual([{ version: "v1.2.3-custom", planHash: "h1", time: 42, toolsKey: "k", image: "img", content: built }]);
    // The new build's state is out before its first line, and no private path reaches the page.
    expect(t.events.indexOf("state:preparing")).toBeLessThan(t.events.findIndex((e) => e.startsWith("line:")));
    expect(t.service.logLines()).toContain("Linking app-data/trees/x.elf");

    t.content.hash = "h2";
    await t.service.refresh();
    expect(await t.service.state()).toMatchObject({ phase: "done", upToDate: false });
  });

  it("remembers the last build across a restart", async () => {
    const t = setup({ readLast: async () => ({ version: "v", planHash: "h1", time: 1, toolsKey: "k" }) });
    expect(await t.service.state()).toMatchObject({ phase: "idle", upToDate: true, firstBuild: false });
  });

  it("stops at content errors", async () => {
    const error = { file: "teas.yaml", contentId: "teas" as const, keyPath: "teas[0].name", message: "no" };
    const t = setup({ check: async () => ({ ...ok, ok: false, errors: [error] }) });
    await t.service.start();
    expect(await t.ended()).toMatchObject({ phase: "failed", error: BUILD_ERRORS.validating, validation: { errors: [error] } });
    expect(t.runs).toEqual([]);
  });

  it.each([
    ["compiling", "run"], ["packaging", "--output"],
  ] as const)("fails in %s with a plain sentence", async (phase, arg) => {
    const t = setup({}, async (o) => (o.args.includes(arg) ? 1 : 0));
    await t.service.start();
    expect(await t.ended()).toMatchObject({ phase: "failed", error: BUILD_ERRORS[phase], upToDate: false });
    expect(t.registered).toEqual([]);
    expect(t.removed).toHaveLength(phase === "packaging" ? 1 : 0);
  });

  it("refuses a second build, and cancel waits for the program to end", async () => {
    let ended = false;
    const t = setup({}, (o) => new Promise((done) => o.signal?.addEventListener("abort", () => { ended = true; done(null); })));
    await t.service.start();
    await expect(t.service.start()).rejects.toThrow(RUNNING_MESSAGE);
    while (t.runs.length === 0) await new Promise((done) => setTimeout(done, 1));
    await t.service.shutdown();
    expect(ended).toBe(true);
    expect((await t.service.state()).phase).toBe("cancelled");
    await expect(t.service.start()).rejects.toThrow(NOT_READY_MESSAGE);
  });

  it.each([
    [{ level: "basic", phase: "idle" }], [{ level: "full", phase: "installing" }],
  ] as const)("is refused when the tools are %o", async (tools) => {
    const t = setup({ tools: async () => tools });
    await expect(t.service.start()).rejects.toThrow(NOT_READY_MESSAGE);
    expect((await t.service.state()).phase).toBe("idle");
  });
});
