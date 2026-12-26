import { strToU8, unzipSync, zipSync } from "fflate";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { duplicateContent, setActiveContent, writeContent } from "../../../electron/features/engine/contentEdit";
import { exportPack, importPack } from "../../../electron/features/engine/packStore";
import { PACK_LIMITS, packEntry, readPack } from "../../../electron/features/engine/packZip";
import { fixture, png } from "./contentFixture";

const zip = (files: Record<string, string | Uint8Array>) =>
  zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, typeof v === "string" ? strToU8(v) : v])));
const teas = { "teas.yaml": "teas: []\n" };

describe("pack names", () => {
  it("accepts the known layout only", () => {
    for (const n of ["teas.yaml", "title-sequence.yaml", "pets/a/pet.yaml", "ui/themes/a_1/font.png", "pets/a/CREDITS.md"]) expect(packEntry(n), n).toBe("file");
    expect(packEntry("ui/themes/")).toBe("folder");
    for (const n of [
      "../teas.yaml", "pets/../../x.png", "/teas.yaml", "C:/teas.yaml", "pets\\a\\pet.yaml", "config.yaml", "pets/a/config.yaml",
      "secrets.yaml", "boards/boards.yaml", "scripts/x.py", "pets/A/pet.yaml", "pets/a/b/pet.yaml", "pets/a/run.py", "pets/a/x.jpg", "title/logo.png",
    ]) expect(() => packEntry(n), n).toThrow("cannot be imported");
  });
});

describe("hostile packs", () => {
  it("refuses bad names, non-PNG pictures and incomplete items", () => {
    expect(() => readPack(zip({ ...teas, "../evil.yaml": "x" }))).toThrow("unsafe");
    expect(() => readPack(zip({ ...teas, "config.yaml": "schema: x.py" }))).toThrow("config.yaml");
    expect(() => readPack(zip({ "pets/a/pet.yaml": "name: A", "pets/a/x.png": "not a png" }))).toThrow("not a PNG");
    expect(() => readPack(zip({ "pets/a/sprites.png": png() }))).toThrow("no pet.yaml");
    expect(() => readPack(zip({ "CREDITS.md": "x" }))).toThrow("nothing to import");
    expect(() => readPack(strToU8("hello"))).toThrow("not a content pack");
  });
  it("refuses the same name twice", () => {
    const data = zip({ "pets/a/pet.yaml": "a", "pets/a/pez.yaml": "b" });
    const text = Buffer.from(data).toString("latin1").replaceAll("pez.yaml", "pet.yaml");
    expect(() => readPack(new Uint8Array(Buffer.from(text, "latin1")))).toThrow("twice");
  });
  it("caps entry, total and file sizes before unpacking", () => {
    const bomb = zip({ "teas.yaml": new Uint8Array(100_000) });
    expect(() => readPack(bomb, { ...PACK_LIMITS, entryBytes: 1000 })).toThrow("too large");
    expect(() => readPack(zip({ ...teas, "title-sequence.yaml": "cards: []" }), { ...PACK_LIMITS, totalBytes: 10 })).toThrow("too large");
    expect(() => readPack(zip({ ...teas, "title-sequence.yaml": "cards: []" }), { ...PACK_LIMITS, entries: 1 })).toThrow("too large");
    expect(() => readPack(bomb, { ...PACK_LIMITS, zipBytes: 10 })).toThrow("too large");
  });
  it("never unpacks past the declared size, which is what the caps count", () => {
    const data = zip({ "teas.yaml": "x".repeat(5000) });
    const view = new DataView(data.buffer, data.byteOffset);
    for (let i = 0; i + 4 < data.length; i++) if (view.getUint32(i, true) === 0x02014b50) view.setUint32(i + 24, 10, true);
    // fflate does not check CRCs: the text is cut short rather than refused, and stays bounded.
    expect(readPack(data).items.get("teas")?.get("")?.byteLength).toBe(10);
  });
});

describe("export and import", () => {
  let a: Awaited<ReturnType<typeof fixture>>;
  let b: Awaited<ReturnType<typeof fixture>>;
  beforeEach(async () => { a = await fixture(); b = await fixture(); });
  afterEach(async () => { await a.done(); await b.done(); });

  async function makePack() {
    await duplicateContent(a.store, "pet:sprout", "two");
    await setActiveContent(a.store, "pet:two");
    const doc = await a.store.read("teas");
    await writeContent(a.store, "teas", "teas: [1]\n", doc.revision, []);
    return exportPack(a.store);
  }

  it("carries the user's items, choices and credits to another computer", async () => {
    const data = await makePack();
    expect(Object.keys(unzipSync(data)).sort()).toEqual(["CREDITS.md", "content.json", "pets/two/CREDITS.md", "pets/two/pet.yaml", "pets/two/sprites.png", "teas.yaml"]);
    const asked: string[][] = [];
    const items = await importPack(b.store, readPack(data), async (n) => { asked.push(n); return true; });
    expect(items).toEqual(["pet:two", "teas"]);
    expect(asked).toEqual([]);
    const list = await b.store.list();
    expect(list.find((i) => i.id === "pet:two")).toMatchObject({ origin: "added", active: true });
    expect(list.find((i) => i.id === "teas")).toMatchObject({ origin: "edited", stockChanged: false });
  });
  it("asks before replacing the user's own items and changes nothing on no", async () => {
    const data = await makePack();
    const doc = await b.store.read("teas");
    await writeContent(b.store, "teas", "teas: [mine]\n", doc.revision, []);
    expect(await importPack(b.store, readPack(data), async () => false)).toBeNull();
    expect((await b.store.read("teas")).text).toBe("teas: [mine]\n");
    expect(existsSync(join(b.content, "pets"))).toBe(false);
    expect(await importPack(b.store, readPack(data), async () => true)).toHaveLength(2);
    expect((await b.store.read("teas")).text).toBe("teas: [1]\n");
  });
});
