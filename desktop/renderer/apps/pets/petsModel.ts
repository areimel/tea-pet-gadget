/** Reading a parsed pet.yaml, which may hold anything. Pure. */
import { valueIn } from "../../content/values";

export interface Animation { name: string; frames: unknown[]; fps: unknown; loop: boolean }
export interface Reaction { animation: string; motion: string }

const isMap = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown): string => (typeof v === "string" ? v : "");

/** The animations in the file's order. */
export function readAnimations(pet: unknown): Animation[] {
  const all = valueIn(pet, ["animations"]);
  if (!isMap(all)) return [];
  return Object.entries(all).map(([name, value]) => {
    const frames = valueIn(value, ["frames"]);
    return { name, frames: Array.isArray(frames) ? frames : [], fps: valueIn(value, ["fps"]), loop: valueIn(value, ["loop"]) === true };
  });
}

/** What one pet state says; "" for what it leaves out. */
export function readReaction(pet: unknown, state: string): Reaction {
  const entry = valueIn(pet, ["states", state]);
  return { animation: text(valueIn(entry, ["animation"])), motion: text(valueIn(entry, ["motion"])) };
}

/** An animation as the preview clock takes it, or null while it cannot be played. */
export function playable(a: Animation): { frames: number[]; fps: number; loop: boolean } | null {
  const frames = a.frames.filter((f): f is number => typeof f === "number" && Number.isInteger(f) && f >= 0);
  if (frames.length === 0 || typeof a.fps !== "number" || !(a.fps > 0) || !Number.isFinite(a.fps)) return null;
  return { frames, fps: a.fps, loop: a.loop };
}

export function readImages(pet: unknown): { sheet: string; background: string } {
  return { sheet: text(valueIn(pet, ["sprite", "sheet"])), background: text(valueIn(pet, ["background"])) };
}
