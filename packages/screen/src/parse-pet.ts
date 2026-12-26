import { fail, isCount, obj, type Obj } from "./parse-values";
import type { PetAnimationSpec, PetMotion, PetSpec } from "./types";

export interface ParsedPet extends PetSpec {
  name: string;
  /** Canvas pixels per sprite pixel. */
  scale: number;
  /** Frames down the sheet. */
  rows: number;
  motions: Record<string, PetMotion>;
}

const MOTIONS = ["none", "hop", "pace"] as const;

/** A parsed pet.yaml; `sheet` is the sprite sheet's width and height in pixels. */
export function parsePetSpec(data: unknown, sheet: readonly [number, number], file = "pet.yaml"): ParsedPet {
  const raw = obj(data);
  const sprite = obj(raw["sprite"]);
  const name = raw["name"];
  if (typeof name !== "string") fail(file, "missing name");
  const frame: unknown = sprite["frame"];
  if (!Array.isArray(frame) || frame.length !== 2) fail(file, "bad sprite.frame");
  const w: unknown = frame[0];
  const h: unknown = frame[1];
  if (!isCount(w) || !isCount(h)) fail(file, "bad sprite.frame");
  const animations: Record<string, PetAnimationSpec> = {};
  for (const [key, value] of Object.entries(obj(raw["animations"]))) {
    const a: Obj = obj(value);
    const frames: unknown = a["frames"];
    const fps = a["fps"];
    if (!Array.isArray(frames) || frames.length === 0 || !isCount(fps))
      fail(file, `animations.${key} needs frames and fps`);
    animations[key] = { frames: frames.map(Number), fps, loop: a["loop"] === true };
  }
  if (!animations["idle"]) fail(file, "missing animations.idle");
  const states: Record<string, string> = {};
  const motions: Record<string, PetMotion> = {};
  for (const [key, value] of Object.entries(obj(raw["states"]))) {
    const animation = obj(value)["animation"];
    if (typeof animation !== "string" || !animations[animation]) continue;
    states[key] = animation;
    motions[key] = MOTIONS.find((m) => m === obj(value)["motion"]) ?? "none";
  }
  const scale = sprite["scale"];
  return {
    name,
    frame: [w, h],
    scale: isCount(scale) ? scale : 1,
    columns: sheet[0] / w,
    rows: sheet[1] / h,
    animations,
    states,
    motions,
  };
}
