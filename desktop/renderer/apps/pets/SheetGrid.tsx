import { useState } from "react";
import { Button } from "../../components/common/Button";
import { Hint } from "../../components/common/Hint";
import { SectionCard } from "../../components/common/SectionCard";
import { cn } from "../../utils/cn";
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

/** The sprite sheet with a numbered button over every frame. The cells follow the frame size, however small. */
export function SheetGrid({ sheet, grid, used, onPick, disabled }: Props) {
  const [chosen, setZoom] = useState<number | null>(null);
  const zoom = chosen ?? zoomFor(grid);
  const size = { width: sheet.width * zoom, height: sheet.height * zoom };
  return (
    <SectionCard title="Sprite sheet" aside={<>
      <Button variant="quiet" disabled={zoom <= 1} onClick={() => setZoom(zoom - 1)}>Smaller</Button>
      <Button variant="quiet" disabled={zoom >= 8} onClick={() => setZoom(zoom + 1)}>Larger</Button>
    </>}>
      <div className="flex flex-col gap-2">
        <Hint>Click a frame to add it to the end of the animation.</Hint>
        <div className="max-h-[60vh] overflow-auto border-2 border-sand">
          <div className="relative" style={size}>
            <img className="pixelated block max-w-none" src={sheet.url} alt="Sprite sheet" style={size} />
            {Array.from({ length: grid.rows }, (_, row) => Array.from({ length: grid.columns }, (_, column) => {
              const frame = frameAt(grid, column, row);
              return (
                <button key={frame} type="button" disabled={disabled} aria-label={`Add frame ${frame}`}
                  className={cn("absolute border-0 bg-transparent p-0 focus-visible:-outline-offset-3 enabled:hover:inset-ring-3 enabled:hover:inset-ring-bark",
                    used.includes(frame) ? "inset-ring-3 inset-ring-amber-edge" : "inset-ring-1 inset-ring-muted")}
                  onClick={() => onPick(frame)}
                  style={{ left: column * grid.frameW * zoom, top: row * grid.frameH * zoom,
                    width: grid.frameW * zoom, height: grid.frameH * zoom }}>
                  <span className="absolute top-px left-[3px] text-[10px] leading-none text-muted">{frame}</span>
                </button>
              );
            }))}
          </div>
        </div>
      </div>
    </SectionCard>
  );
}
