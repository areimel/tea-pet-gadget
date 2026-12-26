import { access, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ContentStore } from "../../electron/features/engine/contentStore";
import { BusyError } from "../../electron/features/engine/processLock";
import { cli, tempDir } from "./helpers";

let root: string;
beforeAll(async () => { root = await tempDir("tea-pet-preview-"); });
afterAll(async () => { await rm(root, { recursive: true, force: true }); });

const run = async (...argv: string[]) => {
  const r = await cli([...argv, "--data-dir", join(root, "data"), "--json"], { cwd: root });
  const lines = r.out.trim().split("\n");
  return { ...r, result: JSON.parse(lines[lines.length - 1] as string) };
};

/** Draws one screen to a new file and returns its bytes. */
let count = 0;
const shot = async (screen: string, ...flags: string[]): Promise<Buffer> => {
  const file = `shot${count++}.png`;
  const r = await run("preview", screen, "--out", file, ...flags);
  expect(r.result).toMatchObject({ ok: true });
  return readFile(join(root, file));
};

async function pixels(png: Buffer) {
  const image = await loadImage(png);
  const ctx = createCanvas(image.width, image.height).getContext("2d");
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, image.width, image.height);
  const colours = new Set<string>();
  for (let i = 0; i < data.length; i += 4) colours.add(data.slice(i, i + 4).join());
  const alpha = (x: number, y: number): number => data[(y * image.width + x) * 4 + 3] as number;
  return { width: image.width, height: image.height, colours: colours.size, alpha };
}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

describe("preview", () => {
  it("says busy, not 'not valid', when the content is in use", async () => {
    for (const method of ["readImage", "readOther"] as const) {
      const spy = vi.spyOn(ContentStore.prototype, method).mockRejectedValueOnce(new BusyError("reading or saving your content"));
      const r = await run("preview", "menu", "--out", "busy.png");
      spy.mockRestore();
      expect(r.code, method).toBe(4);
      expect(r.result.error.code).toBe("busy");
    }
  });

  it("lists the screens, states, themes and pets", async () => {
    const { result } = await run("preview", "list");
    expect(result.data).toMatchObject({ theme: "sprout", themes: [{ item: "theme:sprout", theme: "sprout", inUse: true }], pets: [{ item: "pet:sprout", pet: "sprout", name: "Sprout", inUse: true }] });
    expect(result.data.screens).toContainEqual({ screen: "menu", name: "Start menu", showsPet: false });
    expect(result.data.petStates).toContain("brewing");
  });

  it("draws the menu and a timer screen, the same every time", async () => {
    const { result: contract } = await run("content", "contract");
    for (const screen of ["menu", "steeping"]) {
      const first = await shot(screen);
      expect([...first.subarray(0, 8)]).toEqual(PNG);
      const seen = await pixels(first);
      expect([seen.width, seen.height]).toEqual([contract.data.canvas * 2, contract.data.canvas * 2]);
      expect(seen.colours).toBeGreaterThan(5);
      expect(seen.alpha(0, 0)).toBe(255);
      expect(await shot(screen)).toEqual(first);
    }
    expect((await pixels(await shot("menu", "--scale", "3"))).width).toBe(contract.data.canvas * 3);
  });

  it("cuts the picture round", async () => {
    const seen = await pixels(await shot("menu", "--round"));
    expect(seen.alpha(0, 0)).toBe(0);
    expect(seen.alpha(seen.width / 2, seen.height / 2)).toBe(255);
  });

  it("shows another moment, state or value", async () => {
    const start = await shot("steeping");
    expect(await shot("steeping", "--values", "time_left=9:59")).not.toEqual(start);
    expect(await shot("steeping", "--state", "brewing", "--frame", "0")).not.toEqual(await shot("steeping", "--state", "brewing", "--time-ms", "700"));
  });

  it("shows the person's own edits", async () => {
    const before = await shot("menu");
    expect((await run("content", "set", "theme:sprout", "colors.ink", "#ff0000")).result).toMatchObject({ ok: true });
    expect(await shot("menu")).not.toEqual(before);
    await run("content", "reset", "theme:sprout", "--yes");
    expect(await shot("menu")).toEqual(before);
  });

  it("does not replace a file without --yes", async () => {
    await writeFile(join(root, "mine.png"), "keep");
    expect((await run("preview", "menu", "--out", "mine.png")).code).toBe(2);
    expect(await readFile(join(root, "mine.png"), "utf8")).toBe("keep");
    expect((await run("preview", "menu", "--out", "mine.png", "--yes")).code).toBe(0);
  });

  it("draws every screen into a folder", async () => {
    const screens = (await run("preview", "list")).result.data.screens as { screen: string }[];
    const { result } = await run("preview", "all", "--out", "every", "--scale", "1");
    expect(result.data.files).toHaveLength(screens.length);
    expect((await readdir(join(root, "every"))).sort()).toEqual(screens.map((s) => `${s.screen}.png`).sort());
    expect((await run("preview", "all", "--out", "every", "--scale", "1")).code).toBe(2);
  });

  it("says what is wrong in plain words", async () => {
    const unknown = await run("preview", "nowhere", "--out", "x.png");
    expect(unknown.code).toBe(2);
    expect(unknown.result.error.message).toContain("menu");
    expect((await run("preview", "menu", "--out", "x.png", "--state", "dancing")).code).toBe(2);
    expect((await run("preview", "menu", "--out", "x.png", "--values", "nope=1")).code).toBe(2);
    expect((await run("preview", "menu", "--out", "x.png", "--theme", "none_such")).code).toBe(1);
    await expect(access(join(root, "x.png"))).rejects.toThrow();
  });

  it("names the broken file and the missing picture", async () => {
    await run("content", "duplicate", "theme:sprout", "broken", "--no-check");
    const folder = join(root, "data", "content", "ui", "themes", "broken");
    await mkdir(folder, { recursive: true });
    await rm(join(folder, "button.png"));
    const missing = await run("preview", "menu", "--theme", "broken", "--out", "y.png");
    expect(missing.code).toBe(3);
    expect(missing.result.error.message).toContain("button.png");
    await writeFile(join(folder, "theme.yaml"), "name: [\n");
    const unreadable = await run("preview", "menu", "--theme", "broken", "--out", "y.png");
    expect(unreadable.code).toBe(3);
    expect(unreadable.result.error.message).toContain("theme.yaml of theme:broken cannot be read: line");
  });

  it("loads the canvas library only while drawing", async () => {
    const files = ["commands/preview.ts", "preview/content.ts", "preview/draw.ts"];
    for (const file of files) {
      const source = await readFile(join(__dirname, "../../cli", file), "utf8");
      expect(source).not.toMatch(/^import (?!type).*@napi-rs\/canvas/m);
    }
    expect(await readFile(join(__dirname, "../../cli/commands/preview.ts"), "utf8")).not.toMatch(/^import .*from "\.\.\/preview\//m);
  });
});
