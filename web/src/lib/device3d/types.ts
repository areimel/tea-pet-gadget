import type { ScreenSpec } from "../screen";
import type { ViewName } from "./look";

/** What the Astro component puts in data attributes, parsed. */
export interface ViewerConfig {
  spec: ScreenSpec;
  steeps: number[];
  glb: string;
  view: ViewName;
  /** Spoken description of the device and the tea on its screen. */
  label: string;
}

/** The viewer's public API; the test page and any page script use it. */
export interface Device3DViewer {
  readonly view: ViewName;
  /** The live firmware canvas the screen texture is made from. */
  readonly screenCanvas: HTMLCanvasElement;
  setView(view: ViewName): void;
  /** Turns the idle sway on or off. */
  setIdle(on: boolean): void;
  /** Re-drives the screen with another tea's steeps. */
  setSteeps(steeps: number[]): void;
  /** Called after each time the screen canvas has changed. Returns an unsubscribe function. */
  onScreen(callback: (canvas: HTMLCanvasElement) => void): () => void;
  dispose(): void;
}
