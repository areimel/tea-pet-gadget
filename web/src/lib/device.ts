import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "yaml";
import { artFiles, parsePetSpec, type PetAnimationSpec } from "./screen";

export { formatSteep, steepLabel } from "./deviceText";

/**
 * What the device shows, read at build time from the files the firmware build
 * also reads: teas.yaml and pets/<id>/pet.yaml in the firmware project. The site
 * never copies their values by hand. The Python build is the validator; this only checks shape.
 */

/** Repository root; builds run from web/. */
export const REPO_ROOT = resolve(process.cwd(), "..");

/** The firmware project's folder in the repository. Nothing else in web/ names it. */
export const FIRMWARE_PROJECT = "firmware";
export const FIRMWARE_ROOT = resolve(REPO_ROOT, FIRMWARE_PROJECT);

/** A firmware project file as a repository path, for links and page copy. */
export const firmwarePath = (path: string) => `${FIRMWARE_PROJECT}/${path}`;

/** The pet the site shows. The only place that picks it: change it to swap the mascot. */
export const SITE_PET = "sprout";

export interface Tea {
  name: string;
  tempC: number;
  steeps: number[];
}

export type PetAnimation = PetAnimationSpec;

export interface Pet {
  id: string;
  name: string;
  /** Canvas pixels per sprite pixel. */
  scale: number;
  /** Frame width and height in sprite pixels. */
  frame: [number, number];
  /** Frames across and down the sheet. */
  grid: { columns: number; rows: number };
  animations: Record<string, PetAnimation>;
  /** Pet state (idle, brewing, tea_ready, ...) to the animation that shows it. */
  states: Record<string, string>;
}

function fail(file: string, message: string): never {
  throw new Error(`${file}: ${message}`);
}

const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;

export function parseTeas(text: string, file = "teas.yaml"): Tea[] {
  const teas = (parse(text) as { teas?: unknown } | null)?.teas;
  if (!Array.isArray(teas) || teas.length === 0) fail(file, "no teas");
  return teas.map((t, i) => {
    if (typeof t?.name !== "string" || !isCount(t.temp_c)) fail(file, `teas[${i}] needs name and temp_c`);
    if (!Array.isArray(t.steeps) || t.steeps.length === 0 || !t.steeps.every(isCount))
      fail(file, `teas[${i}].steeps must be whole seconds`);
    return { name: t.name, tempC: t.temp_c, steeps: t.steeps };
  });
}

/** Width and height from a PNG header. */
export function pngSize(png: Uint8Array): [number, number] {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  if (png.byteLength < 24 || view.getUint32(0) !== 0x89504e47) throw new Error("not a PNG");
  return [view.getUint32(16), view.getUint32(20)];
}

export function parsePet(id: string, text: string, sheet: [number, number]): Pet {
  const pet = parsePetSpec(parse(text), sheet, `pets/${id}/pet.yaml`);
  const { name, scale, frame, columns, rows, animations, states } = pet;
  return { id, name, scale, frame, grid: { columns, rows }, animations, states };
}

/** A repository file as text, for showing the real thing on the page. */
export function readRepoFile(path: string): string {
  return readFileSync(resolve(REPO_ROOT, path), "utf8");
}

/** A file of the firmware project as text; `path` is relative to that project. */
export function readFirmwareFile(path: string, firmwareRoot: string = FIRMWARE_ROOT): string {
  return readFileSync(resolve(firmwareRoot, path), "utf8");
}

export function readTeas(firmwareRoot: string = FIRMWARE_ROOT): Tea[] {
  return parseTeas(readFirmwareFile("teas.yaml", firmwareRoot));
}

/** Width and height of the sprite sheet a parsed pet.yaml names. */
export function readSheetSize(id: string, pet: unknown, firmwareRoot: string = FIRMWARE_ROOT): [number, number] {
  const sheet = artFiles(undefined, undefined, undefined, pet).petSheet;
  if (sheet === null) fail(`pets/${id}/pet.yaml`, "no sprite.sheet");
  return pngSize(readFileSync(resolve(firmwareRoot, `pets/${id}/${sheet}`)));
}

export function readPet(id: string, firmwareRoot: string = FIRMWARE_ROOT): Pet {
  const text = readFirmwareFile(`pets/${id}/pet.yaml`, firmwareRoot);
  return parsePet(id, text, readSheetSize(id, parse(text), firmwareRoot));
}

/** The first lines of a file that are comments: a YAML file's own header. */
export function headerComment(text: string): string {
  const lines = text.split("\n");
  const end = lines.findIndex((line) => !line.startsWith("#"));
  return lines.slice(0, end < 0 ? lines.length : end).join("\n");
}

const pct = (index: number, count: number) =>
  count > 1 ? `${+((index / (count - 1)) * 100).toFixed(3)}%` : "0%";

/**
 * CSS for one animation on a sprite sheet shown as a background image: a
 * @keyframes rule that steps background-position through the frames, and the
 * `animation` value that plays it. Positions are percentages, so they hold at
 * any display scale.
 */
export function spriteAnimation(
  name: string,
  animation: PetAnimation,
  grid: Pet["grid"],
): { keyframes: string; animation: string; first: string } {
  const position = (frame: number) =>
    `${pct(frame % grid.columns, grid.columns)} ${pct(Math.floor(frame / grid.columns), grid.rows)}`;
  const n = animation.frames.length;
  const steps = animation.frames
    .map((frame, i) => `${+((i / n) * 100).toFixed(3)}%{background-position:${position(frame)}}`)
    .join("");
  const seconds = +(n / animation.fps).toFixed(3);
  return {
    keyframes: `@keyframes ${name}{${steps}}`,
    animation: `${name} ${seconds}s step-end ${animation.loop ? "infinite" : "1 forwards"}`,
    first: position(animation.frames[0]),
  };
}
