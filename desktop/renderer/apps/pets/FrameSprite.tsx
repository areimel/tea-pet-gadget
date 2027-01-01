import type { LoadedImage } from "./useLoadedImage";
import { frameRect, type SheetGridSize } from "./sheetGrid";

/** One frame of the sheet, drawn crisp; a question mark for a number that is not on it. */
export function FrameSprite({ sheet, grid, frame, zoom }: { sheet: LoadedImage; grid: SheetGridSize; frame: unknown; zoom: number }) {
  const rect = frameRect(grid, frame);
  const style = { width: grid.frameW * zoom, height: grid.frameH * zoom };
  if (!rect) return <span className="grid flex-none place-items-center text-muted" style={style}>?</span>;
  return (
    <span className="pixelated inline-block flex-none bg-no-repeat" aria-hidden="true" style={{
      ...style,
      backgroundImage: `url("${sheet.url}")`,
      backgroundPosition: `${-rect.x * zoom}px ${-rect.y * zoom}px`,
      backgroundSize: `${sheet.width * zoom}px ${sheet.height * zoom}px`,
    }} />
  );
}
