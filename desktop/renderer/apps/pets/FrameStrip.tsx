import { useState } from "react";
import { Button } from "../../components/common/Button";
import { Hint } from "../../components/common/Hint";
import { cn } from "../../utils/cn";
import { FrameSprite } from "./FrameSprite";
import { shownStep, stepAfterRemove } from "./frameSteps";
import { zoomFor, type SheetGridSize } from "./sheetGrid";
import type { LoadedImage } from "./useLoadedImage";

interface Props {
  frames: readonly unknown[];
  sheet: LoadedImage | null;
  grid: SheetGridSize | null;
  /** Both say whether the file took the change. */
  onMove(from: number, to: number): boolean;
  onRemove(index: number): boolean;
}

/** An animation's frames in playing order. A frame may appear more than once. One is chosen to move or remove. */
export function FrameStrip({ frames, sheet, grid, onMove, onRemove }: Props) {
  const [chosen, setChosen] = useState<number | null>(null);
  const step = shownStep(chosen, frames.length);
  if (frames.length === 0) return <Hint>No frames yet. Click a frame in the sheet to add it.</Hint>;
  const move = (from: number, to: number) => { if (onMove(from, to)) setChosen(to); };
  return (
    <div className="flex flex-col gap-2">
      <ol className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Frames in playing order">
        {frames.map((frame, i) => (
          <li key={i}>
            <button type="button" aria-pressed={i === step} aria-label={`Step ${i + 1}, frame ${String(frame)}`}
              onClick={() => setChosen(i === step ? null : i)}
              className={cn("press flex min-h-control-lg min-w-control-lg flex-col items-center justify-end gap-1 border-0 p-1.5",
                i === step ? "bg-amber-selected inset-ring-3 inset-ring-bark" : "bg-transparent inset-ring-2 inset-ring-sand hover:bg-tile-hover")}>
              {sheet && grid && <FrameSprite sheet={sheet} grid={grid} frame={frame} zoom={zoomFor(grid, 48)} />}
              <span className="text-sm font-semibold text-muted">{String(frame)}</span>
            </button>
          </li>
        ))}
      </ol>
      {step === null ? <Hint>Select a frame to move or remove it.</Hint> : (
        <div className="btn-row" role="group" aria-label={`Step ${step + 1}`}>
          <span className="text-sm font-extrabold">Step {step + 1}</span>
          <Button variant="quiet" icon="chevronLeft" aria-label={`Move step ${step + 1} earlier`} disabled={step === 0}
            onClick={() => move(step, step - 1)}>Earlier</Button>
          <Button variant="quiet" icon="chevronRight" aria-label={`Move step ${step + 1} later`} disabled={step === frames.length - 1}
            onClick={() => move(step, step + 1)}>Later</Button>
          <Button variant="quiet" icon="trash" aria-label={`Remove step ${step + 1}`}
            onClick={() => { if (onRemove(step)) setChosen(stepAfterRemove(step, frames.length)); }}>Remove</Button>
        </div>
      )}
    </div>
  );
}
