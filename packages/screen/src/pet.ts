import type { PetAnimationSpec, PetMotion, PetSpec } from "./types";

/** The sheet frame an animation shows `elapsedMs` after it started: whole frame
 *  periods elapsed, looping or holding the last frame (firmware/lib/sprite/src/Animation.h). */
export function animationFrame(a: PetAnimationSpec, elapsedMs: number): number {
  const n = Math.floor((Math.max(0, elapsedMs) * a.fps) / 1000);
  return a.frames[a.loop ? n % a.frames.length : Math.min(n, a.frames.length - 1)] ?? 0;
}

export interface PetStateView {
  animation: PetAnimationSpec;
  motion: PetMotion;
}

/** How the pet shows `state`: the same fallback as firmware/lib/pet/src/PetState.h. A state the
 *  pet does not define uses idle's entry, then the idle animation with no motion. */
export function resolvePetState(pet: PetSpec, state: string): PetStateView {
  for (const name of [state, "idle"]) {
    const animation = pet.animations[pet.states[name] ?? ""];
    if (animation) return { animation, motion: pet.motions?.[name] ?? "none" };
  }
  return { animation: pet.animations["idle"] ?? { frames: [0], fps: 1, loop: false }, motion: "none" };
}
