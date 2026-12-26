import { IconButton } from "../../components/common/IconButton";
import { FrameSprite } from "./FrameSprite";
import { zoomFor, type SheetGridSize } from "./sheetGrid";
import type { LoadedImage } from "./useLoadedImage";

interface Props {
  frames: readonly unknown[];
  sheet: LoadedImage | null;
  grid: SheetGridSize | null;
  onMove(from: number, to: number): void;
  onRemove(index: number): void;
}

/** An animation's frames in playing order. A frame may appear more than once. */
export function FrameStrip({ frames, sheet, grid, onMove, onRemove }: Props) {
  if (frames.length === 0) return <p className="hint">No frames yet. Click a frame in the sheet to add it.</p>;
  return (
    <ol className="pets-strip" aria-label="Frames in playing order">
      {frames.map((frame, i) => (
        <li key={i}>
          {sheet && grid && <FrameSprite sheet={sheet} grid={grid} frame={frame} zoom={zoomFor(grid, 48)} />}
          <span className="hint">{String(frame)}</span>
          <span className="pets-strip-actions">
            <IconButton icon="chevronLeft" label={`Move step ${i + 1} earlier`} disabled={i === 0} onClick={() => onMove(i, i - 1)} />
            <IconButton icon="trash" label={`Remove step ${i + 1}`} onClick={() => onRemove(i)} />
            <IconButton icon="chevronRight" label={`Move step ${i + 1} later`} disabled={i === frames.length - 1} onClick={() => onMove(i, i + 1)} />
          </span>
        </li>
      ))}
    </ol>
  );
}
