import { rm } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cli, tempDir } from "./helpers";

let data = "";
beforeAll(async () => { data = await tempDir("tea-pet-firmware-"); });
afterAll(async () => { await rm(data, { recursive: true, force: true }); });

const run = (...argv: string[]) => cli([...argv, "--data-dir", data]);

describe("firmware show", () => {
  it.each(["stock", "local"])("says there is no %s firmware yet", async (source) => {
    const r = await run("firmware", "show", source, "--json");
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out).data).toMatchObject({ source, available: false, version: null, parts: [] });
    expect((await run("firmware", "show", source)).out).toContain(`No ${source} firmware yet.`);
  });

  it("refuses another source", async () => {
    expect((await run("firmware", "show", "other")).code).toBe(2);
  });
});
