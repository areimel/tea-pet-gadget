import { useState } from "react";
import { Button } from "../../components/common/Button";
import { frameAt, zoomFor, type SheetGridSize } from "./sheetGrid";
import type { LoadedImage } from "./useLoadedImage";

interface Props {
  sheet: LoadedImage;
  grid: SheetGridSize;
  /** The chosen animation's frames, to mark them. */
  used: readonly unknown[];
  onPick(frame: number): void;
  disabled?: boolean;
}

/** The sprite sheet with a numbered button over every frame. */
export function SheetGrid({ sheet, grid, used, onPick, disabled }: Props) {
  const [chosen, setZoom] = useState<number | null>(null);
  const zoom = chosen ?? zoomFor(grid);
  return (
    <div className="pets-sheet">
      <div className="btn-row">
        <span className="hint">Click a frame to add it to the end of the animation.</span>
        <Button variant="quiet" disabled={zoom <= 1} onClick={() => setZoom(zoom - 1)}>Smaller</Button>
        <Button variant="quiet" disabled={zoom >= 8} onClick={() => setZoom(zoom + 1)}>Larger</Button>
      </div>
      <div className="pets-sheet-scroll">
        <div className="pets-sheet-stage" style={{ width: sheet.width * zoom, height: sheet.height * zoom }}>
          <img src={sheet.url} alt="Sprite sheet" width={sheet.width * zoom} height={sheet.height * zoom} />
          {Array.from({ length: grid.rows }, (_, row) => Array.from({ length: grid.columns }, (_, column) => {
            const frame = frameAt(grid, column, row);
            return (
              <button key={frame} type="button" disabled={disabled} aria-label={`Add frame ${frame}`}
                className={used.includes(frame) ? "pets-cell is-used" : "pets-cell"} onClick={() => onPick(frame)}
                style={{ left: column * grid.frameW * zoom, top: row * grid.frameH * zoom,
                  width: grid.frameW * zoom, height: grid.frameH * zoom }}>
                <span className="pets-cell-number">{frame}</span>
              </button>
            );
          }))}
        </div>
      </div>
    </div>
  );
}
