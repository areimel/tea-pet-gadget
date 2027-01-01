// What the "in use" links draw, read defensively from the pet's and theme's own files. Pure.

import { frameRect, gridOf, type SheetGridSize } from "../apps/pets/sheetGrid";
import { valueIn } from "../../shared/edits/values";

const HEX = /^#[0-9a-f]{6}$/i;

/** The first four colours the theme names. */
export function themeSwatches(theme: unknown): string[] {
  const colors = valueIn(theme, ["colors"]);
  if (typeof colors !== "object" || colors === null) return [];
  return Object.values(colors).filter((c): c is string => typeof c === "string" && HEX.test(c)).slice(0, 4);
}

/** The first idle frame of a sheet of `width` by `height` pixels, and a whole-number zoom for a box of `box`. */
export function petThumb(pet: unknown, width: number, height: number, box: number):
  { grid: SheetGridSize; x: number; y: number; zoom: number } | null {
  const grid = gridOf(width, height, valueIn(pet, ["sprite", "frame", 0]), valueIn(pet, ["sprite", "frame", 1]));
  if (!grid) return null;
  const rect = frameRect(grid, valueIn(pet, ["animations", "idle", "frames", 0]));
  if (!rect) return null;
  // A third over the box: pet frames have empty room around the drawing.
  const zoom = Math.max(1, Math.round((box * 4) / 3 / Math.max(grid.frameW, grid.frameH)));
  return { grid, x: rect.x, y: rect.y, zoom };
}
