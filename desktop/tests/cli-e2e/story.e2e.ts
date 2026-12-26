// A person's editing session, each step its own process: what one saves the next one reads.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { sandbox } from "./helpers";

const box = sandbox();
const other = sandbox();
afterAll(() => { box.remove(); other.remove(); });

const names = async (where = box) => (await where.ok<{ name: string }[]>(["tea", "list"])).map((t) => t.name);
const text = async (item: string) => (await box.ok<{ text: string; revision: string }>(["content", "show", item])).text;
const comments = (yaml: string) => yaml.split("\n").filter((l) => l.trim().startsWith("#"));

describe("editing across processes", () => {
  let stock: string[];
  const before: Record<string, string[]> = {};

  it("teas: add, set, steeps, move", async () => {
    stock = await names();
    before.teas = comments(await text("teas"));
    await box.ok(["tea", "add", "--name", "Mine", "--temp", "80", "--steeps", "30,40"]);
    await box.ok(["tea", "set", "Mine", "--temp", "85"]);
    await box.ok(["tea", "steep", "add", "Mine", "--seconds", "50"]);
    await box.ok(["tea", "steep", "set", "Mine", "1", "35"]);
    await box.ok(["tea", "steep", "remove", "Mine", "2"]);
    await box.ok(["tea", "move", "Mine", "1"]);
    const list = await box.ok(["tea", "list"]);
    expect(list[0]).toMatchObject({ number: 1, name: "Mine", tempC: 85, steeps: [35, 50] });
    expect(list).toHaveLength(stock.length + 1);
  });

  it("content get and set by key path", async () => {
    await box.ok(["content", "set", "teas", "teas[0].temp_c", "77"]);
    expect((await box.ok(["content", "get", "teas", "teas[0].temp_c"])).value).toBe(77);
    expect((await box.ok(["tea", "show", "1"])).tempC).toBe(77);
  });

  it("pet: duplicate, set, animations, state, use", async () => {
    before.pet = comments(await text("pet:sprout"));
    await box.ok(["pet", "duplicate", "sprout", "Minty"]);
    await box.ok(["pet", "set", "minty", "--scale", "2", "--name", "Minty Two"]);
    await box.ok(["pet", "animation", "add", "minty", "wave", "--frames", "20,21", "--fps", "6", "--loop", "true"]);
    await box.ok(["pet", "animation", "set", "minty", "wave", "--fps", "3"]);
    await box.ok(["pet", "state", "set", "minty", "brewing", "--animation", "wave", "--motion", "pace"]);
    await box.ok(["pet", "use", "minty"]);
    const pet = await box.ok(["pet", "show", "minty"]);
    expect(pet).toMatchObject({ name: "Minty Two", scale: 2, inUse: true });
    expect(pet.animations.find((a: any) => a.name === "wave")).toEqual({ name: "wave", frames: [20, 21], fps: 3, loop: true });
    const states = await box.ok<any[]>(["pet", "state", "list", "minty"]);
    expect(states.find((s) => s.state === "brewing")).toEqual({ state: "brewing", animation: "wave", motion: "pace" });
  });

  it("theme: duplicate, colour, element, use, and the picture changes", async () => {
    before.theme = comments(await text("theme:sprout"));
    await box.ok(["theme", "duplicate", "sprout", "Night"]);
    const draw = async (file: string) => {
      await box.ok(["preview", "menu", "--theme", "night", "--out", file]);
      return readFileSync(join(box.dir, file));
    };
    const first = await draw("a.png");
    expect(first.subarray(1, 4).toString()).toBe("PNG");
    expect((await draw("same.png")).equals(first)).toBe(true);
    await box.ok(["theme", "colour", "set", "night", "ink", "#ff0000"]);
    expect((await draw("b.png")).equals(first)).toBe(false);
    await box.ok(["theme", "element", "set", "night", "menu", "1", "--text", "NIGHT TEA", "--x", "100"]);
    await box.ok(["theme", "element", "nudge", "night", "menu", "1", "--dy", "5"]);
    await box.ok(["theme", "use", "night"]);
    const screen = await box.ok(["theme", "show", "night", "--screen", "menu"]);
    expect(JSON.stringify(screen)).toContain("NIGHT TEA");
    expect((await box.ok(["content", "get", "theme:night", "screens.menu.elements[0].at"])).value).toEqual([100, 51]);
  });

  it("keeps the comments of every edited file", async () => {
    expect(comments(await text("teas"))).toEqual(before.teas);
    expect(comments(await text("pet:minty"))).toEqual(before.pet);
    expect(comments(await text("theme:night"))).toEqual(before.theme);
  });

  it("carries teas, pet and theme to another data folder in a pack", async () => {
    const zip = join(box.dir, "mine.zip");
    await box.ok(["pack", "export", zip]);
    await other.ok(["pack", "import", zip]);
    expect(await names(other)).toEqual(await names());
    expect(await other.ok(["pet", "show", "minty"])).toMatchObject({ name: "Minty Two", scale: 2 });
    expect((await other.ok<any[]>(["theme", "list"])).map((t) => t.theme)).toContain("night");
  });

  it("reset puts the shipped teas back", async () => {
    await box.ok(["tea", "reset", "--yes"]);
    expect(await names()).toEqual(stock);
    await other.ok(["content", "reset", "teas", "--yes"]);
    expect(await names(other)).toEqual(stock);
  });
});

describe("content write from standard input", () => {
  it("replaces the file, and refuses a revision that is out of date", async () => {
    const first = await box.ok(["content", "show", "teas"]);
    const changed = first.text.replace("name: Green", "name: Piped");
    // The '=' form: see bugs.e2e.ts for '--file -'.
    await box.ok(["content", "write", "teas", "--file=-", "--revision", first.revision], { input: changed });
    expect(await names()).toContain("Piped");
    const r = await box.run(["content", "write", "teas", "--file=-", "--revision", first.revision, "--json"], { input: first.text });
    expect(r.code).not.toBe(0);
    expect(JSON.parse(r.stdout).ok).toBe(false);
    expect(await names()).toContain("Piped");
  });

  it("refuses empty input", async () => {
    const r = await box.run(["content", "write", "teas", "--file=-"], { input: "" });
    expect(r.code).toBe(2);
    expect(await names()).toContain("Piped");
  });
});
