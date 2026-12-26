// How quickly the simple commands answer, what they load, and which data folder they use.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { run, sandbox } from "./helpers";

const box = sandbox();
afterAll(box.remove);

async function median(args: string[]): Promise<number> {
  const times: number[] = [];
  for (let i = 0; i < 5; i++) {
    const at = performance.now();
    // Without the preload, so the time is the program's own.
    expect((await box.run(args, { env: { NODE_OPTIONS: "" } })).code).toBe(0);
    times.push(performance.now() - at);
  }
  return times.sort((a, b) => a - b)[2];
}

async function loaded(args: string[]): Promise<string[]> {
  const path = join(box.dir, "modules.json");
  expect((await box.run(args, { env: { TEA_PET_E2E_MODULES: path } })).code).toBe(0);
  const files = JSON.parse(readFileSync(path, "utf8")) as string[];
  return ["@napi-rs/canvas", "serialport"].filter((name) => files.some((f) => f.replaceAll("\\", "/").includes(`/node_modules/${name}/`)));
}

describe("start-up", () => {
  it.each([["version"], ["--help"]])("%s answers within 400 ms", async (arg) => {
    expect(await median([arg])).toBeLessThan(400);
  });

  it.each(["version", "--help", "tea list", "status"])("%s loads no native package", async (line) => {
    expect(await loaded(line.split(" "))).toEqual([]);
  });

  it("preview and device ports load theirs", async () => {
    expect(await loaded(["preview", "menu", "--out", "p.png"])).toEqual(["@napi-rs/canvas"]);
    expect(await loaded(["device", "ports"])).toEqual(["serialport"]);
  });
});

describe("the data folder", () => {
  const path = async (args: string[], env: Record<string, string> = {}) =>
    (await run(["data", "path", ...args], box.dir, { env })).stdout.trim();

  it("--data-dir wins over TEA_PET_DATA_DIR, which wins over the default", async () => {
    const env = { TEA_PET_DATA_DIR: join(box.dir, "from-env") };
    expect(await path(["--data-dir", join(box.dir, "from-flag")], env)).toBe(join(box.dir, "from-flag"));
    expect(await path([], env)).toBe(join(box.dir, "from-env"));
    expect(await path(["--data-dir", "relative"])).toBe(join(box.dir, "relative"));
  });

  // HOME is the temporary folder, so this default is not the real one. Only `data path` runs like this.
  it.skipIf(process.platform !== "linux")("data path shows the platform default and creates nothing", async () => {
    const usual = join(box.dir, ".config", "tea-pet-studio");
    expect(await path([])).toBe(usual);
    expect(existsSync(usual)).toBe(false);
    expect(await path([], { XDG_CONFIG_HOME: join(box.dir, "xdg") })).toBe(join(box.dir, "xdg", "tea-pet-studio"));
    expect(existsSync(join(box.dir, "xdg"))).toBe(false);
  });
});
