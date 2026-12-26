import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { runCli } from "../../cli/run";
import { BusyError } from "../../electron/features/engine/processLock";
import { cli, tempDir } from "./helpers";

// No tools are installed in a temporary folder, so nothing is checked. Faked here because the engine's checker
// cannot be used again once a command has stopped it, and these tests run many commands in one process.
const validateContent = vi.hoisted(() => vi.fn(async () => ({ ok: true, ran: false, errors: [] as object[], warnings: [] })));
vi.mock("../../electron/features/engine/validate", async (original) => ({ ...await original<object>(), validateContent, shutdownValidation: async () => {} }));

let root: string;
beforeAll(async () => { root = await tempDir("tea-pet-content-"); });
afterAll(async () => { await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); });

const run = async (...argv: string[]) => {
  const r = await cli([...argv, "--data-dir", join(root, "data"), "--json"], { cwd: root });
  const lines = r.out.trim().split("\n");
  return { ...r, result: JSON.parse(lines[lines.length - 1]) };
};
const textOf = async (item: string): Promise<string> => (await run("content", "show", item)).result.data.text;

describe("content", () => {
  it("lists the stock items on a fresh folder", async () => {
    const { code, result } = await run("content", "list");
    expect(code).toBe(0);
    expect(result.data.map((i: { item: string }) => i.item)).toEqual(["teas", "title", "pet:sprout", "theme:sprout"]);
    expect(result.data.every((i: { origin: string }) => i.origin === "stock")).toBe(true);
    expect(result.data[0]).toMatchObject({ item: "teas", inUse: true, shippedVersionChanged: false, document: "teas.yaml" });
    expect(Object.keys(result.data[0])).not.toContain("active");
  });

  it("sets one value and keeps everything else byte for byte", async () => {
    const before = await textOf("teas");
    const set = await run("content", "set", "teas", "teas[0].temp_c", "75");
    expect(set.code).toBe(0);
    expect(set.result.data).toMatchObject({ changed: true, value: 75, check: { ran: false } });
    expect(await textOf("teas")).toBe(before.replace("temp_c: 80", "temp_c: 75"));
    expect((await run("content", "get", "teas", "teas[0].temp_c")).result.data.value).toBe(75);
  });

  it("keeps text as text and removes optional keys", async () => {
    await run("content", "set", "teas", "teas[1].name", "12");
    expect((await run("content", "get", "teas", "teas[1].name")).result.data.value).toBe("12");
    const removed = await run("content", "set", "pet:sprout", "states.tea_ready.motion", "--remove");
    expect(removed.result.data).toMatchObject({ key: "states.tea_ready.motion", keyRemoved: true });
    expect((await run("content", "get", "pet:sprout", "states.tea_ready.motion")).code).toBe(1);
    expect((await run("content", "set", "teas", "teas", "1")).code).toBe(2);
    expect((await run("content", "set", "teas", "teas[0]..x", "1")).code).toBe(2);
  });

  it("writes a whole file and refuses a stale revision", async () => {
    const shown = (await run("content", "show", "teas")).result.data;
    const file = join(root, "teas.yaml");
    await writeFile(file, shown.text.replace("temp_c: 85", "temp_c: 86"));
    const saved = await run("content", "write", "teas", "--file", file, "--revision", shown.revision);
    expect(saved.result.data.changed).toBe(true);
    const stale = await run("content", "write", "teas", "--file", file, "--revision", shown.revision);
    expect(stale.code).toBe(1);
    expect(stale.result.error.code).toBe("stale");
  });

  it("writes over one's own changes only with --revision or --yes", async () => {
    await run("content", "reset", "teas", "--yes");
    const file = join(root, "over.yaml");
    const stock = await textOf("teas");
    await writeFile(file, stock.replace("temp_c: 80", "temp_c: 71"));
    expect((await run("content", "write", "teas", "--file", file)).code).toBe(0);      // nothing of one's own yet
    expect((await run("content", "write", "teas", "--file", file)).code).toBe(0);      // nothing would be lost
    await writeFile(file, stock.replace("temp_c: 80", "temp_c: 72"));
    const refused = await run("content", "write", "teas", "--file", file);
    expect(refused.code).toBe(2);
    expect(refused.result.error.message).toContain("--revision");
    expect(await textOf("teas")).toContain("temp_c: 71");
    expect((await run("content", "write", "teas", "--file", file, "--yes")).code).toBe(0);
    expect(await textOf("teas")).toContain("temp_c: 72");
  });

  it("reports a saved change as saved when the check after it cannot run", async () => {
    await run("content", "reset", "teas", "--yes");
    const before = (await run("tea", "list")).result.data.length;
    validateContent.mockRejectedValueOnce(new BusyError("checking your content"));
    const added = await run("tea", "add");
    expect(added.code).toBe(0);
    expect(added.result.data.check).toMatchObject({ ran: false, ok: null, reason: expect.stringContaining("busy") });
    expect((await run("tea", "list")).result.data).toHaveLength(before + 1);
    validateContent.mockRejectedValueOnce(new Error("The tree could not be made"));
    const said = await cli(["content", "duplicate", "pet:sprout", "unchecked", "--data-dir", join(root, "data")], { cwd: root });
    expect(said.code).toBe(0);
    expect(said.out).toContain("Saved. Not checked: The tree could not be made.");
    validateContent.mockRejectedValueOnce(new BusyError("checking your content"));
    expect((await run("content", "validate")).code).toBe(4);
  });

  it("resets to the shipped version, after --yes", async () => {
    expect((await run("content", "reset", "teas")).code).toBe(2);
    expect((await run("content", "reset", "teas", "--yes")).result.data.changed).toBe(true);
    expect(await textOf("teas")).toContain("temp_c: 80");
    expect((await run("content", "reset", "teas")).result.data.changed).toBe(false);
  });

  /** A check that lasts until Ctrl+C, then rejects as the engine's does. */
  const cancelDuringCheck = (controller: AbortController) => validateContent.mockImplementationOnce(async () => {
    controller.abort();
    throw controller.signal.reason;
  });

  it.each([true, false])("reports a change as saved when the check after it is cancelled (--json: %s)", async (json) => {
    await run("content", "reset", "teas", "--yes");
    const controller = new AbortController();
    cancelDuringCheck(controller);
    const argv = ["content", "set", "teas", "teas[0].temp_c", "71", "--data-dir", join(root, "data")];
    const r = await cli(json ? [...argv, "--json"] : argv, { cwd: root, signal: controller.signal });
    expect(controller.signal.aborted).toBe(true);
    expect(r).toMatchObject({ code: 0, err: "" });
    if (json) {
      expect(JSON.parse(r.out)).toMatchObject({
        ok: true, data: { changed: true, check: { ran: false, ok: null, reason: "The check was cancelled." } },
      });
    } else expect(r.out).toContain("Saved. Not checked: The check was cancelled.");
    expect(await textOf("teas")).toContain("temp_c: 71");
  });

  it("stays cancelled, with nothing saved, when the cancel comes before the write", async () => {
    await run("content", "reset", "teas", "--yes");
    const before = await textOf("teas");
    const controller = new AbortController();
    const stdin = new PassThrough();                 // never ended: the command is still reading
    const stdout = new PassThrough();
    let out = "";
    stdout.on("data", (c) => { out += String(c); });
    const running = runCli(["content", "write", "teas", "--file=-", "--yes", "--json", "--data-dir", join(root, "data")], {
      stdin, stdout, stderr: new PassThrough(), env: {}, cwd: root, signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 100);
    expect(await running).toBe(130);
    expect(JSON.parse(out)).toMatchObject({ ok: false, error: { code: "cancelled" } });
    expect(await textOf("teas")).toBe(before);
  });

  it("duplicates, uses and resets a copy", async () => {
    const copy = await run("content", "duplicate", "pet:sprout", "Mint Sprout");
    expect(copy.result.data).toMatchObject({ item: "pet:mint_sprout", name: "Mint sprout" });
    expect((await run("content", "use", "pet:mint_sprout")).result.data.changed).toBe(true);
    expect((await run("content", "reset", "pet:mint_sprout", "--yes")).result.data.deleted).toBe(true);
    const listed = (await run("content", "list")).result.data as { item: string; inUse: boolean }[];
    expect(listed.find((i) => i.item === "pet:mint_sprout")).toBeUndefined();
    expect(listed.find((i) => i.item === "pet:sprout")?.inUse).toBe(true);
  });

  it("copies a picture out and back in", async () => {
    const out = join(root, "sheet.png");
    expect((await run("content", "image", "get", "pet:sprout", "sprites.png", "--out", out)).code).toBe(0);
    expect((await run("content", "image", "get", "pet:sprout", "sprites.png", "--out", out)).code).toBe(2);
    const set = await run("content", "image", "set", "pet:sprout", out, "--as", "other.png");
    expect(set.result.data).toMatchObject({ replaced: false, referencedBy: [] });
    const used = await run("content", "image", "set", "pet:sprout", out, "--as", "sprites.png");
    expect(used.result.data).toMatchObject({ replaced: true, referencedBy: ["sprite.sheet"] });
    const again = join(root, "again.png");
    await run("content", "image", "get", "pet:sprout", "other.png", "--out", again);
    expect(await readFile(again)).toEqual(await readFile(out));
    const listed = (await run("content", "image", "list", "pet:sprout")).result.data.images;
    expect(listed.map((i: { name: string }) => i.name)).toContain("other.png");
  });

  it("says the checking tools are missing", async () => {
    const r = await run("content", "validate");
    expect(r.code).toBe(1);
    expect(r.result.error.code).toBe("tools_missing");
    expect(r.result.error.message).toContain("tea-pet tools install basic");
  });

  it("ends with exit code 3 and the problems when the check finds mistakes", async () => {
    validateContent.mockResolvedValueOnce({
      ok: false, ran: true, warnings: [],
      errors: [{ file: "teas.yaml", contentId: "teas", keyPath: "teas[0].temp_c", message: "too hot" }],
    });
    const r = await run("content", "validate");
    expect(r.code).toBe(3);
    expect(r.result.error.details.problems).toEqual([{ item: "teas", file: "teas.yaml", where: "teas[0].temp_c", message: "too hot" }]);
  });

  it("prints the contract", async () => {
    expect((await run("content", "contract")).result.data.screens.length).toBeGreaterThan(0);
  });
});
