import { describe, expect, it } from "vitest";
import { defineCommand, type Command } from "../../cli/command";
import { busy, notValid } from "../../cli/errors";
import type { Group } from "../../cli/registry";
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
    expect(await cli(["t", "go"], { registry })).toEqual({ code: 4, out: "", err: "In use\n" });
    expect(order).toEqual([2, 1]);
    const bad = await cli(["t", "go"], { registry: fake(async () => { throw notValid("Not valid", ["teas.0: too hot"]); }) });
    expect(bad).toMatchObject({ code: 3, err: "Not valid\nteas.0: too hot\n" });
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
