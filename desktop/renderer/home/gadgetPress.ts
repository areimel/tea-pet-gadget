/** What a release of button B means. The view times the hold; the model has no notion of B being down. */
export interface BPress {
  downAt: number;
  /** The hold already fired while B was down. */
  held: boolean;
}

export type BRelease = "press" | "hold" | "none";

/** "hold" covers a release after the hold time whose timer has not run yet. */
export function releaseB(press: BPress | null, now: number, longPressMs: number): BRelease {
  if (!press || press.held) return "none";
  return now - press.downAt >= longPressMs ? "hold" : "press";
}
