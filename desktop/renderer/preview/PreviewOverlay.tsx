import { CANVAS_SIZE, type Rect } from "../../../packages/screen/src";
import { safeSquare } from "./geometry";

export interface OverlayProps {
  circle?: { center: number; radius: number };
  bezel?: boolean;
  safe?: boolean;
  selected?: Rect | null;
  hovered?: Rect | null;
}

const outline = (r: Rect, className: string) => <rect className={className} x={r.x} y={r.y} width={r.w} height={r.h} />;

/** Drawn over the canvas in its coordinates; it never takes the pointer. */
export function PreviewOverlay({ circle, bezel, safe, selected, hovered }: OverlayProps) {
  const size = CANVAS_SIZE;
  return (
    <svg className="screen-preview-overlay" viewBox={`0 0 ${size} ${size}`} width="100%" height="100%" aria-hidden="true">
      {bezel && circle && (
        <>
          {/* Outside the circle, which the device does not show, is shaded. */}
          <path className="preview-outside" fillRule="evenodd"
            d={`M0 0H${size}V${size}H0Z M${circle.center - circle.radius} ${circle.center}a${circle.radius} ${circle.radius} 0 1 0 ${2 * circle.radius} 0a${circle.radius} ${circle.radius} 0 1 0 ${-2 * circle.radius} 0Z`} />
          <circle className="preview-bezel" cx={circle.center} cy={circle.center} r={circle.radius} />
        </>
      )}
      {safe && circle && outline(safeSquare(circle), "preview-safe")}
      {hovered && outline(hovered, "preview-hovered")}
      {selected && outline(selected, "preview-selected")}
    </svg>
  );
}
