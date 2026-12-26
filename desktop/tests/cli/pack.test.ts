import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { cli } from "./helpers";

// No tools are installed in a temporary folder, so nothing is checked. Faked here because the engine's checker
// cannot be used again once a command has stopped it, and these tests run many commands in one process.
const validateContent = vi.hoisted(() => vi.fn(async () => ({ ok: true, ran: false, errors: [] as object[], warnings: [] })));
vi.mock("../../electron/features/engine/validate", async (original) => ({ ...await original<object>(), validateContent, shutdownValidation: async () => {} }));

// One process keeps one content store, so the "second computer" is the same folder after a reset.
let root: string;
beforeAll(async () => { root = await mkdtemp(join(tmpdir(), "tea-pet-pack-")); });
afterAll(async () => { await rm(root, { recursive: true, force: true }); });

const run = async (...argv: string[]) => {
  const r = await cli([...argv, "--data-dir", join(root, "data"), "--json"], { cwd: root });
  const lines = r.out.trim().split("\n");
  return { ...r, result: JSON.parse(lines[lines.length - 1]) };
};
const temp = async () => (await run("content", "get", "teas", "teas[0].temp_c")).result.data.value;

describe("pack", () => {
  it("exports an edited tea and imports it again", async () => {
    await run("content", "set", "teas", "teas[0].temp_c", "71");
    const saved = await run("pack", "export", "mine");
    expect(saved.result.data).toMatchObject({ file: join(root, "mine.zip"), items: ["teas"] });
    expect(saved.result.data.notice).toContain("non-commercial");
    expect((await run("pack", "export", "mine.zip")).code).toBe(2);
    expect((await run("pack", "export", "mine.zip", "--yes")).code).toBe(0);

    await run("content", "reset", "teas", "--yes");
    expect(await temp()).toBe(80);
    const imported = await run("pack", "import", "mine.zip");
    expect(imported.result.data).toMatchObject({ items: ["teas"], replaces: [] });
    expect(await temp()).toBe(71);
  });

  it("asks before replacing your own version", async () => {
    await run("content", "set", "teas", "teas[0].temp_c", "72");
    const dry = await run("pack", "import", "mine.zip", "--dry-run");
    expect(dry.result.data).toMatchObject({ dryRun: true, replaces: ["teas"] });
    const refused = await run("pack", "import", "mine.zip");
    expect(refused.code).toBe(2);
    expect(refused.result.error.message).toContain("--yes");
    expect(await temp()).toBe(72);
    expect((await run("pack", "import", "mine.zip", "--yes")).code).toBe(0);
    expect(await temp()).toBe(71);
  });

  it("says when the file is missing", async () => {
    expect((await run("pack", "import", "nothing.zip")).result.error.code).toBe("not_found");
  });
});
