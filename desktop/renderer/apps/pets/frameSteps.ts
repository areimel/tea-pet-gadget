/** Which step of the frame strip is chosen, as the frames change under it. Pure. */

/** The chosen step, or null when there is none or the list no longer reaches it (an undo, for one). */
export const shownStep = (chosen: number | null, length: number): number | null =>
  chosen !== null && chosen >= 0 && chosen < length ? chosen : null;

/** After removing step `index` of `length`: the step that took its place, else the new last one. */
export const stepAfterRemove = (index: number, length: number): number | null =>
  length > 1 ? Math.min(index, length - 2) : null;
