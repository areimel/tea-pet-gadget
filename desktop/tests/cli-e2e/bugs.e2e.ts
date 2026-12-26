// Faults this suite found, kept fixed.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { run, sandbox, start } from "./helpers";

const box = sandbox();
afterAll(box.remove);

describe("faults that were found", () => {
  it("content write takes '--file -', as its help says", async () => {
    const shown = await box.ok(["content", "show", "teas"]);
    await box.ok(["content", "write", "teas", "--file", "-", "--revision", shown.revision], { input: shown.text });
  });

  it.skipIf(process.platform === "win32")("Ctrl+C while waiting for standard input ends promptly", async () => {
    const child = start(["content", "write", "teas", "--file=-", "--data-dir", box.data], box.dir);
    const ended = new Promise((done) => child.on("close", done));
    // Long enough for the command to be reading; standard input is never closed.
    await new Promise((done) => setTimeout(done, 1500));
    const at = Date.now();
    child.kill("SIGINT");
    expect(await ended).toBe(130);
    expect(Date.now() - at).toBeLessThan(3000);
  });

  // Only `data path` is run here: a fault would otherwise change the real folder.
  it("an empty --data-dir or TEA_PET_DATA_DIR is refused", async () => {
    expect((await run(["data", "path", "--data-dir="], box.dir)).code).toBe(2);
    expect((await run(["data", "path"], box.dir, { env: { TEA_PET_DATA_DIR: "" } })).code).toBe(2);
  });

  it("a relative --data-dir is inside the working folder", async () => {
    const r = await run(["data", "path", "--data-dir", "here"], box.dir);
    expect(r.stdout.endsWith(`${join("", "here")}\n`)).toBe(true);
  });

  it("an unusable data folder is said in plain words", async () => {
    const file = join(box.dir, "a-file");
    writeFileSync(file, "");
    const r = await run(["tea", "list", "--data-dir", file], box.dir);
    expect(r).toMatchObject({ code: 1, stderr: `The data folder ${file} is a file, not a folder.\n` });
  });

  it.skipIf(process.platform === "win32" || process.getuid?.() === 0)("a data folder that cannot be written to", async () => {
    const locked = join(box.dir, "locked");
    mkdirSync(locked, { mode: 0o500 });
    for (const data of [locked, join(locked, "data")]) {
      const r = await run(["tea", "list", "--data-dir", data], box.dir);
      expect(r).toMatchObject({ code: 1, stderr: `The data folder ${data} cannot be written to.\n` });
    }
  });
});
