// The rules the content, tea, pet, theme, pack and preview commands share: broken files, names that are not
// there, values of the wrong kind, the paths that are written to, and saying when nothing was checked.
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { cli } from "./helpers";

// No tools are installed, so nothing is checked. Faked as in content.test.ts.
const validateContent = vi.hoisted(() => vi.fn(async () => ({ ok: true, ran: false, errors: [] as object[], warnings: [] })));
vi.mock("../../electron/features/engine/validate", async (original) => ({ ...await original<object>(), validateContent, shutdownValidation: async () => {} }));

let root: string;
beforeAll(async () => { root = await mkdtemp(join(tmpdir(), "tea-pet-rules-")); });
afterAll(async () => { await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); });

const run = (...argv: string[]) => cli([...argv, "--data-dir", join(root, "data")], { cwd: root });
async function refused(code: number, ...argv: string[]): Promise<string> {
  const r = await run(...argv);
  expect(r.code, `${argv.join(" ")}: ${r.out}${r.err}`).toBe(code);
  return r.err;
}
const content = (...parts: string[]) => join(root, "data", "content", ...parts);
const teas = async () => (await run("content", "show", "teas")).out;

describe("values and names", () => {
  it("refuses a value of the wrong kind before anything is saved", async () => {
    await run("theme", "duplicate", "sprout", "mine");
    const before = await teas();
    await refused(2, "content", "set", "teas", "teas[0].temp_c", "hot");
    await refused(2, "tea", "add", "--name", "");
    await refused(2, "tea", "set", "1", "--name", "  ");
    await refused(2, "pet", "set", "sprout", "--name", "");
    await refused(2, "theme", "style", "set", "mine", "text", "--scale", "abc");
    await refused(2, "theme", "element", "set", "mine", "menu", "1", "--scale", "abc");
    await refused(2, "theme", "element", "set", "mine", "menu", "1", "--chars", "abc");
    await refused(2, "theme", "colour", "set", "mine", "ink", "");
    expect(await teas()).toBe(before);
    expect((await run("content", "set", "teas", "teas[0].temp_c", "hot", "--as-text")).code).toBe(0);
    await run("tea", "reset", "--yes");
  });

  it("says in one way that an item is not there, listing what is", async () => {
    const said = "There is no pet 'cat'. The pets are: sprout.";
    expect(await refused(1, "pet", "show", "cat")).toContain(said);
    expect(await refused(1, "content", "show", "pet:cat")).toContain(said);
    expect(await refused(1, "preview", "menu", "--pet", "cat", "--out", "a.png")).toContain(said);
  });

  it("ends the engine's messages with a full stop", async () => {
    await writeFile(join(root, "bad.zip"), "not a zip");
    expect((await refused(1, "pack", "import", "bad.zip")).trim()).toMatch(/\.$/);
    await writeFile(join(root, "q.sh"), "echo");
    expect((await refused(1, "content", "image", "set", "theme:mine", "q.sh")).trim()).toMatch(/\.$/);
    expect((await refused(2, "content", "duplicate", "teas", "x")).trim()).toMatch(/\.$/);
  });

  it("says when nothing was checked, after every kind of change", async () => {
    for (const argv of [["tea", "add"], ["pet", "duplicate", "sprout", "bud"], ["pet", "use", "bud"],
      ["content", "use", "pet:sprout"], ["theme", "colour", "set", "mine", "ink", "#010203"],
      ["content", "set", "teas", "teas[0].temp_c", "81"], ["pet", "reset", "bud", "--yes"], ["tea", "reset", "--yes"]]) {
      const r = await run(...argv);
      expect(r.out, argv.join(" ") + r.err).toContain("Not checked");
    }
  });
});

describe("paths that are written to", () => {
  it("gives a picture a .png name", async () => {
    expect(await refused(2, "preview", "menu", "--out", "b.jpg")).toContain(".png");
    expect((await run("preview", "menu", "--out", "bare")).code).toBe(0);
    expect((await readFile(join(root, "bare.png"))).subarray(1, 4).toString()).toBe("PNG");
    expect(await refused(2, "content", "image", "get", "pet:sprout", "sprites.png", "--out", "s.gif")).toContain(".png");
  });

  it("refuses a folder, or a file where a folder goes, without asking anything", async () => {
    await mkdir(join(root, "folder"));
    for (const argv of [["preview", "menu", "--out", "."], ["content", "image", "get", "pet:sprout", "sprites.png", "--out", "folder"],
      ["pack", "export", "."], ["preview", "all", "--out", "bare.png"]]) {
      const said = await refused(2, ...argv);
      expect(said).toMatch(/is a (folder|file)\./);
      expect(said).not.toContain("--yes");
    }
  });

  it("writes no pack when there is nothing of one's own", async () => {
    await run("content", "reset", "theme:mine", "--yes");
    expect(await refused(1, "pack", "export", "empty.zip")).toContain("nothing to put in a pack.");
    await expect(access(join(root, "empty.zip"))).rejects.toThrow();
  });
});

describe("broken files", () => {
  it("names the item, the file and the line when the YAML cannot be read", async () => {
    await run("content", "set", "teas", "teas[0].temp_c", "81");
    await writeFile(content("teas.yaml"), "teas:\n - name: [\n");
    for (const argv of [["tea", "list"], ["tea", "add"], ["content", "get", "teas", "teas[0]"], ["content", "set", "teas", "x", "1"]]) {
      const said = await refused(3, ...argv);
      expect(said).toMatch(/teas\.yaml of teas cannot be read: line \d+: [^\n]*\. Run 'tea-pet content show teas'/);
      expect(said).not.toContain("column");
      expect(said).not.toContain("content validate");
    }
  });

  it("says what is missing from a file of the wrong shape, and how to get back", async () => {
    await writeFile(content("teas.yaml"), "tee: []\n");
    expect(await refused(3, "tea", "list")).toContain("teas.yaml of teas has no list of teas (teas:).");
    await run("theme", "duplicate", "sprout", "bare");
    await writeFile(content("ui", "themes", "bare", "theme.yaml"), "name: Bare\n");
    for (const argv of [["theme", "show", "bare"], ["theme", "colour", "set", "bare", "ink", "#000000"],
      ["preview", "menu", "--theme", "bare", "--out", "z.png"]]) {
      expect(await refused(3, ...argv)).toContain("theme.yaml of theme:bare has no screens (screens:). Run 'tea-pet content show theme:bare'");
    }
    expect((await run("content", "reset", "teas", "--yes")).code).toBe(0);
  });
});
