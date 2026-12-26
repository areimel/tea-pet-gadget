import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { STALE_MESSAGE, duplicateContent, resetContent, setActiveContent, writeContent } from "../../../electron/features/engine/contentEdit";
import { pngFileName, pngSize } from "../../../electron/features/engine/contentRules";
import { ContentStore } from "../../../electron/features/engine/contentStore";
import { fixture, png } from "./contentFixture";

let f: Awaited<ReturnType<typeof fixture>>;
beforeEach(async () => { f = await fixture(); });
afterEach(() => f.done());

const get = async (id: string) => (await f.store.list()).find((i) => i.id === id);

describe("listing", () => {
  it("lists the stock items", async () => {
    const items = await f.store.list();
    expect(items.map((i) => [i.id, i.name, i.origin, i.active])).toEqual([
      ["teas", "Teas", "stock", true], ["title", "Title cards", "stock", true],
      ["pet:sprout", "Sprout", "stock", true], ["theme:sprout", "Sprout", "stock", true],
    ]);
    expect(await get("pet:sprout")).toMatchObject({ document: "pet.yaml", otherDocuments: ["CREDITS.md"], images: ["sprites.png"] });
    expect(await get("title")).toMatchObject({ images: ["logo.png"], otherDocuments: [] });
  });
  it("reads only listed files", async () => {
    expect(await f.store.readOther("theme:sprout", "font.yaml")).toContain("font.png");
    expect(pngSize(await f.store.readImage("title", "logo.png"))).toEqual({ width: 2, height: 3 });
    await expect(f.store.readOther("teas", "config.yaml")).rejects.toThrow("no file");
    await expect(f.store.readImage("pet:sprout", "../../config.yaml")).rejects.toThrow();
    await expect(f.store.read("pet:nobody")).rejects.toThrow("does not exist");
  });
});

describe("writing", () => {
  it("copies the item on first edit and marks a changed stock version", async () => {
    const doc = await f.store.read("pet:sprout");
    const next = await writeContent(f.store, "pet:sprout", "name: Bud\n", doc.revision, [{ name: "new.png", data: png() }]);
    expect(next.text).toBe("name: Bud\n");
    expect((await readdir(join(f.content, "pets/sprout"))).sort()).toEqual(["CREDITS.md", "new.png", "pet.yaml", "sprites.png"]);
    expect(await get("pet:sprout")).toMatchObject({ origin: "edited", name: "Bud", stockChanged: false });
    await writeFile(join(f.source, "pets/sprout/pet.yaml"), "name: Updated\n");
    expect(await get("pet:sprout")).toMatchObject({ stockChanged: true });
    expect(await readdir(join(f.content, ".tmp"))).toEqual([]);
  });
  it("refuses a stale revision, a bad picture and pictures on teas, changing nothing", async () => {
    const doc = await f.store.read("teas");
    await writeContent(f.store, "teas", "teas: [1]\n", doc.revision, []);
    await expect(writeContent(f.store, "teas", "teas: [2]\n", doc.revision, [])).rejects.toThrow(STALE_MESSAGE);
    expect((await f.store.read("teas")).text).toBe("teas: [1]\n");
    const pet = await f.store.read("pet:sprout");
    const bad = [{ name: "a.png", data: png() }, { name: "b.png", data: new Uint8Array(40) }];
    expect(() => writeContent(f.store, "pet:sprout", "name: X\n", pet.revision, bad)).toThrow("not a PNG");
    expect(() => writeContent(f.store, "teas", "x\n", pet.revision, [{ name: "a.png", data: png() }])).toThrow("only be changed");
    expect(existsSync(join(f.content, "pets"))).toBe(false);
  });
  it("does not copy an unchanged item", async () => {
    const doc = await f.store.read("teas");
    await writeContent(f.store, "teas", doc.text, doc.revision, []);
    expect(await get("teas")).toMatchObject({ origin: "stock" });
  });
  it("duplicates, chooses and resets", async () => {
    expect(await duplicateContent(f.store, "pet:sprout", "my_pet")).toBe("pet:my_pet");
    expect((await f.store.read("pet:my_pet")).text).toBe("name: My pet   # shown\n");
    await expect(duplicateContent(f.store, "pet:sprout", "my_pet")).rejects.toThrow("already");
    await expect(duplicateContent(f.store, "pet:my_pet", "sprout")).rejects.toThrow("already");
    await expect(duplicateContent(f.store, "teas", "x")).rejects.toThrow("Only pets");
    await setActiveContent(f.store, "pet:my_pet");
    expect(await get("pet:my_pet")).toMatchObject({ origin: "added", active: true });
    expect(await get("pet:sprout")).toMatchObject({ active: false });
    await resetContent(f.store, "pet:my_pet");
    expect(await get("pet:my_pet")).toBeUndefined();
    expect(await get("pet:sprout")).toMatchObject({ active: true });
  });
  it("announces the new list", async () => {
    const seen: number[] = [];
    f.store.onChange((items) => seen.push(items.length));
    await duplicateContent(f.store, "theme:sprout", "night");
    expect(seen).toEqual([5]);
  });
  it("undoes a change that was cut off half way", async () => {
    const txn = join(f.content, ".tmp/abc");
    await mkdir(join(txn, "old"), { recursive: true });
    await writeFile(join(txn, "old/teas.yaml"), "mine\n");
    await writeFile(join(txn, "plan.json"), JSON.stringify([{ rel: "teas.yaml", existed: true }]));
    expect((await new ContentStore(f.source, f.content).read("teas")).text).toBe("mine\n");
    expect(await readFile(join(f.content, "teas.yaml"), "utf8")).toBe("mine\n");
  });
});

describe("picked picture names", () => {
  it("become names an item can hold", () => {
    expect(pngFileName("My Art (2).PNG")).toBe("my_art_2_.png");
    expect(pngFileName("..png")).toBe("_.png");
    expect(pngFileName(".png")).toBe("picture.png");
  });
});
