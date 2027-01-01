/** The heights of SteepBars: whole blocks, the longest steep being the tallest bar. */
export const MAX_BLOCKS = 9;

const usable = (n: number | null): n is number => n !== null && Number.isFinite(n) && n > 0;

/** Blocks per steep, 1 to MAX_BLOCKS. A missing value or one that cannot be drawn gets one block. */
export function barBlocks(seconds: readonly (number | null)[]): number[] {
  const longest = Math.max(0, ...seconds.filter(usable));
  return seconds.map((s) => (usable(s) ? Math.max(1, Math.round((s / longest) * MAX_BLOCKS)) : 1));
}
