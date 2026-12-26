// What reaches a pipe and a file, in Node and in the app's Electron binary running as Node.
import { closeSync, openSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { BUNDLE, ELECTRON, environment, hasElectron, sandbox, type Runtime } from "./helpers";

const box = sandbox();
afterAll(box.remove);
const runtimes: Runtime[] = hasElectron ? ["node", "electron"] : ["node"];

/** stdout straight into a file, with no pipe in between. */
function toFile(args: string[], runtime: Runtime): Promise<string> {
  const path = join(box.dir, "redirected");
  const fd = openSync(path, "w");
  const electron = runtime === "electron";
  const child = spawn(electron ? ELECTRON : process.execPath, [BUNDLE, ...args, "--data-dir", box.data], {
    cwd: box.dir, env: environment(box.dir, electron ? { ELECTRON_RUN_AS_NODE: "1" } : {}), stdio: ["ignore", fd, "ignore"],
  });
  return new Promise((done, reject) => {
    child.on("error", reject);
    child.on("close", (code) => {
      closeSync(fd);
      if (code === 0) done(readFileSync(path, "utf8"));
      else reject(new Error(`ended with ${code}`));
    });
  });
}

describe.each(runtimes)("large output in %s", (runtime) => {
  const cases = [
    "guide --format json", "guide --format markdown", "content contract --json", "content show theme:sprout",
  ];
  it.each(cases)("%s arrives whole through a pipe", async (line) => {
    const args = line.split(" ");
    const piped = await box.run(args, { runtime });
    expect(piped.code).toBe(0);
    expect(piped.stdout).toBe(await toFile(args, runtime));
    if (line.includes("json")) expect(() => JSON.parse(piped.stdout)).not.toThrow();
  });

  it("is larger than one pipe buffer for the guide", async () => {
    expect((await box.run(["guide", "--format", "json"], { runtime })).stdout.length).toBeGreaterThan(65_536);
  });

  it("a reader that stops early is not an error", async () => {
    const electron = runtime === "electron";
    const child = spawn(electron ? ELECTRON : process.execPath, [BUNDLE, "guide", "--format", "json", "--data-dir", box.data], {
      cwd: box.dir, env: environment(box.dir, electron ? { ELECTRON_RUN_AS_NODE: "1" } : {}),
    });
    let stderr = "";
    child.stderr.on("data", (c) => { stderr += String(c); });
    child.stdout.once("data", () => child.stdout.destroy());
    const code = await new Promise((done) => child.on("close", done));
    expect({ code, stderr }).toEqual({ code: 0, stderr: "" });
  });
});

describe.skipIf(!hasElectron)("Node and Electron Node mode", () => {
  const lines = [
    "--help", "version", "data path", "tea list", "tea show 1 --json", "content list --json", "content show teas",
    "content contract --json", "pet show sprout", "theme show sprout --screen menu", "settings get", "preview list --json",
    "guide --format json", "tea show 99", "tea show Nothing --json",
  ];
  it.each(lines)("%s", async (line) => {
    const node = await box.run(line.split(" "));
    const electron = await box.run(line.split(" "), { runtime: "electron" });
    expect(electron).toEqual(node);
  });

  it("draws the same picture", async () => {
    await box.run(["preview", "menu", "--out", "node.png"]);
    const r = await box.run(["preview", "menu", "--out", "electron.png"], { runtime: "electron" });
    expect(r).toMatchObject({ code: 0, stderr: "" });
    expect(readFileSync(join(box.dir, "electron.png")).equals(readFileSync(join(box.dir, "node.png")))).toBe(true);
  });

  it("lists serial ports, so the native module loads", async () => {
    const r = await box.run(["device", "ports", "--json"], { runtime: "electron" });
    expect(r).toMatchObject({ code: 0, stderr: "" });
  });
});
