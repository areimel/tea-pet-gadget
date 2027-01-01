/** Owns the renderer and the animation clock of one canvas. */
import { useEffect, useRef, type RefObject } from "react";
import { createScreenRenderer, type RenderSpec, type ScreenArt, type ScreenHints, type ScreenRenderer } from "@tea-pet/screen";
import { useLatest } from "../hooks/useLatest";
import { errorMessage } from "../utils/errorMessage";
import { structureKey } from "../../shared/preview/scene";

export interface Frame {
  spec: RenderSpec | null;
  art: ScreenArt | null;
  scale: number;
  slots: Readonly<Record<string, string>>;
  hints: ScreenHints;
  petState?: string;
  focus?: number;
  /** Stops the animation: time stands where it was. The picture still follows the other values. */
  still?: boolean;
}

interface Held { renderer: ScreenRenderer; spec: RenderSpec; key: string; art: ScreenArt; scale: number }

export function useRendererLoop(canvas: RefObject<HTMLCanvasElement | null>, frame: Frame, onProblem: (m: string | null) => void): void {
  const latest = useLatest(frame);
  const report = useLatest(onProblem);
  const held = useRef<Held | null>(null);
  const stoppedAt = useRef<number | null>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let request = 0;
    const tick = (now: number) => {
      request = requestAnimationFrame(tick);
      const f = latest.current;
      stoppedAt.current = f.still ? (stoppedAt.current ?? now) : null;
      const ctx = element.getContext("2d");
      if (!f.spec || !f.art || !ctx) return;
      try {
        const key = structureKey(f.spec);
        let h = held.current;
        if (!h || h.key !== key || h.art !== f.art || h.scale !== f.scale) {
          const spec = { ...f.spec };
          h = { spec, key, art: f.art, scale: f.scale, renderer: createScreenRenderer(ctx, spec, f.art, { scale: f.scale }) };
          held.current = h;
        } else {
          h.spec.elements = f.spec.elements;
          h.spec.background = f.spec.background;
        }
        h.renderer.draw(f.slots, stoppedAt.current ?? now, f.hints, { state: f.petState, focus: f.focus });
        report.current(null); // the same value again renders nothing
      } catch (e) {
        report.current(errorMessage(e));
      }
    };
    // Off screen the clock stops; a hidden window stops animation frames by itself.
    const observer = new IntersectionObserver((entries) => {
      cancelAnimationFrame(request);
      if (entries.some((e) => e.isIntersecting)) request = requestAnimationFrame(tick);
    });
    observer.observe(element);
    return () => { observer.disconnect(); cancelAnimationFrame(request); };
  }, [canvas, latest, report]);
}
