import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cli } from "./helpers";

let dir: string;
beforeAll(async () => { dir = await mkdtemp(join(tmpdir(), "cli-reset-")); });
afterAll(async () => { await rm(dir, { recursive: true, force: true }); });

describe("data reset", () => {
  it("asks first, then removes the settings and the last check and leaves content alone", async () => {
    await mkdir(join(dir, "content"), { recursive: true });
    await writeFile(join(dir, "content", "teas.yaml"), "teas: []\n");
    await writeFile(join(dir, "settings.json"), JSON.stringify({ version: 1, values: { mode: "dark" } }));
    await writeFile(join(dir, "update-cache.json"), "{}");

    expect((await cli(["data", "reset", "--data-dir", dir])).code).toBe(2);
    expect(existsSync(join(dir, "settings.json"))).toBe(true);

    const r = await cli(["data", "reset", "--yes", "--json", "--data-dir", dir]);
    expect(JSON.parse(r.out).data).toEqual({ reset: ["settings", "update check"] });
    expect(existsSync(join(dir, "settings.json"))).toBe(false);
    expect(existsSync(join(dir, "update-cache.json"))).toBe(false);
    expect(await readFile(join(dir, "content", "teas.yaml"), "utf8")).toBe("teas: []\n");
  });
});
