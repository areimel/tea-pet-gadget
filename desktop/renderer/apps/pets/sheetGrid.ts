/** Frame numbers and cells of a sprite sheet: left to right, top to bottom. Pure. */

/** More cells than this are not drawn: a half typed frame size would otherwise make thousands of buttons. */
export const MAX_CELLS = 1024;

export interface SheetGridSize { frameW: number; frameH: number; columns: number; rows: number; count: number }

const isPositive = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n > 0;

/** Whole frames in the picture, or null when there are none (or far too many to draw). */
export function gridOf(width: number, height: number, frameW: unknown, frameH: unknown): SheetGridSize | null {
  if (!isPositive(width) || !isPositive(height) || !isPositive(frameW) || !isPositive(frameH)) return null;
  const columns = Math.floor(width / frameW);
  const rows = Math.floor(height / frameH);
  const count = columns * rows;
  return count > 0 && count <= MAX_CELLS ? { frameW, frameH, columns, rows, count } : null;
}

export const frameAt = (grid: SheetGridSize, column: number, row: number): number => row * grid.columns + column;

/** The frame's rectangle in sheet pixels, or null for a number that is not on the sheet. */
export function frameRect(grid: SheetGridSize, frame: unknown): { x: number; y: number; w: number; h: number } | null {
  if (typeof frame !== "number" || !Number.isInteger(frame) || frame < 0 || frame >= grid.count) return null;
  return {
    x: (frame % grid.columns) * grid.frameW,
    y: Math.floor(frame / grid.columns) * grid.frameH,
    w: grid.frameW,
    h: grid.frameH,
  };
}

/** A whole-number zoom that draws a frame at about `target` screen pixels. */
export const zoomFor = (grid: SheetGridSize, target = 64): number =>
  Math.max(1, Math.min(8, Math.floor(target / Math.max(grid.frameW, grid.frameH))));
