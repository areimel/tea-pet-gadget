import { useMemo, useRef, useState, type PointerEvent } from "react";
import { CANVAS_SIZE, elementRect, type RenderSpec, type ScreenHints } from "../../../packages/screen/src";
import { hitTest, toCanvas } from "./geometry";
import { PreviewOverlay } from "./PreviewOverlay";
import { buildSpec, lastGood, type PreviewFonts } from "../../shared/preview/scene";
import { useRendererLoop } from "./useRendererLoop";
import { useScreenArt, type PreviewImages } from "./useScreenArt";
import "./preview.css";

export interface PreviewPointer {
  type: "down" | "move" | "up" | "leave" | "cancel";
  /** Canvas pixels; may lie outside the canvas during a drag. */
  x: number;
  y: number;
  /** The topmost element under the pointer, by its index in the YAML. */
  elementIndex: number | null;
}

export interface ScreenPreviewProps {
  /** Parsed theme.yaml, fonts and pet.yaml (see useContentArt). */
  theme: unknown;
  fonts: PreviewFonts;
  pet: unknown;
  images: PreviewImages;
  screen: string;
  slots?: Readonly<Record<string, string>>;
  hints?: ScreenHints;
  petState?: string;
  /** Index of the focused button; -1 for none. */
  focus?: number;
  /** Screen pixels per canvas pixel, a whole number. */
  scale?: number;
  /** contract.circle; needed by `bezel` and `safeArea`. */
  circle?: { center: number; radius: number };
  bezel?: boolean;
  safeArea?: boolean;
  selected?: number | null;
  hovered?: number | null;
  onPointer?(e: PreviewPointer): void;
  label?: string;
}

const NO_HINTS: ScreenHints = { a: "", b: "", notice: [] };
const NO_SLOTS: Record<string, string> = {};

export function ScreenPreview(p: ScreenPreviewProps) {
  const scale = Math.max(1, Math.trunc(p.scale ?? 2));
  const canvas = useRef<HTMLCanvasElement>(null);
  const { art, problem: artProblem } = useScreenArt(p.images);
  const [drawProblem, setDrawProblem] = useState<string | null>(null);
  const good = useRef<RenderSpec | null>(null);
  const built = useMemo(() => {
    if (!art) return { value: good.current, problem: null };
    const sheet = art.sprites as HTMLImageElement;
    const result = lastGood(good.current, () => buildSpec({
      theme: p.theme, fonts: p.fonts, pet: p.pet, screen: p.screen, sheet: [sheet.naturalWidth, sheet.naturalHeight],
    }));
    good.current = result.value;
    return result;
  }, [art, p.theme, p.fonts, p.pet, p.screen]);
  const spec = built.value;

  useRendererLoop(canvas, { spec, art, scale, slots: p.slots ?? NO_SLOTS, hints: p.hints ?? NO_HINTS, petState: p.petState, focus: p.focus }, setDrawProblem);

  const rectOf = (i: number | null | undefined) => (spec && i !== null && i !== undefined ? elementRect(spec, i, art?.themeSprites) : null);

  const report = (type: PreviewPointer["type"]) => (e: PointerEvent<HTMLCanvasElement>) => {
    // Only the primary button starts anything.
    if (!p.onPointer || (type === "down" && e.button !== 0)) return;
    // The drag keeps reporting when it leaves the canvas.
    if (type === "down") e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = toCanvas(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
    p.onPointer({ type, x, y, elementIndex: spec ? hitTest(spec, x, y, art?.themeSprites) : null });
  };

  const problem = built.problem ?? artProblem ?? drawProblem;
  const side = CANVAS_SIZE * scale;
  return (
    <figure className="screen-preview">
      <div className="screen-preview-stage" style={{ width: side, height: side }}>
        <canvas ref={canvas} width={side} height={side} role="img" aria-label={p.label ?? `Preview of the ${p.screen} screen`}
          onPointerDown={report("down")} onPointerMove={report("move")} onPointerUp={report("up")}
          onPointerLeave={report("leave")} onPointerCancel={report("cancel")} />
        <PreviewOverlay circle={p.circle} bezel={p.bezel} safe={p.safeArea} selected={rectOf(p.selected)} hovered={rectOf(p.hovered)} />
      </div>
      {problem && <figcaption className="hint" title={problem}>Can't draw this yet. Showing the last good picture.</figcaption>}
    </figure>
  );
}
