/** Preview arithmetic, all in canvas pixels. */
import { CANVAS_SIZE, elementRect, type Rect, type RenderSpec, type SpriteSizes } from "../../../packages/screen/src";

/** The canvas pixel under a pointer; `box` is the canvas element's client rectangle. */
export function toCanvas(
  clientX: number, clientY: number, box: { left: number; top: number; width: number; height: number },
): { x: number; y: number } {
  const to = (at: number, from: number, size: number) => (size > 0 ? Math.floor(((at - from) * CANVAS_SIZE) / size) : 0);
  return { x: to(clientX, box.left, box.width), y: to(clientY, box.top, box.height) };
}

const contains = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** The topmost element at (x, y): later elements are drawn over earlier ones. Null for none. */
export function hitTest(spec: RenderSpec, x: number, y: number, sizes?: SpriteSizes): number | null {
  for (let i = spec.elements.length - 1; i >= 0; i--) {
    const r = elementRect(spec, i, sizes);
    if (r && contains(r, x, y)) return i;
  }
  return null;
}

/** The largest whole-pixel square centred in the visible circle. */
export function safeSquare(circle: { center: number; radius: number }): Rect {
  const half = Math.floor(circle.radius / Math.SQRT2);
  return { x: circle.center - half, y: circle.center - half, w: 2 * half, h: 2 * half };
}
