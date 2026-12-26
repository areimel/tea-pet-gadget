import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { part, suggestions } from "../../cli/commands/status";
import { cli } from "./helpers";

let data = "";
beforeAll(async () => { data = await mkdtemp(join(tmpdir(), "tea-pet-status-")); });
afterAll(async () => { await rm(data, { recursive: true, force: true }); });

describe("status", () => {
  it("describes an empty data folder and what to do next", async () => {
    const r = await cli(["status", "--json", "--data-dir", data]);
    expect(r.code).toBe(0);
    const d = JSON.parse(r.out).data;
    expect(d.tools).toEqual({ level: "none" });
    expect(d.build).toEqual({ lastBuild: null, upToDate: false });
    expect(d.firmware).toEqual({ stock: null, local: null });
    expect(d.busy).toEqual({ with: null });
    expect(d.content.teas).toBeGreaterThan(0);
    expect(d.content.changed).toEqual([]);
    expect(d.next.map((n: { command: string }) => n.command)).toEqual(expect.arrayContaining(["tea-pet tools install basic", "tea-pet device ports"]));
  });

  it("has a readable form", async () => {
    const r = await cli(["status", "--data-dir", data]);
    expect(r.out).toContain("Tools: Nothing is set up yet");
    expect(r.out).toContain("Next:");
  });

  it("keeps going when a part cannot be read", async () => {
    await expect(part(async () => { throw new Error("broken"); })).resolves.toEqual({ unknown: "broken" });
  });

  it("suggests a build only when the tools can and the build is missing or old", () => {
    const base = { level: "full", built: true, upToDate: true, stock: true, busyWith: null };
    const commands = (s: Partial<Parameters<typeof suggestions>[0]>) => suggestions({ ...base, ...s }).map((n) => n.command);
    expect(commands({})).not.toContain("tea-pet build run");
    expect(commands({ upToDate: false })).toContain("tea-pet build run");
    expect(commands({ level: "basic" })).toContain("tea-pet tools install full");
  });
});
