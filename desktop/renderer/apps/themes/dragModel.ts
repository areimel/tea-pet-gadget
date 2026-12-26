/** Moving elements: pointer arithmetic, arrow keys and the edit of `at`. Canvas pixels, never clamped. */
import { parse, setIn, type KeyPath } from "../../../shared/yaml";
import { valueIn } from "../../content/values";
import { asMap, elementsOf, pointOf, type Point } from "./themesModel";

export const NUDGE = 1;
export const NUDGE_FAST = 8;

export const elementPath = (screen: string, index: number): KeyPath => ["screens", screen, "elements", index];
export const atPath = (screen: string, index: number): KeyPath => [...elementPath(screen, index), "at"];

export interface Drag {
  screen: string;
  index: number;
  start: Point;
  /** From the element's `at` to where it was grabbed. */
  offset: Point;
  at: Point;
}

/** Null when the element has no position that can be moved. */
export function startDrag(theme: unknown, screen: string, index: number, x: number, y: number): Drag | null {
  const at = pointOf(asMap(elementsOf(theme, screen)[index])["at"]);
  return at ? { screen, index, start: at, offset: [x - at[0], y - at[1]], at } : null;
}

export function dragTo(drag: Drag, x: number, y: number): Drag {
  const at: Point = [Math.round(x - drag.offset[0]), Math.round(y - drag.offset[1])];
  return at[0] === drag.at[0] && at[1] === drag.at[1] ? drag : { ...drag, at };
}

export const hasMoved = (drag: Drag): boolean => drag.at[0] !== drag.start[0] || drag.at[1] !== drag.start[1];

/** The parsed theme with one element moved, for the preview while a drag is under way. */
export function withPosition(theme: unknown, screen: string, index: number, at: Point): unknown {
  const screens = asMap(asMap(theme)["screens"]);
  const elements = elementsOf(theme, screen).map((el, i) => (i === index ? { ...asMap(el), at } : el));
  return { ...asMap(theme), screens: { ...screens, [screen]: { ...asMap(screens[screen]), elements } } };
}

export const moveElement = (text: string, screen: string, index: number, at: Point): string =>
  setIn(text, atPath(screen, index), at);

/** Reads the position from the text, so quick key repeats add up. Unchanged when there is none. */
export function nudgeElement(text: string, screen: string, index: number, [dx, dy]: Point): string {
  const doc = parse(text);
  const at = doc.ok ? pointOf(valueIn(doc.value, atPath(screen, index))) : null;
  return at ? moveElement(text, screen, index, [at[0] + dx, at[1] + dy]) : text;
}

const ARROWS: Readonly<Record<string, Point>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export function nudgeDelta(key: string, shift: boolean): Point | null {
  const way = Object.hasOwn(ARROWS, key) ? ARROWS[key] : undefined;
  const step = shift ? NUDGE_FAST : NUDGE;
  return way ? [way[0] * step, way[1] * step] : null;
}

/** Presses on one element within a second are one undo step. */
export const nudgeMergeKey = (screen: string, index: number): string => `nudge:${screen}:${index}`;
