/** Where a theme's elements sit, and the edits that move them. Canvas pixels, never clamped. */
import { parse, setIn, type KeyPath } from "../yaml";
import { pointOf, type Point } from "./themes";
import { valueIn } from "./values";

export const elementPath = (screen: string, index: number): KeyPath => ["screens", screen, "elements", index];
export const atPath = (screen: string, index: number): KeyPath => [...elementPath(screen, index), "at"];

export const moveElement = (text: string, screen: string, index: number, at: Point): string =>
  setIn(text, atPath(screen, index), at);

/** Reads the position from the text, so quick key repeats add up. Unchanged when there is none. */
export function nudgeElement(text: string, screen: string, index: number, [dx, dy]: Point): string {
  const doc = parse(text);
  const at = doc.ok ? pointOf(valueIn(doc.value, atPath(screen, index))) : null;
  return at ? moveElement(text, screen, index, [at[0] + dx, at[1] + dy]) : text;
}
