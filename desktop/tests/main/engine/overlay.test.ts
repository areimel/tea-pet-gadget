import { parse } from "../../../shared/yaml";
import { existsSync } from "node:fs";
import { readFile, stat, utimes } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { duplicateContent, setActiveContent, writeContent } from "../../../electron/features/engine/contentEdit";
import { derivedConfig, overlayPlan } from "../../../electron/features/engine/overlay";
import { writeTree } from "../../../electron/features/engine/overlayTree";
import { insideRoot } from "../../../electron/features/engine/sourceFs";
import { CONFIG, SOURCE, fixture, writeFiles } from "./contentFixture";

const stock = Object.keys(SOURCE);
const options = { activePet: "sprout", activeTheme: "sprout" };

describe("overlayPlan", () => {
  it("replaces stock items with the user's, keeps one pet and derives the config", () => {
    const user = ["teas.yaml", "pets/mine/pet.yaml", "pets/sprout/pet.yaml", "config.yaml", "title/logo.png"];
    const plan = new Map(overlayPlan(stock, user, { ...options, activePet: "mine" }).map((e) => [e.path, e.from]));
    expect(plan.get("teas.yaml")).toBe("user");
    expect(plan.get("config.yaml")).toBe("derived");
    expect(plan.get("title/logo.png")).toBe("source");
    expect([...plan.keys()].filter((p) => p.startsWith("pets/"))).toEqual(["pets/mine/pet.yaml"]);
    expect(plan.has("source.json") || plan.has("contract.json")).toBe(false);
  });
  it("drops stock files the user's copy no longer has", () => {
    const plan = overlayPlan(stock, ["pets/sprout/pet.yaml"], options).map((e) => e.path);
    expect(plan).not.toContain("pets/sprout/sprites.png");
  });
  it("keeps every pet for checking and refuses a missing choice", () => {
    const plan = overlayPlan(stock, ["pets/mine/pet.yaml"], { ...options, allPets: true }).map((e) => e.path);
    expect(plan).toEqual(expect.arrayContaining(["pets/mine/pet.yaml", "pets/sprout/pet.yaml"]));
    expect(() => overlayPlan(stock, [], { ...options, activePet: "ghost" })).toThrow("pet is missing");
    expect(() => overlayPlan(stock, [], { ...options, activeTheme: "ghost" })).toThrow("theme is missing");
  });
});

describe("derivedConfig", () => {
  it("turns updates and OTA off and sets the theme, leaving the rest alone", () => {
    const made = derivedConfig(CONFIG, "night");
    expect(parse(made)).toMatchObject({ ok: true, value: { updates: { enabled: false }, ota: { enabled: false }, ui: { theme: "night" } } });
    expect(made.startsWith(CONFIG.replace("enabled: true", "enabled: false").replace("theme: sprout", "theme: night").trimEnd())).toBe(true);
    expect(derivedConfig("a: 1\n", "night")).toContain("theme: night");
  });
});

describe("writeTree", () => {
  let f: Awaited<ReturnType<typeof fixture>>;
  beforeEach(async () => { f = await fixture(); });
  afterEach(() => f.done());

  it("writes only what changed, deletes the rest and leaves .pio alone", async () => {
    const tree = join(f.root, "tree");
    await writeTree(f.store, tree, { allPets: false });
    expect(await readFile(join(tree, "config.yaml"), "utf8")).toContain("enabled: false");
    await writeFiles(tree, { ".pio/build/x.o": "object", "scripts/__pycache__/a.pyc": "x", "stray.txt": "x" });
    const old = new Date(2000, 0, 1);
    await utimes(join(tree, "src/main.cpp"), old, old);
    await duplicateContent(f.store, "pet:sprout", "two");
    await setActiveContent(f.store, "pet:two");
    const teas = await f.store.read("teas");
    await writeContent(f.store, "teas", "teas: [9]\n", teas.revision, []);
    await writeTree(f.store, tree, { allPets: false });
    expect((await stat(join(tree, "src/main.cpp"))).mtime.getTime()).toBe(old.getTime());
    expect(await readFile(join(tree, "teas.yaml"), "utf8")).toBe("teas: [9]\n");
    expect(existsSync(join(tree, "pets/two/pet.yaml"))).toBe(true);
    expect(existsSync(join(tree, "pets/sprout"))).toBe(false);
    expect(existsSync(join(tree, "stray.txt")) || existsSync(join(tree, "scripts"))).toBe(false);
    expect(existsSync(join(tree, ".pio/build/x.o"))).toBe(true);
  });
});

describe("insideRoot", () => {
  it("refuses anything outside, and the root itself", () => {
    expect(insideRoot("/a/b", "c/d")).toBe("/a/b/c/d");
    for (const p of ["..", "../bc", "c/../..", "/etc/passwd", "", "."]) expect(() => insideRoot("/a/b", p), p).toThrow();
  });
});
