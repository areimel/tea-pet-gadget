import type { PetAnimationSpec } from "./types";

/** The sheet frame an animation shows `elapsedMs` after it started: whole frame
 *  periods elapsed, looping or holding the last frame (lib/sprite/src/Animation.h). */
export function animationFrame(a: PetAnimationSpec, elapsedMs: number): number {
  const n = Math.floor((Math.max(0, elapsedMs) * a.fps) / 1000);
  return a.frames[a.loop ? n % a.frames.length : Math.min(n, a.frames.length - 1)];
}
