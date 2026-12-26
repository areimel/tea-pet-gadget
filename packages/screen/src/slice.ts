import type { Rect } from "./layout";

/** The nine-slice plan, a port of uilayout::ninePlan in firmware/lib/ui/src/UiLayout.h. */
export interface SliceSource {
  width: number;
  height: number;
  /** Left, top, right, bottom border. */
  slice: readonly [number, number, number, number];
}

export interface SlicePiece {
  /** Source rectangle in sprite pixels. */
  src: Rect;
  /** Canvas rectangle to fill by tiling `src` at the plan's scale, cropped at its edges. */
  dst: Rect;
}

/** Start and length of a row's or column's three bands, in source and in target. */
function bands(source: number, target: number, before: number, after: number, scale: number) {
  const a = Math.min(before, source);
  const b = Math.min(after, source - a);
  let da = a * scale;
  let db = b * scale;
  // When the target is smaller than the borders, the corners shrink proportionally.
  if (da + db > target) {
    da = Math.trunc((da * target) / (da + db));
    db = target - da;
  }
  return [
    { s: 0, sl: a, d: 0, dl: da },
    { s: a, sl: source - a - b, d: da, dl: target - da - db },
    { s: source - b, sl: b, d: target - db, dl: db },
  ];
}

/** Pieces (row-major, empty ones skipped) for drawing a sprite into `target` at an integer
 *  `scale`. A sprite without borders is one piece at its natural size at target's top-left. */
export function ninePlan(sprite: SliceSource, target: Rect, scale: number): SlicePiece[] {
  const k = Math.max(1, scale);
  const { width, height } = sprite;
  const [left, top, right, bottom] = sprite.slice;
  if (width <= 0 || height <= 0) return [];
  if (!(left || top || right || bottom))
    return [{ src: { x: 0, y: 0, w: width, h: height }, dst: { x: target.x, y: target.y, w: width * k, h: height * k } }];
  if (target.w <= 0 || target.h <= 0) return [];
  const columns = bands(width, target.w, left, right, k);
  const out: SlicePiece[] = [];
  for (const row of bands(height, target.h, top, bottom, k))
    for (const col of columns) {
      if (col.sl <= 0 || row.sl <= 0 || col.dl <= 0 || row.dl <= 0) continue;
      out.push({
        src: { x: col.s, y: row.s, w: col.sl, h: row.sl },
        dst: { x: target.x + col.d, y: target.y + row.d, w: col.dl, h: row.dl },
      });
    }
  return out;
}
