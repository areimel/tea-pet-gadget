import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { waitForEnd } from "../../cli/commands/build/wait";
import { cli } from "./helpers";

let data = "";
beforeAll(async () => { data = await mkdtemp(join(tmpdir(), "tea-pet-build-")); });
afterAll(async () => { await rm(data, { recursive: true, force: true }); });

const run = (...argv: string[]) => cli([...argv, "--data-dir", data]);
const result = (out: string) => JSON.parse(out.trim().split("\n").at(-1) ?? "{}");

describe("build", () => {
  it("says how to get the tools when they are missing", async () => {
    const r = await run("build", "run", "--json");
    expect(r.code).toBe(1);
    expect(result(r.out).error.code).toBe("tools_missing");
    expect(result(r.out).error.message).toContain("tea-pet tools install full");
  });

  it("reports that nothing was built", async () => {
    const r = await run("build", "status", "--json");
    expect(r.code).toBe(0);
    expect(result(r.out).data).toMatchObject({ upToDate: false, lastBuild: null, firmware: null, tools: "none", busyWith: null });
  });

  it("shows the saved log, or says there is none", async () => {
    expect((await run("build", "log")).out).toContain("There is no build log yet.");
    await mkdir(join(data, "build"), { recursive: true });
    await writeFile(join(data, "build", "last-log.txt"), "one\ntwo\nthree\n");
    expect(result((await run("build", "log", "--tail", "2", "--json")).out).data.lines).toEqual(["two", "three"]);
    expect((await run("build", "log", "--tail", "0")).code).toBe(2);
  });
});

describe("waiting for the end", () => {
  function fake(initial: string) {
    let state = initial;
    const listeners = new Set<(s: string) => void>();
    return {
      listeners,
      push: (s: string) => { state = s; for (const l of listeners) l(s); },
      watched: {
        subscribe: (l: (s: string) => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
        get: async () => state,
        isDone: (s: string) => s === "done" || s === "cancelled",
      },
    };
  }

  it("resolves at the first done state and stops listening", async () => {
    const f = fake("compiling");
    const end = waitForEnd(f.watched);
    f.push("packaging");
    f.push("done");
    await expect(end).resolves.toBe("done");
    expect(f.listeners.size).toBe(0);
  });

  it("notices work that already ended", async () => {
    await expect(waitForEnd(fake("done").watched)).resolves.toBe("done");
  });

  it.each([false, true])("cancels and waits (aborted before: %s)", async (before) => {
    const f = fake("compiling");
    const abort = new AbortController();
    if (before) abort.abort();
    const end = waitForEnd({ ...f.watched, signal: abort.signal, cancel: async () => { f.push("cancelled"); } });
    if (!before) abort.abort();
    await expect(end).resolves.toBe("cancelled");
  });
});
