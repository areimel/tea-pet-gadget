import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { afterAll, describe, expect, it } from "vitest";
import { defineCommand, type Command } from "../../cli/command";
import { busy, notValid } from "../../cli/errors";
import type { Group } from "../../cli/registry";
import { runCli } from "../../cli/run";
import { cli } from "./helpers";

const fake = (run: Command["run"], extra: Partial<Command> = {}): Group[] => [{
  name: "t", description: "T", words: ["t"],
  load: async () => [{ name: "t go", summary: "Go.", examples: ["tea-pet t go"], changes: "nothing", run, ...extra }],
}];

describe("the real commands", () => {
  it("prints the version as one JSON line", async () => {
    const r = await cli(["version", "--json"]);
    expect(r).toMatchObject({ code: 0, err: "" });
    expect(r.out.split("\n")).toHaveLength(2);
    expect(JSON.parse(r.out)).toMatchObject({ ok: true, data: { app: expect.any(String) } });
    expect((await cli(["--version", "--json"])).out).toBe(r.out);
  });

  it("shows the data folder", async () => {
    expect(await cli(["data", "path", "--data-dir", "x"])).toEqual({ code: 0, out: "/tmp/x\n", err: "" });
  });

  it("lists the links", async () => {
    expect((await cli(["links"])).out).toContain("website");
  });

  it("refuses an unknown command with exit 2", async () => {
    const r = await cli(["data", "pat"]);
    expect(r).toMatchObject({ code: 2, out: "" });
    expect(r.err).toContain("Did you mean 'data path'?");
    expect(JSON.parse((await cli(["nope", "--json"])).out)).toMatchObject({ ok: false, error: { code: "usage" } });
  });

  it("shows help for everything, a group and one command", async () => {
    for (const argv of [[], ["--help"]]) expect((await cli(argv)).out).toContain("data path");
    expect((await cli(["data", "--help"])).out).toContain("Usage: tea-pet data <command>");
    expect((await cli(["version", "--help"])).out).toContain("Usage: tea-pet version [options]");
    expect((await cli(["data"])).code).toBe(2);
  });
});

describe("other ways to ask", () => {
  it.each([
    [["help"], ["--help"]],
    [["help", "data"], ["data", "--help"]],
    [["data", "help"], ["data", "--help"]],
    [["help", "data", "path"], ["data", "path", "--help"]],
    [["--json", "help", "version"], ["version", "--help", "--json"]],
  ])("takes %j for %j", async (typed, meant) => {
    const expected = await cli(meant);
    expect(expected.code).toBe(0);
    expect(await cli(typed)).toEqual(expected);
  });

  it("leaves 'help' as an argument of a whole command", async () => {
    expect((await cli(["version", "help"])).err).toContain("does not take 'help'");
    expect((await cli(["help", "nope"])).err).toContain("Unknown command 'nope'");
  });

  it("shows only the words of the command that was tried", async () => {
    const r = await cli(["theme", "colur", "set", "sprout", "ink", "#000000"]);
    expect(r.code).toBe(2);
    expect(r.err).toContain("Unknown command 'theme colur set'. Did you mean 'theme colour set'?");
    expect((await cli(["tea", "frobnicate", "x", "--seconds", "3"])).err).toContain("Unknown command 'tea frobnicate'.");
  });

  it("refuses --version beside a command", async () => {
    const r = await cli(["links", "--version"]);
    expect(r).toMatchObject({ code: 2, out: "" });
    expect(r.err).toContain("--version goes on its own");
    expect((await cli(["--version"])).code).toBe(0);
  });

  it("accepts another spelling of a command, in help too", async () => {
    const registry: Group[] = [{
      name: "t", description: "T", words: ["t"],
      load: async () => [{
        name: "t colour set", aliases: ["t color set"], summary: "Paint.", examples: ["tea-pet t colour set"],
        changes: "nothing", run: async () => "painted",
      }],
    }];
    expect((await cli(["t", "color", "set"], { registry })).out).toBe("painted\n");
    expect((await cli(["t", "color", "set", "--help"], { registry })).out).toContain("Usage: tea-pet t colour set");
    expect((await cli(["t", "color", "--help"], { registry })).out).toContain("Usage: tea-pet t colour <command>");
  });
});

describe("a data folder that cannot be used", () => {
  const dir = mkdtempSync(join(tmpdir(), "tea-pet-run-"));
  writeFileSync(join(dir, "file"), "");
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it.each(["", join("file", "under")])("says so plainly: %s", async (under) => {
    const path = join(dir, under || "file");
    const r = await cli(["data", "path", "--data-dir", path]);
    expect(r).toMatchObject({ code: 1, out: "" });
    expect(r.err).toContain(`The data folder ${path}`);
    expect(r.err).not.toMatch(/ENOTDIR|mkdir/);
  });

  it("refuses an empty one as a usage error", async () => {
    expect((await cli(["data", "path", "--data-dir="])).code).toBe(2);
    expect((await cli(["data", "path"], { env: { TEA_PET_DATA_DIR: "" } })).code).toBe(2);
  });
});

describe("running", () => {
  it("sends progress to stderr, or as JSON lines to stdout", async () => {
    const registry = fake(async (ctx) => { ctx.emitProgress({ message: "Half", done: 1 }); return "ok"; });
    expect(await cli(["t", "go"], { registry })).toEqual({ code: 0, out: "ok\n", err: "Half\n" });
    expect((await cli(["t", "go", "--json"], { registry })).out)
      .toBe('{"progress":{"message":"Half","done":1}}\n{"ok":true,"data":"ok"}\n');
  });

  it("maps failures to exit codes and runs cleanups", async () => {
    const order: number[] = [];
    const registry = fake(async (ctx) => {
      ctx.onCleanup(() => order.push(1));
      ctx.onCleanup(async () => { order.push(2); });
      throw busy("In use");
    });
    expect(await cli(["t", "go"], { registry })).toEqual({ code: 4, out: "", err: "In use.\n" });
    expect(order).toEqual([2, 1]);
    const bad = await cli(["t", "go"], { registry: fake(async () => { throw notValid("Not valid", ["teas.0: too hot"]); }) });
    expect(bad).toMatchObject({ code: 3, err: "Not valid.\nteas.0: too hot\n" });
  });

  it("asks for --yes when nobody can be asked", async () => {
    const registry = fake(async (ctx) => ctx.confirm("Delete it?"), { destructive: true });
    const r = await cli(["t", "go"], { registry });
    expect(r).toMatchObject({ code: 2 });
    expect(r.err).toContain("Delete it? Add --yes");
    expect((await cli(["t", "go", "--yes"], { registry })).code).toBe(0);
  });

  it("reads standard input", async () => {
    const registry = fake(async (ctx) => ctx.readInput("-"));
    expect((await cli(["t", "go"], { registry, input: "hello" })).out).toBe("hello\n");
  });

  it("stops reading standard input when cancelled, and closes it", async () => {
    const controller = new AbortController();
    const stdin = new PassThrough();                 // never ended
    const registry = fake(async (ctx) => ctx.readInput("-"));
    const running = runCli(["t", "go"], {
      registry, stdin, stdout: new PassThrough(), stderr: new PassThrough(), env: {}, cwd: "/tmp", signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 50);
    expect(await running).toBe(130);
    expect(stdin.destroyed).toBe(true);
  }, 3000);

  it("stops with 130 when cancelled, after the cleanups", async () => {
    const controller = new AbortController();
    let cleaned = false;
    const registry = fake((ctx) => new Promise((resolve) => {
      ctx.onCleanup(() => { cleaned = true; });
      ctx.signal.addEventListener("abort", () => resolve("late"));
      controller.abort();
    }));
    const r = await cli(["t", "go", "--json"], { registry, signal: controller.signal });
    expect(r.code).toBe(130);
    expect(JSON.parse(r.out)).toMatchObject({ ok: false, error: { code: "cancelled" } });
    expect(cleaned).toBe(true);
  });
});
