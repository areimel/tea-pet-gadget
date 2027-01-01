import { CANVAS_SIZE, type Rect } from "@tea-pet/screen";
import { safeSquare } from "./geometry";

export interface OverlayProps {
  circle?: { center: number; radius: number };
  safe?: boolean;
  selected?: Rect | null;
  hovered?: Rect | null;
}

/** A dark stroke with a light one on top, so the line shows on any art. Widths are screen pixels. */
const outline = (r: Rect, width: number, dash?: string) => (
  <g fill="none">
    <rect className="stroke-ink" strokeWidth={width + 2} vectorEffect="non-scaling-stroke" x={r.x} y={r.y} width={r.w} height={r.h} />
    <rect className="stroke-paper" strokeWidth={width} strokeDasharray={dash} vectorEffect="non-scaling-stroke"
      x={r.x} y={r.y} width={r.w} height={r.h} />
  </g>
);

/** Drawn over the canvas in its coordinates; it never takes the pointer. */
export function PreviewOverlay({ circle, safe, selected, hovered }: OverlayProps) {
  const size = CANVAS_SIZE;
  return (
    <svg className="pointer-events-none absolute inset-0 overflow-visible" viewBox={`0 0 ${size} ${size}`}
      width="100%" height="100%" aria-hidden="true">
      {safe && circle && outline(safeSquare(circle), 1, "4 4")}
      {hovered && outline(hovered, 1, "3 2")}
      {selected && outline(selected, 2)}
    </svg>
  );
}
