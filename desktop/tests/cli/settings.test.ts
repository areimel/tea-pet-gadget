import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { defaultSettings } from "../../shared/settings";
import { cli } from "./helpers";

let dir: string;
beforeAll(async () => { dir = await mkdtemp(join(tmpdir(), "cli-settings-")); });
afterAll(async () => { await rm(dir, { recursive: true, force: true }); });

const run = (...argv: string[]) => cli([...argv, "--data-dir", dir]);
const data = async (...argv: string[]) => JSON.parse((await run(...argv, "--json")).out).data;
const file = () => join(dir, "settings.json");

describe("settings", () => {
  it("lists every setting with what it takes", async () => {
    const all = await data("settings", "get");
    expect(all.map((s: { name: string }) => s.name)).toEqual(Object.keys(defaultSettings()));
    expect(all.find((s: { name: string }) => s.name === "mode")).toEqual({ name: "mode", value: "system", allowed: "system, light, dark" });
  });

  it("sets, gets and resets", async () => {
    expect(await data("settings", "set", "mode", "dark")).toEqual({ name: "mode", value: "dark", changed: true });
    expect(await data("settings", "set", "mode", "dark")).toMatchObject({ changed: false });
    expect(await data("settings", "set", "accent", "#AABBCC")).toMatchObject({ value: "#aabbcc" });
    expect(await data("settings", "set", "accent", "none")).toMatchObject({ value: null });
    expect(await data("settings", "set", "notifications", "yes")).toMatchObject({ value: true });
    expect(await data("settings", "set", "notifications", "no")).toMatchObject({ value: false, changed: true });
    expect(await data("settings", "set", "notifications", "false")).toMatchObject({ value: false, changed: false });
    expect(await data("settings", "get", "mode")).toMatchObject([{ value: "dark" }]);
    expect(JSON.parse(await readFile(file(), "utf8")).values).toMatchObject({ mode: "dark", notifications: false });
    expect((await run("settings", "reset", "--yes")).code).toBe(0);
    expect(existsSync(file())).toBe(false);
    expect(await data("settings", "get", "mode")).toMatchObject([{ value: "system" }]);
  });

  it("refuses an unknown name or value and lists what is allowed", async () => {
    const name = await run("settings", "set", "theme", "kraft");
    expect(name.code).toBe(2);
    expect(name.err).toContain("lightTheme");
    const value = await run("settings", "set", "mode", "dim");
    expect(value.code).toBe(2);
    expect(value.err).toContain("system, light, dark");
    expect((await run("settings", "set", "keepOnTop", "maybe")).code).toBe(2);
    expect((await run("settings", "get", "nothing")).code).toBe(2);
    expect(existsSync(file())).toBe(false);
  });

  it("asks before a reset", async () => {
    expect((await run("settings", "reset")).code).toBe(2);
  });

  it("leaves a newer version's settings alone", async () => {
    const text = JSON.stringify({ version: 99, values: { mode: "dark" } });
    await writeFile(file(), text);
    const set = await run("settings", "set", "mode", "light");
    expect(set.code).toBe(1);
    expect(set.err).toContain("newer version");
    expect(await readFile(file(), "utf8")).toBe(text);
  });
});
