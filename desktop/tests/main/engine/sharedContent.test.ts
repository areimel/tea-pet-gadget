// Two stores on one folder, as the app and the command line are.
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setActiveContent, writeContent } from "../../../electron/features/engine/contentEdit";
import { CONTENT_LOCK, ContentStore } from "../../../electron/features/engine/contentStore";
import { watchContent } from "../../../electron/features/engine/contentWatch";
import { writeTree } from "../../../electron/features/engine/overlayTree";
import { fixture, writeFiles } from "./contentFixture";

let f: Awaited<ReturnType<typeof fixture>>;
beforeEach(async () => { f = await fixture(); });
afterEach(async () => { await f.done(); });

const save = async (store: ContentStore, id: "teas" | "title", text: string) =>
  writeContent(store, id, text, (await store.read(id)).revision, []);

describe("two processes on one content folder", () => {
  it("lose neither one's writes", async () => {
    const other = new ContentStore(f.source, f.content);
    await Promise.all([
      save(f.store, "teas", "teas: [] # app\n"),
      save(other, "title", "cards: [] # cli\n"),
      setActiveContent(f.store, "pet:sprout"),
    ]);
    expect((await other.read("teas")).text).toBe("teas: [] # app\n");
    expect((await f.store.read("title")).text).toBe("cards: [] # cli\n");
    const state = JSON.parse(await readFile(join(f.content, "content.json"), "utf8")) as { activePet: string; stockHash: object };
    expect(state.activePet).toBe("sprout");
    expect(Object.keys(state.stockHash).sort()).toEqual(["teas", "title"]);
  });

  /** A change cut off after the new file went in: the journal says to undo it. */
  async function halfDone(): Promise<string> {
    await writeFiles(f.content, {
      "teas.yaml": "new\n",
      ".tmp/abc/old/teas.yaml": "old\n",
      ".tmp/abc/plan.json": JSON.stringify([{ rel: "teas.yaml", existed: true }]),
    });
    return join(f.content, "teas.yaml");
  }
  const holder = (pid: number) => writeFile(join(f.content, CONTENT_LOCK), JSON.stringify({ pid, startedAt: Date.now(), what: "saving", token: "t" }));

  it("never undoes a running holder's change", async () => {
    const teas = await halfDone();
    await holder(4242);
    const second = new ContentStore(f.source, f.content, { isAlive: () => true, waitMs: 50 });
    await expect(second.list()).rejects.toThrow("Tea Pet Studio is busy: saving");
    expect(await readFile(teas, "utf8")).toBe("new\n");
    expect(existsSync(join(f.content, ".tmp", "abc", "plan.json"))).toBe(true);
  });
  it("undoes it once that process has gone, even after an earlier read", async () => {
    let alive = true;
    const second = new ContentStore(f.source, f.content, { isAlive: () => alive });
    await second.list();
    await mkdir(f.content, { recursive: true });
    const teas = await halfDone();
    await holder(4242);
    alive = false;
    expect((await second.read("teas")).text).toBe("old\n");
    expect(await readFile(teas, "utf8")).toBe("old\n");
  });
  it("write one build tree in turn", async () => {
    const other = new ContentStore(f.source, f.content);
    const tree = join(f.root, "tree");
    await Promise.all([writeTree(f.store, tree, { allPets: false }), writeTree(other, tree, { allPets: false })]);
    expect(existsSync(join(tree, "pets/sprout/pet.yaml"))).toBe(true);
  });
});

describe("watchContent", () => {
  const pause = () => new Promise((done) => setTimeout(done, 80));

  it("announces another process's change once, and its own only as before", async () => {
    const heard = vi.fn();
    f.store.onChange(heard);
    const stop = watchContent(f.store, { debounceMs: 10 });
    await f.store.list();
    await save(f.store, "teas", "teas: [] # app\n");
    await pause();
    expect(heard).toHaveBeenCalledTimes(1);

    const other = new ContentStore(f.source, f.content);
    await other.list();                       // a read is no change
    await pause();
    expect(heard).toHaveBeenCalledTimes(1);
    await save(other, "title", "cards: [] # cli\n");
    await vi.waitFor(() => expect(heard).toHaveBeenCalledTimes(2));
    await pause();
    expect(heard).toHaveBeenCalledTimes(2);
    expect(heard.mock.calls[1]?.[0]).toContainEqual(expect.objectContaining({ id: "title", origin: "edited" }));

    stop();
    await save(other, "title", "cards: [] # later\n");
    await pause();
    expect(heard).toHaveBeenCalledTimes(2);
    await f.store.settle();
  });
});
