// What is recorded after an install and how the content is compared with it. A tiny source, a fake host.
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Host } from "../../../electron/features/host";
import type { FlashableImageSet } from "../../../shared/firmware/imageSet";
import { SOURCE, fixture, png, writeFiles } from "./contentFixture";

const ID = "a".repeat(64);
const set = (source: "stock" | "local", version: string) => ({ id: ID, source, version }) as FlashableImageSet;
const imagesOf = (version: string) => ({ imageSet: async (source: "stock" | "local") => set(source, version) });
const images = imagesOf("v1.0.0");       // the version of the bundled source below

let f: Awaited<ReturnType<typeof fixture>>;
let events: string[];

beforeEach(async () => {
  vi.resetModules();              // the host and the content store are module state
  f = await fixture();
  await writeFiles(f.source, { "source.json": JSON.stringify({ version: "v1.0.0", commit: "abc" }) });
  events = [];
  vi.stubGlobal("__PROJECT__", { board: { id: "stopwatch" }, updatesUrl: "https://example.test" });
  const { setHost } = await import("../../../electron/features/host");
  setHost({
    userData: f.root, sourceDir: f.source, packaged: true, logFile: "t.log", echo: () => {},
    emit: (event: string) => { events.push(event); },
  } as unknown as Host);
});
afterEach(async () => { vi.unstubAllGlobals(); await f.done(); });

async function modules() {
  return {
    record: await import("../../../electron/features/flash/installRecord"),
    baseline: await import("../../../electron/features/engine/baseline"),
    workspace: await import("../../../electron/features/engine/workspace"),
    edit: await import("../../../electron/features/engine/contentEdit"),
    overlay: await import("../../../electron/features/engine/overlayTree"),
  };
}

const save = async (m: Awaited<ReturnType<typeof modules>>, id: "teas" | "pet:sprout", text: string) => {
  const store = m.workspace.contentStore();
  return m.edit.writeContent(store, id, text, (await store.read(id)).revision, []);
};

describe("baseline", () => {
  it("is the stock content until something is installed", async () => {
    const m = await modules();
    expect(await m.record.readBaseline()).toEqual({
      from: "stock", version: null, installedAt: null, teas: SOURCE["teas.yaml"],
      pet: "pet:sprout", theme: "theme:sprout", changedItems: [], sourceChanged: false, contentKnown: true,
    });
    await save(m, "pet:sprout", "name: Mine\n");
    expect((await m.record.readBaseline()).changedItems).toEqual(["pet:sprout"]);
  });

  it("is the shipped content after installing the release, and says when the app's source has changed", async () => {
    const m = await modules();
    await save(m, "teas", "teas: [1]\n");
    await m.record.recordInstall("stock", ID, images);
    expect(events).toEqual(["content:baseline-changed"]);
    expect(await m.record.readBaseline()).toMatchObject({
      from: "installed", version: "v1.0.0", teas: SOURCE["teas.yaml"], changedItems: [], sourceChanged: false, contentKnown: true,
    });
    await writeFile(join(f.source, "source.json"), JSON.stringify({ version: "v1.1.0", commit: "def" }));
    expect((await m.record.readBaseline()).sourceChanged).toBe(true);
  });

  it("does not claim to know a release that is not the bundled source's version", async () => {
    const m = await modules();
    await m.record.recordInstall("stock", ID, imagesOf("v1.0.1"));
    expect(await m.record.readBaseline()).toMatchObject({
      from: "installed", version: "v1.0.1", teas: SOURCE["teas.yaml"], contentKnown: false, sourceChanged: true,
    });
  });

  it("is what the build tree held for a local build, whatever is saved afterwards", async () => {
    const m = await modules();
    await save(m, "teas", "teas: [1]\n");
    await save(m, "pet:sprout", "name: Built\n");
    const tree = await m.overlay.writeTree(m.workspace.contentStore(), join(f.root, "tree"), { allPets: false });
    const content = await m.baseline.captureTree(tree, { version: "v1.0.0", commit: "abc" });
    await save(m, "teas", "teas: [2]\n");        // during the build
    await mkdir(join(f.root, "build"), { recursive: true });
    await writeFile(join(f.root, "build", "last.json"),
      JSON.stringify({ version: "v1.0.0-custom", planHash: null, time: 1, toolsKey: "k", image: ID, content }));
    await m.record.recordInstall("local", ID, images);
    expect(await m.record.readBaseline()).toMatchObject({ from: "installed", teas: "teas: [1]\n", changedItems: [] });
    await save(m, "pet:sprout", "name: Later\n");
    await writeFiles(f.content, { "title-sequence.yaml": "cards: [x]\n" });
    expect((await m.record.readBaseline()).changedItems).toEqual(["pet:sprout", "title"]);
  });

  it("captures the same content from a stock tree as from the stock source, pictures included", async () => {
    const m = await modules();
    const store = m.workspace.contentStore();
    const source = { version: "v1.0.0", commit: "abc" };
    const tree = await m.overlay.writeTree(store, join(f.root, "tree"), { allPets: false });
    const captured = await m.baseline.captureTree(tree, source);
    expect(captured).toEqual(await m.baseline.stockContent(store, source));
    await writeFile(join(tree, "pets/sprout/sprites.png"), png(9, 9));
    expect((await m.baseline.captureTree(tree, source)).hashes.pet).not.toBe(captured.hashes.pet);
  });
});

describe("recording an install", () => {
  const file = () => join(f.root, "firmware", "installed.json");

  it("refuses an id that is not the saved set's", async () => {
    const m = await modules();
    await expect(m.record.recordInstall("stock", "b".repeat(64), images)).rejects.toThrow("replaced or removed");
    await expect(m.record.recordInstall("local", ID, { imageSet: async () => null })).rejects.toThrow("replaced or removed");
    expect(existsSync(file())).toBe(false);
    expect(events).toEqual([]);
  });

  it("forgets the record after installing a local build whose content is not known", async () => {
    const m = await modules();
    await m.record.recordInstall("stock", ID, images);
    expect(JSON.parse(await readFile(file(), "utf8"))).toMatchObject({ source: "stock", id: ID, version: "v1.0.0" });
    await m.record.recordInstall("local", ID, images);
    expect(existsSync(file())).toBe(false);
  });

  it("drops the record when an install begins writing", async () => {
    const m = await modules();
    await m.record.recordInstall("stock", ID, images);
    await m.record.forgetInstall();
    expect(existsSync(file())).toBe(false);
    expect(events).toEqual(["content:baseline-changed", "content:baseline-changed"]);
    expect(await m.record.readBaseline()).toMatchObject({ from: "stock" });
  });

  it("waits for the firmware lock", async () => {
    const m = await modules();
    // The same module instance as the code under test, so the lock is seen as held by this process.
    const locks = await import("../../../electron/features/engine/processLock");
    const give = locks.tryLock(m.workspace.lockFile("firmware"), "saving firmware");
    const job = m.record.recordInstall("stock", ID, images);
    await new Promise((done) => setTimeout(done, 80));
    expect(existsSync(file())).toBe(false);
    give();
    await job;
    expect(existsSync(file())).toBe(true);
    await rm(file());
  });
});
