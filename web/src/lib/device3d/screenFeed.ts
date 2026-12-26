import { STEEPING_HINTS } from "../deviceText";
import { createScreenRenderer, loadScreenArt, steepSlots, type ScreenSpec } from "../screen";
import { screen } from "./look";

export interface ScreenFeed {
  /** The firmware canvas, spec.size * scale px square. */
  canvas: HTMLCanvasElement;
  /** Replaces the tea's steeps and restarts the countdown. */
  setSteeps(steeps: number[]): void;
  /** Advances the clock and draws; true when the pixels changed. */
  frame(nowMs: number): boolean;
}

/**
 * The firmware's steeping screen drawn into a canvas: one tick per second
 * counting a tea's steeps in a loop, as DeviceScreen does. `ticking: false`
 * (reduced motion) keeps the first tick and the pet's first frame.
 */
export async function createScreenFeed(
  spec: ScreenSpec,
  steeps: number[],
  ticking: boolean,
): Promise<ScreenFeed> {
  const art = await loadScreenArt(spec.art);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = spec.size * screen.scale;
  const renderer = createScreenRenderer(canvas.getContext("2d")!, spec, art, {
    scale: screen.scale,
    state: "brewing",
  });
  let current = steeps;
  let ticks = 0;
  let started = 0;
  let dirty = true;
  return {
    canvas,
    setSteeps(next) {
      current = next;
      ticks = 0;
      started = 0;
      dirty = true;
    },
    frame(nowMs) {
      started ||= nowMs;
      if (ticking) ticks = Math.floor((nowMs - started) / screen.tickMs);
      const changed = renderer.draw(steepSlots(current, ticks), ticking ? nowMs : 0, STEEPING_HINTS);
      const result = changed || dirty;
      dirty = false;
      return result;
    },
  };
}
