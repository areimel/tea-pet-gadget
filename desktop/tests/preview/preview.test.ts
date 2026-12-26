import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { createScreenRenderer, elementRect, type ScreenArt, type ScreenContext } from "../../../packages/screen/src";
import { artFiles } from "../../shared/preview/artFiles";
import { hitTest, safeSquare, toCanvas } from "../../renderer/preview/geometry";
import { buildSpec, lastGood, structureKey, type SceneInput } from "../../shared/preview/scene";
import { parse } from "../../shared/yaml";
import { firmwareDir } from "../../scripts/lib/repoPaths.mjs";

const repo = (path: string): unknown => {
  const r = parse(readFileSync(resolve(firmwareDir, path), "utf8"));
  if (!r.ok) throw new Error(r.message);
  return r.value;
};
const theme = repo("ui/themes/sprout/theme.yaml");
const font = repo("ui/themes/sprout/font.yaml");
const noticeFont = repo("ui/themes/sprout/font_small.yaml");
const pet = repo("pets/sprout/pet.yaml");
const input: SceneInput = { theme, fonts: { font, noticeFont }, pet, sheet: [160, 448], screen: "menu" };

describe("geometry", () => {
  it("maps the pointer to canvas pixels at any zoom", () => {
    const box = { left: 10, top: 20, width: 468, height: 468 };
    expect(toCanvas(10, 20, box)).toEqual({ x: 0, y: 0 });
    expect(toCanvas(11.9, 23, box)).toEqual({ x: 0, y: 1 });
    expect(toCanvas(478, 0, box)).toEqual({ x: 234, y: -10 });
  });
  it("fits the safe square inside the circle", () => {
    const r = safeSquare({ center: 100, radius: 50 });
    expect(r).toEqual({ x: 65, y: 65, w: 70, h: 70 });
    expect(Math.hypot(r.w / 2, r.h / 2)).toBeLessThanOrEqual(50);
  });
  it("hits the topmost element first", () => {
    const spec = buildSpec(input);
    const top = { ...spec, elements: [...spec.elements, spec.elements[1]!] };
    const r = elementRect(spec, 1)!;
    expect(hitTest(spec, r.x, r.y)).toBe(1);
    expect(hitTest(top, r.x, r.y)).toBe(top.elements.length - 1);
    expect(hitTest(spec, r.x + r.w, r.y)).toBeNull();
  });
});

describe("scene", () => {
  it("keeps the last good picture while the theme is half typed", () => {
    const good = lastGood(null, () => buildSpec(input));
    expect(good.problem).toBeNull();
    const broken = lastGood(good.value, () => buildSpec({ ...input, theme: { name: "x" } }));
    expect(broken.value).toBe(good.value);
    expect(broken.problem).toContain("theme.yaml");
    expect(lastGood(null, () => buildSpec({ ...input, screen: "nope" })).value).toBeNull();
  });
  it("keeps the renderer when only elements move", () => {
    const spec = buildSpec(input);
    const moved = { ...spec, elements: spec.elements.map((e) => ({ ...e, at: [1, 2] as [number, number] })) };
    expect(structureKey(moved)).toBe(structureKey(spec));
    expect(structureKey(buildSpec({ ...input, sheet: [320, 448] }))).not.toBe(structureKey(spec));
  });
  it("gives the renderer something it can draw, and redraws after a move", () => {
    const calls: string[] = [];
    const record = (op: string) => () => void calls.push(op);
    const context = (): ScreenContext => ({
      imageSmoothingEnabled: true, fillStyle: "", drawImage: record("drawImage"), fillRect: record("fillRect"),
      putImageData: record("putImageData"),
      getImageData: (_x: number, _y: number, width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
    }) as unknown as ScreenContext;
    const image = { width: 160, height: 448 } as unknown as HTMLImageElement;
    const art: ScreenArt = { background: image, sprites: image, font: image, noticeFont: image };
    const spec = buildSpec(input);
    const renderer = createScreenRenderer(context(), spec, art, {
      createCanvas: (width, height) => ({ width, height, getContext: context }) as unknown as OffscreenCanvas,
    });
    const hints = { a: "go", b: "", notice: [] };
    expect(renderer.draw({}, 0, hints)).toBe(true);
    expect(renderer.draw({}, 0, hints)).toBe(false);
    spec.elements = spec.elements.slice(1);
    expect(renderer.draw({}, 0, hints)).toBe(true);
    expect(calls).toContain("drawImage");
  });
});

describe("artFiles", () => {
  it("reads the file names from the YAML", () => {
    expect(artFiles(theme, font, noticeFont, pet)).toEqual({
      font: "font.png", noticeFont: "font_small.png",
      themeSprites: { button: "button.png", button_focus: "button_focus.png" },
      petSheet: "sprites.png", background: "background.png",
    });
    expect(artFiles({ sprites: { a: {} } }, undefined, undefined, 3)).toEqual(
      { font: null, noticeFont: null, themeSprites: {}, petSheet: null, background: null });
  });
});
