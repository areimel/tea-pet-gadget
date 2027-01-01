import { existsSync } from "node:fs";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { defaultSettings } from "../../shared/settings";
import { cli, tempDir } from "./helpers";

let dir: string;
beforeAll(async () => { dir = await tempDir("cli-settings-"); });
afterAll(async () => { await rm(dir, { recursive: true, force: true }); });

const run = (...argv: string[]) => cli([...argv, "--data-dir", dir]);
const data = async (...argv: string[]) => JSON.parse((await run(...argv, "--json")).out).data;
const file = () => join(dir, "settings.json");

describe("settings", () => {
  it("lists every setting with what it takes", async () => {
    const all = await data("settings", "get");
    expect(all.map((s: { name: string }) => s.name)).toEqual(Object.keys(defaultSettings()));
    expect(all.find((s: { name: string }) => s.name === "sidebarOpen")).toEqual({ name: "sidebarOpen", value: true, allowed: "yes, no" });
  });

  it("sets, gets and resets", async () => {
    expect(await data("settings", "set", "keepOnTop", "yes")).toEqual({ name: "keepOnTop", value: true, changed: true });
    expect(await data("settings", "set", "keepOnTop", "on")).toMatchObject({ changed: false });
    expect(await data("settings", "set", "skippedVersion", "1.2.3")).toMatchObject({ value: "1.2.3" });
    expect(await data("settings", "set", "skippedVersion", "none")).toMatchObject({ value: null });
    expect(await data("settings", "set", "notifications", "yes")).toMatchObject({ changed: false });
    expect(await data("settings", "set", "notifications", "no")).toMatchObject({ value: false, changed: true });
    expect(await data("settings", "set", "notifications", "false")).toMatchObject({ value: false, changed: false });
    expect(await data("settings", "get", "keepOnTop")).toMatchObject([{ value: true }]);
    expect(JSON.parse(await readFile(file(), "utf8")).values).toMatchObject({ keepOnTop: true, notifications: false });
    expect((await run("settings", "reset", "--yes")).code).toBe(0);
    expect(existsSync(file())).toBe(false);
    expect(await data("settings", "get", "keepOnTop")).toMatchObject([{ value: false }]);
  });

  it("refuses an unknown name or value and lists what is allowed", async () => {
    for (const gone of ["mode", "theme", "lightTheme", "accent"]) {
      const name = await run("settings", "set", gone, "dark");
      expect(name.code, gone).toBe(2);
      expect(name.err).toContain(`There is no setting called '${gone}'`);
      expect(name.err).toContain("sidebarOpen");
    }
    const value = await run("settings", "set", "keepOnTop", "maybe");
    expect(value.code).toBe(2);
    expect(value.err).toContain("yes, no");
    expect((await run("settings", "get", "nothing")).code).toBe(2);
    expect(existsSync(file())).toBe(false);
  });

  it("loads a file written by 0.1.0 and drops its old keys on the next save", async () => {
    const values = {
      lightTheme: "kraft", darkTheme: "graphite", mode: "dark", lightContrast: "soft", darkContrast: "hard",
      accent: "#aabbcc", notifications: false, keepOnTop: true, autoCheckUpdates: false, skippedVersion: "1.2.3",
    };
    await writeFile(file(), JSON.stringify({ version: 1, values }));
    const got = await run("settings", "get", "--json");
    expect(got.code).toBe(0);
    expect(JSON.parse(got.out).data.map((s: { name: string }) => s.name)).toEqual(Object.keys(defaultSettings()));
    expect(await data("settings", "get", "keepOnTop")).toMatchObject([{ value: true }]);
    expect((await run("settings", "set", "sidebarOpen", "no")).code).toBe(0);
    expect(JSON.parse(await readFile(file(), "utf8"))).toEqual({
      version: 1,
      values: { notifications: false, keepOnTop: true, sidebarOpen: false, autoCheckUpdates: false, skippedVersion: "1.2.3" },
    });
    await rm(file());
  });

  it("asks before a reset", async () => {
    expect((await run("settings", "reset")).code).toBe(2);
  });

  it("leaves a newer version's settings alone", async () => {
    const text = JSON.stringify({ version: 99, values: { keepOnTop: true } });
    await writeFile(file(), text);
    const set = await run("settings", "set", "keepOnTop", "no");
    expect(set.code).toBe(1);
    expect(set.err).toContain("newer version");
    expect(await readFile(file(), "utf8")).toBe(text);
  });
});
