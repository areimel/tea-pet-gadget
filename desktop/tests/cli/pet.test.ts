import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ContentStore } from "../../electron/features/engine/contentStore";
import { BusyError } from "../../electron/features/engine/processLock";
import { cli, tempDir } from "./helpers";

let data = "";
beforeAll(async () => { data = await tempDir("pet-cli-"); });
afterAll(() => rm(data, { recursive: true, force: true }));

const run = (...argv: string[]) => cli([...argv, "--data-dir", data]);
async function json(...argv: string[]) {
  const r = await run(...argv, "--json");
  expect(r.code, r.out + r.err).toBe(0);
  return JSON.parse(r.out).data;
}
const show = () => json("pet", "show", "bud");
const animation = async (name: string) => (await show()).animations.find((a: { name: string }) => a.name === name);
const reaction = async (state: string) => (await show()).reactions.find((r: { state: string }) => r.state === state);
const folder = () => join(data, "content", "pets", "bud");

describe("pet", () => {
  it("lists, shows and copies", async () => {
    expect(await json("pet", "list")).toEqual([{ item: "pet:sprout", pet: "sprout", name: "Sprout", origin: "stock", inUse: true, shippedVersionChanged: false }]);
    const sprout = await json("pet", "show", "Sprout");
    expect(sprout).toMatchObject({ item: "pet:sprout", pet: "sprout", shippedVersionChanged: false, frameWidth: 32, scale: 3, background: { width: 234, height: 234 } });
    expect(sprout.sheet).toMatchObject({ name: "sprites.png", columns: sprout.sheet.width / 32 });
    expect((await json("pet", "duplicate", "sprout", "Bud")).pet).toBe("bud");
    expect((await run("pet", "duplicate", "sprout", "Bud")).code).toBe(1);
    expect((await run("pet", "show", "bud")).out).toContain("Bud");
  });

  it("chooses the pet for the device", async () => {
    expect((await json("pet", "use", "bud")).changed).toBe(true);
    expect((await json("pet", "list")).find((p: { pet: string }) => p.pet === "bud").inUse).toBe(true);
    expect((await json("pet", "use", "bud")).changed).toBe(false);
  });

  it("changes the name and sizes, keeping comments", async () => {
    await json("pet", "set", "bud", "--name", "Buddy", "--frame-width", "16", "--frame-height", "16", "--scale", "2");
    expect(await show()).toMatchObject({ name: "Buddy", frameWidth: 16, frameHeight: 16, scale: 2 });
    expect(await readFile(join(folder(), "pet.yaml"), "utf8")).toContain("# Sprout: the first pet.");
    expect((await run("pet", "set", "bud")).code).toBe(2);
  });

  it("replaces pictures under the same file names", async () => {
    const png = join(data, "new.png");
    await writeFile(png, await readFile(join(folder(), "background.png")));
    // Like Save in the app: no question is asked about one's own copy.
    expect(await json("pet", "sheet", "bud", png)).toMatchObject({ item: "pet:bud", pet: "bud", image: { name: "sprites.png", width: 234 } });
    expect((await show()).sheet).toMatchObject({ width: 234, height: 234 });
    expect((await json("pet", "background", "bud", png)).image.name).toBe("background.png");
    expect((await run("pet", "sheet", "bud", join(data, "none.png"))).code).toBe(1);
  });

  it("adds, changes, renames and removes animations", async () => {
    await json("pet", "animation", "add", "bud", "wave", "--frames", "1,2,3", "--fps", "6", "--loop", "true");
    expect(await animation("wave")).toEqual({ name: "wave", frames: [1, 2, 3], fps: 6, loop: true });
    await json("pet", "animation", "set", "bud", "wave", "--frames", "3,2", "--loop", "false", "--fps", "2");
    expect(await animation("wave")).toEqual({ name: "wave", frames: [3, 2], fps: 2, loop: false });
    await json("pet", "state", "set", "bud", "brewing", "--animation", "wave", "--motion", "hop");
    await json("pet", "animation", "rename", "bud", "wave", "hello");
    expect((await reaction("brewing")).animation).toBe("hello");
    expect((await json("pet", "animation", "list", "bud")).map((a: { name: string }) => a.name)).toContain("hello");
    expect((await run("pet", "animation", "add", "bud", "idle")).code).toBe(1);
    expect((await run("pet", "animation", "remove", "bud", "hello")).code).toBe(2);
    expect(await json("pet", "animation", "remove", "bud", "hello", "--yes"))
      .toMatchObject({ item: "pet:bud", pet: "bud", removed: { name: "hello", frames: [3, 2], fps: 2, loop: false } });
    expect(await animation("hello")).toBeUndefined();
    expect((await reaction("brewing")).animation).toBe("");
  });

  it("sets and clears reactions", async () => {
    expect((await json("pet", "state", "list", "bud")).map((r: { state: string }) => r.state)).toContain("poked");
    await json("pet", "state", "set", "bud", "poked", "--animation", "blink");
    await json("pet", "state", "set", "bud", "poked", "--motion", "pace");
    expect(await reaction("poked")).toMatchObject({ animation: "blink", motion: "pace" });
    await json("pet", "state", "set", "bud", "poked", "--motion", "none");
    expect((await reaction("poked")).motion).toBe("none");
    await json("pet", "state", "set", "bud", "poked", "--animation", "");
    expect((await reaction("poked")).animation).toBe("");
    expect((await run("pet", "state", "set", "bud", "poked", "--motion", "hop")).code).toBe(1);
  });

  it("explains wrong names", async () => {
    for (const argv of [["show", "cat"], ["state", "set", "bud", "flying", "--animation", "idle"],
      ["state", "set", "bud", "idle", "--animation", "nope"], ["state", "set", "bud", "idle", "--motion", "spin"],
      ["animation", "set", "bud", "nope", "--fps", "2"]]) {
      const r = await run("pet", ...argv);
      expect(r.code, argv.join(" ")).toBe(1);
      expect(r.err).toMatch(/There is no .*\. The .*s are: .*\./);
    }
  });

  it("shows a pet whose sheet file is missing", async () => {
    await rm(join(folder(), "sprites.png"));
    const shown = await show();
    expect(shown.sheet).toMatchObject({ name: "sprites.png", width: null, height: null, columns: null, rows: null, missing: true });
    expect(shown.background).toMatchObject({ width: 234, height: 234 });
  });

  it("gives a null size for a picture that is not a PNG", async () => {
    await writeFile(join(folder(), "background.png"), "not a picture");
    expect((await show()).background).toEqual({ name: "background.png", width: null, height: null });
  });

  it("fails as busy when a picture cannot be read because the content is locked", async () => {
    const read = vi.spyOn(ContentStore.prototype, "readImage").mockRejectedValue(new BusyError("saving your content"));
    try {
      const r = await run("pet", "show", "bud", "--json");
      expect(r.code, r.out + r.err).toBe(4);
      expect(r.out + r.err).toContain('"code":"busy"');
    } finally {
      read.mockRestore();
    }
  });

  it("resets", async () => {
    expect((await json("pet", "reset", "sprout", "--yes")).changed).toBe(false);
    expect((await run("pet", "reset", "bud")).code).toBe(2);
    expect((await json("pet", "reset", "bud", "--yes"))).toMatchObject({ changed: true, deleted: true });
    expect((await json("pet", "list")).map((p: { pet: string }) => p.pet)).toEqual(["sprout"]);
  });
});
