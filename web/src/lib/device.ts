import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "yaml";

export { formatSteep, steepLabel } from "./deviceText";

/**
 * What the device shows, read at build time from the files the firmware build
 * also reads: teas.yaml and pets/<id>/pet.yaml. The site never copies their
 * values by hand. The Python build is the validator; this only checks shape.
 */

/** Repository root; builds run from web/. */
export const REPO_ROOT = resolve(process.cwd(), "..");

/** The pet the site shows. The only place that picks it: change it to swap the mascot. */
export const SITE_PET = "sprout";

export interface Tea {
  name: string;
  tempC: number;
  steeps: number[];
}

export interface PetAnimation {
  frames: number[];
  fps: number;
  loop: boolean;
}

export interface Pet {
  id: string;
  name: string;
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
  const file = `pets/${id}/pet.yaml`;
  const raw = parse(text) as Record<string, any> | null;
  const frame = raw?.sprite?.frame;
  if (typeof raw?.name !== "string") fail(file, "missing name");
  if (!Array.isArray(frame) || frame.length !== 2 || !frame.every(isCount)) fail(file, "bad sprite.frame");
  const animations: Record<string, PetAnimation> = {};
  for (const [name, a] of Object.entries<any>(raw.animations ?? {})) {
    if (!Array.isArray(a?.frames) || a.frames.length === 0 || !isCount(a.fps))
      fail(file, `animations.${name} needs frames and fps`);
    animations[name] = { frames: a.frames, fps: a.fps, loop: a.loop === true };
  }
  if (!animations.idle) fail(file, "missing animations.idle");
  return {
    id,
    name: raw.name,
    frame: frame as [number, number],
    grid: { columns: sheet[0] / frame[0], rows: sheet[1] / frame[1] },
    animations,
    states: Object.fromEntries(
      Object.entries<any>(raw.states ?? {})
        .filter(([, state]) => typeof state?.animation === "string" && animations[state.animation])
        .map(([name, state]) => [name, state.animation]),
    ),
  };
}

/** A repository file as text, for showing the real thing on the page. */
export function readRepoFile(path: string, root: string = REPO_ROOT): string {
  return readFileSync(resolve(root, path), "utf8");
}

export function readTeas(root: string = REPO_ROOT): Tea[] {
  return parseTeas(readRepoFile("teas.yaml", root));
}

export function readPet(id: string, root: string = REPO_ROOT): Pet {
  const sheet = pngSize(readFileSync(resolve(root, `pets/${id}/sprites.png`)));
  return parsePet(id, readRepoFile(`pets/${id}/pet.yaml`, root), sheet);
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
