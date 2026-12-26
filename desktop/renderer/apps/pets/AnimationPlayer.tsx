import { useEffect, useState } from "react";
import { animationFrame } from "../../../../packages/screen/src";
import { Button } from "../../components/common/Button";
import { FrameSprite } from "./FrameSprite";
import { playable, type Animation } from "../../../shared/edits/pets";
import type { SheetGridSize } from "./sheetGrid";
import type { LoadedImage } from "./useLoadedImage";

interface Props { animation: Animation; sheet: LoadedImage | null; grid: SheetGridSize | null; scale: unknown }

/** The animation as the device times it, at the pet's size on the device screen. */
export function AnimationPlayer({ animation, sheet, grid, scale }: Props) {
  const clip = playable(animation);
  const key = JSON.stringify(clip);
  const [run, setRun] = useState(0);
  const [frame, setFrame] = useState<number | null>(null);

  useEffect(() => {
    const playing = JSON.parse(key) as ReturnType<typeof playable>;
    if (!playing) return;
    let request = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now;
      setFrame(animationFrame(playing, now - start));
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [key, run]);

  if (!clip || !sheet || !grid) return <p className="hint">Nothing to play yet. It needs frames and a speed.</p>;
  const zoom = typeof scale === "number" && Number.isInteger(scale) && scale > 0 ? Math.min(scale, 8) : 1;
  return (
    <div className="pets-player" role="img" aria-label={`Playing ${animation.name}`}>
      <FrameSprite sheet={sheet} grid={grid} frame={frame ?? clip.frames[0]} zoom={zoom} />
      {!clip.loop && <Button variant="quiet" icon="refresh" onClick={() => setRun(run + 1)}>Play again</Button>}
    </div>
  );
}
